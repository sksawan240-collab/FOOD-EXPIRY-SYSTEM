import express from 'express';
import { db, stripPassword } from '../db/store';
import { classifyExpiryStatus, getCountdownLabel, getDaysRemaining, neutralizeCsvCell } from '../utils/expiry';
import { getSafeErrorMessage, siteSettingsSchema } from '../utils/validation';
import { requireAuth, requireRole } from '../middleware/auth';
import { runExpiryReminderSweep, startExpiryReminderScheduler } from '../jobs/expiryReminder';
import { isSmtpConfigured } from '../config/env';

const router = express.Router();

// Every admin route requires authenticated admin role
router.use(requireAuth, requireRole('admin'));

// GET /api/admin/overview
router.get('/overview', async (_req, res) => {
  try {
    const [products, customers, inventory, emailLogs, categories, contacts] = await Promise.all([
      db.listProducts(),
      db.listUsers('customer'),
      db.listInventory(),
      db.listEmailLogs(),
      db.listCategories(),
      db.listContactMessages(),
    ]);

    const activeProducts = products.filter((p) => p.isActive).length;
    const allTracked = [
      ...products.filter((p) => p.expiryDate).map((p) => ({ status: classifyExpiryStatus(p.expiryDate, 'active') })),
      ...inventory.map((i) => ({ status: classifyExpiryStatus(i.expiryDate, i.inventoryStatus) })),
    ];

    const expiredProducts = allTracked.filter((t) => t.status === 'expired').length;
    const expiringSoon = allTracked.filter((t) =>
      ['expiring_7', 'expiring_3', 'expiring_1', 'expiring_today'].includes(t.status)
    ).length;

    const emailsSent = emailLogs.filter((l) => l.deliveryStatus === 'sent').length;
    const totalReminderLogs = emailLogs.length;

    res.json({
      stats: {
        totalProducts: products.length,
        activeProducts,
        totalCustomers: customers.length,
        totalCategories: categories.length,
        totalInventoryItems: inventory.length,
        expiredProducts,
        expiringSoon,
        emailsSent,
        totalReminderLogs,
        newContactMessages: contacts.filter((c) => c.status === 'new').length,
      },
      recentProducts: products.slice(0, 6).map((p) => ({
        ...p,
        expiryStatus: p.expiryDate ? classifyExpiryStatus(p.expiryDate, 'active') : 'fresh',
        countdownLabel: getCountdownLabel(p.expiryDate, 'active'),
      })),
      recentContacts: contacts.slice(0, 8),
    });
  } catch (err) {
    res.status(500).json({ error: getSafeErrorMessage(err) });
  }
});

// GET /api/admin/customers
router.get('/customers', async (req, res) => {
  try {
    const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
    const [customers, inventory, emailLogs] = await Promise.all([
      db.listUsers('customer'),
      db.listInventory(),
      db.listEmailLogs(),
    ]);

    const invCount = new Map<string, number>();
    for (const item of inventory) {
      invCount.set(item.userId, (invCount.get(item.userId) || 0) + 1);
    }
    const mailCount = new Map<string, number>();
    for (const log of emailLogs) {
      mailCount.set(log.userId, (mailCount.get(log.userId) || 0) + 1);
    }

    let list = customers.map((c) => ({
      ...stripPassword(c),
      inventoryCount: invCount.get(c._id) || 0,
      notificationCount: mailCount.get(c._id) || 0,
    }));

    if (search) {
      list = list.filter(
        (c) =>
          c.fullName.toLowerCase().includes(search) ||
          c.email.toLowerCase().includes(search) ||
          c.mobile.toLowerCase().includes(search)
      );
    }

    res.json({ customers: list });
  } catch (err) {
    res.status(500).json({ error: getSafeErrorMessage(err) });
  }
});

// GET /api/admin/customers/:id/details — customer inventory & notification history
router.get('/customers/:id/details', async (req, res) => {
  try {
    const user = await db.findUserById(String(req.params.id));
    if (!user || user.role !== 'customer') {
      res.status(404).json({ error: 'Customer not found.' });
      return;
    }
    const [inventory, notifications, emailLogs] = await Promise.all([
      db.listInventory(user._id),
      db.listNotifications(user._id),
      db.listEmailLogs(user._id),
    ]);
    res.json({
      customer: stripPassword(user),
      inventory: inventory.map((i) => ({
        ...i,
        daysRemaining: getDaysRemaining(i.expiryDate),
        expiryStatus: classifyExpiryStatus(i.expiryDate, i.inventoryStatus),
        countdownLabel: getCountdownLabel(i.expiryDate, i.inventoryStatus),
      })),
      notifications,
      emailLogs,
    });
  } catch (err) {
    res.status(500).json({ error: getSafeErrorMessage(err) });
  }
});

