/**
 * RFC 3339 timestamps from the API or older rows. Fractions are cut to milliseconds before parsing
 * (not every JavaScript engine parses microseconds), offsets are honored.
 */
export function parseInstant(iso: string): number {
  return Date.parse(iso.replace(/(\.\d{3})\d+/, '$1'));
}

/** The exact `Date.prototype.toISOString()` shape the API accepts, or the input unchanged if it is not a date. */
export function toIsoInstant(iso: string): string {
  const ms = parseInstant(iso);
  return Number.isNaN(ms) ? iso : new Date(ms).toISOString();
}
