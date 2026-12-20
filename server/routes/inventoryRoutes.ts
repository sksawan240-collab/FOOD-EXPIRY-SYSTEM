import express from 'express';
import { db } from '../db/store';
import {
  classifyExpiryStatus,
  getCountdownLabel,
  getDateKeyInTimezone,
  getDaysRemaining,
} from '../utils/expiry';
import { getSafeErrorMessage, inventoryCreateSchema, inventoryUpdateSchema } from '../utils/validation';
import { requireAuth } from '../middleware/auth';
import { runExpiryReminderSweep } from '../jobs/expiryReminder';

const router = express.Router();

function enrichInventory(item: any) {
  const daysRemaining = getDaysRemaining(item.expiryDate);
  const expiryStatus = classifyExpiryStatus(item.expiryDate, item.inventoryStatus);
  return {
    ...item,
    daysRemaining,
    expiryStatus,
    countdownLabel: getCountdownLabel(item.expiryDate, item.inventoryStatus),
  };
}

// GET /api/inventory — strictly returns current user's own inventory
router.get('/', requireAuth, async (req, res) => {
  try {
    const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
    const category = typeof req.query.category === 'string' ? req.query.category : '';
    const status = typeof req.query.status === 'string' ? req.query.status : '';

    let items = (await db.listInventory(req.user!._id)).map(enrichInventory);

    if (search) {
      items = items.filter(
        (i) =>
          i.productName.toLowerCase().includes(search) ||
          i.category.toLowerCase().includes(search) ||
          (i.notes || '').toLowerCase().includes(search)
      );
    }
    if (category && category !== 'All') {
      items = items.filter((i) => i.category === category);
    }
    if (status && status !== 'all') {
      if (status === 'expiring_soon') {
        items = items.filter((i) => ['expiring_7', 'expiring_3', 'expiring_1'].includes(i.expiryStatus));
      } else {
        items = items.filter((i) => i.expiryStatus === status || i.inventoryStatus === status);
      }
    }

    res.json({ items });
  } catch (err) {
    res.status(500).json({ error: getSafeErrorMessage(err) });
  }
});

// GET /api/inventory/summary — customer live stats & waste reduction metrics
router.get('/summary', requireAuth, async (req, res) => {
  try {
    const items = (await db.listInventory(req.user!._id)).map(enrichInventory);
    const totalManaged = items.length;
    const freshCount = items.filter((i) => i.expiryStatus === 'fresh').length;
    const expiringSoonCount = items.filter((i) =>
      ['expiring_7', 'expiring_3', 'expiring_1'].includes(i.expiryStatus)
    ).length;
    const expiringTomorrowCount = items.filter((i) => i.expiryStatus === 'expiring_1').length;
    const expiringTodayCount = items.filter((i) => i.expiryStatus === 'expiring_today').length;
    const expiredCount = items.filter((i) => i.expiryStatus === 'expired' || i.inventoryStatus === 'discarded').length;
    const consumedCount = items.filter((i) => i.inventoryStatus === 'consumed').length;

    const resolvedTotal = consumedCount + expiredCount;
    const wasteReductionPercent =
      resolvedTotal > 0 ? Math.round((consumedCount / resolvedTotal) * 100) : 0;

    // Group by category for Recharts
    const categoryMap = new Map<string, number>();
    for (const item of items) {
      categoryMap.set(item.category, (categoryMap.get(item.category) || 0) + 1);
    }
    const categoryBreakdown = Array.from(categoryMap.entries()).map(([category, count]) => ({
      category,
      count,
    }));

    // Calendar date map
    const calendarMap: Record<string, any[]> = {};
    for (const item of items) {
      if (item.inventoryStatus === 'consumed') continue;
      if (!calendarMap[item.expiryDate]) calendarMap[item.expiryDate] = [];
      calendarMap[item.expiryDate].push(item);
    }

    const notifications = await db.listNotifications(req.user!._id);
    const unreadNotifications = notifications.filter((n) => !n.isRead).length;

    res.json({
      stats: {
        totalManaged,
        freshCount,
        expiringSoonCount,
        expiringTomorrowCount,
        expiringTodayCount,
        expiredCount,
        consumedCount,
        wasteReductionPercent,
        unreadNotifications,
        // Conservative estimate: 0.4 kg food saved per consumed item tracked before expiry
        estimatedKgSaved: Number((consumedCount * 0.4).toFixed(1)),
      },
      categoryBreakdown,
      calendarMap,
      upcomingReminders: items
        .filter((i) => i.inventoryStatus === 'active' && i.daysRemaining >= 0 && i.daysRemaining <= 7)
        .slice(0, 6),
    });
  } catch (err) {
    res.status(500).json({ error: getSafeErrorMessage(err) });
  }
});

