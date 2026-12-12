import type { Account, Category } from '@/db/schema';
import { currencyCode, parseMoney } from '@/features/money/money';

import type { MovementKind, NewMovement } from './ledger';

/** What the «Nuevo movimiento» form holds while the person types. */
export type Formulario = {
  tipo: MovementKind;
  monto: string;
  categoriaId: string | null;
  cuentaId: string | null;
  origenId: string | null;
  destinoId: string | null;
  fecha: string;
  descripcion: string;
  nota: string;
};

export function formularioInicial(hoy: string): Formulario {
  return {
    tipo: 'gasto',
    monto: '',
    categoriaId: null,
    cuentaId: null,
    origenId: null,
    destinoId: null,
    fecha: hoy,
    descripcion: '',
    nota: '',
  };
}

export type Resultado = { ok: true; movimiento: NewMovement } | { ok: false; error: string };

function falla(error: string): Resultado {
  return { ok: false, error };
}

/** Turns the form into a movement, or a short message saying what to fix. */
export function armarMovimiento(f: Formulario, cuentas: readonly Account[], categorias: readonly Category[]): Resultado {
  const cuenta = (id: string | null) => cuentas.find((c) => c.id === id);
  const principal = f.tipo === 'traslado' ? cuenta(f.origenId) : cuenta(f.cuentaId);
  const moneda = currencyCode(principal?.currency ?? 'COP');

  let amount;
  try {
    amount = parseMoney(f.monto, moneda);
  } catch (error) {
    return falla(error instanceof Error ? error.message : 'Escribe un monto válido');
  }
  if (amount.minor <= 0n) return falla('El monto debe ser mayor que cero');

  const note = f.nota.trim() || null;
  if (f.tipo === 'traslado') {
    if (!principal) return falla('Elige la cuenta de origen');
    const destino = cuenta(f.destinoId);
    if (!destino) return falla('Elige la cuenta de destino');
    return {
      ok: true,
      movimiento: {
        kind: 'traslado',
        fromAccountId: principal.id,
        toAccountId: destino.id,
        amount,
        occurredOn: f.fecha,
        description: f.descripcion.trim() || 'Traslado',
        note,
      },
    };
  }

  if (!principal) return falla('Elige una cuenta');
  const categoria = categorias.find((c) => c.id === f.categoriaId);
  return {
    ok: true,
    movimiento: {
      kind: f.tipo,
      accountId: principal.id,
      categoryId: categoria?.id ?? null,
      amount,
      occurredOn: f.fecha,
      description: f.descripcion.trim() || categoria?.name || (f.tipo === 'gasto' ? 'Gasto' : 'Ingreso'),
      note,
    },
  };
}
