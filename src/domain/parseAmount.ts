import type { Paise } from '../models';

/**
 * Parses a user-entered rupee string (e.g. "2500", "2,500.5", "₹833.34")
 * into exact integer paise WITHOUT floating-point arithmetic.
 */
export function parseRupeesToPaise(rawInput: string): Paise {
  const cleaned = rawInput.replace(/[₹,\s]/g, '');

  if (!cleaned) {
    throw new Error('Please enter an amount.');
  }

  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) {
    throw new Error('Enter a valid non-negative amount (up to 2 decimal places).');
  }

  const [rupeePart, paisePart = ''] = cleaned.split('.');
  const wholeRupees = Number.parseInt(rupeePart, 10);
  const paiseDigits = Number.parseInt(paisePart.padEnd(2, '0'), 10);

  const totalPaise = wholeRupees * 100 + paiseDigits;
  if (!Number.isSafeInteger(totalPaise) || totalPaise < 0) {
    throw new RangeError('Amount is out of safe range.');
  }

  return totalPaise;
}

/**
 * Converts integer paise back into a plain editable rupee string
 * without trailing `.00` when exact (e.g. 256000 → "2560", 83334 → "833.34").
 */
export function paiseToInputString(amountPaise: Paise): string {
  if (!Number.isSafeInteger(amountPaise) || amountPaise < 0) {
    throw new RangeError(`Expected non-negative integer paise, received: ${amountPaise}`);
  }
  const rupees = Math.floor(amountPaise / 100);
  const paise = amountPaise % 100;
  if (paise === 0) {
    return String(rupees);
  }
  return `${rupees}.${String(paise).padStart(2, '0')}`;
}
