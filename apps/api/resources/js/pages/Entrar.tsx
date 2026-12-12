import { Form, Link } from '@inertiajs/react';

import Field, { inputClass } from '../components/Field';

export default function Entrar() {
    return (
        <div className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-espacio-6 px-espacio-5 py-espacio-6">
            <div className="flex flex-col gap-espacio-2">
                <span className="tipo-recibo text-tinta-suave uppercase">Guaca en la web</span>
                <h1 className="tipo-titulo-lg">Entra a tu cuenta</h1>
                <p className="tipo-cuerpo text-tinta-suave">
                    Si ya usas la app, entra con el mismo correo y contraseña.
                </p>
            </div>

            <Form action="/entrar" method="post" resetOnError={['password']} className="flex flex-col gap-espacio-4">
                {({ errors, processing }) => (
                    <>
                        <Field label="Correo" error={errors.email}>
                            <input
                                type="email"
                                name="email"
                                autoComplete="email"
                                required
                                className={inputClass(errors.email)}
                            />
                        </Field>

                        <Field label="Contraseña" error={errors.password}>
                            <input
                                type="password"
                                name="password"
                                autoComplete="current-password"
                                required
                                className={inputClass(errors.password)}
                            />
                        </Field>

                        <label className="tipo-cuerpo flex min-h-toque-min items-center gap-espacio-2">
                            <input
                                type="checkbox"
                                name="remember"
                                value="1"
                                className="size-espacio-5 accent-esmeralda"
                            />
                            Mantener la sesión abierta
                        </label>

                        <button
                            type="submit"
                            disabled={processing}
                            className="tipo-cuerpo-fuerte h-boton-alto rounded-radio-pildora border-[length:var(--trazo-sticker)] border-contorno bg-lulo text-sobre-color shadow-sombra-sticker active:translate-y-espacio-1 active:shadow-none disabled:opacity-60"
                        >
                            {processing ? 'Entrando…' : 'Entrar'}
                        </button>
                    </>
                )}
            </Form>

            <p className="tipo-cuerpo text-center text-tinta-suave">
                ¿Aún no tienes cuenta?{' '}
                <Link href="/registro" className="tipo-cuerpo-fuerte text-tinta underline">
                    Créala aquí
                </Link>
            </p>
        </div>
    );
}
