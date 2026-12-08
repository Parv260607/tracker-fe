import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc';
import timezone from 'dayjs/plugin/timezone';
import type { Occasion } from './types';

dayjs.extend(utc);
dayjs.extend(timezone);
export { dayjs };

const CURRENCY_LOCALE: Record<string, string> = { INR: 'en-IN' };

/** Format integer paise as a currency string. Display only - all arithmetic happens on the server. */
export function money(paise: number | null | undefined, currency = 'INR', opts: { compact?: boolean; decimals?: boolean } = {}): string {
  const v = (paise ?? 0) / 100;
  const whole = Number.isInteger(v) && !opts.decimals;
  return new Intl.NumberFormat(CURRENCY_LOCALE[currency] ?? 'en-US', {
    style: 'currency',
    currency,
    notation: opts.compact ? 'compact' : 'standard',
    minimumFractionDigits: whole || opts.compact ? 0 : 2,
    maximumFractionDigits: opts.compact ? 1 : 2,
  }).format(v);
}

/** Rupee text input -> integer paise using string parsing (no float multiplication). Returns null if invalid. */
export function toPaise(input: string | number | null | undefined): number | null {
  if (input === null || input === undefined || input === '') return null;
  const s = String(input).trim();
  if (!/^\d+(\.\d{0,2})?$/.test(s)) return null;
  const [w, f = ''] = s.split('.');
  return Number(w) * 100 + Number(f.padEnd(2, '0'));
}
export const paiseToInput = (paise: number): string => {
  const w = Math.floor(paise / 100);
  const f = paise % 100;
  return f ? `${w}.${String(f).padStart(2, '0')}` : String(w);
};

export const num = (n: number | null | undefined, digits = 0) =>
  new Intl.NumberFormat('en-IN', { maximumFractionDigits: digits }).format(n ?? 0);

export const fmtDate = (d: string | Date, tz: string, f = 'DD MMM YYYY') => dayjs(d).tz(tz).format(f);
export const fmtTime = (d: string | Date, tz: string) => dayjs(d).tz(tz).format('HH:mm');
export const fmtDateTime = (d: string | Date, tz: string) => dayjs(d).tz(tz).format('DD MMM YYYY, HH:mm');
/** 'YYYY-MM-DD' key -> display (calendar dates are tz-independent) */
export const fmtDay = (key: string, f = 'DD MMM') => dayjs(key).format(f);
export const fmtMonth = (key: string, f = 'MMM YYYY') => dayjs(`${key}-01`).format(f);

export const todayKey = (tz: string) => dayjs().tz(tz).format('YYYY-MM-DD');
export const nowTimeKey = (tz: string) => dayjs().tz(tz).format('HH:mm');
/** local date + time strings in tz -> ISO instant (UTC) */
export const toIso = (date: string, time: string, tz: string) => dayjs.tz(`${date} ${time}`, tz).toISOString();
export const isoToDateInput = (iso: string, tz: string) => dayjs(iso).tz(tz).format('YYYY-MM-DD');
export const isoToTimeInput = (iso: string, tz: string) => dayjs(iso).tz(tz).format('HH:mm');

export function fmtDuration(minutes: number | null | undefined): string {
  if (minutes === null || minutes === undefined) return '—';
  if (minutes < 60) return `${minutes}m`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h >= 48) return `${Math.floor(h / 24)}d ${h % 24}h`;
  return m ? `${h}h ${m}m` : `${h}h`;
}

export const pct = (v: number | null | undefined) => (v === null || v === undefined ? '—' : `${v > 0 ? '+' : ''}${v}%`);

export const OCCASION_LABELS: Record<Occasion, string> = {
  AFTER_WAKING_UP: 'After waking up',
  AFTER_BREAKFAST: 'After breakfast',
  AFTER_LUNCH: 'After lunch',
  AFTER_DINNER: 'After dinner',
  DURING_WORK: 'During work',
  WITH_TEA_COFFEE: 'With tea/coffee',
  DURING_STRESS: 'During stress',
  SOCIAL: 'Social smoking',
  OTHER: 'Other',
};
export const OCCASIONS = Object.keys(OCCASION_LABELS) as Occasion[];

export const brandLabel = (b: { brandName: string; productName?: string }) => (b.productName ? `${b.brandName} · ${b.productName}` : b.brandName);

export const TIMEZONES = [
  'Asia/Kolkata', 'Asia/Dubai', 'Asia/Karachi', 'Asia/Dhaka', 'Asia/Singapore', 'Asia/Tokyo', 'Europe/London', 'Europe/Berlin',
  'America/New_York', 'America/Chicago', 'America/Los_Angeles', 'Australia/Sydney', 'UTC',
];
export const CURRENCIES = ['INR', 'USD', 'EUR', 'GBP', 'AED', 'SGD', 'AUD', 'JPY'];
