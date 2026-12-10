# 🌳 Trace — GitHub Commit History

**Who did what, and when, on any public GitHub user or repository.**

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
- PT | EN, modo claro e escuro, fuso horário de quem acessa.

## 🛠️ Tecnologias

Angular 22 · TypeScript · Vitest · Docker · Vercel

## 🖥️ Demo

🚀 **[trace-system.vercel.app](https://trace-system.vercel.app)**

## ⚙️ Executar

```bash
git clone https://github.com/dropeo/Trace.git && cd Trace
npm install
npm start            # http://localhost:4200
```

Docker: `docker build -t trace . && docker run --rm -p 8080:8080 trace`

## 🔒 Segurança

Sem servidor, sem login, sem tokens. CSP restrita ao próprio site e à API do GitHub, cabeçalhos de segurança, scripts com SRI e entrada validada antes de qualquer pedido. Uma análise por minuto, para respeitar os limites do GitHub.

## 👨‍💻 Autor

**João Pedro Oliveira** · [@dropeo](https://github.com/dropeo)

---

# 🇬🇧 English

## 📌 About

Type a GitHub user or link and click **Analyse**. Trace reads the data once and builds the dashboard in the browser.

## ✨ Features

- Commits per year since the account was created.
- Last 100 commits over time (7, 30, 100 days or all).
- Stacks, people and repositories as charts.
- 100-day calendar: click a day to see its commits.
- Most changed files and a commit list with `+`/`−`.
- PT | EN, light and dark mode, visitor's time zone.

## 🛠️ Tech Stack

Angular 22 · TypeScript · Vitest · Docker · Vercel

## 🖥️ Demo

🚀 **[trace-system.vercel.app](https://trace-system.vercel.app)**

## ⚙️ Run

```bash
git clone https://github.com/dropeo/Trace.git && cd Trace
npm install
npm start            # http://localhost:4200
```

Docker: `docker build -t trace . && docker run --rm -p 8080:8080 trace`

## 🔒 Security

No server, no login, no tokens. CSP limited to the site and the GitHub API, security headers, scripts with SRI and input validated before any request. One analysis per minute, within GitHub's limits.

## 👨‍💻 Author

**João Pedro Oliveira** · [@dropeo](https://github.com/dropeo)
