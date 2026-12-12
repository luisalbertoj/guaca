/** Base URL of the Guaca API, baked in at build time from EXPO_PUBLIC_API_URL. */
export function apiBaseUrl(value: string | undefined = process.env.EXPO_PUBLIC_API_URL): string {
  const base = (value ?? '').trim().replace(/\/+$/, '');
  return base === '' ? 'http://127.0.0.1:8000' : base;
}

export function apiUrl(path: string, base: string = apiBaseUrl()): string {
  return `${base}/api/v1/${path.replace(/^\/+/, '')}`;
}

export type Health = { status: string; version: string };

export async function fetchHealth(signal?: AbortSignal): Promise<Health> {
  const response = await fetch(apiUrl('health'), { signal, headers: { accept: 'application/json' } });
  if (!response.ok) {
    throw new Error(`La API respondió ${response.status}`);
  }
  const body = (await response.json()) as Partial<Health>;
  if (typeof body.status !== 'string' || typeof body.version !== 'string') {
    throw new Error('La API respondió algo inesperado');
  }
  return { status: body.status, version: body.version };
}
