# DPROJ — Sistema de Coordenação de Projetos InfoJr UFBA

Interface de coordenação de projetos da Diretoria de Projetos (DPROJ) da InfoJr UFBA, integrada à Tecnologia (DTEC) e ao Comercial (DC), sobre uma arquitetura **Headless Redmine**:

- **Core:** Redmine oficial (Docker) + PostgreSQL, acessado apenas pela API REST.
- **BFF:** Next.js Route Handlers em TypeScript (autenticação, impersonation, agregação, webhooks).
- **Frontend:** Next.js (App Router) + React + TypeScript + Tailwind CSS com a identidade visual da InfoJr (tema escuro padrão e tema claro opcional).

## Estado atual

| Etapa | Situação |
|---|---|
| 0 — Descoberta e governança | Concluída ([log](docs/logs/ETAPA_0_LOG.md)) |
| 1 — Infraestrutura e core Redmine | Concluída ([log](docs/logs/ETAPA_1_LOG.md)) |
| 2 — Frontend e BFF | Concluída ([log](docs/logs/ETAPA_2_LOG.md)) |
| 3 — MVP da coordenação | Concluída ([log](docs/logs/ETAPA_3_LOG.md)) |
| 4 — Integrações | Planejada ([issues](https://github.com/NadsonSantana/dproj/issues), [backlog](docs/ISSUES_BACKLOG.md)) |

## Subir o Redmine local

```bash
cp .env.example .env    # troque as senhas e o REDMINE_SECRET_KEY_BASE
docker compose up -d --wait
docker compose exec -e SEED_DEMO=1 redmine bundle exec rails runner /dproj-setup/dproj_setup.rb
docker compose exec redmine bundle exec rails runner /dproj-setup/demo_data.rb   # opcional: dados do MVP
python3 scripts/redmine/validate_api.py
```

Redmine em `http://localhost:8080`. Passo a passo completo em [SETUP_REDMINE.md](docs/SETUP_REDMINE.md).

## Rodar a aplicação

Requer Node.js 24 e o Redmine local no ar (seção anterior), com `REDMINE_URL` e `REDMINE_API_KEY` no `.env`.

```bash
npm install
npm run dev               # http://localhost:3001
```

| Comando | O que faz |
|---|---|
| `npm run lint` | ESLint (inclui proibição de `any`) |
| `npm run typecheck` | Gera os tipos de rota do Next e roda `tsc --noEmit` |
| `npm test` | Testes unitários |
| `npm run test:integration` | Testes do cliente contra o Redmine local (cria tarefas no `demo-dproj`) |
| `npm run build` | Build de produção |

| Tela | Rota |
|---|---|
| Portfólio: saúde dos projetos na Sprint atual | `/` |
| Kanban da Sprint, com arrastar e soltar | `/kanban` |
| Alocação DPROJ + DTEC | `/alocacao` |
| Entrar como (login de desenvolvimento) | `/entrar` |
| Vitrine dos componentes base | `/design-system` |

`GET /api/health` informa se o BFF alcança o Redmine.

> **Login de desenvolvimento:** enquanto a autenticação real não existe (issue #19), `DPROJ_DEV_LOGIN=1` no `.env` permite escolher em nome de qual usuário do Redmine agir. Use só na máquina local: `npm run dev` escuta apenas em `127.0.0.1`, e a variável é ignorada em produção (`npm start`). Sem ela, as telas pedem login e nenhuma ação é aceita.

## Design tokens

```bash
npm run tokens:build   # gera theme.css (temas escuro e claro)
npm run tokens:check   # valida contraste WCAG nos dois temas
```

## Documentação

- [Arquitetura e Identidade](docs/ARQUITETURA_E_IDENTIDADE.md) — visão geral, auditoria da API Redmine, mapeamento De/Para, design tokens e temas
- [Setup do Redmine](docs/SETUP_REDMINE.md) — infraestrutura, workflow, papéis e campos personalizados
- [ADRs](docs/adr/README.md) — decisões arquiteturais
- [Backlog de Issues](docs/ISSUES_BACKLOG.md) — Etapas 0 a 4, publicadas nas [issues do GitHub](https://github.com/NadsonSantana/dproj/issues)

## Estrutura

```
design-tokens/        tokens InfoJr, temas (theme.css), preset Tailwind, verificador de contraste, logo original
src/app/              páginas e Route Handlers do BFF (Next.js App Router)
src/components/       cabeçalho, Kanban, seletor de tema e componentes base
src/services/         cliente tipado do Redmine, regras da coordenação, sessão e proteções do BFF
public/brand/         logotipo otimizado para a web
docs/                 arquitetura, setup, ADRs, backlog, referências visuais e logs de execução
infra/nginx/          proxy do Redmine com CORS restrito
infra/redmine/        script de configuração da DPROJ (status, papéis, workflow, campos)
scripts/github/       backlog (fonte única) e criação das issues no GitHub
scripts/redmine/      validação automatizada da API REST
docker-compose.yml    PostgreSQL + Redmine + proxy
```
