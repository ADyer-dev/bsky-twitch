// bluesky handle normalization and validation.
// validation follows the atproto handle spec: dns-style labels, 253 chars max,
// at least two labels, and a tld that does not start with a digit.

const HANDLE_PATTERN = /^([a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)+[a-zA-Z]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?$/;
const MAX_HANDLE_LENGTH = 253;
const PROFILE_URL_PREFIX = /^https?:\/\/bsky\.app\/profile\//i;

/**
 * converts what a broadcaster types into a canonical bluesky handle
 *
 * @param {string} input - raw input: "@name", "name", "name.example.com" or a bsky.app profile url
 * @returns {string} lowercase handle without "@"; bare names get ".bsky.social"; empty input gives ""
 * @remarks the result is not guaranteed valid; check it with isValidHandle
 * @example
 * normalizeHandle('@Alice'); // 'alice.bsky.social'
 */
export function normalizeHandle(input: string): string {
  const handle = input.trim().replace(PROFILE_URL_PREFIX, '').replace(/\/.*$/, '').replace(/^@/, '').toLowerCase();
  if (!handle) return '';
  return handle.includes('.') ? handle : `${handle}.bsky.social`;
}

/**
 * checks a handle against the atproto handle syntax
 *
 * @param {string} handle - a normalized handle
 * @returns {boolean} true when the handle is syntactically valid
 * @example
 * isValidHandle('alice.bsky.social'); // true
 */
export function isValidHandle(handle: string): boolean {
  return handle.length <= MAX_HANDLE_LENGTH && HANDLE_PATTERN.test(handle);
}
