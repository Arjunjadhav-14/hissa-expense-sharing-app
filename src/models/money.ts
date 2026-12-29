/**
 * Integer paise representation of INR currency (1 INR = 100 paise).
 * All monetary storage and calculations must use safe integers only.
 */
export type Paise = number;

export function assertNonNegativePaise(value: number, label = 'amountPaise'): asserts value is Paise {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new RangeError(`${label} must be a non-negative safe integer (paise). Received: ${value}`);
  }
}

export function assertPositivePaise(value: number, label = 'amountPaise'): asserts value is Paise {
  if (!Number.isSafeInteger(value) || value <= 0) {
    throw new RangeError(`${label} must be a positive safe integer (paise). Received: ${value}`);
  }
}

export function assertSafeIntegerPaise(value: number, label = 'amountPaise'): asserts value is Paise {
  if (!Number.isSafeInteger(value)) {
    throw new RangeError(`${label} must be a safe integer (paise). Received: ${value}`);
  }
}
