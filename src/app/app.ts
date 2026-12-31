import { afterNextRender, Component, computed, DestroyRef, effect, inject, signal } from '@angular/core';
import { bucket, countBy, dayKey, langColor, PALETTE, perDay, rowsBy, top, topPaths } from './analysis';
import { BarList } from './bar-list';
import { Bg3d } from './bg3d';
import { CommitList } from './commit-list';
import { secondsLeft } from './cooldown';
import { demoAnalysis } from './demo';
import { Donut } from './donut';
import { Analysis, analyse, ApiError, Commit, DAYS, FileChange, loadFiles, parseTarget } from './github';
import { Heatmap } from './heatmap';
import { Icon } from './icon';
import { commitStyle, rhythm, role, skills, skillText, strengths } from './insight';
import { Ranking } from './ranking';
import { fmt, Key, lang, num, setLang, t } from './i18n';
import { read, write } from './storage';
import { Timeline } from './timeline';

const GREY = '#8b8b93';
const AUTO_DETAILS = 5; // file stats cost one API request per commit, so only the newest are fetched up front
const THEME_KEY = 'trace-theme';
const LAST_KEY = 'trace-last-lookup';
const SKILLS_SHOWN = 3;
const SKILL_DETAILS = 10; // extra commits whose files are read once, so skills see real paths
const COOLDOWN = 60_000; // one GitHub lookup per minute keeps a visitor far from GitHub's limits

@Component({
  selector: 'app-root',
  imports: [BarList, Bg3d, CommitList, Donut, Heatmap, Icon, Ranking, Timeline],
  templateUrl: './app.html',
})
export class App {
  protected readonly t = t;
  protected readonly tk = (k: string, p: Record<string, string | number> = {}) => t(k as Key, p); // keys built from data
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
    ['dark', 'light'].find((x) => x === read('localStorage', THEME_KEY)) ?? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'),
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

  // what the person is good at and how they work: all from the analysed commits, no extra requests
  protected readonly strengths = computed(() => (this.data() ? strengths(this.data()!, this.commits()) : []));
  protected readonly role = computed(() => role(this.strengths()));
  protected readonly rhythm = computed(() => rhythm(this.commits()));
  protected readonly style = computed(() => commitStyle(this.commits()));
  protected readonly weekdays = computed(() =>
    Array.from({ length: 7 }, (_, i) => new Intl.DateTimeFormat(lang() === 'pt' ? 'pt-BR' : 'en', { weekday: 'short' }).format(new Date(2024, 0, 7 + i))),
  );
  /** Accounts to try with one click. */
  protected readonly samples = ['torvalds', 'angular/angular', 'spring-projects/spring-boot'];
  protected readonly hours = Array.from({ length: 24 }, (_, h) => h);

  protected readonly skillList = computed(() => (this.data() ? skills(this.data()!, this.commits()) : []));
  protected readonly skillPage = signal(-1); // -1 = not generated yet for this result
  protected readonly skillBusy = signal(false);
  protected readonly shownSkills = computed(() => {
    const all = this.skillList();
    if (this.skillPage() < 0 || !all.length) return [];
    const start = (this.skillPage() * SKILLS_SHOWN) % all.length;
    return Array.from({ length: Math.min(SKILLS_SHOWN, all.length) }, (_, i) => all[(start + i) % all.length]);
  });
  protected readonly copied = signal('');
  private copiedTimer?: ReturnType<typeof setTimeout>;
  protected readonly skillText = skillText;

  private readonly cache = new Map<string, { data: Analysis; commits: Commit[] }>(); // re-opening a result costs no request
  private readonly asking = new Map<string, Promise<FileChange[]>>(); // file requests on their way
  private key = '';
  private run = 0;
  private tick?: ReturnType<typeof setInterval>;

