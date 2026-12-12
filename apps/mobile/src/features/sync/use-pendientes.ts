import { count } from 'drizzle-orm';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';

import { useDb } from '@/db/BaseLocal';
import { outbox } from '@/db/schema';

/** Live count of local changes waiting in the outbox. */
export function usePendientes(): number {
  const db = useDb();
  const { data } = useLiveQuery(db.select({ total: count() }).from(outbox));
  return data[0]?.total ?? 0;
}
