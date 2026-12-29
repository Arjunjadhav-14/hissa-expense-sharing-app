import { afterEach, describe, expect, it, vi } from 'vitest';
import { withTimeout } from './cloudTimeout';

afterEach(() => {
  vi.useRealTimers();
});

describe('withTimeout', () => {
  it('resolves with the work result when it completes in time', async () => {
    vi.useFakeTimers();
    const promise = withTimeout(Promise.resolve('ok'), 'Test op', 1000);
    await expect(promise).resolves.toBe('ok');
  });

  it('propagates original errors', async () => {
    vi.useFakeTimers();
    const promise = withTimeout(Promise.reject(new Error('permission-denied')), 'Test op', 1000);
    await expect(promise).rejects.toThrow('permission-denied');
  });

  it('rejects with a clear timeout error when a cloud call never settles', async () => {
    vi.useFakeTimers();
    const promise = withTimeout(new Promise(() => {}), 'Loading cloud data', 1000);
    const assertion = expect(promise).rejects.toThrow(/Loading cloud data timed out/i);
    vi.advanceTimersByTime(1000);
    await assertion;
  });
});
