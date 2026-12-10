import { signal } from '@angular/core';

export type Lang = 'en' | 'pt';
const KEY = 'trace-lang';

/** Opens in English; a PT choice lasts for the tab (same as the portfolio). */
export const lang = signal<Lang>(sessionStorage.getItem(KEY) === 'pt' ? 'pt' : 'en');
document.documentElement.lang = lang() === 'pt' ? 'pt-BR' : 'en';

export function setLang(l: Lang) {
  lang.set(l);
  sessionStorage.setItem(KEY, l);
  document.documentElement.lang = l === 'pt' ? 'pt-BR' : 'en';
}

const EN = {
  heading: 'Commit history',
  tagline: 'See who did what and when: the last 100 commits of a GitHub user or repository, and its history since it was created.',
  inputLabel: 'GitHub user or link',
  placeholder: 'user or https://github.com/user/repo',
  analyse: 'Analyse',
  analysing: 'Analysing…',
  example: 'See example',
  wait: 'Wait {n}s for a new analysis.',
  openAll: 'Open all',
  closeAll: 'Close all',
  titleUser: '{name} · public commits',
  titleDemo: 'Sample data · demo user',
  since: 'on GitHub since {date}',
  statTotal: 'commits in total',
  statLoaded: 'commits analysed',
  statPeople: 'people',
  statActive: 'active days',
  statTop: 'top stack',
  secHistory: 'Commits per year since {year}',
  historyNote: 'Counts from GitHub search, which can include copies of the same commits in forks and mirrors.',
  secRecent: 'Last 100 commits over time',
  period: 'Period',
  all: 'all',
  days: '{n} days',
  maxDay: 'max {n}/day',
  maxDays: 'max {n} per {d} days',
  maxYear: 'max {n}/year',
  between: '{n} commits between {a} and {b}',
  secStacks: 'Stacks',
  stacksUser: 'Main language of the repository of each analysed commit.',
  stacksRepo: 'Share of the code by language.',
  secPeople: 'People',
  reposN: '{n} repos',
  unitCommits: 'commits',
  unitCode: 'of code',
  toggle: 'Open or close',
  secRepos: 'Repositories',
  colStack: 'Stack',
  colCommits: 'Commits',
  colShare: 'Share',
  colRepos: 'Own repos',
  colPerson: 'Person',
  colLast: 'Last commit',
  colRepo: 'Repository',
  secActivity: 'Activity · last 100 days',
  agendaHint: 'Click a day to see its commits.',
  agendaNone: 'No commits on {date}.',
  less: 'less',
  more: 'more',
  dailyActivity: 'Daily activity, {n} days',
  secChanged: 'Most changed',
  groupBy: 'Group by',
  folders: 'folders',
  files: 'files',
  root: '(root)',
  changedEmpty: 'No file details yet. Click “see changes” on a commit (GitHub may be limiting requests; try later).',
  changedNote: 'Based on {a} of {b} commits with details.',
  secCommits: 'Commits',
  seeChanges: 'see changes',
  file: 'file',
  filesN: 'files',
  showMore: 'Show more ({n})',
  noCommits: 'No commits in this period.',
  emptyResult: 'No public commits found. GitHub only links commits made with an email tied to the account.',
  noData: 'No data in this period.',
  other: 'Other',
  footer: 'Public data from the GitHub API, read straight from your browser. Nothing is stored on a server.',
  tzTitle: 'Times shown in this browser’s time zone',
  toLight: 'Switch to light mode',
  toDark: 'Switch to dark mode',
  errInput: 'Type a GitHub user (e.g. octocat) or a link https://github.com/user/repository.',
  errRate: 'GitHub limits requests without login per IP and the limit was reached. Try again at {p}.',
  errPause: 'GitHub asked for a pause. Try again in 1 minute.',
  errNotFound: 'User or repository not found on GitHub.',
  errHttp: 'GitHub answered with error {p}. Try again later.',
  errNetwork: 'Could not reach GitHub. Check your connection.',
};

export type Key = keyof typeof EN;

