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
| 2 a 4 | Planejadas ([issues](https://github.com/NadsonSantana/dproj/issues), [backlog](docs/ISSUES_BACKLOG.md)) |

## Subir o Redmine local

```bash
cp .env.example .env    # troque as senhas e o REDMINE_SECRET_KEY_BASE
docker compose up -d --wait
docker compose exec -e SEED_DEMO=1 redmine bundle exec rails runner /dproj-setup/dproj_setup.rb
python3 scripts/redmine/validate_api.py
```

Redmine em `http://localhost:8080`. Passo a passo completo em [SETUP_REDMINE.md](docs/SETUP_REDMINE.md).

## Design tokens

```bash
node design-tokens/build-css.js       # gera theme.css (temas escuro e claro)
node design-tokens/check-contrast.js  # valida contraste WCAG nos dois temas
```

## Documentação

- [Arquitetura e Identidade](docs/ARQUITETURA_E_IDENTIDADE.md) — visão geral, auditoria da API Redmine, mapeamento De/Para, design tokens e temas
- [Setup do Redmine](docs/SETUP_REDMINE.md) — infraestrutura, workflow, papéis e campos personalizados
- [ADRs](docs/adr/README.md) — decisões arquiteturais
- [Backlog de Issues](docs/ISSUES_BACKLOG.md) — Etapas 0 a 4, publicadas nas [issues do GitHub](https://github.com/NadsonSantana/dproj/issues)

## Estrutura

```
design-tokens/        tokens InfoJr, temas (theme.css), preset Tailwind, verificador de contraste, logo
docs/                 arquitetura, setup, ADRs, backlog, referências visuais e logs de execução
infra/nginx/          proxy do Redmine com CORS restrito
infra/redmine/        script de configuração da DPROJ (status, papéis, workflow, campos)
scripts/github/       backlog (fonte única) e criação das issues no GitHub
scripts/redmine/      validação automatizada da API REST
docker-compose.yml    PostgreSQL + Redmine + proxy
```
