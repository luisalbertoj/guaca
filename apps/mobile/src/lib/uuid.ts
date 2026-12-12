import { getRandomValues } from 'expo-crypto';

const HEX = Array.from({ length: 256 }, (_, i) => i.toString(16).padStart(2, '0'));

/**
 * Builds a UUID v7 (RFC 9562): 48-bit Unix timestamp in milliseconds, then random bits.
 * IDs sort by creation time, which keeps SQLite and Postgres indexes compact.
 */
export function uuidv7From(timestampMs: number, random: Uint8Array): string {
  if (!Number.isSafeInteger(timestampMs) || timestampMs < 0 || timestampMs > 0xffff_ffff_ffff) {
    throw new RangeError('Invalid UUID v7 timestamp');
  }
  if (random.length < 10) {
    throw new RangeError('UUID v7 needs 10 random bytes');
  }
  const bytes = new Uint8Array(16);
  let ts = timestampMs;
  for (let i = 5; i >= 0; i--) {
    bytes[i] = ts % 256;
    ts = Math.floor(ts / 256);
  }
  bytes[6] = 0x70 | (random[0] & 0x0f);
  bytes[7] = random[1];
  bytes[8] = 0x80 | (random[2] & 0x3f);
  for (let i = 9; i < 16; i++) bytes[i] = random[i - 6];
  const h = Array.from(bytes, (b) => HEX[b]);
  return `${h.slice(0, 4).join('')}-${h.slice(4, 6).join('')}-${h.slice(6, 8).join('')}-${h
    .slice(8, 10)
    .join('')}-${h.slice(10, 16).join('')}`;
}

export function uuidv7(): string {
  return uuidv7From(Date.now(), getRandomValues(new Uint8Array(10)));
}
