import mongoose, { Schema } from 'mongoose';

const userSchema = new Schema(
  {
    fullName: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    mobile: { type: String, default: '', trim: true },
    password: { type: String, required: true },
    role: { type: String, enum: ['admin', 'customer'], default: 'customer', index: true },
    isEmailVerified: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
    address: { type: String, default: '' },
    profileImage: { type: String, default: '' },
  },
  { timestamps: true, collection: 'users' }
);

const foodCategorySchema = new Schema(
  {
    name: { type: String, required: true, unique: true, trim: true },
    description: { type: String, default: '' },
    isDefault: { type: Boolean, default: false },
  },
  { timestamps: true, collection: 'foodCategories' }
);

const foodProductSchema = new Schema(
  {
    productName: { type: String, required: true, trim: true, index: true },
    image: { type: String, default: '' },
    category: { type: String, required: true, trim: true, index: true },
    description: { type: String, required: true },
    manufacturingDate: { type: String, default: null },
    purchaseDate: { type: String, default: null },
    expiryDate: { type: String, default: null, index: true },
    storageInstructions: { type: String, required: true },
    quantity: { type: Number, default: 1 },
    unit: { type: String, default: 'pcs' },
    brand: { type: String, default: '' },
    isActive: { type: Boolean, default: true, index: true },
    createdBy: { type: String, required: true },
  },
  { timestamps: true, collection: 'foodProducts' }
);
foodProductSchema.index({ productName: 'text', category: 'text', description: 'text' });

const customerInventorySchema = new Schema(
  {
    userId: { type: String, required: true, index: true },
    productId: { type: String, default: null, index: true },
    productName: { type: String, required: true, trim: true },
    image: { type: String, default: '' },
    category: { type: String, required: true, trim: true, index: true },
    quantity: { type: Number, required: true },
    unit: { type: String, default: 'pcs' },
    purchaseDate: { type: String, default: null },
    expiryDate: { type: String, required: true, index: true },
    storageInstructions: { type: String, default: '' },
    notes: { type: String, default: '' },
    inventoryStatus: { type: String, enum: ['active', 'consumed', 'discarded'], default: 'active', index: true },
    consumedAt: { type: String, default: null },
  },
  { timestamps: true, collection: 'customerInventory' }
);
customerInventorySchema.index({ userId: 1, expiryDate: 1 });

const notificationSchema = new Schema(
  {
    userId: { type: String, required: true, index: true },
    inventoryId: { type: String, default: null, index: true },
    productName: { type: String, required: true },
    notificationType: {
      type: String,
      enum: ['fresh', '7_days', '3_days', '1_day', 'expiry_day', 'expired', 'welcome', 'system'],
      required: true,
    },
    message: { type: String, required: true },
    emailStatus: { type: String, default: 'pending' },
    isRead: { type: Boolean, default: false, index: true },
    sentAt: { type: String, default: null },
  },
  { timestamps: true, collection: 'notifications' }
);
notificationSchema.index({ inventoryId: 1, notificationType: 1 });

const emailLogSchema = new Schema(
  {
    userId: { type: String, required: true, index: true },
    inventoryId: { type: String, default: null, index: true },
    recipientEmail: { type: String, required: true, index: true },
    subject: { type: String, required: true },
    reminderStage: { type: String, required: true, index: true },
    deliveryStatus: {
      type: String,
      enum: ['sent', 'failed', 'queued_smtp_unconfigured'],
      required: true,
    },
    sentAt: { type: String, required: true },
    errorMessage: { type: String, default: '' },
  },
  { timestamps: true, collection: 'emailLogs' }
);
emailLogSchema.index({ inventoryId: 1, reminderStage: 1 });

const userSettingsSchema = new Schema(
  {
    userId: { type: String, required: true, unique: true, index: true },
    emailRemindersEnabled: { type: Boolean, default: true },
    remind7Days: { type: Boolean, default: true },
    remind3Days: { type: Boolean, default: true },
    remind1Day: { type: Boolean, default: true },
    remindOnExpiryDay: { type: Boolean, default: true },
    remindAfterExpiry: { type: Boolean, default: true },
    reminderHourIST: { type: Number, default: 8 },
    themePreference: { type: String, enum: ['light', 'dark', 'system'], default: 'light' },
  },
  { timestamps: true, collection: 'userSettings' }
);

const otpRecordSchema = new Schema(
  {
    email: { type: String, required: true, lowercase: true, index: true },
    purpose: { type: String, enum: ['register', 'reset_password'], required: true },
    otpHash: { type: String, required: true },
    payloadJson: { type: String, default: '{}' },
    expiresAt: { type: Number, required: true },
    attempts: { type: Number, default: 0 },
  },
  { timestamps: true, collection: 'otpVerifications' }
);

const contactMessageSchema = new Schema(
  {
    name: { type: String, required: true },
    email: { type: String, required: true },
    subject: { type: String, required: true },
    message: { type: String, required: true },
    status: { type: String, enum: ['new', 'reviewed'], default: 'new' },
  },
  { timestamps: true, collection: 'contactMessages' }
);

const siteSettingsSchema = new Schema(
  {
    key: { type: String, required: true, unique: true },
    siteName: { type: String, default: 'FreshGuard' },
    tagline: { type: String, default: 'Save Food, Save Money, Save Our Planet!' },
    contactEmail: { type: String, default: '' },
    contactPhone: { type: String, default: '' },
    supportAddress: { type: String, default: '' },
    reminderCronHourIST: { type: Number, default: 8 },
    enableAutoReminders: { type: Boolean, default: true },
    footerNote: { type: String, default: 'Save Food, Save Money, Save Our Planet!' },
  },
  { timestamps: true, collection: 'siteSettings' }
);

export const UserModel = mongoose.models.User || mongoose.model('User', userSchema);
export const FoodCategoryModel = mongoose.models.FoodCategory || mongoose.model('FoodCategory', foodCategorySchema);
export const FoodProductModel = mongoose.models.FoodProduct || mongoose.model('FoodProduct', foodProductSchema);
export const CustomerInventoryModel =
  mongoose.models.CustomerInventory || mongoose.model('CustomerInventory', customerInventorySchema);
export const NotificationModel = mongoose.models.Notification || mongoose.model('Notification', notificationSchema);
export const EmailLogModel = mongoose.models.EmailLog || mongoose.model('EmailLog', emailLogSchema);
export const UserSettingsModel = mongoose.models.UserSettings || mongoose.model('UserSettings', userSettingsSchema);
export const OtpRecordModel = mongoose.models.OtpRecord || mongoose.model('OtpRecord', otpRecordSchema);
export const ContactMessageModel =
  mongoose.models.ContactMessage || mongoose.model('ContactMessage', contactMessageSchema);
export const SiteSettingsModel = mongoose.models.SiteSettings || mongoose.model('SiteSettings', siteSettingsSchema);
