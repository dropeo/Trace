import { Commit } from './github';

export interface Bar {
  label: string;
  value: number;
  color?: string;
}

export interface Day {
  date: Date;
  count: number;
}

/** One bar of a column chart; a null count means GitHub did not answer for it. */
export interface Point {
  label: string;
  count: number | null;
}

export interface Row {
  label: string;
  commits: number;
  last: Date;
}

/** Calendar days in the visitor's own time zone. */
export const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

export function lastDays(n: number, now = new Date()): Date[] {
  return Array.from({ length: n }, (_, i) => new Date(now.getFullYear(), now.getMonth(), now.getDate() - (n - 1 - i)));
}

export function perDay(commits: Commit[], n: number, now = new Date()): Day[] {
  const counts = new Map<string, number>();
  for (const c of commits) counts.set(dayKey(c.date), (counts.get(dayKey(c.date)) ?? 0) + 1);
  return lastDays(n, now).map((date) => ({ date, count: counts.get(dayKey(date)) ?? 0 }));
}

/** Merges consecutive days so a chart never has more than max bars. */
export function bucket(days: Day[], max = 100): Day[] {
  const size = Math.ceil(days.length / max);
  if (size <= 1) return days;
  const out: Day[] = [];
  for (let i = 0; i < days.length; i += size) {
    out.push({ date: days[i].date, count: days.slice(i, i + size).reduce((s, d) => s + d.count, 0) });
  }
  return out;
}

export function countBy<T>(items: T[], key: (t: T) => string): Bar[] {
  const m = new Map<string, number>();
  for (const it of items) m.set(key(it), (m.get(key(it)) ?? 0) + 1);
  return [...m].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value || a.label.localeCompare(b.label));
}

/** Commits and latest commit per person or repository, most active first. */
export function rowsBy(commits: Commit[], key: (c: Commit) => string): Row[] {
  const m = new Map<string, Row>();
  for (const c of commits) {
    const r = m.get(key(c));
    if (!r) m.set(key(c), { label: key(c), commits: 1, last: c.date });
    else {
      r.commits++;
      if (c.date > r.last) r.last = c.date;
    }
  }
  return [...m.values()].sort((a, b) => b.commits - a.commits || a.label.localeCompare(b.label));
}

/** Keeps the n - 1 biggest slices and folds the rest into one "other" slice. */
export function top(bars: Bar[], n: number, other: string): Bar[] {
  if (bars.length <= n) return bars;
  // the list may already have an "other" entry: fold it in, or the chart shows two slices with one name
  const kept = bars.filter((b) => b.label !== other).slice(0, n - 1);
  const rest = bars.reduce((s, b) => s + b.value, 0) - kept.reduce((s, b) => s + b.value, 0);
  return [...kept, { label: other, value: rest, color: '#8b8b93' }];
}

/** How many commits touched each file (or folder). */
export function topPaths(commits: Commit[], mode: 'file' | 'folder', n = 8, root = '(raiz)'): Bar[] {
  const pick = (p: string) => (mode === 'file' ? p : p.includes('/') ? p.slice(0, p.lastIndexOf('/')) : root);
  const touched = commits.flatMap((c) => [...new Set((c.files ?? []).map((f) => pick(f.path)))]);
  return countBy(touched, (p) => p).slice(0, n);
}

export const firstLine = (msg: string) => msg.split('\n', 1)[0];

/** One colour per person or repository, the same in every chart, table and list. */
export const PALETTE = ['#2b2b2b', '#c0482f', '#5f9a45', '#d9a441', '#6f6a64', '#3f8f8a', '#e07a5f', '#8a7a6d']; // graphite, rust, leaf…

/** GitHub's own language colours, so stacks look familiar. */
const LANG_COLORS: Record<string, string> = {
  TypeScript: '#3178c6', JavaScript: '#f1e05a', Java: '#b07219', Python: '#3572a5', C: '#555555', 'C++': '#f34b7d',
  'C#': '#178600', Go: '#00add8', Rust: '#dea584', Ruby: '#701516', PHP: '#4f5d95', HTML: '#e34c26', CSS: '#663399',
  SCSS: '#c6538c', Shell: '#89e051', Kotlin: '#a97bff', Swift: '#f05138', Dart: '#00b4ab', Vue: '#41b883',
  'Jupyter Notebook': '#da5b0b', Dockerfile: '#384d54', Makefile: '#427819', Lua: '#000080', Scala: '#c22d40',
  'Objective-C': '#438eff', Elixir: '#6e4a7e', Haskell: '#5e5086', R: '#198ce7', PowerShell: '#012456', MDX: '#fcb32c',
  Astro: '#ff5a03', Svelte: '#ff3e00', Zig: '#ec915c', Nix: '#7e7eff', Assembly: '#6e4c13', 'Vim Script': '#199f4b',
};
export const langColor = (name: string, i: number) => LANG_COLORS[name] ?? PALETTE[i % PALETTE.length];
