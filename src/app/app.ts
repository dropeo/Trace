import { Component, computed, effect, signal } from '@angular/core';
import { bucket, countBy, dayKey, langColor, PALETTE, perDay, rowsBy, top, topPaths } from './analysis';
import { BarList } from './bar-list';
import { CommitList } from './commit-list';
import { demoAnalysis } from './demo';
import { Donut } from './donut';
import { Analysis, analyse, ApiError, Commit, DAYS, loadFiles, parseTarget } from './github';
import { Heatmap } from './heatmap';
import { fmt, Key, lang, num, setLang, t } from './i18n';
import { Timeline } from './timeline';

const GREY = '#8b8b93';
const AUTO_DETAILS = 5; // file stats cost one API request per commit, so only the newest are fetched up front
const THEME_KEY = 'trace-theme';
const LAST_KEY = 'trace-last-lookup';
const COOLDOWN = 60_000; // one GitHub lookup per minute keeps a visitor far from GitHub's limits

@Component({
  selector: 'app-root',
  imports: [BarList, CommitList, Donut, Heatmap, Timeline],
  templateUrl: './app.html',
})
export class App {
  protected readonly t = t;
  protected readonly fmt = fmt;
  protected readonly num = num;
  protected readonly lang = lang;
  protected readonly setLang = setLang;
  protected readonly tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  protected readonly periods = [7, 30, DAYS, 0]; // 0 = all analysed commits

  protected readonly data = signal<Analysis | null>(null);
  protected readonly commits = signal<Commit[]>([]); // data().commits plus file details loaded later
  protected readonly loading = signal(false);
  protected readonly error = signal<{ key: Key; p?: string } | null>(null);
  protected readonly period = signal(0);
  protected readonly pathMode = signal<'folder' | 'file'>('folder');
  protected readonly day = signal<Date | null>(null);
  protected readonly theme = signal(
    localStorage.getItem(THEME_KEY) ?? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'),
  );
  /** Seconds until the next GitHub lookup is allowed (one per minute, kept across reloads). */
  protected readonly wait = signal(0);

  protected readonly title = computed(() => {
    const d = this.data();
    return !d ? '' : d.demo ? t('titleDemo') : d.kind === 'repo' ? d.name : t('titleUser', { name: d.name });
  });
  protected readonly inPeriod = computed(() => {
    if (!this.period()) return this.commits();
    const from = perDay([], this.period())[0].date;
    return this.commits().filter((c) => c.date >= from);
  });

  protected readonly people = computed(() => rowsBy(this.inPeriod(), (c) => c.author));
  protected readonly colors = computed(() => new Map(this.people().map((r, i) => [r.label, PALETTE[i] ?? GREY])));
  protected readonly peopleSlices = computed(() =>
    top(this.people().map((r) => ({ label: r.label, value: r.commits, color: this.colors().get(r.label) })), 6, t('other')),
  );
  protected readonly repos = computed(() => rowsBy(this.inPeriod(), (c) => c.repo));

