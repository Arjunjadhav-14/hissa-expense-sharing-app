export const CLOUD_OPERATION_TIMEOUT_MS = 15_000;

export class CloudTimeoutError extends Error {
  constructor(operation: string, timeoutMs: number) {
    super(
      `${operation} timed out after ${Math.round(timeoutMs / 1000)}s. Check your connection and retry.`,
    );
    this.name = 'CloudTimeoutError';
  }
}

/**
 * Firestore `getDocs` / batch commits can stay pending indefinitely when the
 * browser is offline or a request is stalled. Racing every cloud call against
 * a timeout guarantees the sync lifecycle always reaches success or error.
 */
export function withTimeout<T>(
  work: Promise<T>,
  operation: string,
  timeoutMs = CLOUD_OPERATION_TIMEOUT_MS,
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new CloudTimeoutError(operation, timeoutMs));
    }, timeoutMs);

    work.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}
