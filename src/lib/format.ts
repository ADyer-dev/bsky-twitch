// display formatting for counts and timestamps

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const WEEK = 7 * DAY;

/**
 * shortens a count to one decimal place with a k or M suffix
 *
 * @param {number} count - non-negative integer count
 * @returns {string} e.g. "999", "1.2k", "3.4M"; truncates instead of rounding so 999999 never shows as "1000k"
 * @example
 * formatCount(1250); // '1.2k'
 */
export function formatCount(count: number): string {
  if (count < 1000) return String(count);
  const [value, suffix] = count < 1_000_000 ? [count / 1000, 'k'] : [count / 1_000_000, 'M'];
  const truncated = Math.floor(value * 10) / 10;
  return `${Number.isInteger(truncated) ? truncated.toFixed(0) : truncated.toFixed(1)}${suffix}`;
}

/**
 * formats a timestamp the way social feeds do: now, 5m, 3h, 2d, then a date
 *
 * @param {string} iso - iso-8601 timestamp
 * @param {Date} now - reference time, injectable for tests
 * @returns {string} short relative label; "" when the timestamp cannot be parsed
 * @remarks timestamps in the future (clock skew) display as "now"
 * @example
 * formatRelativeTime('2026-12-14T09:00:00Z', new Date('2026-12-14T12:00:00Z')); // '3h'
 */
export function formatRelativeTime(iso: string, now: Date = new Date()): string {
  const then = new Date(iso);
  if (Number.isNaN(then.getTime())) return '';
  const elapsed = Math.max(0, now.getTime() - then.getTime());
  if (elapsed < MINUTE) return 'now';
  if (elapsed < HOUR) return `${Math.floor(elapsed / MINUTE)}m`;
  if (elapsed < DAY) return `${Math.floor(elapsed / HOUR)}h`;
  if (elapsed < WEEK) return `${Math.floor(elapsed / DAY)}d`;
  const sameYear = then.getUTCFullYear() === now.getUTCFullYear();
  return then.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC', ...(sameYear ? {} : { year: 'numeric' }) });
}
