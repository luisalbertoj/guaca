import { apiBaseUrl, apiUrl } from '@/features/system/api';

/** The API answered with an error status. `body` is the parsed JSON, or null. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly body: unknown,
  ) {
    super(`La API respondió ${status}`);
    this.name = 'ApiError';
  }
}

/** The request never got an answer: no network, DNS, timeout. */
export class SinSenalError extends Error {
  constructor(cause?: unknown) {
    super('Sin señal', { cause });
    this.name = 'SinSenalError';
  }
}

export const isUnauthorized = (error: unknown) => error instanceof ApiError && error.status === 401;

type RequestOptions = {
  method?: 'GET' | 'POST' | 'DELETE';
  token?: string;
  body?: unknown;
  fetchImpl?: typeof fetch;
  base?: string;
  timeoutMs?: number;
};

const TIMEOUT_MS = 30_000;

async function parseBody(response: Response): Promise<unknown> {
  const raw = await response.text();
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

/** One JSON call to `/api/v1/<path>`. Resolves `undefined` on 204. */
export async function requestJson<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', token, body, fetchImpl = fetch, base = apiBaseUrl(), timeoutMs = TIMEOUT_MS } = options;
  const headers: Record<string, string> = { accept: 'application/json' };
  if (body !== undefined) headers['content-type'] = 'application/json';
  if (token) headers.authorization = `Bearer ${token}`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let response: Response;
  try {
    response = await fetchImpl(apiUrl(path, base), {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    });
  } catch (error) {
    throw new SinSenalError(error);
  } finally {
    clearTimeout(timer);
  }

  if (response.status === 204) return undefined as T;
  const parsed = await parseBody(response);
  if (!response.ok) throw new ApiError(response.status, parsed);
  return parsed as T;
}
