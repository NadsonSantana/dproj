# Backlog de Issues GitLab

> Arquivo gerado por `python3 scripts/gitlab/import_issues.py --markdown`.
> Fonte única: `scripts/gitlab/issues.json`. Não edite este arquivo manualmente.

## Status de sincronização

Pendente: o ambiente ainda não possui `glab`, MCP do GitLab nem token de API.
Assim que o acesso estiver disponível, execute:

```bash
export GITLAB_URL=https://gitlab.com
export GITLAB_TOKEN=<token com escopo api>
export GITLAB_PROJECT_ID=<id do projeto>
python3 scripts/gitlab/import_issues.py          # revisão (dry-run)
python3 scripts/gitlab/import_issues.py --apply  # criação
```

As referências `#N` usadas nos commits correspondem à coluna **Ref**. Em um
projeto GitLab vazio, a importação em ordem preserva a mesma numeração (IID).

## Labels

| Label | Descrição |
|---|---|
| `DPROJ` | Diretoria de Projetos |
| `DTEC` | Diretoria de Tecnologia |
| `Infra` | Infraestrutura, Docker e ambiente |
| `Frontend` | Interface Next.js / React |
| `BFF` | Camada Backend-for-Frontend (Next.js API Routes) |
| `Docs` | Documentação e ADRs |
| `Etapa 0` | Descoberta e governança |
| `Etapa 1` | Infraestrutura e core Redmine |
| `Etapa 2` | Fundação frontend e BFF |
| `Etapa 3` | MVP da coordenação |
| `Etapa 4` | Integrações GitLab e Discord |

## Resumo

| Ref | Título | Labels |
|---|---|---|
| #1 | [Etapa 0] Registrar ADRs iniciais e estrutura docs/adr | `Docs`, `DPROJ`, `DTEC`, `Etapa 0` |
| #2 | [Etapa 0] Auditar API REST e modelo de dados do Redmine | `Docs`, `BFF`, `DPROJ`, `Etapa 0` |
| #3 | [Etapa 0] Extrair identidade visual da InfoJr do Figma | `Frontend`, `Docs`, `Etapa 0` |
| #4 | [Etapa 0] Backlog de issues GitLab e script de importação | `Docs`, `Infra`, `Etapa 0` |
| #5 | [Etapa 1] docker-compose com Redmine oficial e PostgreSQL | `Infra`, `DTEC`, `Etapa 1` |
| #6 | [Etapa 1] Guia de configuração do Redmine (papéis, workflow e custom fields) | `Docs`, `DPROJ`, `Etapa 1` |
| #7 | [Etapa 1] ADR-004 e ADR-005 (infraestrutura e modelagem de workflow) | `Docs`, `Infra`, `Etapa 1` |
| #8 | [Etapa 2] Inicializar Next.js (App Router) + TypeScript + Tailwind com tokens InfoJr | `Frontend`, `DTEC`, `Etapa 2` |
| #9 | [Etapa 2] Cliente HTTP tipado do Redmine no BFF | `BFF`, `DTEC`, `Etapa 2` |
| #10 | [Etapa 2] ADR-006 tipagem e tratamento de erros da API Redmine | `Docs`, `BFF`, `Etapa 2` |
| #11 | [Etapa 3] Dashboard da Coordenação (visão portfólio) | `Frontend`, `BFF`, `DPROJ`, `Etapa 3` |
| #12 | [Etapa 3] Board Kanban da Sprint com drag-and-drop | `Frontend`, `BFF`, `DPROJ`, `DTEC`, `Etapa 3` |
| #13 | [Etapa 3] Painel de Alocação DPROJ + DTEC | `Frontend`, `BFF`, `DPROJ`, `DTEC`, `Etapa 3` |
| #14 | [Etapa 3] ADR-007 gerenciamento de estado e fallback do Kanban + testes do BFF | `Docs`, `BFF`, `Etapa 3` |
| #15 | [Etapa 4] Webhook GitLab -> BFF -> Redmine | `BFF`, `DTEC`, `Etapa 4` |
| #16 | [Etapa 4] Notificações Discord (QA e reprovação) | `BFF`, `DPROJ`, `Etapa 4` |
| #17 | [Etapa 4] ADR-008 integrações e README final | `Docs`, `Etapa 4` |
| #18 | [Etapa 2] Tema claro opcional derivado da paleta InfoJr | `Frontend`, `Docs`, `Etapa 2` |

## Etapa 0 - Descoberta e Governança

### #1 — [Etapa 0] Registrar ADRs iniciais e estrutura docs/adr

**Labels:** `Docs`, `DPROJ`, `DTEC`, `Etapa 0`

Criar o diretório `docs/adr/` com índice e os registros ADR-001 (arquitetura headless Redmine), ADR-002 (BFF e impersonation) e ADR-003 (design system InfoJr).

### Critérios de aceite

- [ ] `docs/adr/README.md` lista todos os ADRs com status
- [ ] ADR-001, ADR-002 e ADR-003 contêm Status, Contexto, Decisão, Alternativas Consideradas e Consequências
- [ ] Nenhum documento menciona ferramentas de IA como autoras

