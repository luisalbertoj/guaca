import { type Account, type Category, type Transaction, type Transfer, accountTypes, categoryKinds } from '@/db/schema';
import { minorToNumber, parseMinor } from '@/features/money/money';

import { SYNC_ENTITIES, type SyncEntity, type SyncRecord } from './contract';

/**
 * Pulled records (snake_case, amounts as strings) to Drizzle rows. The way back is the outbox
 * payload builders in `repository.ts` and `ledger.ts`, so both directions share one shape.
 * A record that cannot be stored exactly throws; the caller skips it.
 */

export type MappedRow =
  | { entity: 'accounts'; row: Account }
  | { entity: 'categories'; row: Category }
  | { entity: 'transactions'; row: Transaction }
  | { entity: 'transfers'; row: Transfer };

export class InvalidRecord extends Error {}

export function isSyncEntity(value: string): value is SyncEntity {
  return (SYNC_ENTITIES as readonly string[]).includes(value);
}

function text(record: SyncRecord, key: string): string {
  const value = record[key];
  if (typeof value !== 'string' || value === '') throw new InvalidRecord(`Campo inválido: ${key}`);
  return value;
}

function optionalText(record: SyncRecord, key: string): string | null {
  const value = record[key];
  if (value === null || value === undefined) return null;
  if (typeof value !== 'string') throw new InvalidRecord(`Campo inválido: ${key}`);
  return value;
}

function optionalInteger(record: SyncRecord, key: string): number | null {
  const value = record[key];
  if (value === null || value === undefined) return null;
  if (typeof value !== 'number' || !Number.isSafeInteger(value)) throw new InvalidRecord(`Campo inválido: ${key}`);
  return value;
}

function oneOf<T extends string>(record: SyncRecord, key: string, allowed: readonly T[]): T {
  const value = text(record, key);
  if (!(allowed as readonly string[]).includes(value)) throw new InvalidRecord(`Campo inválido: ${key}`);
  return value as T;
}

/** Amounts arrive as strings; they become exact integers or the record is refused (never rounded). */
function minor(record: SyncRecord, key: string): number {
  return minorToNumber(parseMinor(record[key]));
}

function syncColumns(record: SyncRecord) {
  const version = optionalInteger(record, 'version');
  if (version === null || version < 1) throw new InvalidRecord('Campo inválido: version');
  return {
    id: text(record, 'id'),
    updatedAt: text(record, 'updated_at'),
    deletedAt: optionalText(record, 'deleted_at'),
    version,
  };
}

export function recordToRow(entity: string, record: SyncRecord): MappedRow {
  if (!isSyncEntity(entity)) throw new InvalidRecord(`Entidad desconocida: ${entity}`);
  const base = syncColumns(record);
  switch (entity) {
    case 'accounts':
      return {
        entity,
        row: {
          ...base,
          name: text(record, 'name'),
          type: oneOf(record, 'type', accountTypes),
          currency: text(record, 'currency'),
          openingBalanceMinor: minor(record, 'opening_balance_minor'),
          statementDay: optionalInteger(record, 'statement_day'),
        },
      };
    case 'categories':
      return {
        entity,
        row: {
          ...base,
          name: text(record, 'name'),
          kind: oneOf(record, 'kind', categoryKinds),
          parentId: optionalText(record, 'parent_id'),
          icon: text(record, 'icon'),
          color: text(record, 'color'),
        },
      };
    case 'transactions':
      return {
        entity,
        row: {
          ...base,
          accountId: text(record, 'account_id'),
          categoryId: optionalText(record, 'category_id'),
          amountMinor: minor(record, 'amount_minor'),
          currency: text(record, 'currency'),
          occurredOn: text(record, 'occurred_on'),
          description: text(record, 'description'),
          note: optionalText(record, 'note'),
          transferId: optionalText(record, 'transfer_id'),
        },
      };
    case 'transfers':
      return {
        entity,
        row: {
          ...base,
          fromTransactionId: text(record, 'from_transaction_id'),
          toTransactionId: text(record, 'to_transaction_id'),
        },
      };
  }
}