const PT: Record<Key, string> = {
  heading: 'Histórico de commits',
  tagline: 'Veja quem fez o quê e quando: os últimos 100 commits de um usuário ou repositório do GitHub, e o histórico desde a criação.',
  inputLabel: 'Usuário ou link do GitHub',
  placeholder: 'usuario ou https://github.com/usuario/repo',
  analyse: 'Analisar',
  analysing: 'Analisando…',
  example: 'Ver exemplo',
  wait: 'Aguarde {n}s para uma nova análise.',
  openAll: 'Abrir tudo',
  closeAll: 'Fechar tudo',
  titleUser: '{name} · commits públicos',
  titleDemo: 'Dados de exemplo · usuário demo',
  since: 'no GitHub desde {date}',
  statTotal: 'commits no total',
  statLoaded: 'commits analisados',
  statPeople: 'pessoas',
  statActive: 'dias com commits',
  statTop: 'stack principal',
  secHistory: 'Commits por ano desde {year}',
  historyNote: 'Contagem da pesquisa do GitHub, que pode incluir cópias dos mesmos commits em forks e espelhos.',
  secRecent: 'Últimos 100 commits ao longo do tempo',
  period: 'Período',
  all: 'todos',
  days: '{n} dias',
  maxDay: 'máx. {n}/dia',
  maxDays: 'máx. {n} a cada {d} dias',
  maxYear: 'máx. {n}/ano',
  between: '{n} commits entre {a} e {b}',
  secStacks: 'Stacks',
  stacksUser: 'Linguagem principal do repositório de cada commit analisado.',
  stacksRepo: 'Parte do código por linguagem.',
  secPeople: 'Pessoas',
  reposN: '{n} repos',
  unitCommits: 'commits',
  unitCode: 'do código',
  toggle: 'Abrir ou fechar',
  secRepos: 'Repositórios',
  colStack: 'Stack',
  colCommits: 'Commits',
  colShare: 'Parte',
  colRepos: 'Repos próprios',
  colPerson: 'Pessoa',
  colLast: 'Último commit',
  colRepo: 'Repositório',
  secActivity: 'Atividade · últimos 100 dias',
  agendaHint: 'Clique num dia para ver os commits.',
  agendaNone: 'Nenhum commit em {date}.',
  less: 'menos',
  more: 'mais',
  dailyActivity: 'Atividade diária, {n} dias',
  secChanged: 'Mais alterados',
  groupBy: 'Agrupar por',
  folders: 'pastas',
  files: 'arquivos',
  root: '(raiz)',
  changedEmpty: 'Ainda sem detalhes de arquivos. Clique em “ver alterações” num commit (o GitHub pode estar limitando pedidos; tente mais tarde).',
  changedNote: 'Com base em {a} de {b} commits com detalhes.',
  secCommits: 'Commits',
  seeChanges: 'ver alterações',
  file: 'arquivo',
  filesN: 'arquivos',
  showMore: 'Mostrar mais ({n})',
  noCommits: 'Nenhum commit neste período.',
  emptyResult: 'Nenhum commit público encontrado. O GitHub só liga commits feitos com um email da conta.',
  noData: 'Sem dados neste período.',
  other: 'Outros',
  footer: 'Dados públicos da API do GitHub, lidos direto no seu navegador. Nada é guardado em servidor.',
  tzTitle: 'Horários no fuso horário deste navegador',
  toLight: 'Mudar para modo claro',
  toDark: 'Mudar para modo escuro',
  errInput: 'Escreva um usuário do GitHub (ex.: octocat) ou um link https://github.com/usuario/repositorio.',
  errRate: 'O GitHub limita os pedidos sem login por IP e o limite foi atingido. Tente de novo às {p}.',
  errPause: 'O GitHub pediu uma pausa. Tente de novo daqui a 1 minuto.',
  errNotFound: 'Usuário ou repositório não encontrado no GitHub.',
  errHttp: 'O GitHub respondeu com erro {p}. Tente de novo mais tarde.',
  errNetwork: 'Não foi possível falar com o GitHub. Verifique a sua conexão.',
};

const DICT: Record<Lang, Record<Key, string>> = { en: EN, pt: PT };

/** Translated text; reading `lang` here makes templates update when the language changes. */
export function t(key: Key, params: Record<string, string | number> = {}): string {
  return DICT[lang()][key].replace(/\{(\w+)\}/g, (_, k) => String(params[k] ?? ''));
}

export const locale = () => (lang() === 'pt' ? 'pt-BR' : 'en');

const STYLES = {
  day: { day: 'numeric', month: 'short' },
  dayLong: { weekday: 'long', day: 'numeric', month: 'long' },
  date: { dateStyle: 'medium' },
  dateTime: { dateStyle: 'medium', timeStyle: 'short' },
  time: { hour: '2-digit', minute: '2-digit' },
} satisfies Record<string, Intl.DateTimeFormatOptions>;
const formats = new Map<string, Intl.DateTimeFormat>();

/** Dates in the visitor's time zone, in the chosen language. */
export function fmt(d: Date, style: keyof typeof STYLES): string {
  const id = locale() + style;
  if (!formats.has(id)) formats.set(id, new Intl.DateTimeFormat(locale(), STYLES[style]));
  return formats.get(id)!.format(d);
}

export const num = (n: number) => n.toLocaleString(locale());
