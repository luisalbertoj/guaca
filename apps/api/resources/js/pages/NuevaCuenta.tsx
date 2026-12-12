import { Form, Link } from '@inertiajs/react';
import { useState } from 'react';

import Field, { inputClass } from '../components/Field';
import AppLayout from '../layouts/AppLayout';

const TYPES = [
    { value: 'ahorros', label: 'Ahorros' },
    { value: 'billetera', label: 'Billetera digital' },
    { value: 'efectivo', label: 'Efectivo' },
    { value: 'credito', label: 'Tarjeta de crédito' },
] as const;

export default function NuevaCuenta() {
    const [type, setType] = useState<string>('ahorros');
    const isCredit = type === 'credito';

    return (
        <AppLayout>
            <h1 className="tipo-titulo-lg">Nueva cuenta</h1>

            <Form action="/cuentas" method="post" className="flex flex-col gap-espacio-4">
                {({ errors, processing }) => (
                    <>
                        <Field label="Nombre" error={errors.name}>
                            <input
                                name="name"
                                maxLength={255}
                                placeholder="Bancolombia, Nequi, Billetera…"
                                required
                                className={inputClass(errors.name)}
                            />
                        </Field>

                        <fieldset className="grid grid-cols-2 gap-espacio-2">
                            <legend className="tipo-etiqueta mb-espacio-1">Tipo</legend>
                            {TYPES.map((option) => (
                                <label
                                    key={option.value}
                                    className={`tipo-cuerpo-fuerte flex min-h-toque-min cursor-pointer items-center justify-center rounded-radio-pildora border-[length:var(--trazo-sticker)] border-contorno px-espacio-3 text-center ${
                                        type === option.value
                                            ? 'bg-lulo text-sobre-color shadow-sombra-sticker-sm'
                                            : 'bg-papel-alto text-tinta'
                                    }`}
                                >
                                    <input
                                        type="radio"
                                        name="account_type"
                                        value={option.value}
                                        checked={type === option.value}
                                        onChange={() => setType(option.value)}
                                        className="sr-only"
                                    />
                                    {option.label}
                                </label>
                            ))}
                        </fieldset>
                        {errors.account_type && (
                            <span className="tipo-nota text-guayaba-texto">{errors.account_type}</span>
                        )}

                        <Field
                            label={isCredit ? 'Deuda de hoy en COP (opcional)' : 'Saldo de hoy en COP (opcional)'}
                            error={errors.opening_balance}
                        >
                            <input
                                name="opening_balance"
                                inputMode="decimal"
                                placeholder="0"
                                className={`${inputClass(errors.opening_balance)} tipo-monto-lg h-auto py-espacio-3`}
                            />
                        </Field>

                        {isCredit ? (
                            <Field label="Día de corte (opcional)" error={errors.statement_day}>
                                <input
                                    name="statement_day"
                                    inputMode="numeric"
                                    placeholder="15"
                                    maxLength={2}
                                    className={inputClass(errors.statement_day)}
                                />
                            </Field>
                        ) : (
                            <input type="hidden" name="statement_day" value="" />
                        )}

                        <button
                            type="submit"
                            disabled={processing}
                            className="tipo-cuerpo-fuerte h-boton-alto rounded-radio-pildora border-[length:var(--trazo-sticker)] border-contorno bg-lulo text-sobre-color shadow-sombra-sticker active:translate-y-espacio-1 active:shadow-none disabled:opacity-60"
                        >
                            {processing ? 'Guardando…' : 'Crear cuenta'}
                        </button>

                        <Link href="/cuentas" className="tipo-cuerpo-fuerte self-center py-espacio-3 text-tinta-suave">
                            Cancelar
                        </Link>
                    </>
                )}
            </Form>
        </AppLayout>
    );
}
