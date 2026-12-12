# Pantallas del MVP

Mockups navegables (390×844, tema claro): [lienzo de Guaca en Claude](https://claude.ai/artifact/SANUcSPBFpEGsYSCpCG72x). Este archivo describe qué tiene cada pantalla para implementarla sin abrir el lienzo; ante una duda visual, manda el lienzo.

Barra de pestañas inferior en `esmeralda`, con cuatro pestañas: **Inicio**, **Movs.**, **Plan** (presupuestos) y **Cuentas**. La pestaña activa va en `lulo`. «Nuevo movimiento» se abre como modal desde el botón «+»; «Reportes» se abre desde Inicio.

Los datos de ejemplo de los mockups (diciembre de 2026, COP) sirven como seed de desarrollo.

## 1. Inicio (Resumen) — `app/(tabs)/index.tsx`

- Encabezado: «Diciembre · 2026» y título «Resumen».
- Tarjeta protagonista en `esmeralda`: **Patrimonio neto** en `monto-xl` (`$5.110.000`) y debajo `+$3.720.000 este mes` en `limon`.
- Tiquete **Presupuesto de diciembre** con «Ver todo»: `$2.480.000 de $3.800.000`, barra al 65% y «Quedan $1.320.000 · 19 días».
- Lista **Hoy · 12 dic** con «Ver todos»: filas de movimiento (disco de categoría, nombre, «categoría · cuenta», monto). Gastos en `tinta` con «−», ingresos con «+» resaltados en `limon`.

## 2. Movimientos — `app/(tabs)/movimientos.tsx`

- Buscador «Buscar movimientos».
- Filtro segmentado: **Todos · Gastos · Ingresos · Traslados**.
- Lista agrupada por día («Hoy · 12 dic», «Jue · 10 dic»…), con el total del día a la derecha del encabezado.
- Un traslado muestra «Ahorros → Billetera digital» y el monto sin signo.

## 3. Nuevo movimiento — `app/movimiento/nuevo.tsx` (modal)

- Selector de tipo: **Gasto · Ingreso · Traslado**. El signo del monto cambia con el tipo (en el mockup es interactivo).
- Monto grande con rótulo «Monto en COP».
- Chips de categoría (Transporte, Mercado, Restaurantes, Servicios, Ocio). En traslado se reemplazan por cuenta de origen y destino.
- Cuenta, mostrando su saldo («Efectivo · $180.000», «Tarjeta de crédito · −$1.240.000»).
- Fecha, Nota y el interruptor «Se repite cada mes».
- Aviso fijo: «Se guarda en tu teléfono. Se sincroniza al tener señal.»
- Botón primario `lulo`: **Guardar movimiento**. Al guardar, el tiquete «se arranca» (ver Movimiento en la línea de diseño).

## 4. Presupuestos (Plan) — `app/(tabs)/presupuestos.tsx`

- Cabecera: **Gastado este mes** `$2.480.000` «de $3.800.000 presupuestados», barra total y «Quedan $1.320.000 · 19 días».
- Una fila por categoría con `gastado de presupuesto` y porcentaje: Vivienda 100%, Restaurantes 97% (va apretado), Mercado 47%, Transporte 46%, Servicios 19%, Ocio 0%.
- Al 90% o más la barra y el porcentaje pasan a `guayaba`, con el porcentaje escrito (nunca solo color).

## 5. Cuentas — `app/(tabs)/cuentas.tsx`

- Cabecera «4 cuentas», **Patrimonio neto** `$5.110.000` y «Activos $6.350.000 · Deudas $1.240.000».
- Una tarjeta por cuenta: nombre, «tipo · moneda» (o «Corte el 25 · COP» para la tarjeta de crédito) y saldo. Una deuda va con «−».
- Tiquete **Importa tu extracto**: «CSV, OFX o PDF. Guaca lo categoriza y tú revisas antes de guardar.» con botón **Subir** (fase 2; en el MVP puede mostrarse deshabilitado o esconderse).

## 6. Reportes — `app/reportes.tsx`

- **Gasto por categoría**: barras horizontales con nombre, monto y porcentaje, en el orden de colores `lulo`, `cielo`, `mandarina`, `guayaba`, `limon`.
- **Gasto mensual** (millones COP): barras de julio a diciembre.
- Dos cifras: **Tasa de ahorro** 60% y **Gasto diario** $206.667.

## 7. Sesión — `app/sesion/entrar.tsx` (modal) y `app/sesion/index.tsx`

Iniciar sesión es opcional: Guaca funciona sin cuenta y guarda todo en el teléfono. La cuenta sirve para sincronizar entre dispositivos y tener respaldo.

**Entrada desde Inicio.** La tarjeta «Estado de Guaca» cambia según la sesión:

- Sin sesión: «Tus datos viven solo en este dispositivo.» y botón secundario **Iniciar sesión para sincronizar**.
- Con sesión: rótulo `recibo` «SINCRONIZACIÓN», «Al día · hace 2 min» o «12 cambios por subir», el correo de la cuenta y el enlace **Ver sesión**.
- Sin señal: «Sin señal. Se sincroniza al volver.» (nunca «Error de red»).
- Sesión vencida o revocada: «Tu sesión se cerró. Entra de nuevo para seguir sincronizando.» y botón **Iniciar sesión**. Los datos locales no se tocan.

**Entrar (modal, `HojaFormulario`).**

- Título **Entra a Guaca**. Debajo, en `cuerpo`: «Sincroniza tus cuentas entre el teléfono y la web.»
- Selector segmentado: **Entrar · Crear cuenta**. Crear cuenta agrega el campo Nombre arriba.
- Campos: Nombre («Cómo te llamamos»), Correo (teclado de correo, sin mayúscula automática, `autoComplete="email"`), Contraseña (oculta, con botón «Mostrar» / «Ocultar»; en crear cuenta, ayuda «Mínimo 8 caracteres»).
- Botón primario `lulo`: **Entrar** o **Crear cuenta**. Mientras espera: «Entrando…» / «Creando tu cuenta…» y el botón deshabilitado.
- Aviso al pie: «Lo que ya anotaste en este dispositivo se sube a tu cuenta.»
- Errores (con `ErrorFormulario`, sin signos de exclamación):
  - «El correo o la contraseña no coinciden»
  - «Ya existe una cuenta con ese correo»
  - «La contraseña necesita al menos 8 caracteres»
  - «Escribe un correo válido»
  - «Demasiados intentos. Espera un minuto y vuelve a intentar.»
  - Sin red: «No hay señal. Para entrar necesitas conexión; lo demás funciona sin ella.»
- Al entrar: cierra el modal, sincroniza y Inicio muestra el estado.

**Sesión (`app/sesion/index.tsx`).**

- Cabecera con el nombre y el correo.
- Tiquete «SINCRONIZACIÓN»: última sincronización, cambios por subir y botón **Sincronizar ahora**.
- Lista **Dispositivos**: nombre, plataforma y «Usado hace 3 días»; el actual dice «Este dispositivo». Cada otro dispositivo tiene **Cerrar sesión ahí** (confirma antes).
- Botón secundario **Cerrar sesión**. Si hay cambios por subir: «Tienes 3 cambios sin subir. Sincroniza antes de salir para no perderlos.» y no cierra. Al cerrar se borran los datos de este dispositivo (quedan en tu cuenta).

## Pendiente de diseñar

- Tema oscuro de cada pantalla (los tokens ya lo tienen).
- Estado vacío de cada lista, edición y borrado de un movimiento, gestión de categorías y cuentas (hoy existe un formulario mínimo de «Nueva cuenta», ver [decisiones](decisiones.md)).
- La versión web usa las mismas pantallas con ancho máximo de 480px centrado; no hay diseño de escritorio todavía.
