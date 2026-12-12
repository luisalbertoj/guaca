import { Link } from '@inertiajs/react';

import BigAmount from '../components/BigAmount';
import Empty from '../components/Empty';
import AppLayout from '../layouts/AppLayout';
import { formatMoney } from '../lib/money';
import type { AccountBalance, Total } from '../types';

type Props = { accounts: AccountBalance[]; net_worth: Total[] };

const TYPE_LABELS: Record<string, string> = {
    ahorros: 'Ahorros',
    billetera: 'Billetera digital',
    efectivo: 'Efectivo',
    credito: 'Tarjeta de crédito',
};

export default function Cuentas({ accounts, net_worth }: Props) {
    const count = accounts.length === 1 ? '1 cuenta' : `${accounts.length} cuentas`;

    return (
        <AppLayout>
            <div className="flex items-end justify-between gap-espacio-3">
                <div className="flex flex-col gap-espacio-1">
                    <span className="tipo-recibo text-tinta-suave uppercase">{count}</span>
                    <h1 className="tipo-titulo-lg">Cuentas</h1>
                </div>
                <Link
                    href="/cuentas/nueva"
                    className="tipo-cuerpo-fuerte flex min-h-toque-min items-center rounded-radio-pildora border-[length:var(--trazo-sticker)] border-contorno bg-lulo px-espacio-4 text-sobre-color shadow-sombra-sticker-sm"
                >
                    Nueva cuenta
                </Link>
            </div>

            <section className="flex flex-col gap-espacio-2 rounded-radio-xl bg-esmeralda p-espacio-6 text-claro-papel">
                <span className="tipo-recibo uppercase">Patrimonio neto</span>
                {net_worth.length === 0 ? (
                    <BigAmount amountMinor="0" currency="COP" />
                ) : (
                    net_worth.map((total, index) =>
                        index === 0 ? (
                            <BigAmount
                                key={total.currency}
                                amountMinor={total.amount_minor}
                                currency={total.currency}
                            />
                        ) : (
                            <span key={total.currency} className="tipo-cifra">
                                {formatMoney(total.amount_minor, total.currency)}
                            </span>
                        ),
                    )
                )}
            </section>

            {accounts.length === 0 ? (
                <Empty>Aún no tienes cuentas. Crea la primera con «Nueva cuenta».</Empty>
            ) : (
                <ul className="flex flex-col gap-espacio-3">
                    {accounts.map((account) => (
                        <li
                            key={account.id}
                            className="flex items-center justify-between gap-espacio-3 rounded-radio-lg bg-papel-alto p-espacio-4"
                        >
                            <div className="flex min-w-0 flex-col">
                                <span className="tipo-cuerpo-fuerte truncate">{account.name}</span>
                                <span className="tipo-nota text-tinta-suave">
                                    {TYPE_LABELS[account.type] ?? account.type} · {account.currency}
                                </span>
                            </div>
                            <span className="tipo-cifra shrink-0">
                                {formatMoney(account.balance_minor, account.currency)}
                            </span>
                        </li>
                    ))}
                </ul>
            )}
        </AppLayout>
    );
}
