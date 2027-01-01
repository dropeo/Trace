import { firstLine } from './analysis';
import { Analysis, Commit } from './github';

/** What a person is good at, how they work, and AI agent skills written from it. All local: no requests. */

export type Area = 'frontend' | 'backend' | 'data' | 'ai' | 'devops' | 'mobile' | 'systems' | 'security' | 'testing' | 'docs' | 'games';
export type Role = Area | 'fullstack' | 'engineer';

const LANG_AREA: Record<string, Area[]> = {
  TypeScript: ['frontend', 'backend'], JavaScript: ['frontend', 'backend'], HTML: ['frontend'], CSS: ['frontend'],
  SCSS: ['frontend'], Vue: ['frontend'], Svelte: ['frontend'], Astro: ['frontend'],
  Java: ['backend'], Kotlin: ['backend', 'mobile'], Go: ['backend', 'devops'], 'C#': ['backend', 'games'], PHP: ['backend'],
  Ruby: ['backend'], Elixir: ['backend'], Scala: ['backend', 'data'], Clojure: ['backend'],
  Python: ['data', 'backend', 'ai'], 'Jupyter Notebook': ['data', 'ai'], R: ['data'], Julia: ['data'], SQL: ['data'],
  TSQL: ['data'], PLpgSQL: ['data'], C: ['systems'], 'C++': ['systems', 'games'], Rust: ['systems', 'backend'],
  Zig: ['systems'], Assembly: ['systems'], Cuda: ['ai', 'systems'], Swift: ['mobile'], 'Objective-C': ['mobile'],
  Dart: ['mobile', 'frontend'], Shell: ['devops'], PowerShell: ['devops'], Dockerfile: ['devops'], HCL: ['devops'],
  Nix: ['devops'], Makefile: ['devops'], GDScript: ['games'], ShaderLab: ['games'], HLSL: ['games'], GLSL: ['games'],
  TeX: ['docs'], MDX: ['docs'],
};

// Case matters: Latest.java and contest.kt are not tests
const TEST_PATH = /(^|\/)([Tt]ests?|__tests__|[Ss]pec|e2e|cypress|playwright)\/|\.(spec|test)\.\w+$|(^|\/)test_[^/]+\.py$|_test\.(go|py|rb|dart|exs|cc|cpp)$|_spec\.rb$|Tests?\.(java|kt|cs)$/;
const OPS_PATH = /(^|\/)(\.github\/workflows|\.circleci|k8s|kubernetes|helm|terraform|ansible|deploy|infra)\/|(^|\/)(Dockerfile|docker-compose[^/]*|compose(\.[\w-]+)*\.ya?ml|Makefile|Jenkinsfile|\.gitlab-ci\.yml|vercel\.json|netlify\.toml|nginx\.conf)$|\.tf$/i;

