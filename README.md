# Trace

Painel de histórico de commits do GitHub, em português e inglês (botão PT | EN). Escreva um
usuário (`octocat`) ou um link (`https://github.com/usuario/repositorio`) e o Trace faz uma
análise de uma só vez:

- commits por ano desde a criação da conta ou do repositório
- os últimos 100 commits ao longo do tempo, com filtro de 7, 30, 100 dias ou todos
- stacks (linguagens) mais trabalhadas, em gráfico redondo e tabela
- pessoas e repositórios, em gráfico redondo e tabelas
- calendário de atividade dos últimos 100 dias: clique num dia para ver os commits dele
- pastas e arquivos mais alterados, e a lista de commits com arquivos e linhas `+`/`−`

Cada secção abre e fecha (ou todas de uma vez). Os horários aparecem no fuso horário de quem
abre a página. O botão **Ver exemplo** carrega dados de exemplo, sem precisar de internet.

## Rodar localmente

Requer Node 22.22+ ou 24.15+.

```bash
npm install
npm start          # http://localhost:4200
npm test           # testes unitários (Vitest)
npm run build      # gera dist/trace/browser
```

## Docker

```bash
docker build -t trace .
docker run --rm -p 8080:8080 trace   # http://localhost:8080
```

A imagem final é nginx sem root, com os mesmos cabeçalhos de segurança do deploy.

## Como funciona

- Tudo roda no navegador: a página chama a API pública do GitHub direto. Não há servidor
  nem login, e nenhum token é guardado.
- Para um usuário, o Trace usa a pesquisa de commits do GitHub: encontra os commits dessa
  pessoa em qualquer repositório público, inclusive de outras pessoas e empresas. Para um
  repositório, lê os commits dele. A análise usa os 100 commits mais recentes.
- Sem login, o GitHub limita os pedidos por IP: 10 pesquisas por minuto e 60 outros pedidos
  por hora. Por isso há uma análise por minuto (com contador), o resultado fica guardado
  enquanto a página está aberta, e os arquivos só vêm sozinhos para os 5 commits mais
  recentes; os outros carregam em "ver alterações".
- Segurança: CSP só com `'self'` e `api.github.com`, HSTS, `X-Frame-Options: DENY`,
  `nosniff`, `Referrer-Policy`, `Permissions-Policy` e COOP (`vercel.json` e `nginx.conf`),
  scripts com Subresource Integrity, entrada validada antes de qualquer pedido, e links de
  commit abertos só se forem `https://github.com/`.
