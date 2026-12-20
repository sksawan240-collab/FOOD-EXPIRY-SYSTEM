import nodemailer, { type Transporter } from 'nodemailer';
import { env, isSmtpConfigured } from '../config/env';
import { db } from '../db/store';

let cachedTransporter: Transporter | null = null;

function getTransporter(): Transporter | null {
  if (!isSmtpConfigured()) return null;
  if (cachedTransporter) return cachedTransporter;

  cachedTransporter = nodemailer.createTransport({
    host: env.smtpHost,
    port: env.smtpPort,
    secure: env.smtpPort === 465,
    auth: {
      user: env.smtpUser,
      pass: env.smtpPass,
    },
  });
  return cachedTransporter;
}

export interface SendMailResult {
  deliveryStatus: 'sent' | 'failed' | 'queued_smtp_unconfigured';
  errorMessage: string;
}

export async function sendEmailWithLog(params: {
  userId: string;
  inventoryId?: string | null;
  recipientEmail: string;
  subject: string;
  html: string;
  reminderStage: string;
}): Promise<SendMailResult> {
  const sentAt = new Date().toISOString();
  const transporter = getTransporter();

  let deliveryStatus: SendMailResult['deliveryStatus'] = 'queued_smtp_unconfigured';
  let errorMessage = '';

  if (transporter) {
    try {
      await transporter.sendMail({
        from: env.smtpFrom || env.smtpUser,
        to: params.recipientEmail,
        subject: params.subject,
        html: params.html,
      });
      deliveryStatus = 'sent';
    } catch (err) {
      deliveryStatus = 'failed';
      errorMessage = err instanceof Error ? err.message : 'SMTP delivery failed';
    }
  } else {
    errorMessage = 'SMTP not configured (set SMTP_HOST, SMTP_USER, SMTP_PASS to deliver emails).';
  }

  await db.createEmailLog({
    userId: params.userId,
    inventoryId: params.inventoryId ?? null,
    recipientEmail: params.recipientEmail,
    subject: params.subject,
    reminderStage: params.reminderStage,
    deliveryStatus,
    sentAt,
    errorMessage,
  });

  return { deliveryStatus, errorMessage };
}
