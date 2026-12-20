import { ExpiryStatus } from '../types';

export function formatReadableDate(dateInput?: string | null): string {
  if (!dateInput) return 'Not set';
  const date = /^\d{4}-\d{2}-\d{2}$/.test(dateInput.trim())
    ? new Date(`${dateInput.trim()}T12:00:00Z`)
    : new Date(dateInput);
  if (Number.isNaN(date.getTime())) return 'Invalid date';
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function formatDateTimeIST(dateInput?: string | null): string {
  if (!dateInput) return '—';
  const date = new Date(dateInput);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function getTodayDateInputIST(): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const y = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const m = parts.find((p) => p.type === 'month')?.value ?? '01';
  const d = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${y}-${m}-${d}`;
}

export function evaluatePasswordStrength(password: string): {
  score: number;
  label: string;
  colorClass: string;
} {
  let score = 0;
  if (password.length >= 8) score += 1;
  if (/[A-Z]/.test(password)) score += 1;
  if (/[0-9]/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password)) score += 1;
  if (score <= 1) return { score, label: 'Weak', colorClass: 'bg-red-500' };
  if (score === 2) return { score, label: 'Fair', colorClass: 'bg-amber-500' };
  if (score === 3) return { score, label: 'Strong', colorClass: 'bg-emerald-500' };
  return { score, label: 'Very strong', colorClass: 'bg-[#2E8B57]' };
}

export function getExpiryMeta(status?: ExpiryStatus): {
  label: string;
  textClass: string;
  dotColor: string;
} {
  switch (status) {
    case 'consumed':
      return {
        label: 'Consumed',
        textClass: 'text-[#2E8B57] dark:text-[#98FB98]',
        dotColor: '#2E8B57',
      };
    case 'expired':
      return {
        label: 'Expired',
        textClass: 'text-[#B91C1C] dark:text-[#FCA5A5]',
        dotColor: '#B91C1C',
      };
    case 'expiring_today':
      return {
        label: 'Expires Today',
        textClass: 'text-[#DC2626] dark:text-[#FCA5A5]',
        dotColor: '#DC2626',
      };
    case 'expiring_1':
      return {
        label: 'Expires Tomorrow',
        textClass: 'text-[#C05621] dark:text-[#FFA94D]',
        dotColor: '#EA580C',
      };
    case 'expiring_3':
      return {
        label: 'Urgent',
        textClass: 'text-[#B45309] dark:text-[#FFD166]',
        dotColor: '#D97706',
      };
    case 'expiring_7':
      return {
        label: 'Expiring Soon',
        textClass: 'text-[#92600A] dark:text-[#FFD166]',
        dotColor: '#EAB308',
      };
    case 'fresh':
    default:
      return {
        label: 'Fresh',
        textClass: 'text-[#228B22] dark:text-[#98FB98]',
        dotColor: '#228B22',
      };
  }
}

export async function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read selected file.'));
    reader.readAsDataURL(file);
  });
}
