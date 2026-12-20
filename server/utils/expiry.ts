export type ExpiryStatus =
  | 'fresh'
  | 'expiring_7'
  | 'expiring_3'
  | 'expiring_1'
  | 'expiring_today'
  | 'expired'
  | 'consumed';

export type ReminderStage =
  | '7_days'
  | '3_days'
  | '1_day'
  | 'expiry_day'
  | 'expired';

export const DEFAULT_TIMEZONE = 'Asia/Kolkata';

/**
 * Returns YYYY-MM-DD for a Date inside the specified IANA timezone (default Asia/Kolkata).
 */
export function getDateKeyInTimezone(
  date: Date = new Date(),
  timeZone: string = DEFAULT_TIMEZONE
): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);

  const year = parts.find((p) => p.type === 'year')?.value ?? '1970';
  const month = parts.find((p) => p.type === 'month')?.value ?? '01';
  const day = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${year}-${month}-${day}`;
}

/**
 * Parses a YYYY-MM-DD or ISO date string into UTC midnight milliseconds for deterministic day diffing.
 */
export function toDayNumber(dateInput: string | Date, timeZone: string = DEFAULT_TIMEZONE): number {
  const key =
    typeof dateInput === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateInput.trim())
      ? dateInput.trim()
      : getDateKeyInTimezone(new Date(dateInput), timeZone);
  const [y, m, d] = key.split('-').map(Number);
  return Math.floor(Date.UTC(y, m - 1, d) / 86_400_000);
}

/**
 * Returns integer days remaining from `now` until `expiryDate` in Asia/Kolkata calendar days.
 * Positive = future days left, 0 = expires today, negative = days past expiry.
 */
export function getDaysRemaining(
  expiryDate: string | Date,
  now: Date = new Date(),
  timeZone: string = DEFAULT_TIMEZONE
): number {
  const todayNum = toDayNumber(now, timeZone);
  const expiryNum = toDayNumber(expiryDate, timeZone);
  return expiryNum - todayNum;
}

export function classifyExpiryStatus(
  expiryDate: string | Date | null | undefined,
  inventoryStatus?: string,
  now: Date = new Date(),
  timeZone: string = DEFAULT_TIMEZONE
): ExpiryStatus {
  if (inventoryStatus === 'consumed') return 'consumed';
  if (!expiryDate) return 'fresh';

  const days = getDaysRemaining(expiryDate, now, timeZone);
  if (days < 0) return 'expired';
  if (days === 0) return 'expiring_today';
  if (days === 1) return 'expiring_1';
  if (days <= 3) return 'expiring_3';
  if (days <= 7) return 'expiring_7';
  return 'fresh';
}

export function getCountdownLabel(
  expiryDate: string | Date | null | undefined,
  inventoryStatus?: string,
  now: Date = new Date(),
  timeZone: string = DEFAULT_TIMEZONE
): string {
  if (inventoryStatus === 'consumed') return 'Consumed';
  if (!expiryDate) return 'No expiry date';

  const days = getDaysRemaining(expiryDate, now, timeZone);
  if (days < -1) return `Expired ${Math.abs(days)} days ago`;
  if (days === -1) return 'Expired yesterday';
  if (days === 0) return 'Expires today';
  if (days === 1) return '1 day left';
  return `${days} days left`;
}

/**
 * Maps remaining days to the scheduled reminder stage, honoring user notification preferences.
 */
export function matchReminderStage(
  daysRemaining: number,
  prefs?: {
    remind7Days?: boolean;
    remind3Days?: boolean;
    remind1Day?: boolean;
    remindOnExpiryDay?: boolean;
    remindAfterExpiry?: boolean;
  }
): ReminderStage | null {
  const p = {
    remind7Days: prefs?.remind7Days ?? true,
    remind3Days: prefs?.remind3Days ?? true,
    remind1Day: prefs?.remind1Day ?? true,
    remindOnExpiryDay: prefs?.remindOnExpiryDay ?? true,
    remindAfterExpiry: prefs?.remindAfterExpiry ?? true,
  };

  if (daysRemaining === 7 && p.remind7Days) return '7_days';
  if (daysRemaining === 3 && p.remind3Days) return '3_days';
  if (daysRemaining === 1 && p.remind1Day) return '1_day';
  if (daysRemaining === 0 && p.remindOnExpiryDay) return 'expiry_day';
  if (daysRemaining < 0 && p.remindAfterExpiry) return 'expired';
  return null;
}

export function formatReadableDate(
  dateInput: string | Date | null | undefined,
  timeZone: string = DEFAULT_TIMEZONE
): string {
  if (!dateInput) return 'Not set';
  const date =
    typeof dateInput === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateInput.trim())
      ? new Date(`${dateInput.trim()}T12:00:00Z`)
      : new Date(dateInput);
  if (Number.isNaN(date.getTime())) return 'Invalid date';
  return new Intl.DateTimeFormat('en-IN', {
    timeZone,
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function evaluatePasswordStrength(password: string): {
  score: number;
  label: string;
} {
  let score = 0;
  if (password.length >= 8) score += 1;
  if (/[A-Z]/.test(password)) score += 1;
  if (/[0-9]/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password)) score += 1;
  const labels = ['Too weak', 'Weak', 'Fair', 'Strong', 'Very strong'];
  return { score, label: labels[score] ?? 'Weak' };
}

export function isValidImageUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return true;
  if (trimmed.startsWith('/uploads/') || trimmed.startsWith('/src/assets/')) {
    return !trimmed.includes('..');
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function neutralizeCsvCell(value: unknown): string {
  const str = String(value ?? '');
  const trimmed = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${trimmed.replace(/"/g, '""')}"`;
}
