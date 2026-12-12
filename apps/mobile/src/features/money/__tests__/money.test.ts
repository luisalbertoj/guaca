import {
  addMoney,
  formatMoney,
  fromMinor,
  money,
  negateMoney,
  parseMoney,
  sumMoney,
  toMinorNumber,
} from '../money';

const MINUS = '−';

describe('Money arithmetic stays exact', () => {
  it('adds amounts that fail in floating point (0.1 + 0.2)', () => {
    expect(0.1 + 0.2).not.toBe(0.3);
    const total = addMoney(parseMoney('0,10', 'USD'), parseMoney('0,20', 'USD'));
    expect(total).toEqual(money(30n, 'USD'));
    expect(formatMoney(total)).toBe('0,30 USD');
  });

  it('sums many small amounts without drift', () => {
    const items = Array.from({ length: 1000 }, () => parseMoney('0,01', 'USD'));
    expect(sumMoney(items, 'USD')).toEqual(money(1000n, 'USD'));
  });

  it('keeps totals exact where floating point loses units', () => {
    expect(2 ** 53 + 1).toBe(2 ** 53);
    const total = addMoney(money(2n ** 53n, 'COP'), money(1n, 'COP'));
    expect(total.minor).toBe(2n ** 53n + 1n);
  });

  it('adds pesos with centavos that drift in floating point (1,10 + 2,20)', () => {
    expect(1.1 + 2.2).not.toBe(3.3);
    expect(addMoney(parseMoney('1,10', 'COP'), parseMoney('2,20', 'COP'))).toEqual(money(330n, 'COP'));
  });

  it('refuses to add different currencies', () => {
    expect(() => addMoney(money(1n, 'COP'), money(1n, 'USD'))).toThrow('monedas distintas');
  });

  it('refuses minor amounts that are not integers', () => {
    expect(() => fromMinor(10.5, 'COP')).toThrow();
    expect(() => fromMinor(Number.MAX_SAFE_INTEGER + 2, 'COP')).toThrow();
  });

  it('round-trips minor units with SQLite integers', () => {
    expect(toMinorNumber(fromMinor(-124_000_000, 'COP'))).toBe(-124_000_000);
  });
});

describe('parseMoney', () => {
  it('reads COP in pesos with dot thousands separators', () => {
    expect(parseMoney('1.320.000', 'COP')).toEqual(money(132_000_000n, 'COP'));
    expect(parseMoney('$ 45.000', 'COP')).toEqual(money(4_500_000n, 'COP'));
  });

  it('reads decimals after a comma', () => {
    expect(parseMoney('120,5', 'USD')).toEqual(money(12_050n, 'USD'));
    expect(parseMoney('120,50', 'USD')).toEqual(money(12_050n, 'USD'));
  });

  it('rejects more decimals than the currency has', () => {
    expect(() => parseMoney('1,234', 'USD')).toThrow();
  });

  it('rejects text that is not an amount', () => {
    expect(() => parseMoney('', 'COP')).toThrow();
    expect(() => parseMoney('abc', 'COP')).toThrow();
  });
});

describe('formatMoney (línea de diseño, «Cifras y formato»)', () => {
  it('writes COP with $ attached, dot thousands and no decimals', () => {
    expect(formatMoney(money(132_000_000n, 'COP'))).toBe('$1.320.000');
    expect(formatMoney(money(0n, 'COP'))).toBe('$0');
  });

  it('writes other currencies with the code after the number', () => {
    expect(formatMoney(money(12_050n, 'USD'))).toBe('120,50 USD');
    expect(formatMoney(money(1_234_567n, 'USD'))).toBe('12.345,67 USD');
  });

  it('uses the U+2212 minus sign for negative amounts', () => {
    expect(formatMoney(money(-124_000_000n, 'COP'))).toBe(`${MINUS}$1.240.000`);
  });

  it('adds + only when asked, for incomes', () => {
    expect(formatMoney(money(372_000_000n, 'COP'), { plus: true })).toBe('+$3.720.000');
    expect(formatMoney(money(0n, 'COP'), { plus: true })).toBe('$0');
  });

  it('drops the sign for transfers', () => {
    expect(formatMoney(negateMoney(money(50_000_000n, 'COP')), { sign: false })).toBe('$500.000');
  });
});
