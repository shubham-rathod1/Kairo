import { dayKey } from '@/lib/progress';

export function dayLabel(day: string): string {
  const today = new Date();
  if (day === dayKey(today)) return 'Today';
  const y = new Date(today);
  y.setDate(y.getDate() - 1);
  if (day === dayKey(y)) return 'Yesterday';
  const [yy, mm, dd] = day.split('-').map(Number);
  return new Date(yy!, mm! - 1, dd!).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}

export const money = (currency: string) => new Intl.NumberFormat(undefined, { style: 'currency', currency, maximumFractionDigits: 0 });

export const monthKey = (day: string) => day.slice(0, 7);

/** Parse a user-typed number; empty or invalid becomes 0. */
export const num = (v: string) => {
  const n = Number(v.replace(',', '.'));
  return Number.isFinite(n) ? n : 0;
};
