/** Copy shown while the local database opens, and when it cannot (pure, so it is testable). */

/** After this long still opening, the screen explains what may be holding it. */
export const TARDANZA_MS = 10_000;

export const ABRIENDO = 'Abriendo tus datos…';
export const TARDANDO =
  'Esto está tardando más de lo normal. Si Guaca está abierta en otra pestaña, ciérrala y recarga esta.';
export const NAVEGADOR_BLOQUEO =
  'Este navegador no dejó guardar tus datos. Si estás en navegación privada, abre Guaca en una pestaña normal. Si la tienes abierta en otra pestaña, ciérrala y vuelve a intentar.';

export function mensajesApertura(transcurridoMs: number): string[] {
  return transcurridoMs >= TARDANZA_MS ? [ABRIENDO, TARDANDO] : [ABRIENDO];
}

/** Storage refusals (private browsing in WebKit, another tab holding the OPFS handles). */
const BLOQUEO_DE_ALMACENAMIENTO = /unknown transient reason|NotAllowedError|SecurityError|Access Handles/i;

/** A plain-language hint to show above the technical detail, or null. */
export function avisoDeError(mensaje: string): string | null {
  return BLOQUEO_DE_ALMACENAMIENTO.test(mensaje) ? NAVEGADOR_BLOQUEO : null;
}
