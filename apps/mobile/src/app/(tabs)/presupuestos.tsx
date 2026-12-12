import { Pantalla } from '@/ui/Pantalla';
import { Vacio } from '@/ui/Vacio';

export default function Presupuestos() {
  return (
    <Pantalla titulo="Presupuestos">
      <Vacio mensaje="Todavía no tienes presupuestos. Pronto podrás armar el plan del mes." />
    </Pantalla>
  );
}
