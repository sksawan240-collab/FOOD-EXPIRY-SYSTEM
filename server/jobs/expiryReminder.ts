import cron from 'node-cron';
import { env } from '../config/env';
import { db } from '../db/store';
import {
  DEFAULT_TIMEZONE,
  getDaysRemaining,
  matchReminderStage,
  ReminderStage,
} from '../utils/expiry';
import { buildExpiryReminderEmail } from '../templates/emailTemplates';
import { sendEmailWithLog } from '../services/emailService';

function buildInAppMessage(stage: ReminderStage, productName: string, daysRemaining: number): string {
  switch (stage) {
    case '7_days':
      return `${productName} will expire in 7 days. Plan to consume it soon!`;
    case '3_days':
      return `${productName} expires in 3 days. Prioritize using it this week.`;
    case '1_day':
      return `${productName} expires tomorrow. Don't forget to use it!`;
    case 'expiry_day':
      return `${productName} expires today! Take action now.`;
    case 'expired':
      return `${productName} expired ${Math.abs(daysRemaining)} day(s) ago. Please remove it from your active inventory.`;
  }
}

export interface ReminderRunSummary {
  checkedItems: number;
  triggeredNotifications: number;
  sentEmails: number;
  queuedWithoutSmtp: number;
  failedEmails: number;
  skippedDuplicates: number;
  ranAt: string;
}

let activeTask: ReturnType<typeof cron.schedule> | null = null;

export async function runExpiryReminderSweep(options?: {
  onlyUserId?: string;
}): Promise<ReminderRunSummary> {
  const now = new Date();
  const items = await db.listInventory(options?.onlyUserId);
  const summary: ReminderRunSummary = {
    checkedItems: 0,
    triggeredNotifications: 0,
    sentEmails: 0,
    queuedWithoutSmtp: 0,
    failedEmails: 0,
    skippedDuplicates: 0,
    ranAt: now.toISOString(),
  };

  for (const item of items) {
    if (item.inventoryStatus !== 'active') continue;
    summary.checkedItems += 1;

    const owner = await db.findUserById(item.userId);
    if (!owner || !owner.isActive) continue;

    const prefs = await db.getUserSettings(owner._id);
    if (!prefs.emailRemindersEnabled) continue;

    const daysRemaining = getDaysRemaining(item.expiryDate, now, DEFAULT_TIMEZONE);
    const stage = matchReminderStage(daysRemaining, prefs);
    if (!stage) continue;

    // Prevent duplicate reminders for the same inventory item & reminder stage
    const alreadyNotified = await db.hasNotificationForStage(item._id, stage);
    const alreadyLogged = await db.hasEmailLogForStage(item._id, stage);
    if (alreadyNotified || alreadyLogged) {
      summary.skippedDuplicates += 1;
      continue;
    }

    const dashboardBase = env.appUrl || `http://localhost:${env.port}`;
    const emailPayload = buildExpiryReminderEmail({
      customerName: owner.fullName,
      productName: item.productName,
      category: item.category,
      expiryDate: item.expiryDate,
      daysRemaining,
      quantity: item.quantity,
      unit: item.unit,
      stage,
      dashboardUrl: `${dashboardBase}/dashboard/inventory`,
    });

    const mailResult = await sendEmailWithLog({
      userId: owner._id,
      inventoryId: item._id,
      recipientEmail: owner.email,
      subject: emailPayload.subject,
      html: emailPayload.html,
      reminderStage: stage,
    });

    if (mailResult.deliveryStatus === 'sent') summary.sentEmails += 1;
    else if (mailResult.deliveryStatus === 'queued_smtp_unconfigured') summary.queuedWithoutSmtp += 1;
    else summary.failedEmails += 1;

    await db.createNotification({
      userId: owner._id,
      inventoryId: item._id,
      productName: item.productName,
      notificationType: stage,
      message: buildInAppMessage(stage, item.productName, daysRemaining),
      emailStatus: mailResult.deliveryStatus,
      isRead: false,
      sentAt: now.toISOString(),
    });
    summary.triggeredNotifications += 1;
  }

  return summary;
}

export async function startExpiryReminderScheduler(): Promise<void> {
  if (activeTask) {
    activeTask.stop();
    activeTask = null;
  }

  const settings = await db.getSiteSettings();
  if (!settings.enableAutoReminders) return;

  const hour = Math.max(0, Math.min(23, Number(settings.reminderCronHourIST ?? 8)));
  const expr = `0 ${hour} * * *`;

  activeTask = cron.schedule(
    expr,
    () => {
      runExpiryReminderSweep().catch((err) => {
        console.error('Expiry reminder sweep failed:', err);
      });
    },
    { timezone: DEFAULT_TIMEZONE }
  );
  console.log(`FreshGuard reminder scheduler active (${expr} ${DEFAULT_TIMEZONE})`);
}
