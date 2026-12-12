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

export const OTRA_PESTANA = 'Guaca está abierta en otra pestaña o ventana. Ciérrala y toca «Reintentar».';

/** Storage refusals, such as private browsing in WebKit. */
const BLOQUEO_DE_ALMACENAMIENTO = /unknown transient reason|NotAllowedError|SecurityError/i;

/**
 * Another page holds the OPFS files: WebKit (Safari, iPhone) says «The object is in an invalid
 * state», Chromium says «Access Handles cannot be created». A page that just closed may still be
 * releasing them, so this error is worth a few retries.
 */
const BASE_OCUPADA = /invalid state|NoModificationAllowedError|Access Handles/i;

export function mensajeDeError(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export function esBaseOcupada(error: unknown): boolean {
  return BASE_OCUPADA.test(mensajeDeError(error));
}

/** A plain-language hint to show above the technical detail, or null. */
export function avisoDeError(mensaje: string): string | null {
  if (BASE_OCUPADA.test(mensaje)) return OTRA_PESTANA;
  return BLOQUEO_DE_ALMACENAMIENTO.test(mensaje) ? NAVEGADOR_BLOQUEO : null;
}

/** Waits between attempts while another page releases the database (about 4 s in total). */
export const ESPERAS_BASE_OCUPADA_MS = [250, 500, 1000, 2000];

const dormirReal = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Runs `abrir`; while it fails with an error `reintentable` accepts, waits and tries again. */
export async function conReintentos<T>(
  abrir: () => Promise<T>,
  reintentable: (error: unknown) => boolean,
  esperas: readonly number[],
  dormir: (ms: number) => Promise<void> = dormirReal,
): Promise<T> {
  for (let intento = 0; ; intento += 1) {
    try {
      return await abrir();
    } catch (error) {
      if (intento >= esperas.length || !reintentable(error)) throw error;
      await dormir(esperas[intento]);
    }
  }
}
