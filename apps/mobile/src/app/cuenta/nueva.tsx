import { router } from 'expo-router';
import { useState } from 'react';

import { useDb } from '@/db/BaseLocal';
import { createAccount } from '@/db/repository';
import type { AccountType } from '@/db/schema';
import { armarCuenta, formularioCuentaInicial, type FormularioCuenta } from '@/features/accounts/formulario-cuenta';
import { useDatosLocales } from '@/features/accounts/use-cuentas';
import { BotonPrincipal, Campo, GrupoChips } from '@/ui/controles';
import { ErrorFormulario, HojaFormulario, Seccion } from '@/ui/HojaFormulario';
import { Texto } from '@/ui/Texto';

const TIPOS: readonly { valor: AccountType; texto: string }[] = [
  { valor: 'ahorros', texto: 'Ahorros' },
  { valor: 'billetera', texto: 'Billetera digital' },
  { valor: 'efectivo', texto: 'Efectivo' },
  { valor: 'credito', texto: 'Tarjeta de crédito' },
];

export default function NuevaCuenta() {
  const db = useDb();
  const { cuentas } = useDatosLocales();
  const [form, setForm] = useState<FormularioCuenta>(formularioCuentaInicial);
  const [error, setError] = useState<string | null>(null);
  const esCredito = form.tipo === 'credito';

  const cambiar = (cambios: Partial<FormularioCuenta>) => {
    setForm((f) => ({ ...f, ...cambios }));
    setError(null);
  };

  const guardar = () => {
    const resultado = armarCuenta(form, cuentas);
    if (!resultado.ok) {
      setError(resultado.error);
      return;
    }
    try {
      createAccount(db, resultado.cuenta);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No pudimos guardar la cuenta');
      return;
    }
    if (router.canGoBack()) router.back();
    else router.replace('/cuentas');
  };

  return (
    <HojaFormulario titulo="Nueva cuenta" alCerrar="/cuentas">
      <Campo
        etiqueta="Nombre"
        placeholder="Bancolombia, Nequi, Billetera…"
        value={form.nombre}
        onChangeText={(nombre) => cambiar({ nombre })}
        autoFocus
        testID="nombre-cuenta"
      />
      <Seccion titulo="Tipo">
        <GrupoChips etiqueta="Tipo de cuenta" opciones={TIPOS} valor={form.tipo} onChange={(tipo) => cambiar({ tipo })} />
      </Seccion>
      <Campo
        etiqueta={esCredito ? 'Deuda de hoy en COP' : 'Saldo de hoy en COP'}
        placeholder="0"
        value={form.saldo}
        onChangeText={(saldo) => cambiar({ saldo })}
        keyboardType="decimal-pad"
        inputMode="decimal"
        testID="saldo-cuenta"
      />
      {esCredito ? (
        <Campo
          etiqueta="Día de corte"
          placeholder="Opcional, de 1 a 31"
          value={form.diaCorte}
          onChangeText={(diaCorte) => cambiar({ diaCorte })}
          keyboardType="number-pad"
          inputMode="numeric"
          testID="dia-corte"
        />
      ) : null}
      <Texto variante="nota" color="tintaSuave">
        Por ahora las cuentas van en pesos colombianos. Se guarda en tu teléfono. Se sincroniza al tener señal.
      </Texto>
      <ErrorFormulario mensaje={error} />
      <BotonPrincipal onPress={guardar} testID="guardar-cuenta">
        Guardar cuenta
      </BotonPrincipal>
    </HojaFormulario>
  );
}
