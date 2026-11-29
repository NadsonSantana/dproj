# Arquitetura e Identidade — Sistema de Coordenação de Projetos InfoJr UFBA

Entregável da **Etapa 0** (issues #1, #2, #3, #4). Decisões formais em [`docs/adr/`](adr/README.md).

## 1. Visão geral da arquitetura

```
┌──────────────────────┐     HTTPS      ┌──────────────────────────┐  REST/JSON   ┌────────────────────┐
│  Navegador           │ ─────────────▶ │  Next.js (App Router)    │ ───────────▶ │  Redmine (Docker)  │
│  React + Tailwind    │  cookie de     │  ├─ UI (Server/Client)   │  X-Redmine-  │  regras, workflow, │
│  (sem API Keys)      │  sessão        │  └─ BFF (API Routes, TS) │  API-Key +   │  permissões        │
└──────────────────────┘                │     ├─ redmineClient     │  Switch-User └─────────┬──────────┘
                                        │     ├─ /api/webhooks/... │                        │
        GitLab ── webhook MR ─────────▶ │     └─ notificador       │ ──▶ Discord            ▼
                                        └──────────────────────────┘    (webhook)    PostgreSQL
```

| Camada | Responsabilidade | Tecnologia |
|---|---|---|
| Core Engine | Persistência, regras de negócio, workflow por papel, permissões, auditoria (journals) | Redmine oficial (Docker) + PostgreSQL |
| BFF | Autenticação da UI, guarda da API Key, impersonation, agregação de payloads, CORS, webhooks GitLab/Discord | Next.js API Routes / Route Handlers (TypeScript) |
| Frontend | Dashboard de portfólio, Kanban da Sprint, Painel de Alocação | Next.js App Router + React + TypeScript + Tailwind CSS |

Princípio central: **o Redmine é a fonte da verdade**. O BFF não duplica regras de workflow; ele consulta o que o Redmine permite e traduz erros em mensagens de domínio.

## 2. Identidade visual (Figma)

### 2.1 Status da extração

| Item | Situação |
|---|---|
| Arquivo | `PGeNoafQKBypO0grHzUVhS` — "Projeto - Site Info (Copy)", nó `1:4` |
| MCP do Figma | Ativo e autenticado (conta `nadson.sousa@ufba.br`, plano student, seat **View**) |
| Acesso ao arquivo | **Bloqueado** — `get_metadata`, `get_variable_defs` e `create_session` retornaram *"you don't have edit access to this file"* em 2026-11-29 |
| Assets no workspace | Nenhum asset/estilo prévio encontrado no repositório |
| Resultado | Estrutura de tokens criada com **valores provisórios** em [`design-tokens/infojr.tokens.json`](../design-tokens/infojr.tokens.json) |

**Para desbloquear:** o dono do arquivo deve compartilhá-lo com `nadson.sousa@ufba.br` com permissão de edição (exigência do MCP do Figma), ou o arquivo deve ser duplicado para um time em que a conta tenha seat Full/Dev. Depois, refazer a extração e preencher `figmaRef` de cada token.

### 2.2 Estrutura dos tokens

Fonte única: `design-tokens/infojr.tokens.json`. O preset [`design-tokens/tailwind-preset.js`](../design-tokens/tailwind-preset.js) converte os tokens em `theme.extend` do Tailwind, então trocar um valor no JSON propaga para toda a UI sem tocar em componentes.

| Grupo | Tokens | Classe Tailwind resultante |
|---|---|---|
| `color.brand` | `primary`, `primary-hover`, `primary-foreground`, `secondary`, `secondary-foreground`, `accent` | `bg-brand-primary`, `text-brand-primary-foreground` |
| `color.surface` | `background`, `muted`, `card`, `border` | `bg-surface-card`, `border-surface-border` |
| `color.text` | `default`, `muted`, `inverse` | `text-content-default` |
| `color.state` | `success`, `warning`, `danger`, `info` | `text-state-danger` |
| `font.family` | `sans`, `display` | `font-sans`, `font-display` |
| `font.size` / `font.weight` | escala `xs`→`3xl`, 400–700 | `text-sm`, `font-semibold` |
| `radius` | `sm`, `md`, `lg`, `full` | `rounded-md` |
| `shadow` | `card` | `shadow-card` |

### 2.3 Checklist de extração (quando o acesso for liberado)

1. `get_variable_defs` no nó `1:4` → variáveis/estilos de cor e tipografia.
2. `get_design_context` nos frames de header, botões, cards e formulários → bordas, sombras, espaçamentos e componentes base.
3. `get_screenshot` dos mesmos frames → referência visual em `docs/design/`.
4. Atualizar o JSON, preencher `figmaRef`, mudar `$meta.status` para `extraido`.
5. Revalidar contraste WCAG AA (≥ 4.5:1 para texto normal). Valores provisórios atuais: texto/fundo 17.85, texto muted/fundo 7.58, primário 6.70, estados ≥ 5.02.
6. Atualizar o ADR-003 com o resultado.

### 2.4 Componentes base previstos

Botão (primário, secundário, ghost, perigo), Badge de status (mapeado aos status do workflow), Card de projeto, Card de Kanban, Avatar de membro, Barra de progresso de Sprint, Tabela de alocação, Estado vazio e Estado de erro/offline.

## 3. Auditoria da API REST do Redmine

Referência: documentação oficial (`https://www.redmine.org/projects/redmine/wiki/Rest_api`). Alvo: Redmine 6.x oficial. Comportamentos marcados como *validar na Etapa 1* devem ser confirmados contra a instância local.

### 3.1 Pré-requisitos

- *Administração → Configurações → API → Habilitar serviço web REST*.
- Cada usuário possui uma chave em *Minha conta → Chave de acesso à API*.
- Formato: sufixo `.json` (ou `.xml`) nas URLs; `Content-Type: application/json` em escrita.

### 3.2 Autenticação externa

| Mecanismo | Uso no projeto |
|---|---|
| `X-Redmine-API-Key: <chave>` | **Adotado.** Header enviado apenas pelo BFF. Preferível a `?key=` (que vaza em logs e histórico) e a Basic Auth. |
| `X-Redmine-Switch-User: <login>` | **Adotado.** Só funciona quando a API Key pertence a um **administrador**. A requisição passa a executar com as permissões e o workflow do usuário informado, e o journal registra esse usuário como autor. Login inexistente/bloqueado → `412 Precondition Failed`. |
| Sessão Redmine via cookie | Não adotado (acoplaria a UI ao Redmine e exigiria CORS com credenciais). |

Consequência: o BFF guarda uma única chave de serviço (admin) em variável de ambiente server-side e sempre envia `X-Redmine-Switch-User` com o login do usuário autenticado na UI. Requisições sem usuário (ex.: webhooks) usam um usuário técnico dedicado (`bot-integracoes`) via Switch-User, nunca o admin diretamente. Detalhes no [ADR-002](adr/ADR-002-camada-bff-e-impersonation.md).

### 3.3 Recursos nativos

| Recurso | Endpoints | Filtros/params relevantes | Permissão necessária |
|---|---|---|---|
| Projects | `GET /projects.json`, `GET/PUT /projects/:id.json`, `POST /projects.json` | `include=trackers,issue_categories,enabled_modules,time_entry_activities,issue_custom_fields`; `status` | Leitura: projeto visível. Criação: admin ou permissão *Adicionar projeto* |
| Issues | `GET /issues.json`, `GET/PUT/DELETE /issues/:id.json`, `POST /issues.json` | `project_id`, `subproject_id`, `tracker_id`, `status_id` (`open`/`closed`/`*`/id), `assigned_to_id` (`me`), `fixed_version_id`, `cf_<id>=valor`, `sort`, `include=journals,children,relations,attachments,watchers,allowed_statuses` | Visualizar/Adicionar/Editar tarefas no projeto |
| Trackers | `GET /trackers.json` | — | Autenticado |
| Issue Statuses | `GET /issue_statuses.json` | campo `is_closed` | Autenticado |
| Versions (Sprints) | `GET/POST /projects/:id/versions.json`, `GET/PUT/DELETE /versions/:id.json` | `status` (`open`/`locked`/`closed`), `effective_date`, `sharing` | Gerenciar versões (escrita) |
| Custom Fields | `GET /custom_fields.json` | `customized_type`, `field_format`, `possible_values`, `trackers` | **Somente admin** — no BFF, chamar sem Switch-User e cachear |
| Users | `GET /users.json`, `GET /users/:id.json`, `GET /users/current.json` | `status`, `name`, `group_id`; `include=memberships,groups` | Listagem: admin. `current`: qualquer usuário |
| Memberships | `GET/POST /projects/:id/memberships.json`, `GET/PUT/DELETE /memberships/:id.json` | — | Gerenciar membros (escrita) |
| Roles/Permissions | `GET /roles.json`, `GET /roles/:id.json` | `/roles/:id.json` retorna `permissions` (lista de símbolos) | Autenticado |
| Time Entries | `GET/POST /time_entries.json`, `GET/PUT/DELETE /time_entries/:id.json` | `project_id`, `user_id`, `issue_id`, `from`, `to`, `spent_on` | Registrar/Visualizar tempo gasto |
| Enumerations | `GET /enumerations/issue_priorities.json`, `GET /enumerations/time_entry_activities.json` | — | Autenticado |
| Relations | `GET/POST /issues/:id/relations.json` | `relation_type` (`blocks`, `precedes`, `relates`...) | Gerenciar relações |

**Paginação:** coleções retornam `total_count`, `offset`, `limit`; `limit` máximo padrão é 100. O cliente BFF deve iterar por `offset` quando precisar do conjunto completo.

### 3.4 Limitações relevantes para o desenho

| Limitação | Impacto | Mitigação |
|---|---|---|
| Workflow (matriz de transições) **não é exposto** pela API | A UI não pode montar a matriz completa | Usar `GET /issues/:id.json?include=allowed_statuses` (Redmine ≥ 5.0) por card ao abrir/arrastar |
| Transição inválida via `PUT` pode retornar `422` com `{"errors": [...]}` ou ter a mudança de status ignorada, conforme versão/configuração (*validar na Etapa 1*) | Kanban pode exibir estado falso | Validar com `allowed_statuses` antes do `PUT` e reler a issue após o `PUT`; divergência → rollback na UI |
| Sem webhooks de saída no core | Mudanças feitas direto no Redmine não chegam ao BFF em tempo real | Revalidação por polling/ISR no MVP; reavaliar plugin na Etapa 4 |
| Custom fields e usuários exigem admin para listagem | Endpoints não funcionam com Switch-User de não-admin | Chamadas de metadados sem Switch-User, cacheadas no servidor |
| CORS não é tratado nativamente pelo Redmine | Navegador não pode chamar o Redmine direto | Todo acesso passa pelo BFF (mesma origem da UI) |

### 3.5 Erros HTTP esperados

| Código | Significado no Redmine | Tratamento no BFF |
|---|---|---|
| 401 | API Key ausente/inválida | Erro de configuração do servidor (alerta) |
| 403 | Usuário sem permissão no projeto/ação | `PermissaoNegadaError` → mensagem ao usuário |
| 404 | Recurso inexistente ou não visível | `NaoEncontradoError` |
| 412 | Login de Switch-User inválido | Sessão da UI sem usuário Redmine correspondente |
| 422 | Validação (campos obrigatórios, transição, versão fechada) | `ValidacaoError` com `errors[]` |

## 4. Mapeamento De/Para — DPROJ ↔ Redmine

### 4.1 Entidades

| Conceito DPROJ | Entidade Redmine | Observações |
|---|---|---|
| Projeto / Cliente | `Project` | Identificador curto (ex.: `cliente-site-2026`). Cliente como custom field de projeto ou projeto-pai por cliente |
| Sprint | `Version` | `effective_date` = fim da Sprint; `status=closed` ao encerrar; nome padrão `Sprint NN` |
| Tipo de Demanda | `Tracker` | Ver 4.2 |
| Etapa da esteira | `Issue Status` | Ver 4.3 |
| Esteira de entrega | `Workflow` (por Tracker × Role) | Configurado no admin; documentado em `docs/SETUP_REDMINE.md` (Etapa 1) |
| Membro da equipe | `User` + `Membership` | Papel por projeto |
| Papel | `Role` | Diretor/Coordenador DPROJ, Product Manager (PM), Dev DTEC, Trainee |
| Estimativa | Custom field `Story Points` (inteiro) | Escala Fibonacci em `possible_values` se formato lista |
| Links de artefatos | Custom fields `Link Figma`, `Link Swagger/API`, `Link Merge Request GitLab` (formato link) | Exibidos nos cards |
| Tecnologia | Custom field `Stack` (lista, múltipla seleção) | Usado em filtros e alocação |
| Horas | `Time Entry` | Opcional no MVP; base para relatórios futuros |
| Histórico/auditoria | `Journals` | Autor real garantido pelo Switch-User |

### 4.2 Trackers (Tipos de Demanda)

| Tracker | Uso |
|---|---|
| História / Funcionalidade | Entrega de valor ao cliente |
| Tarefa Técnica | Infra, refatoração, setup |
| Design / UX | Telas e protótipos (vinculados ao `Link Figma`) |
| Bug / Reprovação QA | Defeito encontrado em QA ou produção; dispara notificação Discord (Etapa 4) |

### 4.3 Esteira de entrega (Issue Statuses)

```
Backlog → A Fazer → Em Desenvolvimento (DTEC) → Em Code Review → Em QA (DPROJ) → Aguardando Merge (PM) → Concluído
                               ▲                                        │
                               └──────────── reprovado em QA ───────────┘
```

| Status | `is_closed` | Quem move para este status |
|---|---|---|
| Backlog | não | Coordenação DPROJ, PM |
| A Fazer | não | Coordenação DPROJ, PM |
| Em Desenvolvimento (DTEC) | não | Dev DTEC, Trainee |
| Em Code Review | não | Dev DTEC, Trainee |
| Em QA (DPROJ) | não | Dev DTEC (após review aprovado) |
| Aguardando Merge (PM) | não | Coordenação DPROJ (QA aprovado) |
| Concluído | **sim** | **Somente PM** |
| Cancelado | sim | Coordenação DPROJ, PM |

A regra "somente PM conclui" é imposta **no workflow do Redmine**, não no frontend: a UI apenas reflete `allowed_statuses`.

## 5. Próximos passos

- Etapa 1: `docker-compose.yml` (Redmine + PostgreSQL), `docs/SETUP_REDMINE.md`, ADR-004 e ADR-005, validação dos itens marcados *validar na Etapa 1*.
- Desbloquear o acesso ao Figma e concluir a issue #3.
- Sincronizar o backlog com o GitLab assim que houver token (ver [`GITLAB_ISSUES_BACKLOG.md`](GITLAB_ISSUES_BACKLOG.md)).
