// calls the bluesky public appview directly from the browser. the appview
// sends access-control-allow-origin: *, so no proxy server is needed; each
// viewer's requests count against their own ip's rate limit.

import { parseAuthorFeed } from './feed-parser';
import { isRecord } from './guards';
import { isValidHandle } from './handle';
import type { FeedErrorKind, FeedPost } from './types';

const ENDPOINT = 'https://public.api.bsky.app/xrpc/app.bsky.feed.getAuthorFeed';
const DEFAULT_LIMIT = 10;
const DEFAULT_TIMEOUT_MS = 10_000;

// failures that can succeed on a later attempt
const RETRYABLE: ReadonlySet<FeedErrorKind> = new Set(['rate-limited', 'unavailable', 'timeout', 'network']);

/** a categorized feed failure; `kind` drives the viewer message and retry policy */
export class FeedError extends Error {
  readonly kind: FeedErrorKind;
  readonly retryable: boolean;

  /**
   * creates a categorized feed error
   *
   * @param {FeedErrorKind} kind - failure category
   * @param {string} message - developer-facing detail for logs
   */
  constructor(kind: FeedErrorKind, message: string) {
    super(message);
    this.name = 'FeedError';
    this.kind = kind;
    this.retryable = RETRYABLE.has(kind);
  }
}

/** options for fetchAuthorFeed */
export interface FetchFeedOptions {
  /** injectable fetch for tests */
  fetchFn?: typeof fetch;
  /** posts to request (the api caps this at 100) */
  limit?: number;
  timeoutMs?: number;
}

/**
 * maps a non-2xx response to a FeedError
 *
 * @param {Response} response - the failed response
 * @returns {Promise<FeedError>} the categorized error
 */
async function errorFromResponse(response: Response): Promise<FeedError> {
  const body: unknown = await response.json().catch(() => null);
  const message = isRecord(body) && typeof body['message'] === 'string' ? body['message'] : response.statusText;
  if (response.status === 429) return new FeedError('rate-limited', message);
  if (response.status >= 500) return new FeedError('unavailable', message);
  if (/profile not found/i.test(message)) return new FeedError('not-found', message);
  return new FeedError('invalid-handle', message);
}

/**
 * fetches a bluesky account's latest top-level posts and reposts
 *
 * @param {string} handle - a normalized bluesky handle
 * @param {FetchFeedOptions} options - fetch override, limit and timeout
 * @returns {Promise<FeedPost[]>} display-ready posts, newest first
 * @throws {FeedError} invalid-handle before any request when the handle fails validation;
 *   otherwise not-found, rate-limited, unavailable, timeout, network or invalid-response
 * @example
 * const posts = await fetchAuthorFeed('bsky.app', { limit: 5 });
 */
export async function fetchAuthorFeed(handle: string, options: FetchFeedOptions = {}): Promise<FeedPost[]> {
  const { fetchFn = fetch, limit = DEFAULT_LIMIT, timeoutMs = DEFAULT_TIMEOUT_MS } = options;
  if (!isValidHandle(handle)) throw new FeedError('invalid-handle', `invalid handle: ${handle}`);

  const url = new URL(ENDPOINT);
  url.search = new URLSearchParams({ actor: handle, limit: String(limit), filter: 'posts_no_replies' }).toString();

  let response: Response;
  try {
    response = await fetchFn(url.toString(), { signal: AbortSignal.timeout(timeoutMs) });
  } catch (error) {
    const isTimeout = error instanceof DOMException && (error.name === 'TimeoutError' || error.name === 'AbortError');
    throw new FeedError(isTimeout ? 'timeout' : 'network', error instanceof Error ? error.message : String(error));
  }

  if (!response.ok) throw await errorFromResponse(response);

  try {
    return parseAuthorFeed(await response.json());
  } catch (error) {
    throw new FeedError('invalid-response', error instanceof Error ? error.message : String(error));
  }
}
