import {
  ESPERAS_BASE_OCUPADA_MS,
  TARDANZA_MS,
  avisoDeError,
  conReintentos,
  esBaseOcupada,
  mensajesApertura,
} from '../apertura';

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
  ])('explains storage refusals: %s', (mensaje) => {
    expect(avisoDeError(mensaje)).toBe(aviso);
  });

  it.each([
    // WebKit (Safari, iPhone) when another page holds the database files.
    'The object is in an invalid state.',
    // Chromium for the same case.
    "NoModificationAllowedError: Failed to execute 'createSyncAccessHandle': Access Handles cannot be created if there is another open Access Handle",
  ])('says another tab holds the data: %s', (mensaje) => {
    expect(avisoDeError(mensaje)).toBe(
      'Guaca está abierta en otra pestaña o ventana. Ciérrala y toca «Reintentar».',
    );
  });

  it('adds nothing for other errors', () => {
    expect(avisoDeError('no such table: accounts')).toBeNull();
  });
});

describe('esBaseOcupada', () => {
  it('recognizes a held database in WebKit and Chromium, and nothing else', () => {
    expect(esBaseOcupada(new Error('The object is in an invalid state.'))).toBe(true);
    expect(esBaseOcupada(new Error('Access Handles cannot be created'))).toBe(true);
    expect(esBaseOcupada(new Error('no such table: accounts'))).toBe(false);
    expect(esBaseOcupada('The operation failed for an unknown transient reason')).toBe(false);
  });
});

describe('conReintentos', () => {
  const ocupada = new Error('The object is in an invalid state.');

  it('waits 250, 500, 1000 and 2000 ms between attempts while the database is held', async () => {
    expect(ESPERAS_BASE_OCUPADA_MS).toEqual([250, 500, 1000, 2000]);
    const esperas: number[] = [];
    let intentos = 0;
    const abrir = async () => {
      intentos += 1;
      if (intentos < 3) throw ocupada;
      return 'base';
    };
    const resultado = await conReintentos(abrir, esBaseOcupada, ESPERAS_BASE_OCUPADA_MS, async (ms) => {
      esperas.push(ms);
    });
    expect(resultado).toBe('base');
    expect(intentos).toBe(3);
    expect(esperas).toEqual([250, 500]);
  });

  it('gives up with the last error after the last wait', async () => {
    const esperas: number[] = [];
    let intentos = 0;
    const abrir = async () => {
      intentos += 1;
      throw ocupada;
    };
    await expect(
      conReintentos(abrir, esBaseOcupada, [10, 20], async (ms) => {
        esperas.push(ms);
      }),
    ).rejects.toBe(ocupada);
    expect(intentos).toBe(3);
    expect(esperas).toEqual([10, 20]);
  });

  it('does not retry other errors', async () => {
    const otro = new Error('no such table: accounts');
    let intentos = 0;
    const abrir = async () => {
      intentos += 1;
      throw otro;
    };
    await expect(conReintentos(abrir, esBaseOcupada, [10], async () => undefined)).rejects.toBe(otro);
    expect(intentos).toBe(1);
  });
});