### #2 — [Etapa 0] Auditar API REST e modelo de dados do Redmine

**Labels:** `Docs`, `BFF`, `DPROJ`, `Etapa 0`

Mapear recursos nativos (Projects, Issues, Trackers, Issue Statuses, Versions, Custom Fields, Users, Roles/Permissions, Time Entries), autenticação externa (`X-Redmine-API-Key`, `X-Redmine-Switch-User`) e o De/Para com os processos da DPROJ.

### Critérios de aceite

- [ ] `docs/ARQUITETURA_E_IDENTIDADE.md` contém tabela de endpoints, filtros e permissões exigidas
- [ ] Mapeamento De/Para Project/Version/Tracker/Workflow documentado
- [ ] Limitações da API (workflow não exposto, ausência de webhooks nativos) registradas

### #3 — [Etapa 0] Extrair identidade visual da InfoJr do Figma

**Labels:** `Frontend`, `Docs`, `Etapa 0`

Extrair paleta, tipografia, espaçamentos, bordas e componentes base do Guia de Estilo Web InfoJr no Figma (arquivo `6aK1ZSqufdDjCm1wMqhuKn`) e preparar `design-tokens/` para alimentar o `tailwind.config`.

### Critérios de aceite

- [ ] Tokens registrados em `design-tokens/infojr.tokens.json` com origem rastreável (`figmaRef`)
- [ ] Preset Tailwind em `design-tokens/tailwind-preset.js` consumindo os tokens
- [ ] Contraste de pares texto/fundo validado (WCAG AA) e divergências registradas
- [ ] Referências visuais das pranchas em `docs/design/`

### #4 — [Etapa 0] Backlog de issues GitLab e script de importação

**Labels:** `Docs`, `Infra`, `Etapa 0`

Manter o backlog das Etapas 0 a 4 em `scripts/gitlab/issues.json` (fonte única), gerar `docs/GITLAB_ISSUES_BACKLOG.md` e fornecer script idempotente de importação via API REST do GitLab.

### Critérios de aceite

- [ ] `scripts/gitlab/import_issues.py --markdown` regenera o backlog em Markdown
- [ ] `scripts/gitlab/import_issues.py --apply` cria labels, milestones e issues sem duplicar títulos existentes
- [ ] `--dry-run` é o comportamento padrão

## Etapa 1 - Infraestrutura e Core Redmine

### #5 — [Etapa 1] docker-compose com Redmine oficial e PostgreSQL

**Labels:** `Infra`, `DTEC`, `Etapa 1`

Criar `docker-compose.yml` com serviços `db` (PostgreSQL, volume persistente, healthcheck) e `redmine` (imagem oficial, dependente do healthcheck do banco) e `.env.example`.

### Critérios de aceite

- [ ] `docker compose config` executa sem erros
- [ ] Volume nomeado para dados do PostgreSQL e arquivos do Redmine
- [ ] Nenhuma credencial real versionada; apenas `.env.example`
- [ ] Redmine acessível localmente após `docker compose up -d`

### #6 — [Etapa 1] Guia de configuração do Redmine (papéis, workflow e custom fields)

**Labels:** `Docs`, `DPROJ`, `Etapa 1`

Criar `docs/SETUP_REDMINE.md`: ativação da API REST, papéis (Diretor/Coordenador DPROJ, Product Manager (PM), Dev DTEC, Trainee), workflow com transição final exclusiva do PM e custom fields (Story Points, Link Figma, Link Swagger/API, Link Merge Request GitLab, Stack).

### Critérios de aceite

- [ ] Passo a passo reproduzível a partir de uma instalação limpa
- [ ] Matriz de transições do workflow por papel documentada
- [ ] Somente o papel PM pode mover `Aguardando Merge (PM)` -> `Concluído`

### #7 — [Etapa 1] ADR-004 e ADR-005 (infraestrutura e modelagem de workflow)

**Labels:** `Docs`, `Infra`, `Etapa 1`

Registrar ADR-004 (infraestrutura Docker + PostgreSQL) e ADR-005 (modelagem de workflow e custom fields no Redmine).

### Critérios de aceite

- [ ] ADRs no formato padrão e indexados em `docs/adr/README.md`

## Etapa 2 - Fundação Frontend e BFF

### #8 — [Etapa 2] Inicializar Next.js (App Router) + TypeScript + Tailwind com tokens InfoJr

**Labels:** `Frontend`, `DTEC`, `Etapa 2`

Inicializar o projeto Next.js com App Router, TypeScript estrito e Tailwind CSS usando o preset de `design-tokens/`.

### Critérios de aceite

- [ ] `npm run build` sem erros
- [ ] `tsc --noEmit` sem erros com `strict: true`
- [ ] `tailwind.config` consome o preset de tokens InfoJr

### #9 — [Etapa 2] Cliente HTTP tipado do Redmine no BFF

**Labels:** `BFF`, `DTEC`, `Etapa 2`

Implementar `src/services/redmineClient.ts` com autenticação por API Key, repasse de usuário via `X-Redmine-Switch-User`, tipagem estrita sem `any` e erros tipados (incluindo bloqueio de workflow e 422).

