// type guards for narrowing untrusted json

/**
 * checks that a value is a plain object usable as a string-keyed record
 *
 * @param {unknown} value - any value
 * @returns {boolean} true for non-null, non-array objects
 */
export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * reads a string field, rejecting other types
 *
 * @param {unknown} value - candidate value
 * @returns {string | null} the string, or null when it is not a string
 */
export function asString(value: unknown): string | null {
  return typeof value === 'string' ? value : null;
}

/**
 * reads a count field, rejecting non-numbers, negatives and non-finite values
 *
 * @param {unknown} value - candidate value
 * @returns {number} the integer count, or 0 when unusable
 */
export function asCount(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? Math.floor(value) : 0;
}
