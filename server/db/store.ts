import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { DatabaseSync } from 'node:sqlite';
import { env, isMongoConfigured } from '../config/env';
import {
  UserModel,
  FoodCategoryModel,
  FoodProductModel,
  CustomerInventoryModel,
  NotificationModel,
  EmailLogModel,
  UserSettingsModel,
  OtpRecordModel,
  ContactMessageModel,
  SiteSettingsModel,
} from './models';

export interface UserDoc {
  _id: string;
  fullName: string;
  email: string;
  mobile: string;
  password: string;
  role: 'admin' | 'customer';
  isEmailVerified: boolean;
  isActive: boolean;
  address: string;
  profileImage: string;
  createdAt: string;
  updatedAt: string;
}

export interface CategoryDoc {
  _id: string;
  name: string;
  description: string;
  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ProductDoc {
  _id: string;
  productName: string;
  image: string;
  category: string;
  description: string;
  manufacturingDate: string | null;
  purchaseDate: string | null;
  expiryDate: string | null;
  storageInstructions: string;
  quantity: number;
  unit: string;
  brand: string;
  isActive: boolean;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface InventoryDoc {
  _id: string;
  userId: string;
  productId: string | null;
  productName: string;
  image: string;
  category: string;
  quantity: number;
  unit: string;
  purchaseDate: string | null;
  expiryDate: string;
  storageInstructions: string;
  notes: string;
  inventoryStatus: 'active' | 'consumed' | 'discarded';
  consumedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface NotificationDoc {
  _id: string;
  userId: string;
  inventoryId: string | null;
  productName: string;
  notificationType:
    | 'fresh'
    | '7_days'
    | '3_days'
    | '1_day'
    | 'expiry_day'
    | 'expired'
    | 'welcome'
    | 'system';
  message: string;
  emailStatus: string;
  isRead: boolean;
  sentAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface EmailLogDoc {
  _id: string;
  userId: string;
  inventoryId: string | null;
  recipientEmail: string;
  subject: string;
  reminderStage: string;
  deliveryStatus: 'sent' | 'failed' | 'queued_smtp_unconfigured';
  sentAt: string;
  errorMessage: string;
  createdAt: string;
  updatedAt: string;
}

export interface UserSettingsDoc {
  _id: string;
  userId: string;
  emailRemindersEnabled: boolean;
  remind7Days: boolean;
  remind3Days: boolean;
  remind1Day: boolean;
  remindOnExpiryDay: boolean;
  remindAfterExpiry: boolean;
  reminderHourIST: number;
  themePreference: 'light' | 'dark' | 'system';
  createdAt: string;
  updatedAt: string;
}

export interface OtpDoc {
  _id: string;
  email: string;
  purpose: 'register' | 'reset_password';
  otpHash: string;
  payloadJson: string;
  expiresAt: number;
  attempts: number;
  createdAt: string;
}

export interface ContactDoc {
  _id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  status: 'new' | 'reviewed';
  createdAt: string;
}

export interface SiteSettingsDoc {
  _id: string;
  key: string;
  siteName: string;
  tagline: string;
  contactEmail: string;
  contactPhone: string;
  supportAddress: string;
  reminderCronHourIST: number;
  enableAutoReminders: boolean;
  footerNote: string;
  updatedAt: string;
}

export const DEFAULT_CATEGORIES = [
  { name: 'Fruits', description: 'Fresh orchard fruits, berries, citrus, and tropical produce.' },
  { name: 'Vegetables', description: 'Leafy greens, root vegetables, peppers, and herbs.' },
  { name: 'Dairy Products', description: 'Milk, yogurt, butter, cheese, and fermented dairy.' },
  { name: 'Bakery Products', description: 'Fresh bread, sourdough, rolls, and pastries.' },
  { name: 'Meat', description: 'Chilled poultry, red meat, and deli cuts.' },
  { name: 'Seafood', description: 'Fresh fish, shellfish, and chilled marine foods.' },
  { name: 'Beverages', description: 'Juices, smoothies, plant milks, and cold drinks.' },
  { name: 'Packaged Food', description: 'Sealed pantry staples, grains, sauces, and snacks.' },
  { name: 'Frozen Food', description: 'Frozen produce, meals, and long-term cold items.' },
  { name: 'Other', description: 'Specialty items, condiments, and miscellaneous food goods.' },
];

type CollectionName =
  | 'users'
  | 'foodCategories'
  | 'foodProducts'
  | 'customerInventory'
  | 'notifications'
  | 'emailLogs'
  | 'userSettings'
  | 'otpVerifications'
  | 'contactMessages'
  | 'siteSettings';

let activeBackend: 'mongodb' | 'sqlite' = 'sqlite';
let sqliteDb: DatabaseSync | null = null;
let initialized = false;

function newId(): string {
  return crypto.randomBytes(12).toString('hex');
}

function nowIso(): string {
  return new Date().toISOString();
}

function normalizeDoc<T>(raw: any): T {
  if (!raw) return raw;
  const obj = typeof raw.toObject === 'function' ? raw.toObject() : { ...raw };
  if (obj._id != null) obj._id = String(obj._id);
  if (obj.createdAt instanceof Date) obj.createdAt = obj.createdAt.toISOString();
  if (obj.updatedAt instanceof Date) obj.updatedAt = obj.updatedAt.toISOString();
  return obj as T;
}

function ensureSqlite(): DatabaseSync {
  if (sqliteDb) return sqliteDb;
  const dataDir = path.resolve(process.cwd(), '.data');
  fs.mkdirSync(dataDir, { recursive: true });
  const dbPath = path.join(dataDir, 'freshguard.sqlite');
  sqliteDb = new DatabaseSync(dbPath);
  sqliteDb.exec(`
    CREATE TABLE IF NOT EXISTS documents (
      collection TEXT NOT NULL,
      id TEXT NOT NULL,
      data TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      PRIMARY KEY (collection, id)
    );
    CREATE INDEX IF NOT EXISTS idx_docs_collection ON documents(collection);
  `);
  return sqliteDb;
}

function sqliteInsert<T extends { _id: string; createdAt: string; updatedAt: string }>(
  col: CollectionName,
  doc: T
): T {
  const db = ensureSqlite();
  const stmt = db.prepare(
    'INSERT OR REPLACE INTO documents (collection, id, data, created_at, updated_at) VALUES (?, ?, ?, ?, ?)'
  );
  stmt.run(col, doc._id, JSON.stringify(doc), doc.createdAt, doc.updatedAt);
  return doc;
}

function sqliteAll<T>(col: CollectionName): T[] {
  const db = ensureSqlite();
  const stmt = db.prepare('SELECT data FROM documents WHERE collection = ? ORDER BY created_at DESC');
  const rows = stmt.all(col) as Array<{ data: string }>;
  return rows.map((r) => JSON.parse(r.data) as T);
}

function sqliteGet<T>(col: CollectionName, id: string): T | null {
  const db = ensureSqlite();
  const stmt = db.prepare('SELECT data FROM documents WHERE collection = ? AND id = ?');
  const row = stmt.get(col, id) as { data: string } | undefined;
  return row ? (JSON.parse(row.data) as T) : null;
}

function sqliteDelete(col: CollectionName, id: string): boolean {
  const db = ensureSqlite();
  const stmt = db.prepare('DELETE FROM documents WHERE collection = ? AND id = ?');
  const res = stmt.run(col, id);
  return Number(res.changes) > 0;
}

export async function initDatabase(): Promise<'mongodb' | 'sqlite'> {
  if (initialized) return activeBackend;

  if (isMongoConfigured()) {
    try {
      await mongoose.connect(env.mongodbUri, {
        serverSelectionTimeoutMS: 6000,
      });
      activeBackend = 'mongodb';
      console.log('FreshGuard database connected: MongoDB Atlas (Mongoose)');
    } catch (err) {
      console.warn(
        'MongoDB Atlas connection failed; falling back to local persistent SQLite store:',
        err instanceof Error ? err.message : String(err)
      );
      ensureSqlite();
      activeBackend = 'sqlite';
    }
  } else {
    ensureSqlite();
    activeBackend = 'sqlite';
    console.log('FreshGuard database connected: local persistent SQLite store (configure MONGODB_URI for MongoDB Atlas)');
  }

  // Ensure standard food category taxonomy exists (lookup table only, zero mock products/stats)
  const existingCategories = await db.listCategories();
  if (existingCategories.length === 0) {
    for (const cat of DEFAULT_CATEGORIES) {
      await db.createCategory({ name: cat.name, description: cat.description, isDefault: true });
    }
  }

  // Ensure default website settings record exists
  await db.getSiteSettings();

  // If ADMIN_EMAIL and ADMIN_PASSWORD env vars are explicitly configured, ensure that admin exists
  if (env.adminEmail && env.adminPassword) {
    const existing = await db.findUserByEmail(env.adminEmail);
    if (!existing) {
      const hash = await bcrypt.hash(env.adminPassword, 12);
      await db.createUser({
        fullName: 'FreshGuard Administrator',
        email: env.adminEmail,
        mobile: '',
        password: hash,
        role: 'admin',
        isEmailVerified: true,
        isActive: true,
        address: '',
        profileImage: '',
      });
    } else if (existing.role !== 'admin') {
      await db.updateUser(existing._id, { role: 'admin', isActive: true, isEmailVerified: true });
    }
  }

  initialized = true;
  return activeBackend;
}

export function getDatabaseEngine(): 'mongodb' | 'sqlite' {
  return activeBackend;
}

export function stripPassword(user: UserDoc) {
  const { password: _password, ...safe } = user;
  return safe;
}

export const db = {
  // ---------------- USERS ----------------
  async countAdmins(): Promise<number> {
    if (activeBackend === 'mongodb') {
      return UserModel.countDocuments({ role: 'admin' });
    }
    return sqliteAll<UserDoc>('users').filter((u) => u.role === 'admin').length;
  },

  async findUserByEmail(email: string): Promise<UserDoc | null> {
    const normalized = email.trim().toLowerCase();
    if (activeBackend === 'mongodb') {
      const doc = await UserModel.findOne({ email: normalized });
      return doc ? normalizeDoc<UserDoc>(doc) : null;
    }
    return sqliteAll<UserDoc>('users').find((u) => u.email.toLowerCase() === normalized) || null;
  },

  async findUserById(id: string): Promise<UserDoc | null> {
    if (activeBackend === 'mongodb') {
      if (!mongoose.Types.ObjectId.isValid(id)) return null;
      const doc = await UserModel.findById(id);
      return doc ? normalizeDoc<UserDoc>(doc) : null;
    }
    return sqliteGet<UserDoc>('users', id);
  },

  async listUsers(role?: 'admin' | 'customer'): Promise<UserDoc[]> {
    if (activeBackend === 'mongodb') {
      const filter = role ? { role } : {};
      const docs = await UserModel.find(filter).sort({ createdAt: -1 });
      return docs.map((d) => normalizeDoc<UserDoc>(d));
    }
    const all = sqliteAll<UserDoc>('users');
    return role ? all.filter((u) => u.role === role) : all;
  },

  async createUser(input: Omit<UserDoc, '_id' | 'createdAt' | 'updatedAt'>): Promise<UserDoc> {
    if (activeBackend === 'mongodb') {
      const created = await UserModel.create({ ...input, email: input.email.toLowerCase() });
      return normalizeDoc<UserDoc>(created);
    }
    const now = nowIso();
    const doc: UserDoc = {
      ...input,
      _id: newId(),
      email: input.email.toLowerCase(),
      createdAt: now,
      updatedAt: now,
    };
    return sqliteInsert('users', doc);
  },

  async updateUser(id: string, patch: Partial<UserDoc>): Promise<UserDoc | null> {
    if (activeBackend === 'mongodb') {
      if (!mongoose.Types.ObjectId.isValid(id)) return null;
      const updated = await UserModel.findByIdAndUpdate(id, { $set: patch }, { new: true });
      return updated ? normalizeDoc<UserDoc>(updated) : null;
    }
    const existing = sqliteGet<UserDoc>('users', id);
    if (!existing) return null;
    const updated: UserDoc = { ...existing, ...patch, _id: existing._id, updatedAt: nowIso() };
    return sqliteInsert('users', updated);
  },

  // ---------------- CATEGORIES ----------------
  async listCategories(): Promise<CategoryDoc[]> {
    if (activeBackend === 'mongodb') {
      const docs = await FoodCategoryModel.find({}).sort({ name: 1 });
      return docs.map((d) => normalizeDoc<CategoryDoc>(d));
    }
    return sqliteAll<CategoryDoc>('foodCategories').sort((a, b) => a.name.localeCompare(b.name));
  },

  async createCategory(input: { name: string; description?: string; isDefault?: boolean }): Promise<CategoryDoc> {
    if (activeBackend === 'mongodb') {
      const created = await FoodCategoryModel.create({
        name: input.name.trim(),
        description: input.description || '',
        isDefault: Boolean(input.isDefault),
      });
      return normalizeDoc<CategoryDoc>(created);
    }
    const existing = sqliteAll<CategoryDoc>('foodCategories').find(
      (c) => c.name.toLowerCase() === input.name.trim().toLowerCase()
    );
    if (existing) throw new Error('Category already exists.');
    const now = nowIso();
    const doc: CategoryDoc = {
      _id: newId(),
      name: input.name.trim(),
      description: input.description || '',
      isDefault: Boolean(input.isDefault),
      createdAt: now,
      updatedAt: now,
    };
    return sqliteInsert('foodCategories', doc);
  },

  async updateCategory(id: string, patch: { name?: string; description?: string }): Promise<CategoryDoc | null> {
    if (activeBackend === 'mongodb') {
      if (!mongoose.Types.ObjectId.isValid(id)) return null;
      const updated = await FoodCategoryModel.findByIdAndUpdate(id, { $set: patch }, { new: true });
      return updated ? normalizeDoc<CategoryDoc>(updated) : null;
    }
    const existing = sqliteGet<CategoryDoc>('foodCategories', id);
    if (!existing) return null;
    const updated: CategoryDoc = {
      ...existing,
      ...(patch.name ? { name: patch.name.trim() } : {}),
      ...(patch.description !== undefined ? { description: patch.description } : {}),
      updatedAt: nowIso(),
    };
    return sqliteInsert('foodCategories', updated);
  },

  async deleteCategory(id: string): Promise<boolean> {
    if (activeBackend === 'mongodb') {
      if (!mongoose.Types.ObjectId.isValid(id)) return false;
      const res = await FoodCategoryModel.findByIdAndDelete(id);
      return Boolean(res);
    }
    return sqliteDelete('foodCategories', id);
  },

  // ---------------- ADMIN FOOD PRODUCTS CATALOG ----------------
  async listProducts(filters?: { category?: string; search?: string; activeOnly?: boolean }): Promise<ProductDoc[]> {
    let items: ProductDoc[];
    if (activeBackend === 'mongodb') {
      const q: Record<string, any> = {};
      if (filters?.activeOnly) q.isActive = true;
      if (filters?.category && filters.category !== 'All') q.category = filters.category;
      const docs = await FoodProductModel.find(q).sort({ createdAt: -1 });
      items = docs.map((d) => normalizeDoc<ProductDoc>(d));
    } else {
      items = sqliteAll<ProductDoc>('foodProducts');
      if (filters?.activeOnly) items = items.filter((p) => p.isActive);
      if (filters?.category && filters.category !== 'All') {
        items = items.filter((p) => p.category.toLowerCase() === filters.category!.toLowerCase());
      }
    }
    if (filters?.search?.trim()) {
      const needle = filters.search.trim().toLowerCase();
      items = items.filter(
        (p) =>
          p.productName.toLowerCase().includes(needle) ||
          p.category.toLowerCase().includes(needle) ||
          p.description.toLowerCase().includes(needle) ||
          p.brand.toLowerCase().includes(needle)
      );
    }
    return items;
  },

  async findProductById(id: string): Promise<ProductDoc | null> {
    if (activeBackend === 'mongodb') {
      if (!mongoose.Types.ObjectId.isValid(id)) return null;
      const doc = await FoodProductModel.findById(id);
      return doc ? normalizeDoc<ProductDoc>(doc) : null;
    }
    return sqliteGet<ProductDoc>('foodProducts', id);
  },

  async createProduct(input: Omit<ProductDoc, '_id' | 'createdAt' | 'updatedAt'>): Promise<ProductDoc> {
    if (activeBackend === 'mongodb') {
      const created = await FoodProductModel.create(input);
      return normalizeDoc<ProductDoc>(created);
    }
    const now = nowIso();
    const doc: ProductDoc = { ...input, _id: newId(), createdAt: now, updatedAt: now };
    return sqliteInsert('foodProducts', doc);
  },

  async updateProduct(id: string, patch: Partial<ProductDoc>): Promise<ProductDoc | null> {
    if (activeBackend === 'mongodb') {
      if (!mongoose.Types.ObjectId.isValid(id)) return null;
      const updated = await FoodProductModel.findByIdAndUpdate(id, { $set: patch }, { new: true });
      return updated ? normalizeDoc<ProductDoc>(updated) : null;
    }
    const existing = sqliteGet<ProductDoc>('foodProducts', id);
    if (!existing) return null;
    const updated: ProductDoc = { ...existing, ...patch, _id: existing._id, updatedAt: nowIso() };
    return sqliteInsert('foodProducts', updated);
  },

  async deleteProduct(id: string): Promise<boolean> {
    if (activeBackend === 'mongodb') {
      if (!mongoose.Types.ObjectId.isValid(id)) return false;
      const res = await FoodProductModel.findByIdAndDelete(id);
      return Boolean(res);
    }
    return sqliteDelete('foodProducts', id);
  },

  // ---------------- CUSTOMER INVENTORY ----------------
  async listInventory(userId?: string): Promise<InventoryDoc[]> {
    if (activeBackend === 'mongodb') {
      const filter = userId ? { userId } : {};
      const docs = await CustomerInventoryModel.find(filter).sort({ expiryDate: 1 });
      return docs.map((d) => normalizeDoc<InventoryDoc>(d));
    }
    const items = sqliteAll<InventoryDoc>('customerInventory');
    const filtered = userId ? items.filter((i) => i.userId === userId) : items;
    return filtered.sort((a, b) => a.expiryDate.localeCompare(b.expiryDate));
  },

  async findInventoryById(id: string): Promise<InventoryDoc | null> {
    if (activeBackend === 'mongodb') {
      if (!mongoose.Types.ObjectId.isValid(id)) return null;
      const doc = await CustomerInventoryModel.findById(id);
      return doc ? normalizeDoc<InventoryDoc>(doc) : null;
    }
    return sqliteGet<InventoryDoc>('customerInventory', id);
  },

  async createInventory(input: Omit<InventoryDoc, '_id' | 'createdAt' | 'updatedAt'>): Promise<InventoryDoc> {
    if (activeBackend === 'mongodb') {
      const created = await CustomerInventoryModel.create(input);
      return normalizeDoc<InventoryDoc>(created);
    }
    const now = nowIso();
    const doc: InventoryDoc = { ...input, _id: newId(), createdAt: now, updatedAt: now };
    return sqliteInsert('customerInventory', doc);
  },

  async updateInventory(id: string, patch: Partial<InventoryDoc>): Promise<InventoryDoc | null> {
    if (activeBackend === 'mongodb') {
      if (!mongoose.Types.ObjectId.isValid(id)) return null;
      const updated = await CustomerInventoryModel.findByIdAndUpdate(id, { $set: patch }, { new: true });
      return updated ? normalizeDoc<InventoryDoc>(updated) : null;
    }
    const existing = sqliteGet<InventoryDoc>('customerInventory', id);
    if (!existing) return null;
    const updated: InventoryDoc = { ...existing, ...patch, _id: existing._id, updatedAt: nowIso() };
    return sqliteInsert('customerInventory', updated);
  },

  async deleteInventory(id: string): Promise<boolean> {
    if (activeBackend === 'mongodb') {
      if (!mongoose.Types.ObjectId.isValid(id)) return false;
      const res = await CustomerInventoryModel.findByIdAndDelete(id);
      return Boolean(res);
    }
    return sqliteDelete('customerInventory', id);
  },

  // ---------------- NOTIFICATIONS ----------------
  async listNotifications(userId?: string): Promise<NotificationDoc[]> {
    if (activeBackend === 'mongodb') {
      const filter = userId ? { userId } : {};
      const docs = await NotificationModel.find(filter).sort({ createdAt: -1 }).limit(300);
      return docs.map((d) => normalizeDoc<NotificationDoc>(d));
    }
    const items = sqliteAll<NotificationDoc>('notifications');
    return userId ? items.filter((n) => n.userId === userId) : items;
  },

  async hasNotificationForStage(inventoryId: string, notificationType: string): Promise<boolean> {
    if (activeBackend === 'mongodb') {
      const count = await NotificationModel.countDocuments({ inventoryId, notificationType });
      return count > 0;
    }
    return sqliteAll<NotificationDoc>('notifications').some(
      (n) => n.inventoryId === inventoryId && n.notificationType === notificationType
    );
  },

  async createNotification(input: Omit<NotificationDoc, '_id' | 'createdAt' | 'updatedAt'>): Promise<NotificationDoc> {
    if (activeBackend === 'mongodb') {
      const created = await NotificationModel.create(input);
      return normalizeDoc<NotificationDoc>(created);
    }
    const now = nowIso();
    const doc: NotificationDoc = { ...input, _id: newId(), createdAt: now, updatedAt: now };
    return sqliteInsert('notifications', doc);
  },

  async markNotificationRead(id: string, userId: string): Promise<NotificationDoc | null> {
    if (activeBackend === 'mongodb') {
      if (!mongoose.Types.ObjectId.isValid(id)) return null;
      const updated = await NotificationModel.findOneAndUpdate(
        { _id: id, userId },
        { $set: { isRead: true } },
        { new: true }
      );
      return updated ? normalizeDoc<NotificationDoc>(updated) : null;
    }
    const existing = sqliteGet<NotificationDoc>('notifications', id);
    if (!existing || existing.userId !== userId) return null;
    const updated: NotificationDoc = { ...existing, isRead: true, updatedAt: nowIso() };
    return sqliteInsert('notifications', updated);
  },

  async markAllNotificationsRead(userId: string): Promise<void> {
    if (activeBackend === 'mongodb') {
      await NotificationModel.updateMany({ userId, isRead: false }, { $set: { isRead: true } });
      return;
    }
    const items = sqliteAll<NotificationDoc>('notifications').filter((n) => n.userId === userId && !n.isRead);
    for (const item of items) {
      sqliteInsert('notifications', { ...item, isRead: true, updatedAt: nowIso() });
    }
  },

  // ---------------- EMAIL LOGS ----------------
  async listEmailLogs(userId?: string): Promise<EmailLogDoc[]> {
    if (activeBackend === 'mongodb') {
      const filter = userId ? { userId } : {};
      const docs = await EmailLogModel.find(filter).sort({ createdAt: -1 }).limit(500);
      return docs.map((d) => normalizeDoc<EmailLogDoc>(d));
    }
    const items = sqliteAll<EmailLogDoc>('emailLogs');
    return userId ? items.filter((l) => l.userId === userId) : items;
  },

  async hasEmailLogForStage(inventoryId: string, reminderStage: string): Promise<boolean> {
    if (activeBackend === 'mongodb') {
      const count = await EmailLogModel.countDocuments({
        inventoryId,
        reminderStage,
        deliveryStatus: { $in: ['sent', 'queued_smtp_unconfigured'] },
      });
      return count > 0;
    }
    return sqliteAll<EmailLogDoc>('emailLogs').some(
      (l) =>
        l.inventoryId === inventoryId &&
        l.reminderStage === reminderStage &&
        (l.deliveryStatus === 'sent' || l.deliveryStatus === 'queued_smtp_unconfigured')
    );
  },

  async createEmailLog(input: Omit<EmailLogDoc, '_id' | 'createdAt' | 'updatedAt'>): Promise<EmailLogDoc> {
    if (activeBackend === 'mongodb') {
      const created = await EmailLogModel.create(input);
      return normalizeDoc<EmailLogDoc>(created);
    }
    const now = nowIso();
    const doc: EmailLogDoc = { ...input, _id: newId(), createdAt: now, updatedAt: now };
    return sqliteInsert('emailLogs', doc);
  },

  // ---------------- USER SETTINGS ----------------
  async getUserSettings(userId: string): Promise<UserSettingsDoc> {
    const defaults = {
      userId,
      emailRemindersEnabled: true,
      remind7Days: true,
      remind3Days: true,
      remind1Day: true,
      remindOnExpiryDay: true,
      remindAfterExpiry: true,
      reminderHourIST: 8,
      themePreference: 'light' as const,
    };
    if (activeBackend === 'mongodb') {
      let doc = await UserSettingsModel.findOne({ userId });
      if (!doc) doc = await UserSettingsModel.create(defaults);
      return normalizeDoc<UserSettingsDoc>(doc);
    }
    const existing = sqliteAll<UserSettingsDoc>('userSettings').find((s) => s.userId === userId);
    if (existing) return existing;
    const now = nowIso();
    return sqliteInsert('userSettings', { ...defaults, _id: newId(), createdAt: now, updatedAt: now });
  },

  async upsertUserSettings(
    userId: string,
    patch: Partial<Omit<UserSettingsDoc, '_id' | 'userId' | 'createdAt' | 'updatedAt'>>
  ): Promise<UserSettingsDoc> {
    const current = await this.getUserSettings(userId);
    if (activeBackend === 'mongodb') {
      const updated = await UserSettingsModel.findOneAndUpdate(
        { userId },
        { $set: { ...current, ...patch, userId } },
        { new: true, upsert: true }
      );
      return normalizeDoc<UserSettingsDoc>(updated);
    }
    const updated: UserSettingsDoc = { ...current, ...patch, userId, updatedAt: nowIso() };
    return sqliteInsert('userSettings', updated);
  },

  // ---------------- OTP VERIFICATIONS ----------------
  async saveOtp(input: Omit<OtpDoc, '_id' | 'createdAt'>): Promise<OtpDoc> {
    const normalizedEmail = input.email.toLowerCase();
    if (activeBackend === 'mongodb') {
      await OtpRecordModel.deleteMany({ email: normalizedEmail, purpose: input.purpose });
      const created = await OtpRecordModel.create({ ...input, email: normalizedEmail });
      return normalizeDoc<OtpDoc>(created);
    }
    const existing = sqliteAll<OtpDoc>('otpVerifications').filter(
      (o) => o.email === normalizedEmail && o.purpose === input.purpose
    );
    for (const o of existing) sqliteDelete('otpVerifications', o._id);
    const now = nowIso();
    const doc: OtpDoc = { ...input, _id: newId(), email: normalizedEmail, createdAt: now };
    return sqliteInsert('otpVerifications', { ...doc, updatedAt: now } as any);
  },

  async findOtp(email: string, purpose: 'register' | 'reset_password'): Promise<OtpDoc | null> {
    const normalizedEmail = email.toLowerCase();
    if (activeBackend === 'mongodb') {
      const doc = await OtpRecordModel.findOne({ email: normalizedEmail, purpose });
      return doc ? normalizeDoc<OtpDoc>(doc) : null;
    }
    return (
      sqliteAll<OtpDoc>('otpVerifications').find(
        (o) => o.email === normalizedEmail && o.purpose === purpose
      ) || null
    );
  },

  async updateOtpAttempts(id: string, attempts: number): Promise<void> {
    if (activeBackend === 'mongodb') {
      await OtpRecordModel.findByIdAndUpdate(id, { $set: { attempts } });
      return;
    }
    const existing = sqliteGet<any>('otpVerifications', id);
    if (existing) {
      sqliteInsert('otpVerifications', { ...existing, attempts, updatedAt: nowIso() });
    }
  },

  async deleteOtp(id: string): Promise<void> {
    if (activeBackend === 'mongodb') {
      await OtpRecordModel.findByIdAndDelete(id);
      return;
    }
    sqliteDelete('otpVerifications', id);
  },

  // ---------------- CONTACT MESSAGES ----------------
  async createContactMessage(input: Omit<ContactDoc, '_id' | 'createdAt' | 'status'>): Promise<ContactDoc> {
    if (activeBackend === 'mongodb') {
      const created = await ContactMessageModel.create({ ...input, status: 'new' });
      return normalizeDoc<ContactDoc>(created);
    }
    const now = nowIso();
    const doc: ContactDoc = { ...input, _id: newId(), status: 'new', createdAt: now };
    return sqliteInsert('contactMessages', { ...doc, updatedAt: now } as any);
  },

  async listContactMessages(): Promise<ContactDoc[]> {
    if (activeBackend === 'mongodb') {
      const docs = await ContactMessageModel.find({}).sort({ createdAt: -1 });
      return docs.map((d) => normalizeDoc<ContactDoc>(d));
    }
    return sqliteAll<ContactDoc>('contactMessages');
  },

  // ---------------- WEBSITE SETTINGS ----------------
  async getSiteSettings(): Promise<SiteSettingsDoc> {
    const defaults = {
      key: 'default',
      siteName: 'FreshGuard',
      tagline: 'Save Food, Save Money, Save Our Planet!',
      contactEmail: '',
      contactPhone: '',
      supportAddress: '',
      reminderCronHourIST: 8,
      enableAutoReminders: true,
      footerNote: 'Save Food, Save Money, Save Our Planet!',
    };
    if (activeBackend === 'mongodb') {
      let doc = await SiteSettingsModel.findOne({ key: 'default' });
      if (!doc) doc = await SiteSettingsModel.create(defaults);
      return normalizeDoc<SiteSettingsDoc>(doc);
    }
    const existing = sqliteAll<SiteSettingsDoc>('siteSettings').find((s) => s.key === 'default');
    if (existing) return existing;
    const now = nowIso();
    return sqliteInsert('siteSettings', { ...defaults, _id: 'default', createdAt: now, updatedAt: now } as any);
  },

  async updateSiteSettings(patch: Partial<SiteSettingsDoc>): Promise<SiteSettingsDoc> {
    const current = await this.getSiteSettings();
    if (activeBackend === 'mongodb') {
      const updated = await SiteSettingsModel.findOneAndUpdate(
        { key: 'default' },
        { $set: { ...current, ...patch, key: 'default' } },
        { new: true, upsert: true }
      );
      return normalizeDoc<SiteSettingsDoc>(updated);
    }
    const now = nowIso();
    return sqliteInsert('siteSettings', {
      ...current,
      ...patch,
      _id: 'default',
      key: 'default',
      createdAt: (current as any).createdAt || now,
      updatedAt: now,
    } as any);
  },
};
