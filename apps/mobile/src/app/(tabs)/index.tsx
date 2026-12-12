import { EstadoSistema } from '@/features/system/EstadoSistema';
import { Pantalla } from '@/ui/Pantalla';
import { Vacio } from '@/ui/Vacio';

export default function Inicio() {
  return (
    <Pantalla titulo="Resumen" antetitulo="Guaca">
      <Vacio mensaje="Aún no hay movimientos. Anota el primero y empezamos la cuenta." />
      <EstadoSistema />
    </Pantalla>
  );
}