  constructor() {
    effect(() => (document.documentElement.dataset['theme'] = this.theme()));
    // several analyses in several tabs: the tab says which one it holds
    effect(() => (document.title = `${this.title() || t('heading')} · Trace`));
    this.countdown();
    // "/" goes to the search box, as on GitHub
    const slash = (e: KeyboardEvent) => {
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement).closest?.('input, textarea')) return;
      e.preventDefault();
      document.getElementById('q')?.focus();
    };
    document.addEventListener('keydown', slash);
    inject(DestroyRef).onDestroy(() => document.removeEventListener('keydown', slash));
    // a shared link (?u=user or ?u=user/repo) opens straight on that analysis
    afterNextRender(() => {
      const u = new URLSearchParams(location.search).get('u');
      if (!u) return;
      const raw = u.includes('/') ? 'github.com/' + u : u;
      const input = document.getElementById('q') as HTMLInputElement | null;
      if (input) input.value = u;
      if (parseTarget(raw)) this.analyse(raw);
    });
  }

  /** Three skills per click, cycling through everything the data supports; the first click reads a few more commits' files. */
  protected async generate() {
    const result = this.data();
    if (this.skillPage() < 0 && !result?.demo) {
      this.skillBusy.set(true);
      const missing = this.commits().filter((c) => !c.files).slice(0, SKILL_DETAILS);
      await Promise.all(missing.map((c) => this.details(c, true)));
      this.skillBusy.set(false);
      if (this.data() !== result) return; // another result was opened meanwhile: its skills were not asked for
    }
    this.skillPage.update((p) => p + 1);
  }

  protected async copy(id: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      this.copied.set(id);
      clearTimeout(this.copiedTimer); // copying again starts the time again
      this.copiedTimer = setTimeout(() => this.copied.set(''), 1800);
    } catch {
      this.copied.set('');
    }
  }

  /** A short Markdown summary for a README, a CV or a chat. */
  protected report(): string {
    const d = this.data();
    if (!d) return '';
    const r = this.rhythm();
    const good = this.strengths().slice(0, 4).map((s) => t(('area_' + s.area) as Key)).join(', ');
    const stacks = this.stackSlices().slice(0, 4).map((s) => `${s.label} ${this.pct(s.value, this.stackTotal())}`).join(', ');
    const lines = [
      `## ${this.title()}`,
      '',
      `**${t(('role_' + this.role()) as Key)}**${good && ` · ${t('goodAt')}: ${good}`}`,
      '',
      `- ${t('statTotal')}: ${d.total === null ? '—' : num(d.total)}`,
      `- ${t('statTop')}: ${this.topStack()}${stacks && ` · ${stacks}`}`,
      // without commits there is no peak: it would read "midnight, Sunday"
      ...(r.activeDays
        ? [
            `- ${t('rhythmPeak', { h: String(r.peakHour).padStart(2, '0'), d: this.weekdays()[r.peakDay] })}`,
            `- ${t('rhythmStreak', { n: r.longest })}`,
          ]
        : []),
      ...(this.shareId() ? ['', this.shareLink()] : []),
    ];
    return lines.join('\n');
  }

  protected shareId(): string {
    const d = this.data();
    return !d || d.demo ? '' : d.name;
  }

  protected shareLink = () => `${location.origin}/?u=${encodeURIComponent(this.shareId())}`.replace('%2F', '/');

  protected pct = (v: number, total: number) => `${total ? Math.round((v / total) * 100) : 0}%`;

  protected toggleTheme() {
    this.theme.set(this.theme() === 'dark' ? 'light' : 'dark');
    write('localStorage', THEME_KEY, this.theme());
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
    this.key = ''; // file details still on their way must not save the sample commits under the last result
    this.error.set(null);
    this.loading.set(false);
    this.show(demoAnalysis());
  }

  private show(data: Analysis, commits = data.commits) {
    this.data.set(data);
    this.commits.set(commits);
    this.day.set(null);
    this.skillPage.set(-1);
    history.replaceState(null, '', data.demo ? location.pathname : `?u=${encodeURIComponent(data.name).replace('%2F', '/')}`);
  }

  /** From the ranking or the examples: fill the box and analyse. */
  protected pickUser(login: string) {
    const input = document.getElementById('q') as HTMLInputElement | null;
    if (input) input.value = login;
    scrollTo({ top: 0, behavior: 'smooth' });
    this.analyse(login.includes('/') ? 'github.com/' + login : login);
  }

  private startCooldown() {
    write('localStorage', LAST_KEY, String(Date.now()));
    this.countdown();
  }

  private countdown() {
    const left = () => secondsLeft(Number(read('localStorage', LAST_KEY)), COOLDOWN);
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
    const key = `${target.owner}/${target.repo ?? ''}`.toLowerCase();
    this.error.set(null);
    const cached = this.cache.get(key);
    if (cached) {
      this.run++; // an analysis still running must not replace this one
      this.loading.set(false);
      this.key = key;
      this.show(cached.data, cached.commits);
      return;
    }
    if (this.wait()) return; // the countdown under the search box already says how long; a running analysis goes on
    const run = ++this.run;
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
      // The first skills and the page itself may want the same commit: one request serves both
      const id = c.repo + c.sha;
      const asked = this.asking.get(id) ?? loadFiles(c).finally(() => this.asking.delete(id));
      this.asking.set(id, asked);
      const files = await asked;
      this.commits.update((list) => list.map((x) => (x.sha === c.sha && x.repo === c.repo ? { ...x, files } : x)));
      const hit = this.cache.get(this.key);
      if (hit) hit.commits = this.commits();
    } catch (e) {
      if (!quiet) this.error.set(e instanceof ApiError ? { key: e.key, p: e.param } : { key: 'errNetwork' });
    }
  }
}
