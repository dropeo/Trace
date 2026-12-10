import { Analysis, Commit, DAYS, FileChange } from './github';

const AUTHORS = ['ana', 'ana', 'ana', 'bruno', 'bruno', 'carla', 'carla', 'diego', 'eva'];
const REPOS: { name: string; language: string; weight: number; files: string[]; messages: string[] }[] = [
  {
    name: 'demo/loja-online', language: 'TypeScript', weight: 5,
    files: ['src/app/cart/cart.service.ts', 'src/app/cart/cart.component.html', 'src/app/checkout/payment.ts',
      'src/app/catalog/product-list.ts', 'src/app/catalog/filters.ts', 'src/styles.css', 'package.json', 'README.md'],
    messages: ['Corrige total do carrinho com cupom', 'Adiciona filtro por preço', 'Melhora checkout no mobile',
      'Ajusta contraste no modo escuro', 'Atualiza dependências'],
  },
  {
    name: 'demo/api-pagamentos', language: 'Java', weight: 3,
    files: ['src/main/java/pay/PaymentService.java', 'src/main/java/pay/RefundController.java',
      'src/test/java/pay/PaymentServiceTest.java', 'pom.xml', 'Dockerfile'],
    messages: ['Valida CPF no pagamento', 'Testes do serviço de pagamentos', 'Trata timeout do banco', 'Idempotência nos estornos'],
  },
  {
    name: 'demo/dados-vendas', language: 'Python', weight: 2,
    files: ['etl/load_sales.py', 'etl/clean.py', 'notebooks/report.ipynb', 'requirements.txt'],
    messages: ['Limpa vendas duplicadas', 'Relatório mensal por região', 'Corrige fuso das datas'],
  },
];

/** Sample snapshot so the dashboard works offline. Same data every time. */
export function demoAnalysis(now = new Date()): Analysis {
  let seed = 42;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const pick = <T>(a: T[]) => a[Math.floor(rnd() * a.length)];
  const weighted = REPOS.flatMap((r) => Array(r.weight).fill(r) as (typeof REPOS)[number][]);
  const commits: Commit[] = [];
  for (let d = 0; d < DAYS && commits.length < 100; d++) {
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() - d);
    const weekend = day.getDay() === 0 || day.getDay() === 6;
    const n = Math.floor(rnd() * (weekend ? 2 : 4));
    for (let i = 0; i < n && commits.length < 100; i++) {
      const date = new Date(day);
      date.setHours(8 + Math.floor(rnd() * 12), Math.floor(rnd() * 60));
      if (date > now) continue;
      const repo = pick(weighted);
      const files: FileChange[] = [...new Set(Array.from({ length: 1 + Math.floor(rnd() * 3) }, () => pick(repo.files)))].map(
        (path) => ({ path, additions: Math.floor(rnd() * 80), deletions: Math.floor(rnd() * 30) }),
      );
      const sha = Math.floor(rnd() * 0xffffffff).toString(16).padStart(8, '0') + d.toString(16) + i;
      commits.push({ sha, repo: repo.name, author: pick(AUTHORS), date, message: pick(repo.messages), url: '', files });
    }
  }
  const createdAt = new Date(now.getFullYear() - 4, 2, 14);
  const years = Array.from({ length: 5 }, (_, i) => ({ label: String(createdAt.getFullYear() + i), count: [38, 212, 341, 287, 190][i] }));
  return {
    kind: 'user',
    name: 'demo',
    demo: true,
    createdAt,
    total: years.reduce((s, y) => s + (y.count ?? 0), 0),
    commits: commits.sort((a, b) => b.date.getTime() - a.date.getTime()),
    years,
    languages: Object.fromEntries(REPOS.map((r) => [r.name, r.language])),
    ownRepos: { TypeScript: 4, Java: 2, Python: 2, Shell: 1 },
    profile: {
      name: 'Demo Dev', login: 'demo', org: false, avatar: '', bio: 'Builds shops, payment APIs and sales reports.',
      company: 'Demo Lda', location: 'Lisboa', blog: '', followers: 128, repos: 9,
    },
    events: commits.slice(0, 6).map((c, i) => ({
      kind: i === 2 ? ('prMerged' as const) : ('push' as const), actor: c.author, repo: c.repo, date: c.date, n: 1 + (i % 3), text: i === 2 ? c.message : 'main',
    })),
    descriptions: {
      'demo/loja-online': 'Online shop in Angular with cart and checkout',
      'demo/api-pagamentos': 'Payments REST API in Spring Boot',
      'demo/dados-vendas': 'Sales ETL and analytics dashboard with pandas',
    },
  };
}
