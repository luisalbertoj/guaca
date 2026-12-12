import { cambiosPorSubir, haceCuanto, salidaBloqueada } from '../tiempo';

const NOW = new Date('2026-12-12T15:00:00.000Z');

describe('haceCuanto', () => {
  it.each([
    ['2026-12-12T14:59:30.000Z', 'hace un momento'],
    ['2026-12-12T14:58:00.000Z', 'hace 2 min'],
    ['2026-12-12T12:00:00.000Z', 'hace 3 h'],
    ['2026-12-11T14:00:00.000Z', 'hace 1 día'],
    ['2026-12-09T15:00:00.000Z', 'hace 3 días'],
    ['2026-12-12T15:05:00.000Z', 'hace un momento'],
    ['2026-12-12T09:58:00-05:00', 'hace 2 min'],
    ['2026-12-12T14:58:00.123456Z', 'hace 1 min'],
    ['2026-12-12T14:58:00.123456+00:00', 'hace 1 min'],
  ])('%s → %s', (iso, texto) => {
    expect(haceCuanto(iso, NOW)).toBe(texto);
  });
});

describe('counts', () => {
  it('pluralizes changes waiting to upload', () => {
    expect(cambiosPorSubir(1)).toBe('1 cambio por subir');
    expect(cambiosPorSubir(12)).toBe('12 cambios por subir');
  });

  it('blocks logout with the exact screen copy', () => {
    expect(salidaBloqueada(3)).toBe('Tienes 3 cambios sin subir. Sincroniza antes de salir para no perderlos.');
    expect(salidaBloqueada(1)).toBe('Tienes 1 cambio sin subir. Sincroniza antes de salir para no perderlos.');
  });
});
