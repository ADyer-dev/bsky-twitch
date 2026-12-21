import { describe, expect, it } from 'vitest';
import { formatCount, formatRelativeTime } from './format';

describe('formatCount', () => {
  it.each([
    [0, '0'],
    [999, '999'],
    [1000, '1k'],
    [1250, '1.2k'],
    [999_999, '999.9k'],
    [1_000_000, '1M'],
    [3_450_000, '3.4M'],
  ])('formats %d as %s', (n, expected) => {
    expect(formatCount(n)).toBe(expected);
  });
});

describe('formatRelativeTime', () => {
  const now = new Date('2026-12-14T12:00:00Z');

  it.each([
    ['2026-12-14T11:59:40Z', 'now'],
    ['2026-12-14T11:55:00Z', '5m'],
    ['2026-12-14T09:00:00Z', '3h'],
    ['2026-12-12T12:00:00Z', '2d'],
    ['2026-11-01T12:00:00Z', 'Nov 1'],
    ['2025-03-09T12:00:00Z', 'Mar 9, 2025'],
  ])('formats %s as %s', (iso, expected) => {
    expect(formatRelativeTime(iso, now)).toBe(expected);
  });

  it('returns an empty string for an unparseable date', () => {
    expect(formatRelativeTime('not a date', now)).toBe('');
  });

  it('treats a future timestamp as now', () => {
    expect(formatRelativeTime('2026-12-14T12:05:00Z', now)).toBe('now');
  });
});
