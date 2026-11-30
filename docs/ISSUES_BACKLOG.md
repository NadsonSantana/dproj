# Backlog de Issues

> Arquivo gerado por `python3 scripts/github/import_issues.py --markdown`.
> Fonte única: `scripts/github/issues.json`. Não edite este arquivo manualmente.

As issues ficam em https://github.com/NadsonSantana/dproj/issues. Para criar as que faltarem:

```bash
python3 scripts/github/import_issues.py          # revisão (dry-run)
python3 scripts/github/import_issues.py --apply  # criação
```

As referências `#N` dos commits correspondem à coluna **Ref**, que é o número da issue no GitHub.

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

| Ref | Título | Labels | Situação |
|---|---|---|---|
| #1 | [Etapa 0] Registrar ADRs iniciais e estrutura docs/adr | `Docs`, `DPROJ`, `DTEC`, `Etapa 0` | Concluída |
| #2 | [Etapa 0] Auditar API REST e modelo de dados do Redmine | `Docs`, `BFF`, `DPROJ`, `Etapa 0` | Concluída |
| #3 | [Etapa 0] Extrair identidade visual da InfoJr do Figma | `Frontend`, `Docs`, `Etapa 0` | Concluída |
| #4 | [Etapa 0] Backlog de issues no GitHub e script de importação | `Docs`, `Infra`, `Etapa 0` | Concluída |
| #5 | [Etapa 1] docker-compose com Redmine oficial e PostgreSQL | `Infra`, `DTEC`, `Etapa 1` | Concluída |
| #6 | [Etapa 1] Guia de configuração do Redmine (papéis, workflow e custom fields) | `Docs`, `DPROJ`, `Etapa 1` | Concluída |
| #7 | [Etapa 1] ADR-004 e ADR-005 (infraestrutura e modelagem de workflow) | `Docs`, `Infra`, `Etapa 1` | Concluída |
| #8 | [Etapa 2] Inicializar Next.js (App Router) + TypeScript + Tailwind com tokens InfoJr | `Frontend`, `DTEC`, `Etapa 2` | Concluída |
| #9 | [Etapa 2] Cliente HTTP tipado do Redmine no BFF | `BFF`, `DTEC`, `Etapa 2` | Concluída |
| #10 | [Etapa 2] ADR-006 tipagem e tratamento de erros da API Redmine | `Docs`, `BFF`, `Etapa 2` | Concluída |
| #11 | [Etapa 3] Dashboard da Coordenação (visão portfólio) | `Frontend`, `BFF`, `DPROJ`, `Etapa 3` | Concluída |
| #12 | [Etapa 3] Board Kanban da Sprint com drag-and-drop | `Frontend`, `BFF`, `DPROJ`, `DTEC`, `Etapa 3` | Concluída |
| #13 | [Etapa 3] Painel de Alocação DPROJ + DTEC | `Frontend`, `BFF`, `DPROJ`, `DTEC`, `Etapa 3` | Concluída |
| #14 | [Etapa 3] ADR-007 gerenciamento de estado e fallback do Kanban + testes do BFF | `Docs`, `BFF`, `Etapa 3` | Concluída |
| #15 | [Etapa 4] Webhook GitLab -> BFF -> Redmine | `BFF`, `DTEC`, `Etapa 4` | Aberta |
| #16 | [Etapa 4] Notificações Discord (QA e reprovação) | `BFF`, `DPROJ`, `Etapa 4` | Aberta |
| #17 | [Etapa 4] ADR-008 integrações e README final | `Docs`, `Etapa 4` | Aberta |
| #18 | [Etapa 2] Tema claro opcional derivado da paleta InfoJr | `Frontend`, `Docs`, `Etapa 2` | Concluída |
| #19 | Autenticação real da interface (substituir login de desenvolvimento) | `BFF`, `Frontend`, `Infra` | Aberta |

## Etapa 0 - Descoberta e Governança

### #1 — [Etapa 0] Registrar ADRs iniciais e estrutura docs/adr

**Labels:** `Docs`, `DPROJ`, `DTEC`, `Etapa 0`

Criar o diretório `docs/adr/` com índice e os registros ADR-001 (arquitetura headless Redmine), ADR-002 (BFF e impersonation) e ADR-003 (design system InfoJr).

### Critérios de aceite

- [x] `docs/adr/README.md` lista todos os ADRs com status
- [x] ADR-001, ADR-002 e ADR-003 contêm Status, Contexto, Decisão, Alternativas Consideradas e Consequências
- [x] Nenhum documento menciona ferramentas de IA como autoras

