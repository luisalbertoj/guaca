import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { detalleCuenta, useCuentas } from '@/features/accounts/use-cuentas';
import { formatMoney } from '@/features/money/money';
import { BotonPrincipal } from '@/ui/controles';
import { Pantalla } from '@/ui/Pantalla';
import { Tarjeta } from '@/ui/Tarjeta';
import { Texto } from '@/ui/Texto';
import { spacing } from '@/ui/theme';
import { Vacio } from '@/ui/Vacio';

function AgregarCuenta() {
  return (
    <BotonPrincipal onPress={() => router.push('/cuenta/nueva')} testID="agregar-cuenta">
      Agregar cuenta
    </BotonPrincipal>
  );
}

export default function Cuentas() {
  const { cuentas, activos, deudas, patrimonio } = useCuentas();

  if (cuentas.length === 0) {
    return (
      <Pantalla titulo="Cuentas">
        <Vacio mensaje="Aún no tienes cuentas. Agrega la primera para empezar." />
        <AgregarCuenta />
      </Pantalla>
    );
  }

  return (
    <Pantalla titulo="Cuentas" antetitulo={cuentas.length === 1 ? '1 cuenta' : `${cuentas.length} cuentas`}>
      <View style={styles.resumen}>
        <Texto variante="etiqueta" color="tintaSuave">
          Patrimonio neto
        </Texto>
        <Texto variante="montoLg" testID="patrimonio">
          {formatMoney(patrimonio)}
        </Texto>
        <Texto variante="nota" color="tintaSuave">
          Activos {formatMoney(activos)} · Deudas {formatMoney(deudas)}
        </Texto>
      </View>

      {cuentas.map((cuenta) => (
        <Tarjeta key={cuenta.id}>
          <View style={styles.fila} testID={`cuenta-${cuenta.name}`}>
            <View style={styles.nombre}>
              <Texto variante="cuerpoFuerte">{cuenta.name}</Texto>
              <Texto variante="nota" color="tintaSuave">
                {detalleCuenta(cuenta)}
              </Texto>
            </View>
            <Texto variante="cifra" testID={`saldo-${cuenta.name}`}>
              {formatMoney(cuenta.saldo)}
            </Texto>
          </View>
        </Tarjeta>
      ))}

      <AgregarCuenta />

      <Tarjeta>
        <Texto variante="tituloSm">Importa tu extracto</Texto>
        <Texto color="tintaSuave">CSV, OFX o PDF. Guaca lo categoriza y tú revisas antes de guardar.</Texto>
        <Texto variante="nota" color="tintaSuave">
          Disponible más adelante.
        </Texto>
      </Tarjeta>
    </Pantalla>
  );
}

const styles = StyleSheet.create({
  resumen: { gap: spacing['1'] },
  fila: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing['3'] },
  nombre: { flex: 1, gap: spacing['1'] },
});
