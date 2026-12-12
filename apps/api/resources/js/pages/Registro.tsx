import { Form, Link } from '@inertiajs/react';

import Field, { inputClass } from '../components/Field';

export default function Registro() {
    return (
        <div className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-espacio-6 px-espacio-5 py-espacio-6">
            <div className="flex flex-col gap-espacio-2">
                <span className="tipo-recibo text-tinta-suave uppercase">Guaca en la web</span>
                <h1 className="tipo-titulo-lg">Crea tu cuenta</h1>
                <p className="tipo-cuerpo text-tinta-suave">
                    Con este correo y contraseña también entras en la app, y ves los mismos datos.
                </p>
            </div>

            <Form action="/registro" method="post" resetOnError={['password']} className="flex flex-col gap-espacio-4">
                {({ errors, processing }) => (
                    <>
                        <Field label="Nombre" error={errors.name}>
                            <input
                                name="name"
                                autoComplete="name"
                                maxLength={255}
                                required
                                className={inputClass(errors.name)}
                            />
                        </Field>

                        <Field label="Correo" error={errors.email}>
                            <input
                                type="email"
                                name="email"
                                autoComplete="email"
                                required
                                className={inputClass(errors.email)}
                            />
                        </Field>

                        <Field label="Contraseña (mínimo 8 caracteres)" error={errors.password}>
                            <input
                                type="password"
                                name="password"
                                autoComplete="new-password"
                                minLength={8}
                                required
                                className={inputClass(errors.password)}
                            />
                        </Field>

                        <button
                            type="submit"
                            disabled={processing}
                            className="tipo-cuerpo-fuerte h-boton-alto rounded-radio-pildora border-[length:var(--trazo-sticker)] border-contorno bg-lulo text-sobre-color shadow-sombra-sticker active:translate-y-espacio-1 active:shadow-none disabled:opacity-60"
                        >
                            {processing ? 'Creando tu cuenta…' : 'Crear cuenta'}
                        </button>
                    </>
                )}
            </Form>

            <p className="tipo-cuerpo text-center text-tinta-suave">
                ¿Ya tienes cuenta?{' '}
                <Link href="/entrar" className="tipo-cuerpo-fuerte text-tinta underline">
                    Entra
                </Link>
            </p>
        </div>
    );
}
