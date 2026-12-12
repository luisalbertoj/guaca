import { CATEGORIAS_INICIALES } from '../categorias-iniciales';
import { buildSeed } from '../seed';

describe('CATEGORIAS_INICIALES', () => {
  it('offers expense and income categories with unique names', () => {
    const nombres = CATEGORIAS_INICIALES.map((c) => c.name);
    expect(new Set(nombres).size).toBe(nombres.length);
    expect(CATEGORIAS_INICIALES.some((c) => c.kind === 'gasto')).toBe(true);
    expect(CATEGORIAS_INICIALES.some((c) => c.kind === 'ingreso')).toBe(true);
  });

  it('is the same list the development seed uses', () => {
    let n = 0;
    const seed = buildSeed(() => `id-${n++}`);
    expect(seed.categories.map(({ name, kind, icon, color }) => ({ name, kind, icon, color }))).toEqual(
      CATEGORIAS_INICIALES,
    );
  });
});
