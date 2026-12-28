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
  profile: Profile | null; // public profile (user) or description (repository)
  events: Activity[]; // recent public activity, newest first
  descriptions?: Record<string, string>; // the user's repositories: full name -> description
}

export interface Profile {
  name: string;
  login: string;
  org: boolean;
  avatar: string;
  bio: string;
  company: string;
  location: string;
  blog: string; // a safe http(s) URL or ''
  followers: number;
  repos: number;
}

export type ActivityKind = 'push' | 'repo' | 'branch' | 'tag' | 'release' | 'prOpen' | 'prMerged' | 'issue' | 'star' | 'fork' | 'public';

export interface Activity {
  kind: ActivityKind;
  actor: string;
  repo: string;
  date: Date;
  n: number; // commits in a push; 0 when GitHub does not say
  text: string; // branch, tag, release or pull request / issue title
}

export const DAYS = 100;
const MAX_YEAR_BARS = 8; // one search per bar; GitHub allows 10 searches a minute
const MAX_EXTRA_REPOS = 5; // language lookups for repositories the user does not own
const ORG_REPOS = 3; // an organisation is read through its most recently pushed repositories
const API = 'https://api.github.com';
const TIMEOUT = 20_000; // a stalled connection must not leave the page analysing forever

/** Error whose message is a translation key (see i18n.ts). */
export class ApiError extends Error {
  constructor(public readonly key: 'errRate' | 'errPause' | 'errNotFound' | 'errHttp', public readonly param = '') {
    super(key);
  }
}

const OWNER = /^[A-Za-z0-9](?:[A-Za-z0-9]|-(?=[A-Za-z0-9])){0,38}$/;
const REPO = /^[A-Za-z0-9._-]{1,100}$/;

/** Accepts "user", "@user", "github.com/orgs/name", "github.com/user/repo" or "https://github.com/user/repo(.git)", and the SSH address. */
export function parseTarget(raw: string): Target | null {
  let s = raw.trim().replace(/^@/, '');
  const ssh = /^(?:ssh:\/\/)?git@github\.com[:/](.+)$/i.exec(s);
  if (ssh) s = ssh[1]; // what "git remote -v" prints
  else if (/^(https?:\/\/)?(www\.)?github\.com(\/|$)/i.test(s)) {
    let url: URL;
    try {
      url = new URL(/^https?:/i.test(s) ? s : 'https://' + s);
    } catch {
      return null;
    }
    s = url.pathname;
    const page = /^\/(?:orgs|users)\/([^/]+)/i.exec(s);
    if (page) s = page[1]; // the page of an account: what follows is a tab, not a repository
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

const clock = (at: number) => new Date(at).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });

async function get<T>(path: string): Promise<T> {
  const res = await fetch(API + path, { headers: { Accept: 'application/vnd.github+json' }, signal: AbortSignal.timeout(TIMEOUT) });
  if (res.ok) return res.json();
  const reset = Number(res.headers.get('x-ratelimit-reset')) * 1000;
  if ((res.status === 403 || res.status === 429) && res.headers.get('x-ratelimit-remaining') === '0' && reset) {
    throw new ApiError('errRate', clock(reset));
  }
  if (res.status === 403 || res.status === 429) {
    // the short-term limit says how many seconds to wait, which is often more than the minute errPause suggests
    const pause = Number(res.headers.get('retry-after')) * 1000;
    if (pause > 0) throw new ApiError('errRate', clock(Date.now() + pause));
    throw new ApiError('errPause');
  }
  // search answers 422 for a user that does not exist
  if (res.status === 404 || res.status === 422) throw new ApiError('errNotFound');
  if (res.status === 409) return [] as T; // empty repository
  throw new ApiError('errHttp', String(res.status));
}

interface UserJson {
  login: string; created_at: string; type: string; avatar_url: string; name: string | null; bio: string | null;
  company: string | null; location: string | null; blog: string | null; followers: number; public_repos: number;
}
interface RepoJson {
  full_name: string; name: string; fork: boolean; language: string | null; created_at: string; description: string | null;
  owner: { avatar_url: string; type: string }; stargazers_count: number; homepage: string | null; topics?: string[];
}
interface EventJson {
  type: string; created_at: string; actor: { login: string }; repo: { name: string };
  payload?: {
    action?: string; ref?: string | null; ref_type?: string; size?: number; commits?: unknown[];
    release?: { name: string | null; tag_name: string }; number?: number; pull_request?: { title?: string; merged?: boolean };
    issue?: { title: string };
  };
}