### Critérios de aceite

- [ ] Nenhum `any` (regra de lint ativa)
- [ ] API Key nunca exposta ao navegador (somente variáveis server-side)
- [ ] Erros 401/403/404/422 mapeados para tipos de erro de domínio
- [ ] Transição de status validada via `include=allowed_statuses` antes do PUT

### #10 — [Etapa 2] ADR-006 tipagem e tratamento de erros da API Redmine

**Labels:** `Docs`, `BFF`, `Etapa 2`

Registrar ADR-006 sobre a estratégia de tipagem e tratamento de erros do cliente Redmine.

### Critérios de aceite

- [ ] ADR no formato padrão e indexado

## Etapa 3 - MVP da Coordenação

### #11 — [Etapa 3] Dashboard da Coordenação (visão portfólio)

**Labels:** `Frontend`, `BFF`, `DPROJ`, `Etapa 3`

Cards de saúde dos projetos ativos: progresso da Sprint, tarefas em QA, bugs abertos e prazos, com fallback tipado quando o Redmine estiver offline.

### Critérios de aceite

- [ ] Dados agregados pelo BFF em uma única rota
- [ ] Estado de fallback explícito na UI quando o Redmine não responde
- [ ] Visual segue os tokens InfoJr

### #12 — [Etapa 3] Board Kanban da Sprint com drag-and-drop

**Labels:** `Frontend`, `BFF`, `DPROJ`, `DTEC`, `Etapa 3`

Quadro filtrado por Projeto e Sprint (Version) exibindo Stack, Story Points, responsável e links Figma/GitLab; mover cards aciona o BFF.

### Critérios de aceite

- [ ] Colunas derivadas dos status do workflow DPROJ
- [ ] Movimento inválido é revertido com mensagem clara (bloqueio de workflow)
- [ ] Atualização otimista com rollback

### #13 — [Etapa 3] Painel de Alocação DPROJ + DTEC

**Labels:** `Frontend`, `BFF`, `DPROJ`, `DTEC`, `Etapa 3`

Visão por membro com projetos e Story Points ativos na Sprint para apoiar a reunião conjunta de alocação.

### Critérios de aceite

- [ ] Soma de Story Points por membro e por projeto
- [ ] Filtro por Sprint

### #14 — [Etapa 3] ADR-007 gerenciamento de estado e fallback do Kanban + testes do BFF

**Labels:** `Docs`, `BFF`, `Etapa 3`

Registrar ADR-007 e adicionar testes unitários do cliente BFF.

### Critérios de aceite

- [ ] ADR no formato padrão e indexado
- [ ] Testes unitários do cliente BFF passando no CI local
- [ ] `npm run build` sem erros

## Etapa 4 - Integrações GitLab e Discord

### #15 — [Etapa 4] Webhook GitLab -> BFF -> Redmine

**Labels:** `BFF`, `DTEC`, `Etapa 4`

Endpoint `/api/webhooks/gitlab` que atualiza cards conforme eventos de Merge Request (aberto/aprovado/merged).

### Critérios de aceite

- [ ] Validação do header `X-Gitlab-Token`
- [ ] Vínculo MR <-> issue via custom field `Link Merge Request GitLab` ou referência no título/branch
- [ ] Processamento idempotente de eventos repetidos

### #16 — [Etapa 4] Notificações Discord (QA e reprovação)

**Labels:** `BFF`, `DPROJ`, `Etapa 4`

Disparar webhook no Discord quando um card entrar em `Em QA (DPROJ)` ou quando um `Bug / Reprovação QA` for aberto.

### Critérios de aceite

- [ ] URL do webhook somente em variável de ambiente server-side
- [ ] Falha no Discord não bloqueia a operação principal

### #17 — [Etapa 4] ADR-008 integrações e README final

**Labels:** `Docs`, `Etapa 4`

Registrar ADR-008 (webhooks GitLab e Discord) e atualizar o README com instruções completas de execução e links para os ADRs.

### Critérios de aceite

- [ ] ADR no formato padrão e indexado
- [ ] README permite subir o ambiente do zero
- [ ] `npm run build` final sem erros

## Etapa 2 - Fundação Frontend e BFF

### #18 — [Etapa 2] Tema claro opcional derivado da paleta InfoJr

**Labels:** `Frontend`, `Docs`, `Etapa 2`

O manual da InfoJr é dark-first e não define tema claro. Derivar um tema claro opcional apenas com cores da paleta, mantendo o escuro como padrão. Tokens, geração de CSS, verificação de contraste e ADR-009 adiantados na Etapa 1; seletor de tema e persistência por usuário na Etapa 2.

### Critérios de aceite

- [ ] Tokens com valor `light` e `theme.css` gerado por `design-tokens/build-css.js`
- [ ] `node design-tokens/check-contrast.js` sem falhas nos dois temas
- [ ] ADR-009 registrado e indexado
- [ ] Seletor de tema na interface com escolha persistida por usuário (Etapa 2)
- [ ] Aprovação do marketing registrada na issue
