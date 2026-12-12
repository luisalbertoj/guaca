import { uuidv7From } from '../uuid';

const RANDOM = Uint8Array.from([0xff, 0xee, 0xdd, 0xcc, 0xbb, 0xaa, 0x99, 0x88, 0x77, 0x66]);
const UUID_V7 = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

describe('uuidv7From', () => {
  it('produces an RFC 9562 version 7 UUID with the timestamp first', () => {
    const id = uuidv7From(0x0193_b2c4_5e60, RANDOM);
    expect(id).toMatch(UUID_V7);
    expect(id.startsWith('0193b2c4-5e60-7')).toBe(true);
  });

  it('sorts by creation time', () => {
    const earlier = uuidv7From(1_765_000_000_000, RANDOM);
    const later = uuidv7From(1_765_000_000_001, Uint8Array.from(RANDOM).fill(0));
    expect(earlier < later).toBe(true);
  });

  it('rejects an invalid timestamp or too few random bytes', () => {
    expect(() => uuidv7From(-1, RANDOM)).toThrow(RangeError);
    expect(() => uuidv7From(1, new Uint8Array(4))).toThrow(RangeError);
  });
});
