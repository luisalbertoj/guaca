import { decide } from '../conflict';

const T1 = '2026-12-12T10:00:00.000Z';
const T2 = '2026-12-12T11:00:00.000Z';

const row = (version: number, updatedAt = T1, deletedAt: string | null = null) => ({ version, updatedAt, deletedAt });

describe('decide (S8, last write wins by version, delete wins)', () => {
  it('applies when there is no stored row', () => {
    expect(decide(null, row(1))).toEqual({ action: 'apply', version: 1 });
  });

  it('applies an incoming tombstone when there is no stored row', () => {
    expect(decide(null, row(2, T1, T2))).toEqual({ action: 'apply', version: 2 });
  });

  it('ignores any upsert on a deleted stored row, even with a higher version', () => {
    expect(decide(row(1, T1, T1), row(9, T2))).toEqual({ action: 'ignore' });
  });

  it('treats a delete on a deleted stored row as a no-op', () => {
    expect(decide(row(3, T1, T1), row(5, T2, T2))).toEqual({ action: 'ignore' });
  });

  it('applies an incoming delete and keeps the highest version', () => {
    expect(decide(row(5), row(2, T1, T2))).toEqual({ action: 'apply', version: 5 });
    expect(decide(row(2), row(7, T1, T2))).toEqual({ action: 'apply', version: 7 });
  });

  it('applies an upsert with a higher version', () => {
    expect(decide(row(1, T2), row(2, T1))).toEqual({ action: 'apply', version: 2 });
  });

  it('applies an upsert with the same version and a later updated_at', () => {
    expect(decide(row(1, T1), row(1, T2))).toEqual({ action: 'apply', version: 1 });
  });

  it('is stale with the same version and the same or an earlier updated_at', () => {
    expect(decide(row(1, T2), row(1, T1))).toEqual({ action: 'stale' });
    expect(decide(row(1, T1), row(1, T1))).toEqual({ action: 'stale' });
  });

  it('compares instants, not text, when precision differs', () => {
    expect(decide(row(1, '2026-12-12T10:00:00.000Z'), row(1, '2026-12-12T10:00:00Z'))).toEqual({ action: 'stale' });
    expect(decide(row(1, '2026-12-12T10:00:00.5Z'), row(1, '2026-12-12T10:00:00.123456Z'))).toEqual({ action: 'stale' });
  });

  it('is stale with a lower version', () => {
    expect(decide(row(3, T1), row(2, T2))).toEqual({ action: 'stale' });
  });
});
