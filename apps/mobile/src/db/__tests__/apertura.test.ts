import { TARDANZA_MS, avisoDeError, mensajesApertura } from '../apertura';

describe('opening messages', () => {
  it('says it is opening, and after 10 s adds the slow-open hint', () => {
    expect(TARDANZA_MS).toBe(10_000);
    expect(mensajesApertura(0)).toEqual(['Abriendo tus datos…']);
    expect(mensajesApertura(9_999)).toEqual(['Abriendo tus datos…']);
    expect(mensajesApertura(10_000)).toEqual([
      'Abriendo tus datos…',
      'Esto está tardando más de lo normal. Si Guaca está abierta en otra pestaña, ciérrala y recarga esta.',
    ]);
  });
});

describe('avisoDeError', () => {
  const aviso =
    'Este navegador no dejó guardar tus datos. Si estás en navegación privada, abre Guaca en una pestaña normal. Si la tienes abierta en otra pestaña, ciérrala y vuelve a intentar.';

  it.each([
    'The operation failed for an unknown transient reason (e.g. out of memory)',
    'NotAllowedError: access denied',
    'SecurityError: The operation is insecure.',
    'createSyncAccessHandle failed: Access Handles cannot be created',
  ])('explains storage refusals: %s', (mensaje) => {
    expect(avisoDeError(mensaje)).toBe(aviso);
  });

  it('adds nothing for other errors', () => {
    expect(avisoDeError('no such table: accounts')).toBeNull();
  });
});
