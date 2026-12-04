// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

export const UNITS_PER_DAY = 480;

/** Integer multiples of 1/480 day. */
export type Units = number;

/** Throws RangeError unless `value` is a whole number of units from `min` to one day. */
export function checkUnits(value: number, what: string, min = 0): void {
  if (!Number.isInteger(value) || value < min || value > UNITS_PER_DAY) {
    throw new RangeError(`${what} must be a whole number of units from ${min} to ${UNITS_PER_DAY}`);
  }
}

/** Throws RangeError unless `from` and `to` are day positions, whole units with 0 ≤ from < to ≤ 480. */
export function checkSpan(from: number, to: number, what: string): void {
  checkUnits(from, `The start of ${what}`);
  checkUnits(to, `The end of ${what}`);
  if (from >= to) throw new RangeError(`The start of ${what} must lie before its end`);
}

export type WeightErrorCode = "syntax" | "range" | "inexact";

export class WeightError extends Error {
  readonly code: WeightErrorCode;
  readonly input: string;

  constructor(code: WeightErrorCode, input: string) {
    super(`Invalid weight ${JSON.stringify(input)}: ${code}`);
    this.name = "WeightError";
    this.code = code;
    this.input = input;
  }
}

// Fraction terms longer than this (after dropping leading zeros) are rejected as
// "syntax": numerator * 480 must stay a safe integer. 12 digits -> < 4.8e14.
const MAX_FRACTION_DIGITS = 12;
// 480 = 2^5 * 3 * 5, so a decimal with more fractional digits than this is never exact.
const MAX_EXACT_FRACTION_DIGITS = 5;

const stripLeadingZeros = (digits: string): string => digits.replace(/^0+(?=\d)/, "");

// A regex like /0+$/ backtracks quadratically on long runs of zeros; scan instead.
function stripTrailingZeros(digits: string): string {
  let end = digits.length;
  while (end > 0 && digits.charCodeAt(end - 1) === 48) end--;
  return digits.slice(0, end);
}

/**
 * Parses "1", "0.5" or "1/2" (a share of one day, 0..1) into integer units.
 * Integer arithmetic only. Check order: syntax, range, exactness.
 */
export function parseWeight(text: string): Units {
  const fraction = /^(\d+)\/(\d+)$/.exec(text);
  if (fraction) return parseFraction(text, fraction[1] ?? "", fraction[2] ?? "");
  const decimal = /^(\d+)(?:\.(\d+))?$/.exec(text);
  if (decimal) return parseDecimal(text, decimal[1] ?? "", decimal[2] ?? "");
  throw new WeightError("syntax", text);
}

function parseFraction(text: string, numText: string, denText: string): Units {
  const num = stripLeadingZeros(numText);
  const den = stripLeadingZeros(denText);
  if (num.length > MAX_FRACTION_DIGITS || den.length > MAX_FRACTION_DIGITS) {
    throw new WeightError("syntax", text);
  }
  const n = Number(num);
  const d = Number(den);
  if (d === 0) throw new WeightError("syntax", text);
  if (n > d) throw new WeightError("range", text);
  if ((n * UNITS_PER_DAY) % d !== 0) throw new WeightError("inexact", text);
  return (n * UNITS_PER_DAY) / d;
}

function parseDecimal(text: string, intText: string, fracText: string): Units {
  const whole = stripLeadingZeros(intText);
  const frac = stripTrailingZeros(fracText);
  // No arithmetic on the integer part: only "0" and "1" can be in range.
  if (whole.length > 1 || (whole !== "0" && whole !== "1")) throw new WeightError("range", text);
  if (whole === "1") {
    if (frac.length > 0) throw new WeightError("range", text);
    return UNITS_PER_DAY;
  }
  if (frac.length === 0) return 0;
  if (frac.length > MAX_EXACT_FRACTION_DIGITS) throw new WeightError("inexact", text);
  const scale = 10 ** frac.length;
  const scaled = Number(frac) * UNITS_PER_DAY;
  if (scaled % scale !== 0) throw new WeightError("inexact", text);
  return scaled / scale;
}

