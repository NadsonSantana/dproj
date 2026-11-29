# DPROJ — Sistema de Coordenação de Projetos InfoJr UFBA

Interface de coordenação de projetos da Diretoria de Projetos (DPROJ) da InfoJr UFBA, integrada à Tecnologia (DTEC) e ao Comercial (DC), sobre uma arquitetura **Headless Redmine**:

- **Core:** Redmine oficial (Docker) + PostgreSQL, acessado apenas pela API REST.
- **BFF:** Next.js Route Handlers em TypeScript (autenticação, impersonation, agregação, webhooks).
- **Frontend:** Next.js (App Router) + React + TypeScript + Tailwind CSS com a identidade visual da InfoJr.

## Estado atual

Etapa 0 concluída (descoberta e governança). Ver [log da Etapa 0](docs/logs/ETAPA_0_LOG.md).

## Documentação

- [Arquitetura e Identidade](docs/ARQUITETURA_E_IDENTIDADE.md) — visão geral, auditoria da API Redmine, mapeamento De/Para, design tokens
- [ADRs](docs/adr/README.md) — decisões arquiteturais
- [Backlog de Issues GitLab](docs/GITLAB_ISSUES_BACKLOG.md) — Etapas 0 a 4

## Estrutura

```
design-tokens/        tokens da identidade InfoJr + preset Tailwind
docs/                 arquitetura, ADRs, backlog e logs de execução
scripts/gitlab/       backlog (fonte única) e importador para a API do GitLab
```
