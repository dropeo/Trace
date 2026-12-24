import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, topUsers } from './github';

const answer = (status: number, headers: Record<string, string> = {}, body: unknown = {}) =>
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(body), { status, headers })));

const failure = () => topUsers().then(() => null, (e: unknown) => e as ApiError);

describe('GitHub errors', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('says when the hourly limit resets', async () => {
    answer(403, { 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': '1790000000' });
    const e = await failure();
    expect(e?.key).toBe('errRate');
    expect(e?.param).toMatch(/\d/);
  });

  it('asks for a pause when the reset time is missing', async () => {
    answer(429, { 'x-ratelimit-remaining': '0' });
    expect((await failure())?.key).toBe('errPause');
  });

  it('gives every request a time limit', async () => {
    answer(200, {}, { items: [] });
    await topUsers();
    expect(vi.mocked(fetch).mock.calls[0][1]?.signal).toBeInstanceOf(AbortSignal);
  });

  it('tells apart not found and other failures', async () => {
    answer(404);
    expect((await failure())?.key).toBe('errNotFound');
    answer(500);
    expect(await failure()).toMatchObject({ key: 'errHttp', param: '500' });
  });
});