// PATCH /api/admin/customers/:id/status
router.patch('/customers/:id/status', async (req, res) => {
  try {
    const isActive = Boolean(req.body?.isActive);
    const user = await db.findUserById(String(req.params.id));
    if (!user || user.role !== 'customer') {
      res.status(404).json({ error: 'Customer not found.' });
      return;
    }
    const updated = await db.updateUser(user._id, { isActive });
    res.json({ customer: updated ? stripPassword(updated) : null });
  } catch (err) {
    res.status(400).json({ error: getSafeErrorMessage(err) });
  }
});

// GET /api/admin/expiry — categorized expiry buckets from catalog + customer inventory
router.get('/expiry', async (_req, res) => {
  try {
    const [products, inventory, users] = await Promise.all([
      db.listProducts(),
      db.listInventory(),
      db.listUsers('customer'),
    ]);
    const userMap = new Map(users.map((u) => [u._id, u.fullName]));

    const records = [
      ...products
        .filter((p) => p.expiryDate)
        .map((p) => ({
          id: p._id,
          source: 'Catalog',
          owner: 'Admin Catalog',
          productName: p.productName,
          category: p.category,
          quantity: p.quantity,
          unit: p.unit,
          expiryDate: p.expiryDate!,
          daysRemaining: getDaysRemaining(p.expiryDate!),
          expiryStatus: classifyExpiryStatus(p.expiryDate!, 'active'),
          countdownLabel: getCountdownLabel(p.expiryDate!, 'active'),
        })),
      ...inventory
        .filter((i) => i.inventoryStatus === 'active')
        .map((i) => ({
          id: i._id,
          source: 'Customer Inventory',
          owner: userMap.get(i.userId) || 'Customer',
          productName: i.productName,
          category: i.category,
          quantity: i.quantity,
          unit: i.unit,
          expiryDate: i.expiryDate,
          daysRemaining: getDaysRemaining(i.expiryDate),
          expiryStatus: classifyExpiryStatus(i.expiryDate, i.inventoryStatus),
          countdownLabel: getCountdownLabel(i.expiryDate, i.inventoryStatus),
        })),
    ].sort((a, b) => a.daysRemaining - b.daysRemaining);

    res.json({
      buckets: {
        fresh: records.filter((r) => r.expiryStatus === 'fresh'),
        expiring7: records.filter((r) => r.expiryStatus === 'expiring_7'),
        expiring3: records.filter((r) => r.expiryStatus === 'expiring_3'),
        expiringTomorrow: records.filter((r) => r.expiryStatus === 'expiring_1'),
        expiringToday: records.filter((r) => r.expiryStatus === 'expiring_today'),
        expired: records.filter((r) => r.expiryStatus === 'expired'),
      },
    });
  } catch (err) {
    res.status(500).json({ error: getSafeErrorMessage(err) });
  }
});

// GET /api/admin/email-logs
router.get('/email-logs', async (_req, res) => {
  try {
    const logs = await db.listEmailLogs();
    res.json({
      smtpConfigured: isSmtpConfigured(),
      logs,
      stats: {
        total: logs.length,
        sent: logs.filter((l) => l.deliveryStatus === 'sent').length,
        queued: logs.filter((l) => l.deliveryStatus === 'queued_smtp_unconfigured').length,
        failed: logs.filter((l) => l.deliveryStatus === 'failed').length,
      },
    });
  } catch (err) {
    res.status(500).json({ error: getSafeErrorMessage(err) });
  }
});

// POST /api/admin/run-reminders — manually run the daily expiry sweep
router.post('/run-reminders', async (_req, res) => {
  try {
    const summary = await runExpiryReminderSweep();
    res.json({ summary });
  } catch (err) {
    res.status(500).json({ error: getSafeErrorMessage(err) });
  }
});