const PATH_AREA: [RegExp, Area][] = [
  [TEST_PATH, 'testing'],
  [OPS_PATH, 'devops'],
  [/\.(tsx|jsx|vue|svelte|css|scss|html)$|(^|\/)(components?|pages|views|ui|styles|public)\//i, 'frontend'],
  [/(^|\/)(api|server|controllers?|services?|routes|handlers|middleware|db|migrations|repository)\/|\.(java|go|php|rb|cs|ex)$/i, 'backend'],
  [/\.(ipynb|sql|parquet|csv)$|(^|\/)(etl|data|pipelines?|notebooks|analytics|dbt)\//i, 'data'],
  [/(^|\/)(ml|training|inference|llm|prompts?|agents?)\/|\.(pt|onnx|h5|safetensors)$/i, 'ai'],
  [/(^|\/)(android|ios)\/|\.(swift|kt|dart)$/i, 'mobile'],
  [/(^|\/)(kernel|drivers?|arch|firmware)\/|\.(c|h|cpp|hpp|cc|rs|s|asm)$/i, 'systems'],
  [/(^|\/)(auth|security|crypto)\/|(^|[^a-z])(csp|cors)([^a-z]|$)|jwt|oauth|sanitiz/i, 'security'],
  [/\.(md|mdx|rst|adoc)$|(^|\/)docs?\//i, 'docs'],
  [/(^|\/)(Assets|Scenes)\//, 'games'], // Unity's folders; a lowercase assets/ is any website's
  [/(^|\/)shaders\/|\.(unity|gd|tscn|shader|glsl)$/i, 'games'],
];

const WORD_AREA: [RegExp, Area][] = [
  [/\b(react|vue|angular|svelte|next\.?js|frontend|css|tailwind|ui|ux|web ?app|website|design system)\b/i, 'frontend'],
  [/\b(api|rest|graphql|backend|server|microservices?|spring|django|flask|fastapi|express|nestjs|rails|laravel|database|postgres)\b/i, 'backend'],
  [/\b(data|etl|analytics|pandas|spark|warehouse|dbt|dashboard|big data|hadoop|kafka)\b/i, 'data'],
  [/\b(machine learning|ml|ai|llm|gpt|deep learning|neural|pytorch|tensorflow|nlp|computer vision|transformers?)\b/i, 'ai'],
  [/\b(devops|docker|kubernetes|k8s|ci|terraform|ansible|cloud|aws|azure|gcp|infra|deploy)\b/i, 'devops'],
  [/\b(android|ios|mobile|flutter|react native|swiftui)\b/i, 'mobile'],
  [/\b(kernel|linux|embedded|compiler|driver|firmware|low[- ]level)\b/i, 'systems'],
  [/\b(security|secure|oauth|jwt|crypto|vulnerab\w*|xss|csrf|cve|pentest|ctf)\b/i, 'security'],
  [/\b(tests?|testing|coverage|e2e|tdd)\b/i, 'testing'],
  [/\b(docs?|documentation|readme|tutorial)\b/i, 'docs'],
  [/\b(game|unity|godot|unreal|gamedev|shader)\b/i, 'games'],
];

const FRAMEWORKS: [RegExp, string][] = [
  [/(^|\/)angular\.json$/, 'Angular'], [/(^|\/)next\.config\./, 'Next.js'], [/(^|\/)vite\.config\./, 'Vite'],
  [/(^|\/)nuxt\.config\./, 'Nuxt'], [/(^|\/)svelte\.config\./, 'SvelteKit'], [/(^|\/)tailwind\.config\./, 'Tailwind'],
  [/(^|\/)pom\.xml$/, 'Maven'], [/(^|\/)build\.gradle(\.kts)?$/, 'Gradle'], [/(^|\/)package\.json$/, 'npm'],
  [/(^|\/)(requirements\.txt|pyproject\.toml)$/, 'Python packaging'], [/(^|\/)Cargo\.toml$/, 'Cargo'],
  [/(^|\/)go\.mod$/, 'Go modules'], [/(^|\/)Dockerfile$/, 'Docker'], [/(^|\/)(docker-compose[^/]*|compose(\.[\w-]+)*\.ya?ml)$/, 'Docker Compose'],
  [/(^|\/)\.github\/workflows\//, 'GitHub Actions'], [/(^|\/)manage\.py$/, 'Django'], [/\.ipynb$/, 'Jupyter'],
  [/(^|\/)vercel\.json$/, 'Vercel'], [/\.tf$/, 'Terraform'], [/(^|\/)pubspec\.yaml$/, 'Flutter'],
];

const files = (commits: Commit[]) => commits.flatMap((c) => [...new Set((c.files ?? []).map((f) => f.path))]);
const folderOf = (p: string) => (p.includes('/') ? p.slice(0, p.lastIndexOf('/') + 1) : p);
const share = (n: number, of: number) => (of ? Math.round((n / of) * 100) : 0);

// ---------- strengths ----------

export interface Strength {
  area: Area;
  score: number; // 0..1, share of all evidence
  level: number; // 0..100, relative to the strongest area
  evidence: string[];
}

type Tally = Map<Area, Map<string, number>>;
const add = (t: Tally, a: Area, label: string, n = 1) => {
  const m = t.get(a) ?? new Map<string, number>();
  m.set(label, (m.get(label) ?? 0) + n);
  t.set(a, m);
};
const sum = (m?: Map<string, number>) => [...(m?.values() ?? [])].reduce((s, v) => s + v, 0);

/** Language weights: code size for a repository, otherwise commits per repository language plus own repositories at half weight. */
export function languageWeights(d: Analysis, commits: Commit[]): Map<string, number> {
  const w = new Map<string, number>();
  if (d.bytes) {
    for (const [l, b] of Object.entries(d.bytes)) w.set(l, b);
    return w;
  }
  const known = commits.filter((c) => d.languages[c.repo]);
  for (const c of known) w.set(d.languages[c.repo]!, (w.get(d.languages[c.repo]!) ?? 0) + 1 / known.length);
  const own = Object.values(d.ownRepos).reduce((s, n) => s + n, 0);
  for (const [l, n] of Object.entries(d.ownRepos)) w.set(l, (w.get(l) ?? 0) + (n / own) * 0.5);
  return w;
}

/** Areas ranked by four kinds of evidence: languages, changed files, repository topics and commit messages. */
export function strengths(d: Analysis, commits: Commit[]): Strength[] {
  const cats: { t: Tally; w: number }[] = [];
  const lang: Tally = new Map();
  for (const [l, w] of languageWeights(d, commits)) for (const a of LANG_AREA[l] ?? []) add(lang, a, l, w / LANG_AREA[l].length);
  cats.push({ t: lang, w: 0.45 });

  const path: Tally = new Map();
  for (const p of files(commits)) for (const [re, a] of PATH_AREA) if (re.test(p)) add(path, a, folderOf(p));
  cats.push({ t: path, w: 0.25 });

  const word: Tally = new Map();
  for (const text of Object.values(d.descriptions ?? {}))
    for (const [re, a] of WORD_AREA) {
      const m = text.match(re);
      if (m) add(word, a, '#' + m[0].toLowerCase());
    }
  cats.push({ t: word, w: 0.2 });

  const msg: Tally = new Map();
  for (const c of commits)
    for (const [re, a] of WORD_AREA) {
      const m = firstLine(c.message).match(re);
      if (m) add(msg, a, `“${m[0].toLowerCase()}”`);
    }
  cats.push({ t: msg, w: 0.1 });

  const used = cats.filter((c) => [...c.t.values()].some((m) => sum(m)));
  const weight = used.reduce((s, c) => s + c.w, 0);
  const areas = new Set(used.flatMap((c) => [...c.t.keys()]));
  const out = [...areas].map((area) => {
    const parts = used.flatMap((c) => {
      const total = [...c.t.values()].reduce((s, m) => s + sum(m), 0);
      return [...(c.t.get(area) ?? [])].map(([label, n]) => ({ label, n, v: (c.w / weight) * (n / total) }));
    });
    const evidence = parts
      .sort((a, b) => b.v - a.v)
      .slice(0, 3)
      .map((p) => (p.label.endsWith('/') || p.label.startsWith('“') ? `${p.label} ×${Math.round(p.n)}` : p.label));
    return { area, score: parts.reduce((s, p) => s + p.v, 0), level: 0, evidence };
  });
  out.sort((a, b) => b.score - a.score);
  const max = out[0]?.score ?? 1;
  return out
    .filter((s) => s.score >= 0.04)
    .slice(0, 6)
    .map((s) => ({ ...s, level: Math.round((s.score / max) * 100) }));
}

/** One headline: full-stack when front and back end are close, testing and docs never lead. */
export function role(s: Strength[]): Role {
  const lead = s.filter((x) => x.area !== 'testing' && x.area !== 'docs');
  const [a, b] = lead;
  if (!a) return 'engineer';
  const pair = new Set([a.area, b?.area]);
  if (b && b.score >= a.score * 0.6 && pair.has('frontend') && pair.has('backend')) return 'fullstack';
  return a.area;
}

// ---------- rhythm ----------

export interface Rhythm {
  grid: number[][]; // [weekday 0=Sun][hour]
  max: number;
  peakHour: number;
  peakDay: number;
  weekend: number; // % of commits on Saturday or Sunday
  night: number; // % between 22:00 and 06:00
  longest: number; // longest run of consecutive days with commits
  current: number; // run that reaches today or yesterday
  activeDays: number;
}

export function rhythm(commits: Commit[], now = new Date()): Rhythm {
  const grid = Array.from({ length: 7 }, () => Array<number>(24).fill(0));
  for (const c of commits) grid[c.date.getDay()][c.date.getHours()]++;
  const hours = Array.from({ length: 24 }, (_, h) => grid.reduce((s, d) => s + d[h], 0));
  const days = grid.map((d) => d.reduce((s, n) => s + n, 0));
  const n = commits.length;
  const stamps = [...new Set(commits.map((c) => new Date(c.date.getFullYear(), c.date.getMonth(), c.date.getDate()).getTime()))].sort((a, b) => b - a);
  const dayMs = (a: number, b: number) => Math.round((a - b) / 864e5); // rounding absorbs daylight-saving hours
  let longest = stamps.length ? 1 : 0;
  for (let i = 1, run = 1; i < stamps.length; i++) {
    run = dayMs(stamps[i - 1], stamps[i]) === 1 ? run + 1 : 1;
    longest = Math.max(longest, run);
  }
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  let current = 0;
  if (stamps.length && dayMs(today, stamps[0]) <= 1) {
    current = 1;
    while (current < stamps.length && dayMs(stamps[current - 1], stamps[current]) === 1) current++;
  }
  return {
    grid,
    max: Math.max(0, ...grid.flat()),
    peakHour: hours.indexOf(Math.max(...hours)),
    peakDay: days.indexOf(Math.max(...days)),
    weekend: share(days[0] + days[6], n),
    night: share(hours.filter((_, h) => h >= 22 || h < 6).reduce((s, v) => s + v, 0), n),
    longest,
    current,
    activeDays: stamps.length,
  };
}

// ---------- commit style ----------

const CONVENTIONAL = /^(feat|fix|chore|docs|refactor|tests?|perf|ci|build|style|revert)(\([^)]*\))?!?:\s/i;
// Only words that tell the two languages apart: "no", "do" and "remove" exist in both
const PT = /\b(de|da|para|com|ao|na|nos|corrige|adiciona|ajusta|melhora|atualiza|cria)\b/i;
const EN = /\b(the|to|for|with|of|add|adds|fix|fixes|update|use|make|move|improve|support)\b/i;

export interface Style {
  subjects: string[];
  conventional: number; // %
  types: string[]; // most used conventional types
  verbs: string[]; // most used first words
  avgLength: number;
  body: number; // % with a body
  language: 'English' | 'Portuguese' | 'mixed';
  examples: string[];
  avgFiles: number | null;
  medianLines: number | null;
  tests: number | null; // % of detailed commits touching tests
  detailed: number;
}

const topWords = (list: string[], n: number) =>
  [...list.reduce((m, w) => m.set(w, (m.get(w) ?? 0) + 1), new Map<string, number>())]
    .sort((a, b) => b[1] - a[1])
    .slice(0, n)
    .map(([w]) => w);

export function commitStyle(commits: Commit[]): Style {
  const own = commits.filter((c) => !/^Merge (pull request|branch|remote)/.test(c.message));
  const subjects = own.map((c) => firstLine(c.message).trim()).filter(Boolean);
  const conv = subjects.filter((s) => CONVENTIONAL.test(s));
  const texts = subjects.map((s) => s.replace(CONVENTIONAL, '')); // the "fix:" prefix is English in every language
  const pt = texts.filter((s) => PT.test(s)).length;
  const en = texts.filter((s) => EN.test(s)).length;
  const avgLength = subjects.length ? Math.round(subjects.reduce((s, x) => s + x.length, 0) / subjects.length) : 0;
  const byLen = [...new Set(subjects)].sort((a, b) => Math.abs(a.length - avgLength) - Math.abs(b.length - avgLength));
  const detailed = own.filter((c) => c.files?.length);
  const lines = detailed.map((c) => c.files!.reduce((s, f) => s + f.additions + f.deletions, 0)).sort((a, b) => a - b);
  return {
    subjects,
    conventional: share(conv.length, subjects.length),
    types: topWords(conv.map((s) => s.match(CONVENTIONAL)![1].toLowerCase()), 4),
    verbs: topWords(subjects.filter((s) => !CONVENTIONAL.test(s)).map((s) => s.split(/\s+/)[0].replace(/[^\p{L}]/gu, '')).filter((w) => w.length > 1), 5),
    avgLength,
    body: share(own.filter((c) => /\n\s*\n\S/.test(c.message)).length, own.length),
    language: pt > en * 2 ? 'Portuguese' : en > pt * 2 ? 'English' : 'mixed',
    examples: byLen.slice(0, 3),
    avgFiles: detailed.length ? Math.round((detailed.reduce((s, c) => s + c.files!.length, 0) / detailed.length) * 10) / 10 : null,
    medianLines: lines.length ? lines[Math.floor(lines.length / 2)] : null,
    tests: detailed.length ? share(detailed.filter((c) => c.files!.some((f) => TEST_PATH.test(f.path))).length, detailed.length) : null,
    detailed: detailed.length,
  };
}

// ---------- skills ----------

export interface Skill {
  name: string;
  description: string;
  body: string;
}

const slug = (s: string) =>
  s.toLowerCase()
    .replace(/\+\+/g, 'pp').replace(/#/g, 'sharp') // C, C++ and C# are three languages: cpp and csharp
    .replace(/[^a-z0-9]+/g, '-').slice(0, 40).replace(/^-|-$/g, '') || 'skill';
const md = (s: string) => s.replace(/[`\r\n]/g, ' ').trim(); // text from GitHub never breaks out of a line or code span
const list = (items: string[]) => items.map((i) => `- ${i}`).join('\n');

/** File pairs that change in the same commit, most frequent first. */
export function coChanges(commits: Commit[], n = 5): [string, string, number][] {
  const pairs = new Map<string, number>();
  for (const c of commits) {
    const f = [...new Set((c.files ?? []).map((x) => x.path))].sort();
    if (f.length < 2 || f.length > 12) continue; // huge commits are renames or formatting, not real coupling
    for (let i = 0; i < f.length; i++) for (let j = i + 1; j < f.length; j++) pairs.set(f[i] + '\n' + f[j], (pairs.get(f[i] + '\n' + f[j]) ?? 0) + 1);
  }
  return [...pairs]
    .filter(([, k]) => k >= 2)
    .sort((a, b) => b[1] - a[1])
    .slice(0, n)
    .map(([k, v]) => [...(k.split('\n') as [string, string]), v]);
}

export function frameworks(commits: Commit[], text = ''): string[] {
  const found = new Set<string>();
  for (const p of files(commits)) for (const [re, name] of FRAMEWORKS) if (re.test(p)) found.add(name);
  for (const name of ['React', 'Vue', 'Angular', 'Svelte', 'Next.js', 'Spring', 'Django', 'FastAPI', 'Flask', 'Express', 'Rails', 'Laravel', 'PyTorch', 'TensorFlow'])
    if (new RegExp(`\\b${name.replace('.', '\\.')}\\b`, 'i').test(text)) found.add(name);
  return [...found];
}

const AREA_NAME: Record<Role, string> = {
  frontend: 'front-end', backend: 'back-end', data: 'data engineering', ai: 'AI / machine learning', devops: 'DevOps',
  mobile: 'mobile', systems: 'systems programming', security: 'security', testing: 'testing', docs: 'documentation',
  games: 'game development', fullstack: 'full-stack', engineer: 'software engineering',
};

// Quoted: a plain YAML value cannot hold ": " or " #", and most descriptions do. A JSON string is valid YAML.
const frontmatter = (name: string, description: string) => `---\nname: ${name}\ndescription: ${JSON.stringify(md(description))}\n---\n\n`;

/** Skills for AI coding agents, written only from what the analysis shows; each claim carries its numbers. */
export function skills(d: Analysis, commits: Commit[]): Skill[] {
  const who = md(d.kind === 'repo' ? d.name : d.profile?.login ?? d.name);
  const id = slug(who.split('/').pop()!);
  const out: Skill[] = [];
  const style = commitStyle(commits);
  const s = strengths(d, commits);
  const r = role(s);

  // 1. how this person writes commits
  if (style.subjects.length >= 5) {
    const format = style.conventional >= 50
      ? `Conventional Commits: \`type(scope): subject\` (${style.conventional}% of commits). Types used: ${style.types.join(', ')}.`
      : `A plain subject line${style.verbs.length ? ` that starts with a verb such as ${style.verbs.map((v) => `“${md(v)}”`).join(', ')}` : ''}; no \`type:\` prefix${style.conventional ? ` (only ${style.conventional}% use one)` : ''}.`;
    const rules = [
      format,
      `Write in ${style.language === 'mixed' ? 'the language the repository already uses (both English and Portuguese appear)' : style.language}.`,
      `Keep the subject near ${style.avgLength} characters.`,
      style.body >= 30 ? `Add a body after a blank line explaining why (${style.body}% of commits have one).` : `Usually subject only; add a body only when the why is not obvious${style.body ? ` (${style.body}% have one)` : ''}.`,
    ];
    if (style.avgFiles !== null) rules.push(`Keep commits small: about ${style.avgFiles} files and ${style.medianLines} changed lines (median of ${style.detailed} commits). Split anything much larger.`);
    if (style.tests !== null) rules.push(style.tests >= 25 ? `Change tests in the same commit as the code (${style.tests}% of commits do).` : `Tests are rarely in the same commit (${style.tests}%); when you change behaviour, add or update a test anyway.`);
    out.push({
      name: `${id}-commit-style`,
      description: `Write commit messages and size commits the way ${who} does. Use when committing in ${who}'s repositories.`,
      body: `# Commit style of ${who}\n\nLearned from ${style.subjects.length} recent commits.\n\n## Rules\n\n${list(rules)}\n\n## Real examples\n\n${list(style.examples.map((e) => `\`${md(e)}\``))}\n`,
    });
  }

  // 2. one guide per busiest repository
  const byRepo = new Map<string, Commit[]>();
  for (const c of commits) byRepo.set(c.repo, [...(byRepo.get(c.repo) ?? []), c]);
  const busiest = [...byRepo].filter(([, l]) => l.length >= 3).sort((a, b) => b[1].length - a[1].length).slice(0, 3);
  for (const [repo, rc] of busiest) {
    const detailed = rc.filter((c) => c.files?.length);
    const folders = topWords(files(detailed).map(folderOf).filter((f) => f.endsWith('/')), 6);
    const hot = topWords(files(detailed), 5);
    const pairs = coChanges(detailed);
    const fw = frameworks(rc, d.descriptions?.[repo] ?? '');
    const words = topWords(
      rc.flatMap((c) => firstLine(c.message).toLowerCase().replace(CONVENTIONAL, '').match(/\p{L}{4,}/gu) ?? []).filter((w) => w !== 'remove' && !PT.test(w) && !EN.test(w)),
      8,
    );
    const lang = d.languages[repo];
    let body = `# ${md(repo)}\n\n`;
    if (d.descriptions?.[repo]) body += `${md(d.descriptions[repo])}\n\n`;
    body += list([lang && `Main language: ${lang}.`, fw.length && `Tooling seen: ${fw.join(', ')}.`, `${rc.length} of the last ${commits.length} commits analysed.`].filter(Boolean) as string[]) + '\n';
    if (folders.length) body += `\n## Where the work happens\n\n${list(folders.map((f) => `\`${md(f)}\``))}\n`;
    if (hot.length) body += `\n## Files that change most — read them before editing\n\n${list(hot.map((f) => `\`${md(f)}\``))}\n`;
    if (pairs.length) body += `\n## Files that change together — update both\n\n${list(pairs.map(([a, b, n]) => `\`${md(a)}\` + \`${md(b)}\` (${n} commits)`))}\n`;
    if (words.length) body += `\n## Recent focus\n\n${words.join(', ')}.\n`;
    out.push({
      name: `${slug(repo.split('/')[1])}-guide`,
      description: `Orientation for ${md(repo)}${lang ? ` (${lang})` : ''}: where code lives, what changes most and what changes together. Use when working in ${md(repo)}.`,
      body,
    });
  }

  // 3. the main stacks
  const langs = [...languageWeights(d, commits)].sort((a, b) => b[1] - a[1]).slice(0, 2);
  const total = [...languageWeights(d, commits).values()].reduce((a, b) => a + b, 0);
  for (const [l, w] of langs) {
    const repos = [...byRepo.keys()].filter((r) => d.languages[r] === l);
    const rc = commits.filter((c) => repos.includes(c.repo));
    const exts = topWords(files(rc).map((p) => p.match(/\.[a-z0-9]+$/i)?.[0] ?? '').filter(Boolean), 4);
    const fw = frameworks(rc, repos.map((r) => d.descriptions?.[r] ?? '').join(' '));
    const tests = topWords(files(rc).filter((p) => TEST_PATH.test(p)).map((p) => p.replace(/^.*\//, '').replace(/^[^.]+/, '*')), 2);
    const lines = [
      `${l} is ${share(w, total)}% of ${d.bytes ? 'the code' : "this person's work"}${repos.length ? `, in ${repos.map((r) => `\`${md(r)}\``).join(', ')}` : ''}.`,
      fw.length ? `Stay with the tooling already used: ${fw.join(', ')}. Do not add a new framework for something these cover.` : '',
      exts.length ? `File types touched most: ${exts.join(', ')}.` : '',
      tests.length ? `Test files are named like ${tests.map((x) => `\`${md(x)}\``).join(', ')}; follow that pattern.` : '',
      'Match the surrounding code: naming, folder layout and error handling already in the repository win over general preferences.',
    ].filter(Boolean);
    out.push({
      name: `${slug(l)}-${id}`,
      description: `Write ${l} the way ${who}'s projects already do. Use when adding or changing ${l} code in their repositories.`,
      body: `# ${l} in ${who}'s projects\n\n${list(lines)}\n`,
    });
  }

  // 4. testing and delivery, when the files show them
  const all = files(commits);
  const testFiles = all.filter((p) => TEST_PATH.test(p));
  if (testFiles.length) {
    out.push({
      name: `${id}-testing`,
      description: `Where tests live and how they are named in ${who}'s code. Use when adding a feature or fixing a bug there.`,
      body: `# Testing in ${who}'s code\n\n${list([
        `Tests live in ${topWords(testFiles.map(folderOf), 3).map((f) => `\`${md(f)}\``).join(', ')}.`,
        `Naming: ${topWords(testFiles.map((p) => p.replace(/^.*\//, '').replace(/^[^.]+/, '*')), 3).map((x) => `\`${md(x)}\``).join(', ')}.`,
        style.tests !== null ? `${style.tests}% of analysed commits touch a test.` : '',
        'Every bug fix gets a test that fails before the fix.',
      ].filter(Boolean))}\n`,
    });
  }
  const opsFiles = [...new Set(all.filter((p) => OPS_PATH.test(p)))];
  if (opsFiles.length) {
    out.push({
      name: `${id}-delivery`,
      description: `Build, container and deploy files in ${who}'s projects. Use before changing CI, Docker or deploy configuration.`,
      body: `# Delivery in ${who}'s projects\n\n${list([
        `Files involved: ${opsFiles.slice(0, 8).map((f) => `\`${md(f)}\``).join(', ')}.`,
        'Change one of these only together with the code that needs it, and say why in the commit.',
        'Keep secrets out of these files; read them from the environment.',
      ])}\n`,
    });
  }

  // 5. the profile itself, as a working brief
  if (s.length) {
    const rh = rhythm(commits);
    out.push({
      name: `${id}-profile`,
      description: `Engineering profile of ${who}: strongest areas with evidence. Use to match their priorities when pairing on their code.`,
      body: `# ${who}: ${AREA_NAME[r]}\n\n## Strongest areas\n\n${list(s.map((x) => `${AREA_NAME[x.area]} (${x.level}%): ${x.evidence.map(md).join(', ')}`))}\n\n## How they work\n\n${list([
        `${rh.activeDays} active days in the last ${commits.length} commits; longest streak ${rh.longest} days.`,
        `Most commits around ${String(rh.peakHour).padStart(2, '0')}:00.`,
        style.conventional >= 50 ? 'Uses Conventional Commits.' : 'Plain commit subjects.',
      ])}\n`,
    });
  }
  return unique(out);
}

/** The name is the skill's folder: a second one with the same name would overwrite the first. */
function unique(list: Skill[]): Skill[] {
  const seen = new Map<string, number>();
  return list.map((k) => {
    const n = (seen.get(k.name) ?? 0) + 1;
    seen.set(k.name, n);
    return n === 1 ? k : { ...k, name: `${k.name}-${n}` };
  });
}

export const skillText = (s: Skill) => frontmatter(s.name, s.description) + s.body;
