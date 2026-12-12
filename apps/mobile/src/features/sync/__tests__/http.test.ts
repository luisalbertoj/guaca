import { ApiError, SinSenalError, requestJson } from '../http';

function respond(status: number, body?: unknown) {
  return jest.fn(async () =>
    new Response(body === undefined ? null : JSON.stringify(body), {
      status,
      headers: { 'content-type': 'application/json' },
    }),
  );
}

describe('requestJson', () => {
  it('sends JSON with the bearer token to the versioned URL', async () => {
    const fetchImpl = respond(200, { ok: true });
    const body = await requestJson('sync/push', { method: 'POST', token: 'tok', body: { ops: [] }, fetchImpl, base: 'https://api.test' });
    expect(body).toEqual({ ok: true });
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://api.test/api/v1/sync/push');
    expect(init.method).toBe('POST');
    expect((init.headers as Record<string, string>).authorization).toBe('Bearer tok');
    expect(init.body).toBe('{"ops":[]}');
  });

  it('answers undefined on 204', async () => {
    await expect(requestJson('auth/logout', { method: 'POST', token: 't', fetchImpl: respond(204), base: 'https://api.test' })).resolves.toBeUndefined();
  });

  it('throws ApiError with status and parsed body', async () => {
    const fetchImpl = respond(422, { message: 'x', errors: { email: ['Ya existe una cuenta con ese correo'] } });
    const error = await requestJson('auth/register', { method: 'POST', fetchImpl, base: 'https://api.test' }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(422);
    expect((error as ApiError).body).toEqual({ message: 'x', errors: { email: ['Ya existe una cuenta con ese correo'] } });
  });

  it('turns a network failure into SinSenalError', async () => {
    const fetchImpl = jest.fn(async () => {
      throw new TypeError('Network request failed');
    });
    await expect(requestJson('auth/me', { fetchImpl, base: 'https://api.test' })).rejects.toBeInstanceOf(SinSenalError);
  });
});
