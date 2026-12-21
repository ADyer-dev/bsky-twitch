// generic retry with exponential backoff

/** options for withRetry */
export interface RetryOptions {
  /** extra attempts after the first one */
  retries: number;
  /** delay before the first retry; doubles on each later retry */
  baseDelayMs: number;
  /** injectable delay so tests run instantly */
  sleep?: (ms: number) => Promise<void>;
  /** return false to fail fast on errors that will not fix themselves */
  shouldRetry?: (error: unknown) => boolean;
  /** called before each retry with the 1-based retry number and the delay */
  onRetry?: (attempt: number, delayMs: number) => void;
}

/**
 * resolves after a delay
 *
 * @param {number} ms - milliseconds to wait
 * @returns {Promise<void>} resolves after the delay
 */
const defaultSleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * runs an async function, retrying failures with exponential backoff
 *
 * @param {() => Promise<T>} fn - the operation to attempt
 * @param {RetryOptions} options - retry count, delays and hooks
 * @returns {Promise<T>} the first successful result
 * @throws {unknown} the last error when every attempt fails, or the first error shouldRetry rejects
 * @example
 * await withRetry(() => fetchAuthorFeed(handle), { retries: 3, baseDelayMs: 1000 });
 */
export async function withRetry<T>(fn: () => Promise<T>, options: RetryOptions): Promise<T> {
  const { retries, baseDelayMs, sleep = defaultSleep, shouldRetry = () => true, onRetry } = options;
  for (let attempt = 0; ; attempt++) {
    try {
      return await fn();
    } catch (error) {
      if (attempt >= retries || !shouldRetry(error)) throw error;
      const delay = baseDelayMs * 2 ** attempt;
      onRetry?.(attempt + 1, delay);
      await sleep(delay);
    }
  }
}