// GET /api/admin/analytics — real database aggregations for Recharts
router.get('/analytics', async (_req, res) => {
  try {
    const [products, customers, inventory, emailLogs] = await Promise.all([
      db.listProducts(),
      db.listUsers('customer'),
      db.listInventory(),
      db.listEmailLogs(),
    ]);

    const formatMonth = (iso: string) => {
      const d = new Date(iso);
      if (Number.isNaN(d.getTime())) return 'Unknown';
      return new Intl.DateTimeFormat('en-IN', { month: 'short', year: '2-digit' }).format(d);
    };

    const monthMap = new Map<string, { month: string; products: number; customers: number; reminders: number; expired: number }>();
    const ensureMonth = (key: string) => {
      if (!monthMap.has(key)) monthMap.set(key, { month: key, products: 0, customers: 0, reminders: 0, expired: 0 });
      return monthMap.get(key)!;
    };

    for (const p of products) {
      ensureMonth(formatMonth(p.createdAt)).products += 1;
      if (p.expiryDate && classifyExpiryStatus(p.expiryDate, 'active') === 'expired') {
        ensureMonth(formatMonth(p.expiryDate)).expired += 1;
      }
    }
    for (const c of customers) ensureMonth(formatMonth(c.createdAt)).customers += 1;
    for (const l of emailLogs) ensureMonth(formatMonth(l.sentAt)).reminders += 1;
    for (const i of inventory) {
      if (classifyExpiryStatus(i.expiryDate, i.inventoryStatus) === 'expired') {
        ensureMonth(formatMonth(i.expiryDate)).expired += 1;
      }
    }

    const catMap = new Map<string, number>();
    for (const p of products) catMap.set(p.category, (catMap.get(p.category) || 0) + 1);
    for (const i of inventory) catMap.set(i.category, (catMap.get(i.category) || 0) + 1);

    const statusCounts = {
      sent: emailLogs.filter((l) => l.deliveryStatus === 'sent').length,
      queued: emailLogs.filter((l) => l.deliveryStatus === 'queued_smtp_unconfigured').length,
      failed: emailLogs.filter((l) => l.deliveryStatus === 'failed').length,
    };

    res.json({
      monthlySeries: Array.from(monthMap.values()),
      categoryDistribution: Array.from(catMap.entries()).map(([category, count]) => ({ category, count })),
      emailStatusDistribution: [
        { status: 'Sent', count: statusCounts.sent },
        { status: 'Queued (No SMTP)', count: statusCounts.queued },
        { status: 'Failed', count: statusCounts.failed },
      ],
      totals: {
        products: products.length,
        customers: customers.length,
        inventory: inventory.length,
        reminders: emailLogs.length,
        consumed: inventory.filter((i) => i.inventoryStatus === 'consumed').length,
        expired: inventory.filter((i) => classifyExpiryStatus(i.expiryDate, i.inventoryStatus) === 'expired').length,
      },
    });
  } catch (err) {
    res.status(500).json({ error: getSafeErrorMessage(err) });
  }
});

// GET /api/admin/reports/csv — formula-injection-safe CSV export
router.get('/reports/csv', async (req, res) => {
  try {
    const scope = String(req.query.type || 'products');
    const lines: string[] = [];

    if (scope === 'customers') {
      const customers = await db.listUsers('customer');
      lines.push(['Full Name', 'Email', 'Mobile', 'Verified', 'Active', 'Joined'].map(neutralizeCsvCell).join(','));
      for (const c of customers) {
        lines.push(
          [c.fullName, c.email, c.mobile, c.isEmailVerified ? 'Yes' : 'No', c.isActive ? 'Active' : 'Inactive', c.createdAt]
            .map(neutralizeCsvCell)
            .join(',')
        );
      }
    } else if (scope === 'emails') {
      const logs = await db.listEmailLogs();
      lines.push(['Recipient', 'Subject', 'Stage', 'Status', 'Sent At', 'Error'].map(neutralizeCsvCell).join(','));
      for (const l of logs) {
        lines.push(
          [l.recipientEmail, l.subject, l.reminderStage, l.deliveryStatus, l.sentAt, l.errorMessage]
            .map(neutralizeCsvCell)
            .join(',')
        );
      }
    } else {
      const products = await db.listProducts();
      lines.push(
        ['Product Name', 'Category', 'Brand', 'Quantity', 'Unit', 'Expiry Date', 'Status', 'Storage']
          .map(neutralizeCsvCell)
          .join(',')
      );
      for (const p of products) {
        lines.push(
          [
            p.productName,
            p.category,
            p.brand,
            p.quantity,
            p.unit,
            p.expiryDate || '',
            p.expiryDate ? classifyExpiryStatus(p.expiryDate, 'active') : 'fresh',
            p.storageInstructions,
          ]
            .map(neutralizeCsvCell)
            .join(',')
        );
      }
    }

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="freshguard-${scope}-report.csv"`);
    res.send(lines.join('\n'));
  } catch (err) {
    res.status(500).json({ error: getSafeErrorMessage(err) });
  }
});

// GET & PUT /api/admin/settings
router.get('/settings', async (_req, res) => {
  const settings = await db.getSiteSettings();
  res.json({ settings });
});

router.put('/settings', async (req, res) => {
  try {
    const data = siteSettingsSchema.parse(req.body);
    const updated = await db.updateSiteSettings(data);
    await startExpiryReminderScheduler();
    res.json({ settings: updated });
  } catch (err) {
    res.status(400).json({ error: getSafeErrorMessage(err) });
  }
});

export default router;
