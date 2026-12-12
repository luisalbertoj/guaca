import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { useMemo } from 'react';

import { useDb } from '@/db/BaseLocal';
import { listAccounts, listCategories, listTransactions } from '@/db/repository';
import type { Account, AccountType } from '@/db/schema';
import { type Money, addMoney, negateMoney, zero } from '@/features/money/money';
import { accountBalance } from '@/features/transactions/ledger';

export type CuentaConSaldo = Account & { saldo: Money };

/** Live view of the local database: re-renders when any of these tables change. */
export function useDatosLocales() {
  const db = useDb();
  const cuentas = useLiveQuery(listAccounts(db));
  const categorias = useLiveQuery(listCategories(db));
  const movimientos = useLiveQuery(listTransactions(db));
  return {
    cuentas: cuentas.data,
    categorias: categorias.data,
    movimientos: movimientos.data,
    error: cuentas.error ?? categorias.error ?? movimientos.error,
  };
}

export function useCuentas() {
  const { cuentas, movimientos, error } = useDatosLocales();
  return useMemo(() => {
    const conSaldo: CuentaConSaldo[] = cuentas.map((c) => ({ ...c, saldo: accountBalance(c, movimientos) }));
    // MVP: one currency (COP). Multi-currency net worth needs exchange rates (phase 2).
    let activos = zero('COP');
    let deudas = zero('COP');
    for (const c of conSaldo) {
      if (c.saldo.currency !== 'COP') continue;
      if (c.saldo.minor >= 0n) activos = addMoney(activos, c.saldo);
      else deudas = addMoney(deudas, negateMoney(c.saldo));
    }
    return { cuentas: conSaldo, activos, deudas, patrimonio: addMoney(activos, negateMoney(deudas)), error };
  }, [cuentas, movimientos, error]);
}

const TIPOS: Record<AccountType, string> = {
  ahorros: 'Ahorros',
  billetera: 'Billetera',
  efectivo: 'Efectivo',
  credito: 'Crédito',
};

/** «Ahorros · COP», or «Corte el 25 · COP» for a credit card. */
export function detalleCuenta(cuenta: Pick<Account, 'type' | 'currency' | 'statementDay'>): string {
  const primero = cuenta.type === 'credito' && cuenta.statementDay ? `Corte el ${cuenta.statementDay}` : TIPOS[cuenta.type];
  return `${primero} · ${cuenta.currency}`;
}
