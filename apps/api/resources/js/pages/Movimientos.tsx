import { Link } from '@inertiajs/react';

import Empty from '../components/Empty';
import MovementRow from '../components/MovementRow';
import AppLayout from '../layouts/AppLayout';
import { dayLabel } from '../lib/dates';
import type { Movement } from '../types';

type Props = { movements: Movement[]; today: string };

/** Movements grouped by day, newest first (the server already sorts them). */
function byDay(movements: Movement[]): [string, Movement[]][] {
    const groups = new Map<string, Movement[]>();
    for (const movement of movements) {
        groups.set(movement.occurred_on, [...(groups.get(movement.occurred_on) ?? []), movement]);
    }
    return [...groups.entries()];
}

export default function Movimientos({ movements, today }: Props) {
    return (
        <AppLayout>
            <div className="flex flex-wrap items-center justify-between gap-espacio-3">
                <h1 className="tipo-titulo-lg">Movimientos</h1>
                <Link
                    href="/movimientos/nuevo"
                    prefetch
                    className="tipo-cuerpo-fuerte flex min-h-toque-min items-center rounded-radio-pildora border-[length:var(--trazo-sticker)] border-contorno bg-lulo px-espacio-4 whitespace-nowrap text-sobre-color shadow-sombra-sticker-sm active:translate-y-espacio-1 active:shadow-none"
                >
                    Anotar movimiento
                </Link>
            </div>

            {movements.length === 0 ? (
                <Empty>Aún no hay movimientos. Anota el primero y empezamos la cuenta.</Empty>
            ) : (
                byDay(movements).map(([day, items]) => (
                    <section key={day} className="flex flex-col gap-espacio-2">
                        <h2 className="tipo-recibo text-tinta-suave uppercase">{dayLabel(day, today)}</h2>
                        <ul className="rounded-radio-lg bg-papel-alto px-espacio-4">
                            {items.map((movement) => (
                                <MovementRow key={movement.id} movement={movement} />
                            ))}
                        </ul>
                    </section>
                ))
            )}
        </AppLayout>
    );
}
