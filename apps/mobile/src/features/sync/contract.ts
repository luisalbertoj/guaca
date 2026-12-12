/**
 * Local mirror of the API contract (odd/tasks/hito-2.md, «API contract»; all under /api/v1).
 * To be reconciled with the generated types in packages/contracts.
 */

export const SYNC_ENTITIES = ['accounts', 'categories', 'transactions', 'transfers'] as const;
export type SyncEntity = (typeof SYNC_ENTITIES)[number];

export const PLATFORMS = ['ios', 'android', 'web'] as const;
export type DevicePlatform = (typeof PLATFORMS)[number];

/** User and device ids are JSON numbers. */
export type ServerId = number;

export type User = { id: ServerId; name: string; email: string };
export type Device = { id: ServerId; name: string; platform: DevicePlatform };

/** `POST /auth/register` (201) and `POST /auth/login` (200). */
export type AuthResponse = { token: string; user: User; device: Device };
export type RegisterRequest = { name: string; email: string; password: string; device_name: string; platform: DevicePlatform };
export type LoginRequest = { email: string; password: string; device_name: string; platform: DevicePlatform };

/** `GET /auth/me`. */
export type MeResponse = { user: User; device: Device };

/** `GET /auth/devices`. */
/** `last_used_at` and `created_at` are RFC 3339. */
export type DeviceSummary = Device & { last_used_at: string | null; created_at: string; current: boolean };
export type DevicesResponse = { devices: DeviceSummary[] };

/** `POST /sync/push`, at most `MAX_PUSH_OPS` ops. */
export const MAX_PUSH_OPS = 500;
export type PushOp = {
  op_id: string;
  entity: string;
  entity_id: string;
  operation: 'upsert' | 'delete';
  payload: Record<string, unknown>;
};
export type PushStatus = 'applied' | 'duplicate' | 'stale' | 'rejected';
export type PushResult = { op_id: string; status: PushStatus; error?: string };
export type PushResponse = { results: PushResult[] };

/** `GET /sync/pull?since=<cursor>&limit=<1..500>`. The cursor is opaque; empty means from the beginning. */
export const MAX_PULL_LIMIT = 500;
/** Outbox payload shape plus `deleted_at` (null or ISO string). */
export type SyncRecord = Record<string, unknown>;
export type PullChange = { entity: string; record: SyncRecord };
export type PullResponse = { changes: PullChange[]; cursor: string; has_more: boolean };

/** 422 as the framework renders it. */
export type ValidationErrorBody = { message?: string; errors?: Record<string, string[]> };
