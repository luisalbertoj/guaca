import type { ReactNode } from 'react';

export default function Empty({ children }: { children: ReactNode }) {
    return <p className="tipo-cuerpo-lg py-espacio-4 text-tinta-suave">{children}</p>;
}
