import { Head, Link } from '@inertiajs/react';

type Props = {
    error: {
        status: number;
        message: string;
    };
};

const MESSAGES: Record<number, string> = {
    403: 'No tienes acceso a esta página.',
    404: 'No encontramos esta página.',
    419: 'La página venció. Vuelve a intentarlo.',
    429: 'Fueron muchos intentos seguidos. Espera un minuto y vuelve a intentarlo.',
};

export default function Error({ error }: Props) {
    const message = MESSAGES[error.status] ?? 'Algo salió mal de nuestro lado. Vuelve a intentarlo en un rato.';

    return (
        <div className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-espacio-4 px-espacio-5">
            <Head title={`${error.status} · Guaca`} />
            <span className="tipo-recibo text-tinta-suave uppercase">Error {error.status}</span>
            <h1 className="tipo-titulo-lg">{message}</h1>
            <Link href="/" className="tipo-cuerpo-fuerte text-lulo-texto">
                Ir al inicio
            </Link>
        </div>
    );
}
