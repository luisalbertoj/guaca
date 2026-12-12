import { fonts } from '../fonts';
import { colors, fontFiles, typography } from '../theme';

describe('generated theme', () => {
  it('has the same color names in both themes', () => {
    expect(Object.keys(colors.oscuro).sort()).toEqual(Object.keys(colors.claro).sort());
  });

  it('only uses fonts that the app loads', () => {
    const loaded = Object.keys(fonts).sort();
    expect([...fontFiles].sort()).toEqual(loaded);
    for (const style of Object.values(typography)) {
      expect(loaded).toContain(style.fontFamily);
    }
  });

  it('keeps the minimum text size of 12px', () => {
    for (const style of Object.values(typography)) {
      expect(style.fontSize).toBeGreaterThanOrEqual(12);
    }
  });
});