  /** Stacks: code share per language for a repository, otherwise commits per repository language. */
  protected readonly stacks = computed(() => {
    const d = this.data();
    if (!d) return [];
    const bars = d.bytes
      ? Object.entries(d.bytes).map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value)
      : countBy(this.inPeriod(), (c) => d.languages[c.repo] ?? t('other'));
    return bars.map((b, i) => ({
      ...b,
      color: b.label === t('other') ? GREY : langColor(b.label, i),
      repos: d.ownRepos[b.label] ?? 0,
    }));
  });
  protected readonly stackSlices = computed(() => top(this.stacks(), 6, t('other')));
  protected readonly stackNotes = computed(() =>
    Object.fromEntries(this.stacks().filter((s) => s.repos).map((s) => [s.label, t('reposN', { n: s.repos })])),
  );
  protected readonly repoBars = computed(() =>
    this.repos().slice(0, 8).map((r, i) => {
      const language = this.data()?.languages[r.label];
      return { label: r.label, value: r.commits, color: language ? langColor(language, i) : undefined };
    }),
  );
  protected readonly stackTotal = computed(() => this.stacks().reduce((s, b) => s + b.value, 0));
  protected readonly topStack = computed(() => this.stacks().find((s) => s.label !== t('other'))?.label ?? '—');

  protected readonly years = computed(() => this.data()?.years ?? []);
  protected readonly yearCaption = computed(() => t('maxYear', { n: num(Math.max(0, ...this.years().map((y) => y.count ?? 0))) }));

  /** Days from the oldest analysed commit to today. */
  private readonly span = computed(() => {
    const oldest = this.commits().at(-1)?.date;
    if (!oldest) return 1;
    const start = new Date(oldest.getFullYear(), oldest.getMonth(), oldest.getDate());
    return Math.round((perDay([], 1)[0].date.getTime() - start.getTime()) / 864e5) + 1;
  });
  private readonly daily = computed(() => perDay(this.inPeriod(), this.period() || this.span()));
  private readonly step = computed(() => Math.ceil(this.daily().length / 100));
  protected readonly recent = computed(() => bucket(this.daily()).map((d) => ({ label: fmt(d.date, 'day'), count: d.count })));
  protected readonly recentCaption = computed(() => {
    const n = num(Math.max(0, ...this.recent().map((p) => p.count)));
    return this.step() === 1 ? t('maxDay', { n }) : t('maxDays', { n, d: this.step() });
  });
  protected readonly activeDays = computed(() => this.daily().filter((d) => d.count).length);

  protected readonly heat = computed(() => perDay(this.commits(), DAYS));
  protected readonly dayKey = computed(() => (this.day() ? dayKey(this.day()!) : null));
  protected readonly dayCommits = computed(() => this.commits().filter((c) => dayKey(c.date) === this.dayKey()));

  protected readonly detailed = computed(() => this.inPeriod().filter((c) => c.files));
  protected readonly paths = computed(() => topPaths(this.detailed(), this.pathMode(), 8, t('root')));
  protected readonly multiRepo = computed(() => this.repos().length > 1);

  private readonly cache = new Map<string, { data: Analysis; commits: Commit[] }>(); // re-opening a result costs no request
  private key = '';
  private run = 0;
  private tick?: ReturnType<typeof setInterval>;

  constructor() {
    effect(() => (document.documentElement.dataset['theme'] = this.theme()));
    this.countdown();
  }

  protected pct = (v: number, total: number) => `${total ? Math.round((v / total) * 100) : 0}%`;

  protected toggleTheme() {
    this.theme.set(this.theme() === 'dark' ? 'light' : 'dark');
    localStorage.setItem(THEME_KEY, this.theme());
  }

  /** Opens or closes every section at once; each one can still be toggled on its own. */
  protected setAll(open: boolean) {
    document.querySelectorAll<HTMLDetailsElement>('details.sec').forEach((d) => (d.open = open));
  }

  /** Clicking the open day again closes it. */
  protected pickDay(d: Date) {
    this.day.set(dayKey(d) === this.dayKey() ? null : d);
  }

  protected demo() {
    this.run++;
    this.error.set(null);
    this.loading.set(false);
    this.show(demoAnalysis());
  }

  private show(data: Analysis, commits = data.commits) {
    this.data.set(data);
    this.commits.set(commits);
    this.day.set(null);
  }

  private startCooldown() {
    localStorage.setItem(LAST_KEY, String(Date.now()));
    this.countdown();
  }

  private countdown() {
    const left = () => Math.max(0, Math.ceil((Number(localStorage.getItem(LAST_KEY)) + COOLDOWN - Date.now()) / 1000));
    clearInterval(this.tick);
    this.wait.set(left());
    if (!this.wait()) return;
    this.tick = setInterval(() => {
      this.wait.set(left());
      if (!this.wait()) clearInterval(this.tick);
    }, 1000);
  }

  protected async analyse(raw: string) {
    const target = parseTarget(raw);
    if (!target) {
      this.error.set({ key: 'errInput' });
      return;
    }
    const run = ++this.run;
    const key = `${target.owner}/${target.repo ?? ''}`.toLowerCase();
    this.error.set(null);
    const cached = this.cache.get(key);
    if (cached) {
      this.key = key;
      this.show(cached.data, cached.commits);
      return;
    }
    if (this.wait()) return; // the countdown under the search box already says how long
    this.startCooldown();
    this.loading.set(true);
    try {
      const data = await analyse(target);
      if (run !== this.run) return;
      this.key = key;
      this.cache.set(key, { data, commits: data.commits });
      this.show(data);
      this.loading.set(false);
      await Promise.all(data.commits.slice(0, AUTO_DETAILS).map((c) => this.details(c, true)));
    } catch (e) {
      if (run === this.run) this.error.set(e instanceof ApiError ? { key: e.key, p: e.param } : { key: 'errNetwork' });
    } finally {
      if (run === this.run) this.loading.set(false);
    }
  }

  /** quiet: background prefetch; a failure there just leaves the "see changes" button. */
  protected async details(c: Commit, quiet = false) {
    try {
      const files = await loadFiles(c);
      this.commits.update((list) => list.map((x) => (x.sha === c.sha && x.repo === c.repo ? { ...x, files } : x)));
      const hit = this.cache.get(this.key);
      if (hit) hit.commits = this.commits();
    } catch (e) {
      if (!quiet) this.error.set(e instanceof ApiError ? { key: e.key, p: e.param } : { key: 'errNetwork' });
    }
  }
}
