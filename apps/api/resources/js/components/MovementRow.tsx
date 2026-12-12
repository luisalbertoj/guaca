import { formatMoney, isPositive } from '../lib/money';
import type { Movement } from '../types';

/** One movement: what it was, «categoría · cuenta» and the amount. Incomes get «+» in lima. */
export default function MovementRow({ movement }: { movement: Movement }) {
    const income = !movement.is_transfer && isPositive(movement.amount_minor);
    const detail = movement.is_transfer
        ? `Traslado · ${movement.account}`
        : `${movement.category ?? 'Sin categoría'} · ${movement.account}`;

    return (
        <li className="flex items-center justify-between gap-espacio-3 border-b-[length:var(--trazo-fino)] border-borde py-espacio-3 last:border-b-0">
            <div className="flex min-w-0 flex-col">
                <span className="tipo-cuerpo-fuerte truncate">{movement.description}</span>
                <span className="tipo-nota truncate text-tinta-suave">{detail}</span>
            </div>
            <span
                className={`tipo-cifra shrink-0 ${income ? 'rounded-radio-pildora bg-limon px-espacio-2 text-sobre-color' : 'text-tinta'}`}
            >
                {formatMoney(movement.amount_minor, movement.currency, {
                    plus: true,
                    sign: !movement.is_transfer,
                })}
            </span>
        </li>
    );
}
