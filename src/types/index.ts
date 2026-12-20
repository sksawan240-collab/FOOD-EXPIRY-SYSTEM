export type UserRole = 'admin' | 'customer';

export type ExpiryStatus =
  | 'fresh'
  | 'expiring_7'
  | 'expiring_3'
  | 'expiring_1'
  | 'expiring_today'
  | 'expired'
  | 'consumed';

export interface UserProfile {
  _id: string;
  fullName: string;
  email: string;
  mobile: string;
  role: UserRole;
  isEmailVerified: boolean;
  isActive: boolean;
  address: string;
  profileImage: string;
  createdAt: string;
  updatedAt?: string;
}

export interface UserSettings {
  _id?: string;
  userId?: string;
  emailRemindersEnabled: boolean;
  remind7Days: boolean;
  remind3Days: boolean;
  remind1Day: boolean;
  remindOnExpiryDay: boolean;
  remindAfterExpiry: boolean;
  reminderHourIST: number;
  themePreference: 'light' | 'dark' | 'system';
}

export interface FoodCategory {
  _id: string;
  name: string;
  description: string;
  isDefault: boolean;
  productCount?: number;
}

export interface FoodProduct {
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
  daysRemaining?: number | null;
  expiryStatus?: ExpiryStatus;
  countdownLabel?: string;
}

export interface InventoryItem {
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
  daysRemaining: number;
  expiryStatus: ExpiryStatus;
  countdownLabel: string;
}

export interface NotificationItem {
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
}

export interface EmailLogItem {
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
}

export interface SiteSettings {
  _id?: string;
  siteName: string;
  tagline: string;
  contactEmail: string;
  contactPhone: string;
  supportAddress: string;
  reminderCronHourIST: number;
  enableAutoReminders: boolean;
  footerNote: string;
}

export interface CustomerSummary extends UserProfile {
  inventoryCount: number;
  notificationCount: number;
}
