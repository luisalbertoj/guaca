import { Link } from '@inertiajs/react';

import Empty from '../components/Empty';
import AppLayout from '../layouts/AppLayout';
import { timeAgo } from '../lib/time';

type Device = {
    id: number;
    name: string;
    platform: 'ios' | 'android' | 'web';
    last_used_at: string | null;
    created_at: string;
};

type Props = { user: { name: string; email: string }; devices: Device[]; now: string };

const PLATFORMS: Record<Device['platform'], string> = { ios: 'iOS', android: 'Android', web: 'Web' };

export default function Sesion({ user, devices, now }: Props) {
    const confirmSignOut = (device: Device) =>
        window.confirm(
            `¿Cerrar sesión en ${device.name}?\n\nEse dispositivo deja de sincronizar. Lo que tenga guardado no se borra de tu cuenta.`,
        );

    return (
        <AppLayout>
            <div className="flex flex-col gap-espacio-1">
                <span className="tipo-recibo text-tinta-suave uppercase">Sesión</span>
                <h1 className="tipo-titulo-lg">{user.name}</h1>
                <p className="tipo-cuerpo text-tinta-suave">{user.email}</p>
            </div>

            <section className="flex flex-col gap-espacio-3">
                <h2 className="tipo-titulo-md">Dispositivos</h2>
                <p className="tipo-cuerpo text-tinta-suave">
                    Aquí aparecen la app y los navegadores que sincronizan con tu cuenta.
                </p>
                {devices.length === 0 ? (
                    <Empty>Ningún dispositivo sincroniza con tu cuenta en este momento.</Empty>
                ) : (
                    <ul className="flex flex-col gap-espacio-2">
                        {devices.map((device) => (
                            <li
                                key={device.id}
                                className="flex items-center justify-between gap-espacio-3 rounded-radio-lg bg-papel-alto px-espacio-4 py-espacio-3"
                            >
                                <div className="flex min-w-0 flex-col">
                                    <span className="tipo-cuerpo-fuerte truncate">{device.name}</span>
                                    <span className="tipo-nota text-tinta-suave">
                                        {PLATFORMS[device.platform] ?? device.platform} ·{' '}
                                        {device.last_used_at
                                            ? `Usado ${timeAgo(device.last_used_at, now)}`
                                            : 'Sin uso todavía'}
                                    </span>
                                </div>
                                <Link
                                    href={`/sesion/dispositivos/${device.id}`}
                                    method="delete"
                                    as="button"
                                    preserveScroll
                                    onBefore={() => confirmSignOut(device)}
                                    className="tipo-etiqueta min-h-toque-min shrink-0 rounded-radio-pildora px-espacio-3 text-guayaba-texto"
                                >
                                    Cerrar sesión ahí
                                </Link>
                            </li>
                        ))}
                    </ul>
                )}
            </section>

            <Link
                href="/salir"
                method="post"
                as="button"
                className="tipo-cuerpo-fuerte h-boton-alto rounded-radio-pildora border-[length:var(--trazo-control)] border-borde-fuerte text-tinta"
            >
                Cerrar sesión en este navegador
            </Link>
        </AppLayout>
    );
}
