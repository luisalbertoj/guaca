import { router } from 'expo-router';

import { useDatosLocales } from '@/features/accounts/use-cuentas';
import { EstadoSistema } from '@/features/system/EstadoSistema';
import { BotonPrincipal } from '@/ui/controles';
import { Pantalla } from '@/ui/Pantalla';
import { Vacio } from '@/ui/Vacio';

export default function Inicio() {
  const { movimientos } = useDatosLocales();

  return (
    <Pantalla titulo="Resumen" antetitulo="Guaca">
      {movimientos.length === 0 ? (
        <Vacio mensaje="Aún no hay movimientos. Anota el primero y empezamos la cuenta." />
      ) : null}
      <BotonPrincipal onPress={() => router.push('/movimiento/nuevo')} testID="inicio-nuevo-movimiento">
        Anotar movimiento
      </BotonPrincipal>
      <EstadoSistema />
    </Pantalla>
  );
}
