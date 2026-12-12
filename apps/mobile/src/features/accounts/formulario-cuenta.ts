import type { AccountType } from '@/db/schema';
import { parseMoney, toMinorNumber } from '@/features/money/money';

/** What the «Nueva cuenta» form holds while the person types. */
export type FormularioCuenta = {
  nombre: string;
  tipo: AccountType | null;
  /** Current balance; for a credit card, what is owed today, written as a positive amount. */
  saldo: string;
  diaCorte: string;
};

export function formularioCuentaInicial(): FormularioCuenta {
  return { nombre: '', tipo: null, saldo: '', diaCorte: '' };
}

export type CuentaNueva = {
  name: string;
  type: AccountType;
  currency: 'COP';
  openingBalanceMinor: number;
  statementDay: number | null;
};

export type ResultadoCuenta = { ok: true; cuenta: CuentaNueva } | { ok: false; error: string };

const falla = (error: string): ResultadoCuenta => ({ ok: false, error });

/**
 * Turns the form into a new account, or a short message saying what to fix.
 * Accounts are in COP for now: totals and net worth only add COP (docs/decisiones.md).
 */
export function armarCuenta(f: FormularioCuenta, existentes: readonly { name: string }[]): ResultadoCuenta {
  const name = f.nombre.trim();
  if (!name) return falla('Escribe un nombre para la cuenta');
  if (existentes.some((c) => c.name.trim().toLowerCase() === name.toLowerCase())) {
    return falla('Ya tienes una cuenta con ese nombre');
  }
  if (!f.tipo) return falla('Elige el tipo de cuenta');

  let saldo = 0;
  if (f.saldo.trim()) {
    try {
      saldo = toMinorNumber(parseMoney(f.saldo, 'COP'));
    } catch (error) {
      return falla(error instanceof Error ? error.message : 'Escribe un monto válido');
    }
  }

  let statementDay: number | null = null;
  if (f.tipo === 'credito') {
    saldo = -Math.abs(saldo);
    if (f.diaCorte.trim()) {
      const dia = Number(f.diaCorte.trim());
      if (!Number.isInteger(dia) || dia < 1 || dia > 31) return falla('El día de corte va de 1 a 31');
      statementDay = dia;
    }
  }

  return {
    ok: true,
    cuenta: { name, type: f.tipo, currency: 'COP', openingBalanceMinor: saldo === 0 ? 0 : saldo, statementDay },
  };
}
