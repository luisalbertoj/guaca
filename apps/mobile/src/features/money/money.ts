/**
 * Money as an integer count of the currency's minor unit (ISO 4217), held in a bigint.
 * Amounts never pass through floating point (CLAUDE.md, hard rule 1).
 */

/** Minor-unit digits per ISO 4217 for the currencies Guaca handles. */
const MINOR_DIGITS = {
  COP: 2,
  USD: 2,
  EUR: 2,
  MXN: 2,
  CLP: 0,
  JPY: 0,
} as const;

export type CurrencyCode = keyof typeof MINOR_DIGITS;

export type Money = Readonly<{ minor: bigint; currency: CurrencyCode }>;

const MINUS = '−';

export function isCurrencyCode(code: string): code is CurrencyCode {
  return Object.hasOwn(MINOR_DIGITS, code);
}

export function currencyCode(code: string): CurrencyCode {
  if (!isCurrencyCode(code)) throw new Error(`Moneda no soportada: ${code}`);
  return code;
}

export function minorDigits(currency: CurrencyCode): number {
  return MINOR_DIGITS[currency];
}

export function money(minor: bigint, currency: CurrencyCode): Money {
  return { minor, currency };
}

export function zero(currency: CurrencyCode): Money {
  return money(0n, currency);
}

/** From an SQLite INTEGER column. Rejects fractions and values beyond JavaScript's exact integer range. */
export function fromMinor(minor: number, currency: string): Money {
  if (!Number.isSafeInteger(minor)) throw new RangeError(`Monto fuera de rango: ${minor}`);
  return money(BigInt(minor), currencyCode(currency));
}

/** To an SQLite INTEGER column. */
export function toMinorNumber(value: Money): number {
  return minorToNumber(value.minor);
}

const MINOR_TEXT = /^-?\d+$/;

/** From the API's JSON, where amounts travel as integer strings. Exact for any size (bigint). */
export function parseMinor(text: unknown): bigint {
  if (typeof text !== 'string' || !MINOR_TEXT.test(text)) throw new Error(`Monto inválido: ${String(text)}`);
  return BigInt(text);
}

/** To the API's JSON: the exact integer as a string. */
export function formatMinor(minor: bigint): string {
  return minor.toString();
}

/** A bigint minor amount for an SQLite INTEGER column; refuses what a JavaScript number cannot hold exactly. */
export function minorToNumber(minor: bigint): number {
  const n = Number(minor);
  if (!Number.isSafeInteger(n)) throw new RangeError('Monto fuera de rango');
  return n;
}

function assertSameCurrency(a: Money, b: Money): void {
  if (a.currency !== b.currency) {
    throw new Error(`No se pueden sumar monedas distintas: ${a.currency} y ${b.currency}`);
  }
}

export function addMoney(a: Money, b: Money): Money {
  assertSameCurrency(a, b);
  return money(a.minor + b.minor, a.currency);
}

export function negateMoney(value: Money): Money {
  return money(-value.minor, value.currency);
}

export function absMoney(value: Money): Money {
  return value.minor < 0n ? negateMoney(value) : value;
}

export function sumMoney(values: readonly Money[], currency: CurrencyCode): Money {
  return values.reduce(addMoney, zero(currency));
}

const AMOUNT = /^([+\-−]?)(\d{1,3}(?:\.\d{3})*|\d+)(?:,(\d+))?$/;

/**
 * Reads what a person types: `1.320.000`, `$ 45.000`, `120,50`.
 * Dots separate thousands and a comma separates decimals (es-CO).
 */
export function parseMoney(text: string, currency: CurrencyCode): Money {
  const cleaned = text
    .replace(/[\s$]/g, '')
    .toUpperCase()
    .replace(new RegExp(`${currency}$`), '');
  const match = AMOUNT.exec(cleaned);
  if (!match) throw new Error('Escribe un monto válido');
  const [, sign, whole, fraction = ''] = match;
  const digits = minorDigits(currency);
  if (fraction.length > digits) {
    throw new Error(digits === 0 ? 'Esta moneda no lleva decimales' : `Usa máximo ${digits} decimales`);
  }
  const minor = BigInt(whole.replace(/\./g, '') + fraction.padEnd(digits, '0'));
  return money(sign === '-' || sign === MINUS ? -minor : minor, currency);
}

function groupThousands(digits: string): string {
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

export type FormatOptions = {
  /** Prefix positive amounts with «+» (incomes). */
  plus?: boolean;
  /** `false` drops the sign entirely (transfers). */
  sign?: boolean;
};

/**
 * Formats per the design line: `$1.320.000` for COP (no decimals), `120,50 USD` for others,
 * «−» (U+2212) for negatives and «+» for incomes when asked.
 * COP shows centavos only when there are any, so a value is never rounded away.
 */
export function formatMoney(value: Money, options: FormatOptions = {}): string {
  const { plus = false, sign = true } = options;
  const negative = value.minor < 0n;
  const abs = negative ? -value.minor : value.minor;
  const digits = minorDigits(value.currency);
  const divisor = 10n ** BigInt(digits);
  const whole = groupThousands((abs / divisor).toString());
  const fraction = digits > 0 ? (abs % divisor).toString().padStart(digits, '0') : '';

  let prefix = '';
  if (sign && negative) prefix = MINUS;
  else if (sign && plus && abs > 0n) prefix = '+';

  if (value.currency === 'COP') {
    const centavos = /^0*$/.test(fraction) ? '' : `,${fraction}`;
    return `${prefix}$${whole}${centavos}`;
  }
  return `${prefix}${whole}${fraction ? `,${fraction}` : ''} ${value.currency}`;
}
