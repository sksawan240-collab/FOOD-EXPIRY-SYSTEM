import { z } from 'zod';
import { isValidImageUrl } from './expiry';

export const safeImageUrlSchema = z
  .string()
  .max(500)
  .optional()
  .default('')
  .refine((val) => isValidImageUrl(val), {
    message: 'Image URL must be an http/https URL or uploaded asset path.',
  });

export const dateStringSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD date format.');

export const optionalDateStringSchema = z
  .union([z.literal(''), dateStringSchema, z.null()])
  .optional()
  .transform((val) => (val && val.length > 0 ? val : null));

export const registerSchema = z.object({
  fullName: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(160).transform((e) => e.toLowerCase()),
  mobile: z.string().trim().min(7).max(20),
  password: z.string().min(8).max(128),
  address: z.string().trim().max(300).optional().default(''),
  profileImage: safeImageUrlSchema,
});

export const loginSchema = z.object({
  email: z.string().trim().email().transform((e) => e.toLowerCase()),
  password: z.string().min(1).max(128),
  rememberMe: z.boolean().optional().default(false),
});

export const adminSetupSchema = z.object({
  fullName: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(160).transform((e) => e.toLowerCase()),
  mobile: z.string().trim().min(7).max(20).optional().default('0000000000'),
  password: z.string().min(8).max(128),
  confirmPassword: z.string().min(8).max(128),
}).refine((d) => d.password === d.confirmPassword, {
  message: 'Passwords do not match.',
  path: ['confirmPassword'],
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email().transform((e) => e.toLowerCase()),
});

export const resetPasswordSchema = z.object({
  email: z.string().trim().email().transform((e) => e.toLowerCase()),
  otp: z.string().trim().regex(/^\d{6}$/, 'Enter the 6-digit code.'),
  newPassword: z.string().min(8).max(128),
});

export const productSchema = z.object({
  productName: z.string().trim().min(2).max(140),
  image: safeImageUrlSchema,
  category: z.string().trim().min(2).max(80),
  description: z.string().trim().min(4).max(1200),
  manufacturingDate: optionalDateStringSchema,
  purchaseDate: optionalDateStringSchema,
  expiryDate: optionalDateStringSchema,
  storageInstructions: z.string().trim().min(2).max(600),
  quantity: z.coerce.number().finite().min(0).max(100000).default(1),
  unit: z.string().trim().min(1).max(30).default('pcs'),
  brand: z.string().trim().max(100).optional().default(''),
  isActive: z.boolean().optional().default(true),
});

export const categorySchema = z.object({
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().max(300).optional().default(''),
});

export const inventoryCreateSchema = z.object({
  productId: z.string().trim().max(100).nullable().optional().default(null),
  productName: z.string().trim().min(2).max(140),
  image: safeImageUrlSchema,
  category: z.string().trim().min(2).max(80),
  quantity: z.coerce.number().finite().positive().max(100000),
  unit: z.string().trim().min(1).max(30).default('pcs'),
  purchaseDate: optionalDateStringSchema,
  expiryDate: dateStringSchema,
  storageInstructions: z.string().trim().max(600).optional().default(''),
  notes: z.string().trim().max(500).optional().default(''),
});

export const inventoryUpdateSchema = z.object({
  productName: z.string().trim().min(2).max(140).optional(),
  image: safeImageUrlSchema.optional(),
  category: z.string().trim().min(2).max(80).optional(),
  quantity: z.coerce.number().finite().positive().max(100000).optional(),
  unit: z.string().trim().min(1).max(30).optional(),
  purchaseDate: optionalDateStringSchema,
  expiryDate: dateStringSchema.optional(),
  storageInstructions: z.string().trim().max(600).optional(),
  notes: z.string().trim().max(500).optional(),
  inventoryStatus: z.enum(['active', 'consumed', 'discarded']).optional(),
});

export const profileUpdateSchema = z.object({
  fullName: z.string().trim().min(2).max(100),
  mobile: z.string().trim().min(7).max(20),
  address: z.string().trim().max(300).optional().default(''),
  profileImage: safeImageUrlSchema,
});

export const notificationSettingsSchema = z.object({
  emailRemindersEnabled: z.boolean(),
  remind7Days: z.boolean(),
  remind3Days: z.boolean(),
  remind1Day: z.boolean(),
  remindOnExpiryDay: z.boolean(),
  remindAfterExpiry: z.boolean(),
  reminderHourIST: z.coerce.number().int().min(0).max(23).default(8),
  themePreference: z.enum(['light', 'dark', 'system']).optional().default('light'),
});

export const contactMessageSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(160),
  subject: z.string().trim().min(3).max(160),
  message: z.string().trim().min(10).max(2000),
});

export const siteSettingsSchema = z.object({
  siteName: z.string().trim().min(2).max(100),
  tagline: z.string().trim().min(4).max(200),
  contactEmail: z.string().trim().email().max(160),
  contactPhone: z.string().trim().max(30).optional().default(''),
  supportAddress: z.string().trim().max(260).optional().default(''),
  reminderCronHourIST: z.coerce.number().int().min(0).max(23).default(8),
  enableAutoReminders: z.boolean().default(true),
  footerNote: z.string().trim().max(300).optional().default('Save Food, Save Money, Save Our Planet!'),
});

export function getSafeErrorMessage(err: unknown, fallback = 'An unexpected error occurred.'): string {
  if (err instanceof z.ZodError) {
    return err.issues[0]?.message || 'Validation failed.';
  }
  if (err instanceof Error && err.message) {
    return err.message;
  }
  return fallback;
}