import { afterEach, describe, expect, it, vi } from 'vitest';
import { analyse, ApiError, toActivity, topUsers } from './github';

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

  it('says when to come back when GitHub asks for a pause of some minutes', async () => {
    answer(403, { 'retry-after': '600', 'x-ratelimit-remaining': '7' });
    expect(await failure()).toMatchObject({ key: 'errRate', param: expect.stringMatching(/\d/) });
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

describe('analyse', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('does not count the whole of GitHub for an account that only has forks', async () => {
    const user = { login: 'ana', created_at: '2024-01-01T00:00:00Z', type: 'User', avatar_url: '', name: null, bio: null, company: null, location: null, blog: null, followers: 0, public_repos: 1 };
    const fork = { full_name: 'ana/linux', name: 'linux', fork: true, language: 'C', created_at: '2024-01-01T00:00:00Z', description: null, owner: { avatar_url: '', type: 'User' }, stargazers_count: 0, homepage: null };
    vi.stubGlobal('fetch', vi.fn(async (url: string) =>
      new Response(JSON.stringify(
        url.includes('q=+author-date') ? { total_count: 9_000_000, items: [] }
          : url.includes('/search/') ? { total_count: 0, items: [] }
            : url.includes('/repos?') ? [fork]
              : url.endsWith('/users/ana') ? user : [],
      )),
    ));
    const a = await analyse({ owner: 'ana' });
    expect(a.total).toBe(0);
    expect(a.years).toEqual([]);
  });

  it('reads the other commits when one of them has no author', async () => {
    const info = { full_name: 'a/b', name: 'b', fork: false, language: null, created_at: '2026-01-01T00:00:00Z', description: null, owner: { avatar_url: '', type: 'User' }, stargazers_count: 0, homepage: null };
    const commit = (sha: string, author: unknown, committer: unknown = null) => ({ sha, html_url: '', author: null, commit: { message: 'm', author, committer } });
    const by = { name: 'ana', date: '2026-02-01T00:00:00Z' };
    vi.stubGlobal('fetch', vi.fn(async (url: string) =>
      new Response(JSON.stringify(
        url.includes('/search/') ? { total_count: 3 }
          : url.includes('/commits?') ? [commit('1', by), commit('2', null, { ...by, name: 'bot' }), commit('3', null)]
            : url.endsWith('/languages') ? {} : url.includes('/events') ? [] : info,
      )),
    ));
    const a = await analyse({ owner: 'a', repo: 'b' });
    expect(a.commits.map((c) => c.author)).toEqual(['ana', 'bot']);
  });
});

describe('toActivity', () => {
  const event = (type: string, payload: object) => ({ type, created_at: '2026-02-01T00:00:00Z', actor: { login: 'ana' }, repo: { name: 'ana/x' }, payload });

  it('does not make up the size of a push, which GitHub no longer sends', () => {
    const [bare, old] = toActivity([event('PushEvent', { ref: 'refs/heads/main' }), event('PushEvent', { ref: 'refs/heads/main', size: 3 })]);
    expect(bare).toMatchObject({ kind: 'push', n: 0, text: 'main' });
    expect(old.n).toBe(3);
  });

  it('shows merged pull requests, by number when the title is missing', () => {
    const pr = (action: string, pull_request: object) => event('PullRequestEvent', { action, number: 7, pull_request });
    const list = toActivity([pr('merged', {}), pr('closed', { title: 'Old', merged: true }), pr('closed', {}), pr('opened', {})]);
    expect(list.map((e) => [e.kind, e.text])).toEqual([['prMerged', '#7'], ['prMerged', 'Old'], ['prOpen', '#7']]);
  });
});
