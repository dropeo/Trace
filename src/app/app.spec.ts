import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './app';

/** The members of App these tests drive; they are protected for the template's sake only. */
interface Driver {
  analyse(raw: string): Promise<void>;
  demo(): void;
  loading(): boolean;
  title(): string;
  commits(): { sha: string }[];
  generate(): Promise<void>;
  skillPage(): number;
  report(): string;
}

const user = { login: 'ana', created_at: '2024-01-01T00:00:00Z', type: 'User', avatar_url: '', name: null, bio: null, company: null, location: null, blog: null, followers: 0, public_repos: 0 };

/** GitHub answers for an account without commits. */
const reply = (url: string) =>
  new Response(JSON.stringify(url.includes('/search/') ? { total_count: 0, items: [] } : /\/users\/\w+$/.test(url) ? user : []));

const create = () => TestBed.createComponent(App).componentInstance as unknown as Driver;

describe('App', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('finishes the running analysis when another one is asked for during the wait', async () => {
    let release = () => {};
    const gate = new Promise<void>((r) => (release = r));
    vi.stubGlobal('fetch', vi.fn(async (url: string) => (await gate, reply(url))));
    const app = create();
    const first = app.analyse('ana');
    await app.analyse('bia'); // a click in the ranking: refused, one lookup a minute
    expect(app.loading()).toBe(true);
    release();
    await first;
    expect(app.loading()).toBe(false);
    expect(app.title()).toContain('ana');
  });

  it('reports an account without commits without inventing a rhythm', async () => {
    vi.stubGlobal('fetch', vi.fn(async (url: string) => reply(url)));
    const app = create();
    await app.analyse('ana');
    expect(app.report()).toContain('ana');
    expect(app.report()).not.toMatch(/00h|00:00|: $|· $/m);
    app.demo();
    expect(app.report()).toMatch(/TypeScript \d+%/);
  });

  it('shows no peak hour for an account without commits', async () => {
    vi.stubGlobal('fetch', vi.fn(async (url: string) => reply(url)));
    const fixture = TestBed.createComponent(App);
    await (fixture.componentInstance as unknown as Driver).analyse('ana');
    fixture.detectChanges();
    const page = fixture.nativeElement as HTMLElement;
    expect(page.querySelector('.facts')?.textContent).not.toContain('0h');
    expect(page.querySelector('.punch')?.getAttribute('aria-label')).not.toContain('0h');
  });

  it('does not open skills on a result that replaced the one they were asked for', async () => {
    let release = () => {};
    const gate = new Promise<void>((r) => (release = r));
    const commit = { sha: 'a1', html_url: '', author: null, commit: { message: 'm', author: { name: 'ana', date: '2024-02-01T00:00:00Z' } }, repository: { full_name: 'ana/x' } };
    const slow = (url: string) => url.includes('/commits/a1');
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (slow(url)) await gate;
      return url.includes('/search/') ? new Response(JSON.stringify({ total_count: 1, items: [commit] })) : reply(url);
    }));
    const app = create();
    const analysis = app.analyse('ana');
    await vi.waitFor(() => expect(app.title()).toContain('ana'));
    const skills = app.generate();
    app.demo();
    release();
    await Promise.all([analysis, skills]);
    expect(app.skillPage()).toBe(-1);
  });

  it('keeps the commits of a result when the sample is opened while its files load', async () => {
    let release = () => {};
    const gate = new Promise<void>((r) => (release = r));
    const commit = { sha: 'a1', html_url: '', author: null, commit: { message: 'm', author: { name: 'ana', date: '2024-02-01T00:00:00Z' } }, repository: { full_name: 'ana/x' } };
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (url.includes('/commits/a1')) await gate;
      return url.includes('/search/') ? new Response(JSON.stringify({ total_count: 1, items: [commit] })) : reply(url);
    }));
    const app = create();
    const analysis = app.analyse('ana');
    await vi.waitFor(() => expect(app.title()).toContain('ana'));
    app.demo();
    release();
    await analysis;
    await app.analyse('ana'); // from the cache
    expect(app.commits().map((c) => c.sha)).toEqual(['a1']);
  });

  it('asks GitHub once for the files of a commit that two parts of the page want', async () => {
    let release = () => {};
    const gate = new Promise<void>((r) => (release = r));
    const commit = { sha: 'a1', html_url: '', author: null, commit: { message: 'm', author: { name: 'ana', date: '2024-02-01T00:00:00Z' } }, repository: { full_name: 'ana/x' } };
    const ask = vi.fn(async (url: string) => {
      if (url.includes('/commits/a1')) await gate;
      return url.includes('/search/') ? new Response(JSON.stringify({ total_count: 1, items: [commit] })) : reply(url);
    });
    vi.stubGlobal('fetch', ask);
    const app = create();
    const analysis = app.analyse('ana');
    await vi.waitFor(() => expect(app.title()).toContain('ana'));
    const skills = app.generate();
    release();
    await Promise.all([analysis, skills]);
    expect(ask.mock.calls.filter(([url]) => url.includes('/commits/a1'))).toHaveLength(1);
  });
});
