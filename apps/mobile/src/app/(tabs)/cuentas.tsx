import { Pantalla } from '@/ui/Pantalla';
import { Vacio } from '@/ui/Vacio';

export default function Cuentas() {
  return (
    <Pantalla titulo="Cuentas">
      <Vacio mensaje="Aún no tienes cuentas. Agrega la primera para empezar." />
    </Pantalla>
  );
}
