# 🌳 Trace — GitHub Commit History

**Who did what, and when, on any public GitHub user or repository.**

🚀 **[Live demo · trace-system.vercel.app](https://trace-system.vercel.app)** &nbsp;·&nbsp; Angular 22 · TypeScript · RxJS · Vitest · Docker · Vercel

<p align="center">
  <img src="public/og.png" alt="Trace analysing a GitHub profile" width="900" />
</p>

---

## 📌 What it does

Type a GitHub user, organisation or repository link and click **Analyse**. Trace reads the public data once and builds the whole dashboard in the browser: no server, no login, no tokens.

## ✨ Features

- **History:** commits per year since the account was created, and the last 100 commits over time (7, 30, 100 days or all).
- **Activity calendar:** 100 days at a glance; click a day to see its commits.
- **Who and what:** stacks, people and repositories as charts, most-changed files and a commit list with `+`/`−`.
- **Good at…:** a technical profile (front-end, back-end, data, AI, DevOps…) with the evidence behind each area.
- **Skills:** guides generated from the data: commit style, one guide per repository, stacks, tests and delivery.
- **Rhythm:** weekday × hour heatmap, streaks, public profile and recent activity.
- **GitHub top 100**, refreshed every 5 minutes.
- **Share and export:** shareable link (`?u=user`) and a Markdown report.
- PT | EN, light and dark mode, visitor's time zone.

## 🏗️ How it works

```
input ──▶ parseTarget()          user, org or repo link, validated before any request
      ──▶ github.ts              GitHub REST API, rate-limit aware (403/429 + reset time)
      ──▶ analysis.ts            pure functions: years, calendar, stacks, files, rhythm
      ──▶ insight.ts             "Good at…" profile and generated guides
      ──▶ Angular signals        state for the standalone components
      ──▶ charts                 bar-list, donut, heatmap, timeline, ranking
```

- **Standalone components and signals**: no NgModules, state lives in signals and derived values in `computed()`.
- **Pure analysis layer**: everything after the fetch is plain TypeScript with no Angular dependency, which keeps it easy to test.
- **Friendly to GitHub's limits**: one analysis per minute per visitor, and a clear message with the reset time when GitHub says no.

## 🔒 Security

- Content Security Policy limited to the site itself and `api.github.com`.
- Security headers (HSTS, X-Frame-Options, nosniff, Referrer-Policy, Permissions-Policy, COOP).
- Input validated before any request; nothing is stored on a server.

## 🧪 Tests

16 unit tests with **Vitest** cover target parsing, the analysis functions and the insight profile.

```bash
npm test
```

## ⚙️ Run locally

Requires Node.js 24.x (see `engines` in `package.json`).

```bash
git clone https://github.com/dropeo/Trace.git && cd Trace
npm install
npm start            # http://localhost:4200
```

Docker: `docker build -t trace . && docker run --rm -p 8080:8080 trace`

## 📁 Project structure

```
src/app/
├── app.ts / app.html     # page, state (signals) and layout
├── github.ts             # GitHub API client
├── analysis.ts           # pure analysis functions (+ spec)
├── insight.ts            # "Good at…" and generated guides (+ spec)
├── bar-list.ts · donut.ts · heatmap.ts · timeline.ts · ranking.ts · commit-list.ts
├── bg3d.ts               # animated background
└── i18n.ts               # PT | EN
```

---

# 🇧🇷 Português

## 📌 Sobre

Escreva um usuário ou link do GitHub e clique em **Analisar**. O Trace lê os dados uma vez e monta o painel no navegador.

## ✨ Funcionalidades

- Commits por ano desde a criação da conta.
- Últimos 100 commits no tempo (7, 30, 100 dias ou todos).
- Stacks, pessoas e repositórios em gráficos.
- Calendário de 100 dias: clique num dia e veja os commits.
- Arquivos mais alterados e lista de commits com `+`/`−`.
- **Bom em…**: perfil técnico (front-end, back-end, dados, IA, DevOps…) com a evidência de cada área.
- **Skills** geradas a partir dos dados: estilo de commit, guia de cada repositório, stacks, testes e entrega.
- Ritmo (dia × hora, sequências), perfil público e atividade recente.
- Top 100 do GitHub, atualizado a cada 5 minutos. Funciona com usuários, repositórios e organizações.
- Link para partilhar (`?u=usuario`) e relatório em Markdown.
- PT | EN, modo claro e escuro, fuso horário de quem acessa.

## 🛠️ Tecnologias

Angular 22 · TypeScript · Vitest · Docker · Vercel

## 🖥️ Demo

🚀 **[trace-system.vercel.app](https://trace-system.vercel.app)**

## ⚙️ Executar

Requer Node.js 24.x (ver `engines` no `package.json`).

```bash
git clone https://github.com/dropeo/Trace.git && cd Trace
npm install
npm start            # http://localhost:4200
```

Docker: `docker build -t trace . && docker run --rm -p 8080:8080 trace`

## 🧪 Testes

16 testes unitários com **Vitest** cobrem a leitura do alvo, as funções de análise e o perfil "Bom em…".

```bash
npm test
```

## 🔒 Segurança

Sem servidor, sem login, sem tokens. CSP restrita ao próprio site e à API do GitHub, cabeçalhos de segurança, scripts com SRI e entrada validada antes de qualquer pedido. Uma análise por minuto, para respeitar os limites do GitHub.

---

## 👤 Author

**João Pedro de Oliveira** · Full-Stack Developer · Porto, Portugal
[Portfolio](https://dropedev.vercel.app) · [LinkedIn](https://www.linkedin.com/in/dropedev) · [GitHub](https://github.com/dropeo)