### #2 — [Etapa 0] Auditar API REST e modelo de dados do Redmine

**Labels:** `Docs`, `BFF`, `DPROJ`, `Etapa 0`

Mapear recursos nativos (Projects, Issues, Trackers, Issue Statuses, Versions, Custom Fields, Users, Roles/Permissions, Time Entries), autenticação externa (`X-Redmine-API-Key`, `X-Redmine-Switch-User`) e o De/Para com os processos da DPROJ.

### Critérios de aceite

- [x] `docs/ARQUITETURA_E_IDENTIDADE.md` contém tabela de endpoints, filtros e permissões exigidas
- [x] Mapeamento De/Para Project/Version/Tracker/Workflow documentado
- [x] Limitações da API (workflow não exposto, ausência de webhooks nativos) registradas

### #3 — [Etapa 0] Extrair identidade visual da InfoJr do Figma

**Labels:** `Frontend`, `Docs`, `Etapa 0`

Extrair paleta, tipografia, espaçamentos, bordas e componentes base do Guia de Estilo Web InfoJr no Figma (arquivo `6aK1ZSqufdDjCm1wMqhuKn`) e preparar `design-tokens/` para alimentar o `tailwind.config`.

### Critérios de aceite

- [x] Tokens registrados em `design-tokens/infojr.tokens.json` com origem rastreável (`figmaRef`)
- [x] Preset Tailwind em `design-tokens/tailwind-preset.js` consumindo os tokens
- [x] Contraste de pares texto/fundo validado (WCAG AA) e divergências registradas
- [x] Referências visuais das pranchas em `docs/design/`

### #4 — [Etapa 0] Backlog de issues no GitHub e script de importação

**Labels:** `Docs`, `Infra`, `Etapa 0`

Manter o backlog das Etapas 0 a 4 em `scripts/github/issues.json` (fonte única), gerar `docs/ISSUES_BACKLOG.md` e fornecer script idempotente de criação das issues no GitHub.

### Critérios de aceite

- [x] `scripts/github/import_issues.py --markdown` regenera o backlog em Markdown
- [x] `scripts/github/import_issues.py --apply` cria labels, milestones e issues sem duplicar títulos existentes
- [x] Dry-run é o comportamento padrão

## Etapa 1 - Infraestrutura e Core Redmine

### #5 — [Etapa 1] docker-compose com Redmine oficial e PostgreSQL

**Labels:** `Infra`, `DTEC`, `Etapa 1`

Criar `docker-compose.yml` com serviços `db` (PostgreSQL, volume persistente, healthcheck) e `redmine` (imagem oficial, dependente do healthcheck do banco) e `.env.example`.

### Critérios de aceite

- [x] `docker compose config` executa sem erros
- [x] Volume nomeado para dados do PostgreSQL e arquivos do Redmine
- [x] Nenhuma credencial real versionada; apenas `.env.example`
- [x] Redmine acessível localmente após `docker compose up -d`

### #6 — [Etapa 1] Guia de configuração do Redmine (papéis, workflow e custom fields)

**Labels:** `Docs`, `DPROJ`, `Etapa 1`

Criar `docs/SETUP_REDMINE.md`: ativação da API REST, papéis (Diretor/Coordenador DPROJ, Product Manager (PM), Dev DTEC, Trainee), workflow com transição final exclusiva do PM e custom fields (Story Points, Link Figma, Link Swagger/API, Link Merge Request GitLab, Stack).

### Critérios de aceite

- [x] Passo a passo reproduzível a partir de uma instalação limpa
- [x] Matriz de transições do workflow por papel documentada
- [x] Somente o papel PM pode mover `Aguardando Merge (PM)` -> `Concluído`

### #7 — [Etapa 1] ADR-004 e ADR-005 (infraestrutura e modelagem de workflow)

**Labels:** `Docs`, `Infra`, `Etapa 1`

Registrar ADR-004 (infraestrutura Docker + PostgreSQL) e ADR-005 (modelagem de workflow e custom fields no Redmine).

### Critérios de aceite

- [x] ADRs no formato padrão e indexados em `docs/adr/README.md`

## Etapa 2 - Fundação Frontend e BFF

### #8 — [Etapa 2] Inicializar Next.js (App Router) + TypeScript + Tailwind com tokens InfoJr

**Labels:** `Frontend`, `DTEC`, `Etapa 2`

Inicializar o projeto Next.js com App Router, TypeScript estrito e Tailwind CSS usando o preset de `design-tokens/`.

### Critérios de aceite