// POST /api/inventory — add personal item or link to admin catalog product
router.post('/', requireAuth, async (req, res) => {
  try {
    const data = inventoryCreateSchema.parse(req.body);
    let image = data.image || '';
    let storageInstructions = data.storageInstructions || '';

    if (data.productId) {
      const catalogProduct = await db.findProductById(data.productId);
      if (catalogProduct) {
        if (!image) image = catalogProduct.image;
        if (!storageInstructions) storageInstructions = catalogProduct.storageInstructions;
      }
    }

    const created = await db.createInventory({
      userId: req.user!._id,
      productId: data.productId || null,
      productName: data.productName,
      image,
      category: data.category,
      quantity: data.quantity,
      unit: data.unit,
      purchaseDate: data.purchaseDate ?? getDateKeyInTimezone(),
      expiryDate: data.expiryDate,
      storageInstructions,
      notes: data.notes || '',
      inventoryStatus: 'active',
      consumedAt: null,
    });

    // Run reminder check immediately for this user so items added at 7/3/1/0 days get timely alerts
    await runExpiryReminderSweep({ onlyUserId: req.user!._id });

    res.status(201).json({ item: enrichInventory(created) });
  } catch (err) {
    res.status(400).json({ error: getSafeErrorMessage(err) });
  }
});

// PUT /api/inventory/:id — owner only
router.put('/:id', requireAuth, async (req, res) => {
  try {
    const existing = await db.findInventoryById(String(req.params.id));
    if (!existing) {
      res.status(404).json({ error: 'Inventory item not found.' });
      return;
    }
    if (existing.userId !== req.user!._id && req.user!.role !== 'admin') {
      res.status(403).json({ error: 'You cannot edit another user’s inventory.' });
      return;
    }

    const data = inventoryUpdateSchema.parse(req.body);
    const patch: any = { ...data };
    if (data.inventoryStatus === 'consumed' && existing.inventoryStatus !== 'consumed') {
      patch.consumedAt = new Date().toISOString();
    } else if (data.inventoryStatus === 'active') {
      patch.consumedAt = null;
    }

    const updated = await db.updateInventory(existing._id, patch);
    res.json({ item: updated ? enrichInventory(updated) : null });
  } catch (err) {
    res.status(400).json({ error: getSafeErrorMessage(err) });
  }
});

// DELETE /api/inventory/:id — owner only
router.delete('/:id', requireAuth, async (req, res) => {
  try {
    const existing = await db.findInventoryById(String(req.params.id));
    if (!existing) {
      res.status(404).json({ error: 'Inventory item not found.' });
      return;
    }
    if (existing.userId !== req.user!._id && req.user!.role !== 'admin') {
      res.status(403).json({ error: 'You cannot delete another user’s inventory.' });
      return;
    }
    await db.deleteInventory(existing._id);
    res.json({ message: 'Inventory item removed.' });
  } catch (err) {
    res.status(400).json({ error: getSafeErrorMessage(err) });
  }
});

// POST /api/inventory/check-reminders — lets customer manually trigger reminder check for their own items
router.post('/check-reminders', requireAuth, async (req, res) => {
  try {
    const summary = await runExpiryReminderSweep({ onlyUserId: req.user!._id });
    res.json({ summary });
  } catch (err) {
    res.status(500).json({ error: getSafeErrorMessage(err) });
  }
});

export default router;
