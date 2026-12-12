import type { ReactNode } from 'react';

/**
 * Classes for a text input or select, with the error border when the field has an error. The text is
 * `tipo-cuerpo-lg` (17px): iOS Safari zooms into any field under 16px on focus and stays zoomed,
 * which leaves the page scrolling sideways.
 */
export function inputClass(error?: string): string {
    return `tipo-cuerpo-lg h-boton-alto w-full rounded-radio-md border-[length:var(--trazo-control)] bg-papel-alto px-espacio-4 text-tinta focus:outline-[length:var(--trazo-sticker)] focus:outline-foco ${
        error ? 'border-guayaba' : 'border-borde-fuerte'
    }`;
}

/** A labeled form field with its error message under it (text, not only color). */
export default function Field({ label, error, children }: { label: string; error?: string; children: ReactNode }) {
    return (
        <label className="flex flex-col gap-espacio-1">
            <span className="tipo-etiqueta">{label}</span>
            {children}
            {error && <span className="tipo-nota text-guayaba-texto">{error}</span>}
        </label>
    );
}
