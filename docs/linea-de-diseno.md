# Línea de diseño de Guaca

Tu plata, a la vista y sin regaños.

Guaca es la línea de diseño de una app móvil de finanzas personales hecha con Expo. En Colombia, una guaca es un tesoro enterrado: plata guardada que uno encuentra. La app se ve como un puesto de frutas atendido por alguien que lleva las cuentas en tiquetes: colores de fruta sobre papel claro y verde esmeralda, números enormes y recibos en letra de máquina.

«Guaca» es un nombre de trabajo. Todavía no hay logo: donde iría, se escribe el nombre en Bricolage Grotesque 800.

Fuente: el sistema de diseño [Guaca en Claude](https://claude.ai/artifact/XWrsgy1oXudda81oKBdyoa). Los valores exactos están en [`design/tokens.json`](../design/tokens.json): **ningún color, tamaño o radio se escribe a mano en el código**, se leen de ahí (ver «De los tokens al código» al final).

Paleta vigente (2026-12-12): identidad **esmeralda** `#0b3d35`, papel `#f2f5ee`, tinta `#10231e`. El morado se descartó por parecerse a Nequi.

## Principios

1. **El número manda.** Cada pantalla tiene una cifra protagonista en `monto-xl`. Todo lo demás la acompaña.
2. **Gastar no es un error.** Los gastos van en `tinta`, sin color. Lo que se resalta es lo que entra (`limon`) y lo que se pasa del plan (`guayaba`). No hay rojo de castigo.
3. **Piezas que se pueden tocar.** Botones, chips y tiquetes son «stickers»: color plano, contorno de 2px y una sombra dura que desaparece al presionar. No hay sombras difusas ni degradados.
4. **Papel y tiquete.** La información de detalle se escribe como un recibo: mono, mayúsculas, separada por una línea perforada.
5. **Una fruta por idea.** Cada color tiene un trabajo fijo. Si dos colores compiten en una pantalla, sobra uno.

## Voz y contenido

Español neutro latinoamericano, de tú. Frases cortas, con verbo, sin jerga bancaria. Cercana y con algo de picardía, nunca infantil y nunca culposa.

| Situación | Sí | No |
| --- | --- | --- |
| Presupuesto al límite | Restaurantes va apretado: quedan $10.000 | ¡Cuidado! Has excedido tu límite |
| Pantalla vacía | Aún no hay movimientos. Anota el primero y empezamos la cuenta. | No se encontraron registros |
| Guardado sin conexión | Guardado en tu teléfono. Se sincroniza al tener señal. | Error de red |
| Botón principal | Guardar movimiento | Aceptar |
| Mes cerrado a favor | Diciembre cerró con $3.720.000 a favor | ¡Felicitaciones, ahorraste! |

Reglas de escritura:

- Mayúscula solo al inicio de la frase y en nombres propios. Los rótulos en estilo `recibo` van en mayúsculas por estilo, no por escritura.
- Los botones empiezan con un verbo en infinitivo.
- Nada de signos de exclamación en errores ni avisos.

## Cifras y formato

- Pesos colombianos: `$` pegado al número, punto como separador de miles, sin decimales: `$1.320.000`.
- Otras monedas llevan su código después: `120,50 USD`.
- El signo de un gasto es «−» (U+2212) y el de un ingreso «+». Las transferencias no llevan signo.
- Fechas en recibo: `12 DIC`, `HOY · 12 DIC`. Fechas en texto: «12 de diciembre».
- Las cifras en listas usan `cifra` (DM Mono) para alinearse; las cifras protagonistas usan `monto-xl` o `monto-lg`.

## Color

Dos temas, `claro` y `oscuro`, con los mismos nombres de token.

**Base.** `papel` es el fondo y `papel-alto` las tarjetas. `tinta` es el texto y `tinta-suave` el texto secundario. `borde` separa; `borde-fuerte` delimita controles; `contorno` es el trazo de los stickers.

**Frutas.** Cada una con un trabajo:

| Token | Trabajo | Texto encima |
| --- | --- | --- |
| `lulo` | Acción principal y foco: botón primario, botón «+», pestaña activa | `sobre-color` |
| `limon` | Ingreso y saldo a favor | `sobre-color` |
| `guayaba` | Aviso y exceso; acciones que borran | `sobre-color` |
| `cielo` | Categorías e información neutra | `sobre-color` |
| `mandarina` | Categorías y metas de ahorro | `sobre-color` |
| `esmeralda` | Identidad oscura: tarjeta de patrimonio, barra de pestañas | claro fijo `#f2f5ee` |

Reglas:

- Sobre un color de fruta el texto siempre es `sobre-color` (tinta casi negra). Blanco sobre `guayaba` o `lulo` no alcanza el contraste mínimo.
- Una fruta usada como texto sobre papel cambia a su variante `-texto` (`limon-texto`, `guayaba-texto`, `lulo-texto`), que sí pasa 4,5:1.
- Los fondos tenues `-suave` llevan texto en `tinta`.
- `lulo` aparece como relleno una o dos veces por pantalla. Si todo es amarillo, nada es principal.
- Ingreso y exceso nunca se distinguen solo por color: llevan signo, flecha o porcentaje.
- En una gráfica por categorías se usan, en este orden, `lulo`, `cielo`, `mandarina`, `guayaba`, `limon`, y cada barra lleva su nombre.

## Tipografía

Tres familias de Google Fonts, disponibles en Expo con los paquetes de `@expo-google-fonts`:

- **Bricolage Grotesque** (`display`), pesos 700 y 800: montos y títulos. Es la voz de la marca; tiene formas irregulares que le dan carácter a los números.
- **Instrument Sans** (`texto`), pesos 400, 500 y 600: todo lo que se lee.
- **DM Mono** (`mono`), peso 500: cifras en listas y rótulos de recibo.

Reglas:

- `monto-xl` una vez por pantalla. Dos números gigantes se anulan.
- Los títulos van en Bricolage; ningún párrafo va en Bricolage.
- El tamaño mínimo es 12px (`nota`, `recibo`). La app respeta el tamaño de letra del sistema hasta 130%.
- El estilo `recibo` siempre va en mayúsculas con espaciado de 0,06em y nunca supera una línea.

## Espaciado, forma y tamaños

- Retícula de 4px. El margen lateral de pantalla es `espacio-5` (20px) y el relleno de tarjetas `espacio-4` (16px).
- Todo es redondo: tarjetas `radio-lg`, tarjeta protagonista y hojas `radio-xl`, botones y chips `radio-pildora`. No hay esquinas rectas.
- Cualquier zona tocable mide al menos `toque-min` (48px).
- Trazos: `trazo-fino` para separadores, `trazo-control` para campos y `trazo-sticker` para stickers.

## Elevación

No hay sombras difusas. La única elevación es `sombra-sticker`: una sombra dura de 4px hacia abajo, sin desenfoque. La llevan el botón primario y los tiquetes. Las tarjetas comunes son planas y se separan del fondo por color (`papel-alto` sobre `papel`).

## Movimiento

- **Presionar**: la pieza baja 4px y pierde la sombra en 80 ms, con un toque háptico leve.
- **Números**: la cifra protagonista cuenta desde cero en 400 ms al entrar.
- **Barras**: se llenan de izquierda a derecha en 500 ms con un rebote corto al final.
- **Hojas inferiores**: suben con resorte (amortiguación alta, sin rebote visible).
- **Guardar un movimiento**: el tiquete «se arranca»: se desliza hacia arriba y se desvanece en 250 ms.
- Con «reducir movimiento» activo, todo aparece fijo y solo quedan los fundidos.

## Iconografía

Iconos de trazo de [Phosphor](https://phosphoricons.com), peso «bold», a `icono` (24px). Dentro de un disco de categoría van en `sobre-color`; sueltos sobre papel, en `tinta`. No se usan emojis ni iconos rellenos a color. Todavía no hay archivos de iconos en este sistema: las piezas de muestra usan trazos dibujados a mano como marcador.

## El motivo: el tiquete

El tiquete es la forma propia de Guaca: una tarjeta con dos muescas a los lados y una línea perforada. Se usa para lo que se «entrega»: un presupuesto, el resumen de un mes, la confirmación de un movimiento. No es decoración general: si una pantalla tiene más de tres tiquetes, pierden su valor.

## Accesibilidad

- Texto a 4,5:1 como mínimo en los dos temas; bordes de control, iconos y anillo de foco a 3:1.
- El foco se marca con un anillo `foco` de 3px separado 3px de la pieza.
- Ningún estado depende solo del color.
- Cada monto se lee completo en el lector de pantalla: «menos ciento ochenta y seis mil cuatrocientos pesos».

## Estado de este sistema

Es una primera propuesta hecha sin marca previa. Incluye los tokens, este libro y cinco piezas de muestra en HTML estático (Boton, Monto, FilaMovimiento, ChipCategoria, Presupuesto); no hay todavía componentes de React Native, logo ni archivos de iconos.

## De los tokens al código

- `design/tokens.json` es la fuente de verdad. La app genera de ahí un `theme.ts` (colores por tema `claro`/`oscuro`, tipografía, espaciado, radios, sombras) con un script en `apps/mobile/scripts/`; el archivo generado no se edita a mano.
- Fuentes con `@expo-google-fonts/bricolage-grotesque`, `@expo-google-fonts/instrument-sans` y `@expo-google-fonts/dm-mono`, cargadas antes de ocultar el splash.
- Iconos: `phosphor-react-native`, peso `bold`.
- La sombra dura del sticker en React Native: en iOS `shadowRadius: 0` con `shadowOffset {0, 4}`; en Android `elevation` difumina, así que la sombra se dibuja como una vista desplazada detrás de la pieza. En web vale `box-shadow` sin desenfoque.
- Los componentes base viven en `apps/mobile/src/ui/`: `Boton`, `Monto`, `FilaMovimiento`, `ChipCategoria`, `Presupuesto`, `Tiquete`, `BarraPestanas`. Cada pantalla se arma con ellos.

