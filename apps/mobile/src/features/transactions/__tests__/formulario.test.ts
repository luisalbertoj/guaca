import type { Account, Category } from '@/db/schema';
import { money } from '@/features/money/money';

import { type Formulario, armarMovimiento, formularioInicial } from '../formulario';

const NOW = '2026-12-12T15:00:00.000Z';
const base = { updatedAt: NOW, deletedAt: null, version: 1 };
const cuentas: Account[] = [
  { ...base, id: 'efectivo', name: 'Efectivo', type: 'efectivo', currency: 'COP', openingBalanceMinor: 0, statementDay: null },
  { ...base, id: 'ahorros', name: 'Ahorros', type: 'ahorros', currency: 'COP', openingBalanceMinor: 0, statementDay: null },
];
const categorias: Category[] = [
  { ...base, id: 'transporte', name: 'Transporte', kind: 'gasto', parentId: null, icon: 'car', color: 'cielo' },
];

const form = (cambios: Partial<Formulario>): Formulario => ({ ...formularioInicial('2026-12-12'), ...cambios });

describe('armarMovimiento', () => {
  it('builds an expense in the account currency, named after its category when there is no description', () => {
    const resultado = armarMovimiento(
      form({ tipo: 'gasto', monto: '12.500', categoriaId: 'transporte', cuentaId: 'efectivo' }),
      cuentas,
      categorias,
    );
    expect(resultado).toEqual({
      ok: true,
      movimiento: {
        kind: 'gasto',
        accountId: 'efectivo',
        categoryId: 'transporte',
        amount: money(1_250_000n, 'COP'),
        occurredOn: '2026-12-12',
        description: 'Transporte',
        note: null,
      },
    });
  });

  it('builds a transfer between two accounts', () => {
    const resultado = armarMovimiento(
      form({ tipo: 'traslado', monto: '200.000', origenId: 'ahorros', destinoId: 'efectivo', descripcion: 'Retiro' }),
      cuentas,
      categorias,
    );
    expect(resultado).toMatchObject({
      ok: true,
      movimiento: { kind: 'traslado', fromAccountId: 'ahorros', toAccountId: 'efectivo', amount: money(20_000_000n, 'COP') },
    });
  });

  it('explains what is missing, without exclamation marks', () => {
    expect(armarMovimiento(form({ tipo: 'gasto', monto: '', cuentaId: 'efectivo' }), cuentas, categorias)).toEqual({
      ok: false,
      error: 'Escribe un monto válido',
    });
    expect(armarMovimiento(form({ tipo: 'gasto', monto: '1.000' }), cuentas, categorias)).toEqual({
      ok: false,
      error: 'Elige una cuenta',
    });
    expect(
      armarMovimiento(form({ tipo: 'traslado', monto: '1.000', origenId: 'ahorros' }), cuentas, categorias),
    ).toEqual({ ok: false, error: 'Elige la cuenta de destino' });
  });
});
