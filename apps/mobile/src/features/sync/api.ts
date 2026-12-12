import { MAX_PULL_LIMIT, type PullResponse, type PushOp, type PushResponse } from './contract';
import { requestJson } from './http';

/** The two sync endpoints, bound to one device token. */
export type SyncApi = {
  push: (ops: PushOp[]) => Promise<PushResponse>;
  pull: (since: string, limit: number) => Promise<PullResponse>;
};

export function createSyncApi(token: string, fetchImpl?: typeof fetch): SyncApi {
  return {
    push: (ops) => requestJson<PushResponse>('sync/push', { method: 'POST', token, body: { ops }, fetchImpl }),
    pull: (since, limit = MAX_PULL_LIMIT) => {
      const query = `since=${encodeURIComponent(since)}&limit=${limit}`;
      return requestJson<PullResponse>(`sync/pull?${query}`, { token, fetchImpl });
    },
  };
}
