import { Form, Link } from '@inertiajs/react';
import { useState } from 'react';

import Field, { inputClass } from '../components/Field';
import AppLayout from '../layouts/AppLayout';
import { formatMoney } from '../lib/money';
import type { AccountBalance, CategoryOption } from '../types';

type Kind = 'gasto' | 'ingreso' | 'traslado';

type Props = { accounts: AccountBalance[]; categories: CategoryOption[]; today: string };

const KINDS: { value: Kind; label: string }[] = [
    { value: 'gasto', label: 'Gasto' },
    { value: 'ingreso', label: 'Ingreso' },
    { value: 'traslado', label: 'Traslado' },
];

export default function NuevoMovimiento({ accounts, categories, today }: Props) {
    const [kind, setKind] = useState<Kind>('gasto');
    const [accountId, setAccountId] = useState(accounts[0]?.id ?? '');
    const currency = accounts.find((account) => account.id === accountId)?.currency ?? 'COP';
    const options = categories.filter((category) => category.kind === kind);
    const isTransfer = kind === 'traslado';
    // A transfer goes to another account in the same currency, as in the app.
    const destinations = accounts.filter((account) => account.id !== accountId && account.currency === currency);

    if (accounts.length === 0) {
        return (
            <AppLayout>
                <h1 className="tipo-titulo-lg">Nuevo movimiento</h1>
                <p className="tipo-cuerpo-lg text-tinta-suave">
                    Primero crea una cuenta de dinero: efectivo, banco o tarjeta.
                </p>
                <Link
                    href="/cuentas/nueva"
                    className="tipo-cuerpo-fuerte flex h-boton-alto items-center justify-center rounded-radio-pildora border-[length:var(--trazo-sticker)] border-contorno bg-lulo text-sobre-color shadow-sombra-sticker"
                >
                    Crear cuenta
                </Link>
            </AppLayout>
        );
    }

    return (
        <AppLayout>
            <h1 className="tipo-titulo-lg">Nuevo movimiento</h1>

            <Form action="/movimientos" method="post" className="flex flex-col gap-espacio-4">
                {({ errors, processing }) => (
                    <>
                        <fieldset className="flex gap-espacio-2">
                            <legend className="sr-only">Tipo</legend>
                            {KINDS.map((option) => (
                                <label
                                    key={option.value}
                                    className={`tipo-cuerpo-fuerte flex min-h-toque-min flex-1 cursor-pointer items-center justify-center rounded-radio-pildora border-[length:var(--trazo-sticker)] border-contorno ${
                                        kind === option.value
                                            ? 'bg-lulo text-sobre-color shadow-sombra-sticker-sm'
                                            : 'bg-papel-alto text-tinta'
                                    }`}
                                >
                                    <input
                                        type="radio"
                                        name="kind"
                                        value={option.value}
                                        checked={kind === option.value}
                                        onChange={() => setKind(option.value)}
                                        className="sr-only"
                                    />
                                    {option.label}
                                </label>
                            ))}
                        </fieldset>
                        {errors.kind && <span className="tipo-nota text-guayaba-texto">{errors.kind}</span>}

                        <Field label={`Monto en ${currency}`} error={errors.amount}>
                            <input
                                name="amount"
                                inputMode="decimal"
                                placeholder="45.000"
                                required
                                className={`${inputClass(errors.amount)} tipo-monto-lg h-auto py-espacio-3`}
                            />
                        </Field>

                        <Field label={isTransfer ? 'Desde' : 'Cuenta'} error={errors.account_id}>
                            <select
                                name="account_id"
                                value={accountId}
                                onChange={(event) => setAccountId(event.target.value)}
                                className={inputClass(errors.account_id)}
                            >
                                {accounts.map((account) => (
                                    <option key={account.id} value={account.id}>
                                        {account.name} · {formatMoney(account.balance_minor, account.currency)}
                                    </option>
                                ))}
                            </select>
                        </Field>

                        {isTransfer ? (
                            <Field label="Hacia" error={errors.to_account_id}>
                                {destinations.length === 0 ? (
                                    <span className="tipo-cuerpo text-tinta-suave">
                                        Necesitas otra cuenta en {currency} para hacer un traslado.
                                    </span>
                                ) : (
                                    <select
                                        key={accountId}
                                        name="to_account_id"
                                        defaultValue={destinations[0].id}
                                        className={inputClass(errors.to_account_id)}
                                    >
                                        {destinations.map((account) => (
                                            <option key={account.id} value={account.id}>
                                                {account.name} · {formatMoney(account.balance_minor, account.currency)}
                                            </option>
                                        ))}
                                    </select>
                                )}
                            </Field>
                        ) : (
                            <Field label="Categoría" error={errors.category_id}>
                                <select
                                    key={kind}
                                    name="category_id"
                                    defaultValue=""
                                    className={inputClass(errors.category_id)}
                                >
                                    <option value="">Sin categoría</option>
                                    {options.map((category) => (
                                        <option key={category.id} value={category.id}>
                                            {category.name}
                                        </option>
                                    ))}
                                </select>
                            </Field>
                        )}

                        <Field label="Fecha" error={errors.occurred_on}>
                            <input
                                type="date"
                                name="occurred_on"
                                defaultValue={today}
                                required
                                className={inputClass(errors.occurred_on)}
                            />
                        </Field>

                        <Field label="Descripción (opcional)" error={errors.description}>
                            <input
                                name="description"
                                maxLength={255}
                                placeholder={isTransfer ? 'Traslado' : 'Almuerzo'}
                                className={inputClass(errors.description)}
                            />
                        </Field>

                        <Field label="Nota (opcional)" error={errors.note}>
                            <textarea
                                name="note"
                                maxLength={1000}
                                rows={2}
                                className={`${inputClass(errors.note)} h-auto py-espacio-3`}
                            />
                        </Field>

                        <button
                            type="submit"
                            disabled={processing}
                            className="tipo-cuerpo-fuerte h-boton-alto rounded-radio-pildora border-[length:var(--trazo-sticker)] border-contorno bg-lulo text-sobre-color shadow-sombra-sticker active:translate-y-espacio-1 active:shadow-none disabled:opacity-60"
                        >
                            {processing ? 'Guardando…' : isTransfer ? 'Guardar traslado' : 'Guardar movimiento'}
                        </button>

                        <Link
                            href="/movimientos"
                            className="tipo-cuerpo-fuerte self-center py-espacio-3 text-tinta-suave"
                        >
                            Cancelar
                        </Link>
                    </>
                )}
            </Form>
        </AppLayout>
    );
}
