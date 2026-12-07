import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

export const nf = new Intl.NumberFormat();
export const fmt = (n: number | null | undefined) => (n == null ? '—' : nf.format(n));
export const compact = (n: number) => new Intl.NumberFormat(undefined, { notation: 'compact', maximumFractionDigits: 1 }).format(n);
export const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : '—');
