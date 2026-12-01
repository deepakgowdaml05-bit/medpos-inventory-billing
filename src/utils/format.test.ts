import { describe, expect, it } from 'vitest';
import { calculateMarginPercent, calculateNetPrice, getExpiryState } from './format';

describe('pricing & expiry helpers', () => {
  it('computes net price and profit margin accurately', () => {
    expect(calculateNetPrice(200, 10)).toBe(180);
    expect(calculateMarginPercent(200, 10, 126)).toBe(30);
  });

  it('classifies expiry states for <60 days, expired, and valid dates', () => {
    const ref = new Date(2026, 11, 1); // 2026-12-01
    expect(getExpiryState('2026-11-20', ref)).toBe('expired');
    expect(getExpiryState('2027-01-10', ref)).toBe('expiring_soon');
    expect(getExpiryState('2028-06-30', ref)).toBe('valid');
    expect(getExpiryState('', ref)).toBe('unknown');
  });
});