// Euclid's algorithm
const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));

/**
 * Writes integer units as the reduced fraction of a day used in files:
 * "0", "1", "1/2", "3/32". Throws RangeError unless units is an integer in 0..UNITS_PER_DAY.
 */
export function formatWeight(units: Units): string {
  checkUnits(units, "Weight units");
  const divisor = gcd(units, UNITS_PER_DAY);
  const num = units / divisor;
  const den = UNITS_PER_DAY / divisor;
  return den === 1 ? String(num) : `${num}/${den}`;
}

/** Largest allowance `parseAmount` accepts, in days. */
export const MAX_AMOUNT_DAYS = 10_000;

/**
 * Parses an amount of days like `parseWeight` ("33", "12.5", "25/2" or "1/480"), but without an upper
 * bound of one day: from 0 to 10,000 days. Integer arithmetic only. Check order: syntax, range, exactness.
 */
export function parseAmount(text: string): Units {
  const fraction = /^(\d+)\/(\d+)$/.exec(text);
  if (fraction) {
    const num = stripLeadingZeros(fraction[1] ?? "");
    const den = stripLeadingZeros(fraction[2] ?? "");
    if (num.length > MAX_FRACTION_DIGITS || den.length > MAX_FRACTION_DIGITS) throw new WeightError("syntax", text);
    const n = Number(num);
    const d = Number(den);
    if (d === 0) throw new WeightError("syntax", text);
    const scaled = n * UNITS_PER_DAY;
    if (scaled > MAX_AMOUNT_DAYS * UNITS_PER_DAY * d) throw new WeightError("range", text);
    if (scaled % d !== 0) throw new WeightError("inexact", text);
    return scaled / d;
  }
  const decimal = /^(\d+)(?:\.(\d+))?$/.exec(text);
  if (!decimal) throw new WeightError("syntax", text);
  const whole = stripLeadingZeros(decimal[1] ?? "");
  const frac = stripTrailingZeros(decimal[2] ?? "");
  if (whole.length > MAX_FRACTION_DIGITS) throw new WeightError("syntax", text);
  const days = Number(whole);
  if (days > MAX_AMOUNT_DAYS || (days === MAX_AMOUNT_DAYS && frac.length > 0)) throw new WeightError("range", text);
  if (frac.length === 0) return days * UNITS_PER_DAY;
  if (frac.length > MAX_EXACT_FRACTION_DIGITS) throw new WeightError("inexact", text);
  const scale = 10 ** frac.length;
  const scaled = Number(frac) * UNITS_PER_DAY;
  if (scaled % scale !== 0) throw new WeightError("inexact", text);
  return days * UNITS_PER_DAY + scaled / scale;
}

/** Writes an amount of days (any integer number of units, 0 or more) as a reduced fraction: "33", "25/2". */
export function formatAmount(units: Units): string {
  if (!Number.isInteger(units) || units < 0) throw new RangeError("Amount units must be a non-negative integer");
  const divisor = gcd(units, UNITS_PER_DAY);
  const num = units / divisor;
  const den = UNITS_PER_DAY / divisor;
  return den === 1 ? String(num) : `${num}/${den}`;
}

const lcm = (a: number, b: number): number => (a / gcd(a, b)) * b;

/**
 * Writes a span of a working day (0 <= from < to <= 480 units) as two fractions with one shared denominator:
 * "1/4", "2/4". 0 and a full day are written "0" and "1". Throws RangeError for units outside 0..480.
 */
export function formatSpan(from: Units, to: Units): [string, string] {
  checkUnits(from, "Span start");
  checkUnits(to, "Span end");
  const denominator = lcm(UNITS_PER_DAY / gcd(from, UNITS_PER_DAY), UNITS_PER_DAY / gcd(to, UNITS_PER_DAY));
  const write = (units: Units): string => {
    if (units === 0) return "0";
    if (units === UNITS_PER_DAY) return "1";
    return `${String((units * denominator) / UNITS_PER_DAY)}/${String(denominator)}`;
  };
  return [write(from), write(to)];
}
