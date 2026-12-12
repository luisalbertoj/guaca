import { Link, usePage } from '@inertiajs/react';
import type { ReactNode } from 'react';

import type { SharedProps } from '../types';

type Tab = { href: string; label: string };

const TABS: Tab[] = [
    { href: '/', label: 'Inicio' },
    { href: '/movimientos', label: 'Movs.' },
    { href: '/presupuestos', label: 'Plan' },
    { href: '/cuentas', label: 'Cuentas' },
];

function isActive(tab: Tab, url: string): boolean {
    const path = url.split('?')[0];
    if (tab.href === '/') return path === '/';
    return path === tab.href || path.startsWith(`${tab.href}/`);
}

/**
 * Page frame: header with the sign-out button, content and the emerald tab bar. The tabs prefetch
 * their pages as soon as the frame mounts (a phone has no hover), so a tap shows the page at once. Titles come from
 * the server (`head::merge` in each handler), so crawlers and the first paint see them too.
 */
export default function AppLayout({ children }: { children: ReactNode }) {
    const page = usePage<SharedProps>();
    const { toast } = page.flash;
    const name = page.props.auth.user?.name;

    return (
        <div className="mx-auto flex min-h-screen max-w-xl flex-col">
            <header className="flex items-center justify-between px-espacio-5 pt-espacio-6">
                <Link
                    href="/sesion"
                    prefetch="mount"
                    className="tipo-recibo flex min-h-toque-min items-center text-tinta-suave uppercase underline-offset-4 hover:underline"
                >
                    {name ? `Hola, ${name}` : 'Guaca'}
                </Link>
                <Link
                    href="/salir"
                    method="post"
                    as="button"
                    className="tipo-etiqueta min-h-toque-min rounded-radio-pildora px-espacio-3 text-tinta-suave"
                >
                    Cerrar sesión
                </Link>
            </header>

            {typeof toast === 'string' && (
                <div
                    role="status"
                    className="tipo-cuerpo-fuerte mx-espacio-5 mt-espacio-3 rounded-radio-lg bg-limon-suave px-espacio-4 py-espacio-3 text-tinta"
                >
                    {toast}
                </div>
            )}

            <main className="flex flex-1 flex-col gap-espacio-6 px-espacio-5 pt-espacio-4 pb-espacio-6">
                {children}
            </main>

            <nav
                aria-label="Secciones"
                className="sticky bottom-0 flex h-barra-pestanas items-center justify-around bg-esmeralda px-espacio-3"
            >
                {TABS.map((tab) => {
                    const active = isActive(tab, page.url);
                    return (
                        <Link
                            key={tab.href}
                            href={tab.href}
                            prefetch="mount"
                            aria-current={active ? 'page' : undefined}
                            className={`tipo-etiqueta flex min-h-toque-min min-w-toque-min items-center justify-center px-espacio-3 ${
                                active ? 'text-lulo' : 'text-claro-papel'
                            }`}
                        >
                            {tab.label}
                        </Link>
                    );
                })}
                <Link
                    href="/movimientos/nuevo"
                    prefetch="mount"
                    aria-label="Nuevo movimiento"
                    className="tipo-titulo-md flex size-toque-min items-center justify-center rounded-radio-pildora border-[length:var(--trazo-sticker)] border-contorno bg-lulo text-sobre-color shadow-sombra-sticker-sm active:translate-y-espacio-1 active:shadow-none"
                >
                    +
                </Link>
            </nav>
        </div>
    );
}
