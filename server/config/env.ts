import crypto from 'crypto';
import dotenv from 'dotenv';

dotenv.config();

// Never persist generated fallback JWT secrets to disk; rotate in memory if env unset.
const ephemAccessSecret = crypto.randomBytes(32).toString('hex');
const ephemRefreshSecret = crypto.randomBytes(32).toString('hex');

export const env = {
  port: Number(process.env.PORT || 3000),
  nodeEnv: process.env.NODE_ENV || 'development',
  appUrl: (process.env.APP_URL || '').replace(/\/+$/, ''),
  mongodbUri: (process.env.MONGODB_URI || '').trim(),
  jwtAccessSecret: (process.env.JWT_SECRET || '').trim() || ephemAccessSecret,
  jwtRefreshSecret: (process.env.JWT_REFRESH_SECRET || '').trim() || ephemRefreshSecret,
  smtpHost: (process.env.SMTP_HOST || '').trim(),
  smtpPort: Number(process.env.SMTP_PORT || 587),
  smtpUser: (process.env.SMTP_USER || '').trim(),
  smtpPass: (process.env.SMTP_PASS || '').trim(),
  smtpFrom: (process.env.SMTP_FROM || process.env.SMTP_USER || '').trim(),
  adminEmail: (process.env.ADMIN_EMAIL || '').trim().toLowerCase(),
  adminPassword: process.env.ADMIN_PASSWORD || '',
  allowedOrigins: (process.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
  timezone: 'Asia/Kolkata',
};

export function isSmtpConfigured(): boolean {
  return Boolean(env.smtpHost && env.smtpUser && env.smtpPass);
}

export function isMongoConfigured(): boolean {
  return Boolean(env.mongodbUri);
}
