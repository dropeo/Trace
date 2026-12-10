export interface FileChange {
  path: string;
  additions: number;
  deletions: number;
}

export interface Commit {
  sha: string;
  repo: string; // owner/name
  author: string;
  date: Date;
  message: string;
  url: string;
  files?: FileChange[];
}

export interface Target {
  owner: string;
  repo?: string;
}

/** Everything one lookup gathers; the dashboard works on this snapshot without asking GitHub again. */
export interface Analysis {
  kind: 'user' | 'repo';
  name: string;
  demo?: boolean;
  createdAt: Date | null; // null when GitHub did not return the profile
  total: number | null; // all-time commits, from GitHub search
  commits: Commit[]; // the newest 100
  years: { label: string; count: number | null }[]; // since the account / repository was created
  languages: Record<string, string | null>; // repository -> main language
  ownRepos: Record<string, number>; // language -> how many of the user's own repositories use it
  bytes?: Record<string, number>; // repository mode: code size per language
}

export const DAYS = 100;
const MAX_YEAR_BARS = 8; // one search per bar; GitHub allows 10 searches a minute
const MAX_EXTRA_REPOS = 5; // language lookups for repositories the user does not own
const API = 'https://api.github.com';

/** Error whose message is a translation key (see i18n.ts). */
export class ApiError extends Error {
  constructor(public readonly key: 'errRate' | 'errPause' | 'errNotFound' | 'errHttp', public readonly param = '') {
    super(key);
  }
}

const OWNER = /^[A-Za-z0-9](?:[A-Za-z0-9]|-(?=[A-Za-z0-9])){0,38}$/;
const REPO = /^[A-Za-z0-9._-]{1,100}$/;

/** Accepts "user", "@user", "github.com/user/repo" or "https://github.com/user/repo(.git)". */
export function parseTarget(raw: string): Target | null {
  let s = raw.trim().replace(/^@/, '');
  if (/^(https?:\/\/)?(www\.)?github\.com(\/|$)/i.test(s)) {
    let url: URL;
    try {
      url = new URL(/^https?:/i.test(s) ? s : 'https://' + s);
    } catch {
      return null;
    }
    s = url.pathname;
  } else if (s.includes('/') || s.includes(':')) {
    return null; // a link to anything other than github.com
  }
  const [owner, repo] = s.split('/').filter(Boolean);
  if (!owner || !OWNER.test(owner)) return null;
  if (repo === undefined) return { owner };
  const name = repo.replace(/\.git$/i, '');
  if (!REPO.test(name) || name === '.' || name === '..') return null;
  return { owner, repo: name };
}

