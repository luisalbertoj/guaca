import { armarCuenta, formularioCuentaInicial, type FormularioCuenta } from '../formulario-cuenta';

const form = (cambios: Partial<FormularioCuenta>): FormularioCuenta => ({ ...formularioCuentaInicial(), ...cambios });
const existentes = [{ name: 'Ahorros' }];

describe('armarCuenta', () => {
  it('builds a COP account with its current balance in minor units', () => {
    expect(armarCuenta(form({ nombre: ' Nequi ', tipo: 'billetera', saldo: '1.320.000' }), existentes)).toEqual({
      ok: true,
      cuenta: { name: 'Nequi', type: 'billetera', currency: 'COP', openingBalanceMinor: 132_000_000, statementDay: null },
    });
  });

  it('starts at zero when the balance is left empty', () => {
    expect(armarCuenta(form({ nombre: 'Efectivo', tipo: 'efectivo' }), existentes)).toMatchObject({
      ok: true,
      cuenta: { openingBalanceMinor: 0 },
    });
  });

  it('stores what is owed on a credit card as a negative balance, with its statement day', () => {
    expect(
      armarCuenta(form({ nombre: 'Visa', tipo: 'credito', saldo: '317.000', diaCorte: '25' }), existentes),
    ).toMatchObject({ ok: true, cuenta: { openingBalanceMinor: -31_700_000, statementDay: 25 } });
  });

  it('ignores the statement day on accounts that are not credit cards', () => {
    expect(armarCuenta(form({ nombre: 'Caja', tipo: 'efectivo', diaCorte: '25' }), existentes)).toMatchObject({
      ok: true,
      cuenta: { statementDay: null },
    });
  });

  it('explains what to fix, without exclamation marks', () => {
    expect(armarCuenta(form({ nombre: '  ', tipo: 'ahorros' }), existentes)).toEqual({
      ok: false,
      error: 'Escribe un nombre para la cuenta',
    });
    expect(armarCuenta(form({ nombre: 'ahorros', tipo: 'ahorros' }), existentes)).toEqual({
      ok: false,
      error: 'Ya tienes una cuenta con ese nombre',
    });
    expect(armarCuenta(form({ nombre: 'Nueva' }), existentes)).toEqual({ ok: false, error: 'Elige el tipo de cuenta' });
    expect(armarCuenta(form({ nombre: 'Nueva', tipo: 'ahorros', saldo: 'mucho' }), existentes)).toEqual({
      ok: false,
      error: 'Escribe un monto válido',
    });
    expect(armarCuenta(form({ nombre: 'Visa', tipo: 'credito', diaCorte: '32' }), existentes)).toEqual({
      ok: false,
      error: 'El día de corte va de 1 a 31',
    });
  });
});
