import { Texto } from './Texto';
import { Tarjeta } from './Tarjeta';

export function Vacio({ mensaje }: { mensaje: string }) {
  return (
    <Tarjeta>
      <Texto variante="cuerpoLg" color="tintaSuave">
        {mensaje}
      </Texto>
    </Tarjeta>
  );
}
