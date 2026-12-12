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
        <AppLayout title="Cuentas">
            <div className="flex flex-col gap-espacio-1">
                <span className="tipo-recibo text-tinta-suave uppercase">{count}</span>
                <h1 className="tipo-titulo-lg">Cuentas</h1>
            </div>

            <section className="flex flex-col gap-espacio-2 rounded-radio-xl bg-esmeralda p-espacio-6 text-claro-papel">
                <span className="tipo-recibo uppercase">Patrimonio neto</span>
                {net_worth.length === 0 ? (
                    <span className="tipo-monto-xl">{formatMoney('0', 'COP')}</span>
                ) : (
                    net_worth.map((total, index) => (
                        <span key={total.currency} className={index === 0 ? 'tipo-monto-xl' : 'tipo-cifra'}>
                            {formatMoney(total.amount_minor, total.currency)}
                        </span>
                    ))
                )}
            </section>

            {accounts.length === 0 ? (
                <Empty>Aún no tienes cuentas. Créalas en la app y aparecen aquí.</Empty>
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
