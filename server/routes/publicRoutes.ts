import express from 'express';
import { db } from '../db/store';
import { contactMessageSchema, getSafeErrorMessage } from '../utils/validation';
import { classifyExpiryStatus } from '../utils/expiry';

const router = express.Router();

// GET /api/public/overview — live database sustainability statistics (zero hardcoded numbers)
router.get('/overview', async (_req, res) => {
  try {
    const [products, customers, inventory, emailLogs, settings] = await Promise.all([
      db.listProducts({ activeOnly: true }),
      db.listUsers('customer'),
      db.listInventory(),
      db.listEmailLogs(),
      db.getSiteSettings(),
    ]);

    const consumedItems = inventory.filter((i) => i.inventoryStatus === 'consumed').length;
    const expiredItems = inventory.filter(
      (i) => classifyExpiryStatus(i.expiryDate, i.inventoryStatus) === 'expired'
    ).length;

    res.json({
      settings,
      stats: {
        activeCatalogProducts: products.length,
        registeredHouseholds: customers.length,
        itemsTracked: inventory.length,
        itemsConsumedBeforeExpiry: consumedItems,
        estimatedKgSaved: Number((consumedItems * 0.4).toFixed(1)),
        estimatedCo2AvoidedKg: Number((consumedItems * 1.0).toFixed(1)),
        remindersGenerated: emailLogs.length,
        expiredItems,
      },
    });
  } catch (err) {
    res.status(500).json({ error: getSafeErrorMessage(err) });
  }
});

// POST /api/public/contact — stores real contact form inquiry in database
router.post('/contact', async (req, res) => {
  try {
    const data = contactMessageSchema.parse(req.body);
    const saved = await db.createContactMessage(data);
    res.status(201).json({
      message: 'Thanks for reaching out! Our team has received your message.',
      id: saved._id,
    });
  } catch (err) {
    res.status(400).json({ error: getSafeErrorMessage(err) });
  }
});

export default router;
