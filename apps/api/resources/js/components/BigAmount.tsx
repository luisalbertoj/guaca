import { formatMoney } from '../lib/money';

/**
 * The net worth in the green card. Up to 11 characters («$11.087.655») fit at `tipo-monto-xl` on a
 * 375px phone; longer amounts step down to `tipo-monto-lg`, and an amount that still doesn't fit
 * wraps instead of pushing the page sideways.
 */
export default function BigAmount({ amountMinor, currency }: { amountMinor: string; currency: string }) {
    const text = formatMoney(amountMinor, currency);
    const size = text.length > 11 ? 'tipo-monto-lg' : 'tipo-monto-xl';

    return <span className={`${size} [overflow-wrap:anywhere]`}>{text}</span>;
}