/** Only http(s) links from a profile are kept. */
export function safeLink(raw: string | null): string {
  const s = raw?.trim();
  if (!s) return '';
  try {
    const url = new URL(/^https?:\/\//i.test(s) ? s : 'https://' + s);
    // "mailto:me@site.com" parses as a user name and password for site.com: never link to credentials
    if (url.username || url.password) return '';
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : '';
  } catch {
    return '';
  }
}

const AVATAR = /^https:\/\/avatars\.githubusercontent\.com\//;
export const avatar = (url: string) => (AVATAR.test(url) ? url : '');

const toProfile = (u: UserJson): Profile => ({
  name: u.name ?? '', login: u.login, org: u.type === 'Organization', avatar: avatar(u.avatar_url),
  bio: u.bio ?? '', company: u.company ?? '', location: u.location ?? '', blog: safeLink(u.blog),
  followers: u.followers, repos: u.public_repos,
});

/** Public events as short activity lines; types we do not describe are skipped. */
export function toActivity(events: EventJson[]): Activity[] {
  const out: Activity[] = [];
  for (const e of events) {
    const p = e.payload ?? {};
    const base = { actor: e.actor.login, repo: e.repo.name, date: new Date(e.created_at), n: 0, text: '' };
    const ref = p.ref ?? '';
    const pr = p.pull_request;
    if (e.type === 'PushEvent') out.push({ ...base, kind: 'push', n: p.size ?? p.commits?.length ?? 0, text: ref.replace(/^refs\/heads\//, '') });
    else if (e.type === 'CreateEvent' && p.ref_type === 'repository') out.push({ ...base, kind: 'repo' });
    else if (e.type === 'CreateEvent' && (p.ref_type === 'branch' || p.ref_type === 'tag')) out.push({ ...base, kind: p.ref_type, text: ref });
    else if (e.type === 'ReleaseEvent' && p.release) out.push({ ...base, kind: 'release', text: p.release.name || p.release.tag_name });
    // a merge has an action of its own now, and the title may be missing: the number still says which one it was
    else if (e.type === 'PullRequestEvent' && (p.action === 'opened' || p.action === 'merged' || (p.action === 'closed' && pr?.merged)))
      out.push({ ...base, kind: p.action === 'opened' ? 'prOpen' : 'prMerged', text: pr?.title ?? (p.number ? `#${p.number}` : '') });
    else if (e.type === 'IssuesEvent' && p.action === 'opened' && p.issue) out.push({ ...base, kind: 'issue', text: p.issue.title });
    else if (e.type === 'WatchEvent') out.push({ ...base, kind: 'star' });
    else if (e.type === 'ForkEvent') out.push({ ...base, kind: 'fork' });
    else if (e.type === 'PublicEvent') out.push({ ...base, kind: 'public' });
  }
  return out.slice(0, 12);
}
interface SearchJson extends CommitJson { repository: { full_name: string } }
interface Signature { name: string; date: string }
interface CommitJson {
  sha: string;
  html_url: string;
  author: { login: string } | null;
  commit: { message: string; author: Signature | null; committer?: Signature | null };
  files?: { filename: string; additions: number; deletions: number }[];
}

/** GitHub may send a commit without an author; one without any date is dropped by newestFirst(). */
function toCommit(repo: string, c: CommitJson): Commit {
  const who = c.commit.author ?? c.commit.committer;
  return {
    sha: c.sha,
    repo,
    author: c.author?.login ?? who?.name ?? '?',
    date: new Date(who?.date ?? NaN),
    message: c.commit.message,
    url: c.html_url,
  };
}

const day = (d: Date) => d.toISOString().slice(0, 10);
const newestFirst = (list: Commit[], now: Date) =>
  list.filter((c) => c.date <= now).sort((a, b) => b.date.getTime() - a.date.getTime()); // drops forged future dates

/** Year ranges from `from` to `now`, at most `max` of them: the oldest years share the first bar. */
export function yearRanges(from: Date, now: Date, max = MAX_YEAR_BARS): [number, number][] {
  const first = from.getUTCFullYear(); // GitHub's date filters are in UTC, and so is day()
  const last = now.getUTCFullYear();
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
        `/search/commits?q=${query}+author-date:${a}-01-01..${b === now.getUTCFullYear() ? day(now) : `${b}-12-31`}&per_page=1`,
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
    const [info, list, bytes, events] = await Promise.all([
      get<RepoJson>(path),
      get<CommitJson[]>(`${path}/commits?per_page=100`),
      get<Record<string, number>>(`${path}/languages`),
      get<EventJson[]>(`${path}/events?per_page=30`).catch(() => [] as EventJson[]),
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
      profile: {
        name: info.name, login: info.full_name, org: info.owner.type === 'Organization', avatar: avatar(info.owner.avatar_url),
        bio: info.description ?? '', company: '', location: '', blog: safeLink(info.homepage), followers: info.stargazers_count, repos: 0,
      },
      events: toActivity(events),
      descriptions: { [info.full_name]: [info.description, ...(info.topics ?? [])].join(' ') },
    };
  }

  // Profile and repositories use the hourly quota, search has its own: if only search answers, still show the commits.
  const [user, repos, search, events] = await Promise.all([
    get<UserJson>(`/users/${owner}`).catch(() => null),
    get<RepoJson[]>(`/users/${owner}/repos?sort=pushed&per_page=100`).catch(() => [] as RepoJson[]),
    // commit search finds the user's commits in other people's repositories too
    get<{ total_count: number; items: SearchJson[] }>(
      `/search/commits?q=author:${owner}+author-date:<=${day(now)}&sort=author-date&order=desc&per_page=100`,
    ),
    get<EventJson[]>(`/users/${owner}/events/public?per_page=30`).catch(() => [] as EventJson[]),
  ]);
  // Organisations have no commits of their own: read their most recently pushed repositories instead.
  const org = user?.type === 'Organization' || (!search.total_count && repos.length > 0);
  const orgRepos = org ? repos.filter((r) => !r.fork).slice(0, ORG_REPOS) : [];
  const commits = org
    ? newestFirst(
        (await Promise.all(orgRepos.map((r) =>
          get<CommitJson[]>(`/repos/${r.full_name.split('/').map(encodeURIComponent).join('/')}/commits?per_page=100`)
            .then((l) => l.map((c) => toCommit(r.full_name, c)))
            .catch(() => [] as Commit[]),
        ))).flat(),
        now,
      ).slice(0, 100)
    : newestFirst(search.items.map((c) => toCommit(c.repository.full_name, c)), now);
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
    // an account with only forks leaves no repository to ask about, and an empty query counts all of GitHub
    org && !orgRepos.length
      ? []
      : yearCounts(
          org ? orgRepos.map((r) => `repo:${r.full_name}`).join('+') : `author:${owner}`,
          createdAt ?? commits.at(-1)?.date ?? now,
          now,
        ),
  ]);
  infos.forEach((r, i) => (languages[extra[i]] = r.status === 'fulfilled' ? r.value.language : null));
  const counted = years.every((y) => y.count !== null);
  return {
    kind: 'user', name: t.owner, createdAt, commits, years, languages, ownRepos,
    total: org ? (counted ? years.reduce((s, y) => s + (y.count ?? 0), 0) : null) : search.total_count,
    profile: user ? toProfile(user) : null,
    events: toActivity(events),
    descriptions: Object.fromEntries(repos.map((r) => [r.full_name, [r.description, ...(r.topics ?? [])].join(' ')])),
  };
}

/** Files changed by one commit (one API request each). */
export async function loadFiles(c: Commit): Promise<FileChange[]> {
  const [owner, name] = c.repo.split('/').map(encodeURIComponent);
  const json = await get<CommitJson>(`/repos/${owner}/${name}/commits/${encodeURIComponent(c.sha)}`);
  return (json.files ?? []).map((f) => ({ path: f.filename, additions: f.additions, deletions: f.deletions }));
}

export interface Ranked {
  login: string;
  avatar: string;
  org: boolean;
}

/** The 100 most-followed accounts. GitHub publishes no ranking by commits, so followers is the public measure. */
export async function topUsers(): Promise<Ranked[]> {
  const res = await get<{ items: { login: string; avatar_url: string; type: string }[] }>(
    '/search/users?q=followers:%3E%3D1000&sort=followers&order=desc&per_page=100',
  );
  return res.items.map((u) => ({ login: u.login, avatar: avatar(u.avatar_url + (u.avatar_url.includes('?') ? '&' : '?') + 's=64'), org: u.type === 'Organization' }));
}
