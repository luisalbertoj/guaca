import { Link } from '@inertiajs/react';

import BigAmount from '../components/BigAmount';
import Empty from '../components/Empty';
import MovementRow from '../components/MovementRow';
import AppLayout from '../layouts/AppLayout';
import { dayLabel, monthTitle } from '../lib/dates';
import { formatMoney } from '../lib/money';
import type { Movement, Total } from '../types';

type Props = {
    net_worth: Total[];
    spent_this_month: Total[];
    latest: Movement[];
    today: string;
};

export default function Inicio({ net_worth, spent_this_month, latest, today }: Props) {
    const [main, ...others] = net_worth.length > 0 ? net_worth : [{ currency: 'COP', amount_minor: '0' }];

    return (
        <AppLayout>
            <div className="flex flex-col gap-espacio-1">
                <span className="tipo-recibo text-tinta-suave uppercase">{monthTitle(today)}</span>
                <h1 className="tipo-titulo-lg">Resumen</h1>
            </div>

            <section className="flex flex-col gap-espacio-2 rounded-radio-xl bg-esmeralda p-espacio-6 text-claro-papel">
                <span className="tipo-recibo uppercase">Patrimonio neto</span>
                <BigAmount amountMinor={main.amount_minor} currency={main.currency} />
                {others.map((total) => (
                    <span key={total.currency} className="tipo-cifra">
                        {formatMoney(total.amount_minor, total.currency)}
                    </span>
                ))}
            </section>

            <section className="flex flex-col gap-espacio-2 rounded-radio-lg bg-papel-alto p-espacio-4">
                <h2 className="tipo-titulo-sm">Gastado este mes</h2>
                {spent_this_month.length === 0 ? (
                    <Empty>Aún no registras gastos este mes.</Empty>
                ) : (
                    spent_this_month.map((total) => (
                        <span key={total.currency} className="tipo-monto-lg">
                            {formatMoney(total.amount_minor, total.currency, { sign: false })}
                        </span>
                    ))
                )}
            </section>

            <section className="flex flex-col gap-espacio-2">
                <div className="flex items-baseline justify-between">
                    <h2 className="tipo-titulo-sm">Últimos movimientos</h2>
                    <Link href="/movimientos" prefetch className="tipo-etiqueta text-lulo-texto">
                        Ver todos
                    </Link>
                </div>
                {latest.length === 0 ? (
                    <Empty>Aún no hay movimientos. Anota el primero y empezamos la cuenta.</Empty>
                ) : (
                    <>
                        <span className="tipo-recibo text-tinta-suave uppercase">
                            {dayLabel(latest[0].occurred_on, today)}
                        </span>
                        <ul className="rounded-radio-lg bg-papel-alto px-espacio-4">
                            {latest.map((movement) => (
                                <MovementRow key={movement.id} movement={movement} />
                            ))}
                        </ul>
                    </>
                )}
            </section>
        </AppLayout>
    );
}
