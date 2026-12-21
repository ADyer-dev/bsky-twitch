import { describe, expect, it, vi } from 'vitest';
import { withRetry } from './retry';

const noSleep = (): Promise<void> => Promise.resolve();

describe('withRetry', () => {
  it('returns the first successful result without retrying', async () => {
    const fn = vi.fn().mockResolvedValue('ok');
    await expect(withRetry(fn, { retries: 3, baseDelayMs: 10, sleep: noSleep })).resolves.toBe('ok');
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('retries with exponential backoff and reports each attempt', async () => {
    const fn = vi.fn().mockRejectedValueOnce(new Error('a')).mockRejectedValueOnce(new Error('b')).mockResolvedValue('ok');
    const sleep = vi.fn((_ms: number) => noSleep());
    const onRetry = vi.fn();
    await expect(withRetry(fn, { retries: 3, baseDelayMs: 100, sleep, onRetry })).resolves.toBe('ok');
    expect(sleep.mock.calls.map((c) => c[0])).toEqual([100, 200]);
    expect(onRetry.mock.calls.map((c) => c[0])).toEqual([1, 2]);
  });

  it('throws the last error once retries are exhausted', async () => {
    const fn = vi.fn().mockRejectedValue(new Error('down'));
    await expect(withRetry(fn, { retries: 2, baseDelayMs: 1, sleep: noSleep })).rejects.toThrow('down');
    expect(fn).toHaveBeenCalledTimes(3);
  });

  it('does not retry errors the predicate marks as permanent', async () => {
    const fn = vi.fn().mockRejectedValue(new Error('permanent'));
    await expect(
      withRetry(fn, { retries: 3, baseDelayMs: 1, sleep: noSleep, shouldRetry: () => false }),
    ).rejects.toThrow('permanent');
    expect(fn).toHaveBeenCalledTimes(1);
  });
});
