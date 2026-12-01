import type { ExpiryState } from '../types/inventory';

export function formatCurrency(amount: number): string {
  return `₹${amount.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function calculateNetPrice(mrp: number, discountPercent: number): number {
  const clampedDisc = Math.min(100, Math.max(0, discountPercent));
  return Number((mrp * (1 - clampedDisc / 100)).toFixed(2));
}

export function calculateMarginPercent(mrp: number, discountPercent: number, costPrice: number): number {
  const net = calculateNetPrice(mrp, discountPercent);
  if (net <= 0) return 0;
  return Number((((net - costPrice) / net) * 100).toFixed(1));
}

export function getDaysUntilExpiry(expiryDate: string, referenceDate = new Date()): number | null {
  if (!expiryDate) return null;
  const parsed = new Date(`${expiryDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return null;

  const today = new Date(referenceDate.getFullYear(), referenceDate.getMonth(), referenceDate.getDate());
  const diffMs = parsed.getTime() - today.getTime();
  return Math.ceil(diffMs / (1000 * 60 * 60 * 24));
}

export function getExpiryState(expiryDate: string, referenceDate = new Date()): ExpiryState {
  const days = getDaysUntilExpiry(expiryDate, referenceDate);
  if (days === null) return 'unknown';
  if (days < 0) return 'expired';
  if (days <= 60) return 'expiring_soon';
  return 'valid';
}

export function formatDateShort(isoOrDate: string): string {
  if (!isoOrDate) return '—';
  const d = new Date(isoOrDate.length === 10 ? `${isoOrDate}T00:00:00` : isoOrDate);
  if (Number.isNaN(d.getTime())) return isoOrDate;
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function isSameLocalDay(iso: string, referenceDate = new Date()): boolean {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return false;
  return (
    d.getFullYear() === referenceDate.getFullYear() &&
    d.getMonth() === referenceDate.getMonth() &&
    d.getDate() === referenceDate.getDate()
  );
}