async function get<T>(path: string): Promise<T> {
  const res = await fetch(API + path, { headers: { Accept: 'application/vnd.github+json' } });
  if (res.ok) return res.json();
  if ((res.status === 403 || res.status === 429) && res.headers.get('x-ratelimit-remaining') === '0') {
    const reset = new Date(Number(res.headers.get('x-ratelimit-reset')) * 1000);
    throw new ApiError('errRate', reset.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' }));
  }
  if (res.status === 403 || res.status === 429) throw new ApiError('errPause');
  // search answers 422 for a user that does not exist
  if (res.status === 404 || res.status === 422) throw new ApiError('errNotFound');
  if (res.status === 409) return [] as T; // empty repository
  throw new ApiError('errHttp', String(res.status));
}

interface UserJson { created_at: string }
interface RepoJson { full_name: string; fork: boolean; language: string | null; created_at: string }
interface SearchJson extends CommitJson { repository: { full_name: string } }
interface CommitJson {
  sha: string;
  html_url: string;
  author: { login: string } | null;
  commit: { message: string; author: { name: string; date: string } };
  files?: { filename: string; additions: number; deletions: number }[];
}

const toCommit = (repo: string, c: CommitJson): Commit => ({
  sha: c.sha,
  repo,
  author: c.author?.login ?? c.commit.author.name,
  date: new Date(c.commit.author.date),
  message: c.commit.message,
  url: c.html_url,
});

const day = (d: Date) => d.toISOString().slice(0, 10);
const newestFirst = (list: Commit[], now: Date) =>
  list.filter((c) => c.date <= now).sort((a, b) => b.date.getTime() - a.date.getTime()); // drops forged future dates

/** Year ranges from `from` to `now`, at most `max` of them: the oldest years share the first bar. */
export function yearRanges(from: Date, now: Date, max = MAX_YEAR_BARS): [number, number][] {
  const first = from.getFullYear();
  const last = now.getFullYear();
  const out: [number, number][] = [];
  const single = Math.min(last - first + 1, max);
  if (last - first + 1 > max) out.push([first, last - single + 1]);
  for (let y = last - single + (out.length ? 2 : 1); y <= last; y++) out.push([y, y]);
  return out;
}

/** Commits per year through search counts (one cheap request per bar); a failed bar stays null. */
async function yearCounts(query: string, from: Date, now: Date) {
  const ranges = yearRanges(from, now);
  const counts = await Promise.allSettled(
    ranges.map(([a, b]) =>
      get<{ total_count: number }>(
        `/search/commits?q=${query}+author-date:${a}-01-01..${b === now.getFullYear() ? day(now) : `${b}-12-31`}&per_page=1`,
      ),
    ),
  );
  return ranges.map(([a, b], i) => {
    const r = counts[i];
    return { label: a === b ? `${a}` : `${a}–${b}`, count: r.status === 'fulfilled' ? r.value.total_count : null };
  });
}

/** One lookup: profile, the newest 100 commits, languages and per-year history. */
export async function analyse(t: Target): Promise<Analysis> {
  const now = new Date();
  const owner = encodeURIComponent(t.owner);

  if (t.repo) {
    const path = `/repos/${owner}/${encodeURIComponent(t.repo)}`;
    const [info, list, bytes] = await Promise.all([
      get<RepoJson>(path),
      get<CommitJson[]>(`${path}/commits?per_page=100`),
      get<Record<string, number>>(`${path}/languages`),
    ]);
    const createdAt = new Date(info.created_at);
    const years = await yearCounts(`repo:${info.full_name}`, createdAt, now);
    const counted = years.every((y) => y.count !== null);
    return {
      kind: 'repo',
      name: info.full_name,
      createdAt,
      total: counted ? years.reduce((s, y) => s + (y.count ?? 0), 0) : null,
      commits: newestFirst(list.map((c) => toCommit(info.full_name, c)), now),
      years,
      languages: { [info.full_name]: info.language },
      ownRepos: info.language ? { [info.language]: 1 } : {},
      bytes,
    };
  }

  // Profile and repositories use the hourly quota, search has its own: if only search answers, still show the commits.
  const [user, repos, search] = await Promise.all([
    get<UserJson>(`/users/${owner}`).catch(() => null),
    get<RepoJson[]>(`/users/${owner}/repos?sort=pushed&per_page=100`).catch(() => [] as RepoJson[]),
    // commit search finds the user's commits in other people's repositories too
    get<{ total_count: number; items: SearchJson[] }>(
      `/search/commits?q=author:${owner}+author-date:<=${day(now)}&sort=author-date&order=desc&per_page=100`,
    ),
  ]);
  const commits = newestFirst(search.items.map((c) => toCommit(c.repository.full_name, c)), now);
  const createdAt = user ? new Date(user.created_at) : null;
  const languages: Record<string, string | null> = {};
  const ownRepos: Record<string, number> = {};
  for (const r of repos) {
    languages[r.full_name] = r.language;
    if (!r.fork && r.language) ownRepos[r.language] = (ownRepos[r.language] ?? 0) + 1;
  }
  const extra = [...new Set(commits.map((c) => c.repo))].filter((r) => !(r in languages)).slice(0, MAX_EXTRA_REPOS);
  const [infos, years] = await Promise.all([
    Promise.allSettled(extra.map((r) => get<RepoJson>(`/repos/${r.split('/').map(encodeURIComponent).join('/')}`))),
    yearCounts(`author:${owner}`, createdAt ?? commits.at(-1)?.date ?? now, now),
  ]);
  infos.forEach((r, i) => (languages[extra[i]] = r.status === 'fulfilled' ? r.value.language : null));
  return { kind: 'user', name: t.owner, createdAt, total: search.total_count, commits, years, languages, ownRepos };
}

/** Files changed by one commit (one API request each). */
export async function loadFiles(c: Commit): Promise<FileChange[]> {
  const [owner, name] = c.repo.split('/').map(encodeURIComponent);
  const json = await get<CommitJson>(`/repos/${owner}/${name}/commits/${encodeURIComponent(c.sha)}`);
  return (json.files ?? []).map((f) => ({ path: f.filename, additions: f.additions, deletions: f.deletions }));
}