- [x] `npm run build` sem erros
- [x] `tsc --noEmit` sem erros com `strict: true`
- [x] Tailwind consome o preset de tokens InfoJr (no Tailwind 4, via `@config` em `src/app/globals.css`)

### #9 — [Etapa 2] Cliente HTTP tipado do Redmine no BFF

**Labels:** `BFF`, `DTEC`, `Etapa 2`

Implementar `src/services/redmineClient.ts` com autenticação por API Key, repasse de usuário via `X-Redmine-Switch-User`, tipagem estrita sem `any` e erros tipados (incluindo bloqueio de workflow e 422).

### Critérios de aceite

- [x] Nenhum `any` (regra de lint ativa)
- [x] API Key nunca exposta ao navegador (somente variáveis server-side)
- [x] Erros 401/403/404/422 mapeados para tipos de erro de domínio
- [x] Transição de status validada via `include=allowed_statuses` antes do PUT

### #10 — [Etapa 2] ADR-006 tipagem e tratamento de erros da API Redmine

**Labels:** `Docs`, `BFF`, `Etapa 2`

Registrar ADR-006 sobre a estratégia de tipagem e tratamento de erros do cliente Redmine.

### Critérios de aceite

- [x] ADR no formato padrão e indexado

## Etapa 3 - MVP da Coordenação

### #11 — [Etapa 3] Dashboard da Coordenação (visão portfólio)

**Labels:** `Frontend`, `BFF`, `DPROJ`, `Etapa 3`

Cards de saúde dos projetos ativos: progresso da Sprint, tarefas em QA, bugs abertos e prazos, com fallback tipado quando o Redmine estiver offline.

### Critérios de aceite

- [x] Dados agregados pelo BFF em uma única rota
- [x] Estado de fallback explícito na UI quando o Redmine não responde
- [x] Visual segue os tokens InfoJr

### #12 — [Etapa 3] Board Kanban da Sprint com drag-and-drop

**Labels:** `Frontend`, `BFF`, `DPROJ`, `DTEC`, `Etapa 3`

Quadro filtrado por Projeto e Sprint (Version) exibindo Stack, Story Points, responsável e links Figma/GitLab; mover cards aciona o BFF.

### Critérios de aceite

- [x] Colunas derivadas dos status do workflow DPROJ
- [x] Movimento inválido é revertido com mensagem clara (bloqueio de workflow)
- [x] Atualização otimista com rollback

### #13 — [Etapa 3] Painel de Alocação DPROJ + DTEC

**Labels:** `Frontend`, `BFF`, `DPROJ`, `DTEC`, `Etapa 3`

Visão por membro com projetos e Story Points ativos na Sprint para apoiar a reunião conjunta de alocação.

### Critérios de aceite

- [x] Soma de Story Points por membro e por projeto
- [x] Filtro por Sprint

### #14 — [Etapa 3] ADR-007 gerenciamento de estado e fallback do Kanban + testes do BFF

**Labels:** `Docs`, `BFF`, `Etapa 3`

Registrar ADR-007 e adicionar testes unitários do cliente BFF.

### Critérios de aceite

- [x] ADR no formato padrão e indexado
- [x] Testes unitários do cliente BFF passando no CI local
- [x] `npm run build` sem erros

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

- [x] Tokens com valor `light` e `theme.css` gerado por `design-tokens/build-css.js`
- [x] `node design-tokens/check-contrast.js` sem falhas nos dois temas
- [x] ADR-009 registrado e indexado
- [x] Seletor de tema na interface com escolha persistida por usuário (Etapa 2)
- [x] Aprovação do marketing registrada na issue

## Antes da produção

### #19 — Autenticação real da interface (substituir login de desenvolvimento)

**Labels:** `BFF`, `Frontend`, `Infra`

Hoje a sessão da interface é um login de desenvolvimento (DPROJ_DEV_LOGIN=1, ADR-007): a pessoa escolhe em nome de qual usuário do Redmine agir. Antes de qualquer uso por outras pessoas, implementar autenticação real e mapear a identidade autenticada para o login do Redmine usado no X-Redmine-Switch-User (ADR-002). Opções a avaliar em ADR: login com as credenciais do próprio Redmine, Google Workspace da InfoJr ou SSO do GitLab.

### Critérios de aceite

- [ ] ADR com a escolha do provedor de identidade
- [ ] Sessão assinada/criptografada, httpOnly, com expiração e logout
- [ ] Login do Redmine derivado da identidade autenticada, nunca escolhido pelo usuário
- [ ] DPROJ_DEV_LOGIN removido ou bloqueado em NODE_ENV=production
- [ ] Testes do mapeamento identidade → login do Redmine
