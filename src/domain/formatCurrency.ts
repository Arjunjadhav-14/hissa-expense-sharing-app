import { assertSafeIntegerPaise, type Paise } from '../models';

export interface FormattedPaiseParts {
  sign: '' | '-';
  rupees: string;
  paise: string;
}

function formatIndianInteger(absRupees: number): string {
  const digits = String(absRupees);
  if (digits.length <= 3) {
    return digits;
  }

  const lastThree = digits.slice(-3);
  const leading = digits.slice(0, -3);
  const groupedLeading = leading.replace(/\B(?=(\d{2})+(?!\d))/g, ',');
  return `${groupedLeading},${lastThree}`;
}

/**
 * Splits integer paise into Indian-grouped rupee and two-digit paise strings
 * without using floating-point division.
 */
export function splitPaiseParts(amountPaise: Paise): FormattedPaiseParts {
  assertSafeIntegerPaise(amountPaise, 'amountPaise');

  const sign: '' | '-' = amountPaise < 0 ? '-' : '';
  const absPaise = Math.abs(amountPaise);
  const wholeRupees = Math.floor(absPaise / 100);
  const remainingPaise = absPaise % 100;

  return {
    sign,
    rupees: formatIndianInteger(wholeRupees),
    paise: String(remainingPaise).padStart(2, '0'),
  };
}

/**
 * Formats integer paise as an INR string (e.g. `₹7,422.00` or `₹7,422`).
 */
export function formatInr(
  amountPaise: Paise,
  options: { showDecimals?: boolean } = {},
): string {
  const { showDecimals = true } = options;
  const { sign, rupees, paise } = splitPaiseParts(amountPaise);
  return showDecimals ? `${sign}₹${rupees}.${paise}` : `${sign}₹${rupees}`;
}

/**
 * Computes the rounded-to-nearest-paisa per-person display share using pure
 * integer arithmetic (half-up rounding). For authoritative split allocations,
 * always use `splitExpenseEqually`.
 */
export function calcDisplayPerPersonPaise(amountPaise: Paise, peopleCount: number): Paise {
  assertSafeIntegerPaise(amountPaise, 'amountPaise');
  if (!Number.isSafeInteger(peopleCount) || peopleCount <= 0) {
    throw new RangeError(`peopleCount must be a positive integer. Received: ${peopleCount}`);
  }
  const sign = amountPaise < 0 ? -1 : 1;
  const abs = Math.abs(amountPaise);
  const rounded = Math.floor((abs + Math.floor(peopleCount / 2)) / peopleCount);
  return sign * rounded;
}
