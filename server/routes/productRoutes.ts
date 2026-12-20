import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import express from 'express';
import { db } from '../db/store';
import { classifyExpiryStatus, getCountdownLabel, getDaysRemaining } from '../utils/expiry';
import { categorySchema, getSafeErrorMessage, productSchema } from '../utils/validation';
import { requireAuth, requireRole } from '../middleware/auth';

const router = express.Router();

const UPLOAD_DIR = path.resolve(process.cwd(), 'uploads');
const ALLOWED_MIME_EXT: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

function enrichProduct(p: any) {
  return {
    ...p,
    daysRemaining: p.expiryDate ? getDaysRemaining(p.expiryDate) : null,
    expiryStatus: p.expiryDate ? classifyExpiryStatus(p.expiryDate, 'active') : 'fresh',
    countdownLabel: getCountdownLabel(p.expiryDate, 'active'),
  };
}

// POST /api/products/upload-image — authenticated image upload via base64 JSON with strict allowlist & path confinement
router.post('/upload-image', requireAuth, (req, res) => {
  try {
    const dataUrl = String(req.body?.dataUrl || '');
    const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
    if (!match) {
      res.status(400).json({ error: 'Only JPG, PNG, and WebP images are allowed.' });
      return;
    }
    const mime = match[1];
    const ext = ALLOWED_MIME_EXT[mime];
    if (!ext) {
      res.status(400).json({ error: 'Unsupported image format.' });
      return;
    }
    const buffer = Buffer.from(match[2], 'base64');
    if (buffer.length === 0 || buffer.length > 3 * 1024 * 1024) {
      res.status(400).json({ error: 'Image size must be between 1 byte and 3 MB.' });
      return;
    }

    fs.mkdirSync(UPLOAD_DIR, { recursive: true });
    const safeName = `fg_${Date.now()}_${crypto.randomBytes(6).toString('hex')}${ext}`;
    const resolved = path.resolve(UPLOAD_DIR, safeName);
    if (!resolved.startsWith(UPLOAD_DIR + path.sep)) {
      res.status(400).json({ error: 'Invalid upload destination.' });
      return;
    }
    fs.writeFileSync(resolved, buffer);
    res.status(201).json({ url: `/uploads/${safeName}` });
  } catch (err) {
    res.status(400).json({ error: getSafeErrorMessage(err) });
  }
});

// GET /api/products/categories — public categories list
router.get('/categories', async (_req, res) => {
  try {
    const categories = await db.listCategories();
    const products = await db.listProducts();
    const counts = new Map<string, number>();
    for (const p of products) {
      counts.set(p.category, (counts.get(p.category) || 0) + 1);
    }
    res.json({
      categories: categories.map((c) => ({ ...c, productCount: counts.get(c.name) || 0 })),
    });
  } catch (err) {
    res.status(500).json({ error: getSafeErrorMessage(err) });
  }
});

// POST /api/products/categories — admin only
router.post('/categories', requireAuth, requireRole('admin'), async (req, res) => {
  try {
    const data = categorySchema.parse(req.body);
    const created = await db.createCategory(data);
    res.status(201).json({ category: created });
  } catch (err) {
    res.status(400).json({ error: getSafeErrorMessage(err) });
  }
});

// PUT /api/products/categories/:id — admin only
router.put('/categories/:id', requireAuth, requireRole('admin'), async (req, res) => {
  try {
    const data = categorySchema.partial().parse(req.body);
    const updated = await db.updateCategory(String(req.params.id), data);
    if (!updated) {
      res.status(404).json({ error: 'Category not found.' });
      return;
    }
    res.json({ category: updated });
  } catch (err) {
    res.status(400).json({ error: getSafeErrorMessage(err) });
  }
});

// DELETE /api/products/categories/:id — admin only
router.delete('/categories/:id', requireAuth, requireRole('admin'), async (req, res) => {
  try {
    const ok = await db.deleteCategory(String(req.params.id));
    if (!ok) {
      res.status(404).json({ error: 'Category not found.' });
      return;
    }
    res.json({ message: 'Category deleted.' });
  } catch (err) {
    res.status(400).json({ error: getSafeErrorMessage(err) });
  }
});

// GET /api/products — public catalog endpoint (Home page + Customer Explore)
router.get('/', async (req, res) => {
  try {
    const category = typeof req.query.category === 'string' ? req.query.category : undefined;
    const search = typeof req.query.search === 'string' ? req.query.search : undefined;
    const sort = typeof req.query.sort === 'string' ? req.query.sort : 'newest';
    const includeInactive = req.query.includeInactive === 'true';

    let products = await db.listProducts({
      category,
      search,
      activeOnly: !includeInactive,
    });

    if (sort === 'expiry_asc') {
      products = products.sort((a, b) => (a.expiryDate || '9999-12-31').localeCompare(b.expiryDate || '9999-12-31'));
    } else if (sort === 'expiry_desc') {
      products = products.sort((a, b) => (b.expiryDate || '0000-01-01').localeCompare(a.expiryDate || '0000-01-01'));
    } else if (sort === 'name') {
      products = products.sort((a, b) => a.productName.localeCompare(b.productName));
    }

    res.json({ products: products.map(enrichProduct) });
  } catch (err) {
    res.status(500).json({ error: getSafeErrorMessage(err) });
  }
});

// GET /api/products/:id
router.get('/:id', async (req, res) => {
  try {
    const product = await db.findProductById(String(req.params.id));
    if (!product) {
      res.status(404).json({ error: 'Food product not found.' });
      return;
    }
    res.json({ product: enrichProduct(product) });
  } catch (err) {
    res.status(500).json({ error: getSafeErrorMessage(err) });
  }
});

// POST /api/products — admin only
router.post('/', requireAuth, requireRole('admin'), async (req, res) => {
  try {
    const data = productSchema.parse(req.body);
    const created = await db.createProduct({
      productName: data.productName,
      image: data.image || '',
      category: data.category,
      description: data.description,
      manufacturingDate: data.manufacturingDate ?? null,
      purchaseDate: data.purchaseDate ?? null,
      expiryDate: data.expiryDate ?? null,
      storageInstructions: data.storageInstructions,
      quantity: data.quantity,
      unit: data.unit,
      brand: data.brand || '',
      isActive: data.isActive ?? true,
      createdBy: req.user!._id,
    });
    res.status(201).json({ product: enrichProduct(created) });
  } catch (err) {
    res.status(400).json({ error: getSafeErrorMessage(err) });
  }
});

// PUT /api/products/:id — admin only
router.put('/:id', requireAuth, requireRole('admin'), async (req, res) => {
  try {
    const data = productSchema.partial().parse(req.body);
    const updated = await db.updateProduct(String(req.params.id), data);
    if (!updated) {
      res.status(404).json({ error: 'Food product not found.' });
      return;
    }
    res.json({ product: enrichProduct(updated) });
  } catch (err) {
    res.status(400).json({ error: getSafeErrorMessage(err) });
  }
});

// DELETE /api/products/:id — admin only
router.delete('/:id', requireAuth, requireRole('admin'), async (req, res) => {
  try {
    const ok = await db.deleteProduct(String(req.params.id));
    if (!ok) {
      res.status(404).json({ error: 'Food product not found.' });
      return;
    }
    res.json({ message: 'Product deleted.' });
  } catch (err) {
    res.status(400).json({ error: getSafeErrorMessage(err) });
  }
});

export default router;
