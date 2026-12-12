/**
 * Formats money like the app (apps/mobile/src/features/money/money.ts): `$1.320.000` for COP,
 * `120,50 USD` for others, «−» (U+2212) for negatives and «+» for incomes when asked.
 * Amounts stay in bigint minor units; they never pass through floating point.
 */
const MINOR_DIGITS: Record<string, number> = { COP: 2, USD: 2, EUR: 2, MXN: 2, CLP: 0, JPY: 0 };

const MINUS = '−';

export type FormatOptions = {
    /** Prefix positive amounts with «+» (incomes). */
    plus?: boolean;
    /** `false` drops the sign entirely (transfers). */
    sign?: boolean;
};

function groupThousands(digits: string): string {
    return digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

export function formatMoney(minorText: string, currency: string, options: FormatOptions = {}): string {
    const { plus = false, sign = true } = options;
    const minor = BigInt(minorText);
    const negative = minor < 0n;
    const abs = negative ? -minor : minor;
    const digits = MINOR_DIGITS[currency] ?? 2;
    const divisor = 10n ** BigInt(digits);
    const whole = groupThousands((abs / divisor).toString());
    const fraction = digits > 0 ? (abs % divisor).toString().padStart(digits, '0') : '';

    let prefix = '';
    if (sign && negative) prefix = MINUS;
    else if (sign && plus && abs > 0n) prefix = '+';

    if (currency === 'COP') {
        const centavos = /^0*$/.test(fraction) ? '' : `,${fraction}`;
        return `${prefix}$${whole}${centavos}`;
    }
    return `${prefix}${whole}${fraction ? `,${fraction}` : ''} ${currency}`;
}

export function isPositive(minorText: string): boolean {
    return BigInt(minorText) > 0n;
}
