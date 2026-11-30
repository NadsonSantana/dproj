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

### 2.1 Fonte e status da extração

| Item | Situação |
|---|---|
| Arquivo oficial | `6aK1ZSqufdDjCm1wMqhuKn` — "infojr", **Guia de Estilo Web / InfoJr UFBA** (10 pranchas + guias de cores e tipografia) |
| Extração | **Concluída** em 2026-11-29 via MCP do Figma (`get_variable_defs`, `get_design_context`, `get_screenshot`) |
| Tokens | [`design-tokens/infojr.tokens.json`](../design-tokens/infojr.tokens.json), cada valor com `figmaRef` (variável ou nó de origem) |
| Referências visuais | [`docs/design/`](design/) — pranchas 02 (cores), 03 (tipografia), 04 (grid), 05 (espaçamento), 06 (componentes), 08 (responsividade), 09 (acessibilidade) |
| Arquivo anterior | `PGeNoafQKBypO0grHzUVhS` ("Projeto - Site Info (Copy)") permanece inacessível à conta do MCP; substituído pelo arquivo acima |

### 2.2 Paleta

O manual define **tema dark como padrão**: preto predomina nas superfícies, branco sustenta a leitura e o verde principal sinaliza ações e pontos de interesse. Secundárias são exclusivamente de apoio e não devem ser usadas para "decorar cada bloco com um tom diferente".

| Papel | Hex | Token | Origem |
|---|---|---|---|
| Superfície dark (principal) | `#191919` | `surface-background` | Preto — principal |
| Texto e superfícies de contraste (principal) | `#EFEFEF` | `content-default`, `surface-inverse` | Branco — principal |
| Destaque e ações (principal) | `#7CB124` | `brand-primary` | Verde principal — principal |
| Hover do botão primário | `#BADC41` | `brand-primary-hover` | Verde claro — secundária |
| Pressionado do botão primário | `#54AE27` | `brand-primary-pressed` | Verde — secundária |
| Apoio | `#566B09`, `#19720D`, `#A3E362` | `brand-dark`, `brand-deep`, `brand-soft` | Verde escuro / profundo / suave |
| Texto auxiliar, borda de botão secundário | `#B6B6B6` | `content-muted`, `line-strong` | Cinza claro |
| Borda de campo | `#656263` | `line-default` | Cinza escuro |
| Card / campo | `#222222` | `surface-card` | Prancha 06 |
| Área secundária, hover/desabilitado | `#292929` | `surface-raised` | Prancha 06 |
| Pressionado secundário, divisor | `#454545` | `surface-pressed`, `line-subtle` | Prancha 06 |
| **Reservada** | `#F1BC2E` | — (não exposta ao Tailwind) | Exclusiva LugoBots |

### 2.3 Tipografia

| Estilo | Fonte | Tamanho / entrelinha / peso | Token (`text-*`) |
|---|---|---|---|
| Título / destaque | Geologica ExtraBold | 40 / 44 / 800, até −1% de entreletra | `text-display` + `font-display` |
| Subtítulo / apoio | Poppins Bold | 24 / 32 / 700 | `text-heading` + `font-ui` |
| Corpo / leitura | Montserrat Medium | 18 / 28 / 500 | `text-body` + `font-sans` |
| Corpo mínimo | Montserrat Medium | 16 / 24 / 500 | `text-body-sm` |
| Botão | Poppins SemiBold | 16 / 24 / 600 | `text-button` + `font-ui` |
| Legenda / informação | Poppins Medium | 14 / 20 / 500 | `text-caption` + `font-ui` |
| Rótulo curto (caixa alta) | Poppins Medium | 14 / 20 / 500, +1px | `text-label` + `font-ui` |

Geologica é **secundária**: apenas títulos curtos e destaques, nunca blocos de texto. Evitar caixa alta em parágrafos e alternância de fontes sem função.

### 2.4 Espaçamento, grid e responsividade

- **Escala:** 8 (ícone/label), 16 (itens próximos), 24 (texto→ação, padding de card), 32 (interior de painel), 48 (entre módulos), 64 px (entre seções). Tokens `step-1`…`step-8` (o número é o múltiplo de 8 px).
- **Grid desktop (≥ 1280 px):** 12 colunas de 64 px, gutter 40 px, centralizado, área útil 1208 px (`max-w-container`, `gap-gutter`).
- **Tablet (768–1279 px):** 8 colunas fluidas, margens 32 px, gutter 24 px.
- **Mobile (< 768 px):** 4 colunas fluidas, margens 24 px, gutter 16 px.
- O preset substitui os breakpoints padrão do Tailwind por apenas `md` (768) e `xl` (1280), alinhados aos três formatos do manual.

### 2.5 Componentes base (prancha 06)

| Componente | Especificação |
|---|---|
| Botão primário | Altura 48, raio 6, Poppins SemiBold 16, fundo `#7CB124`, texto `#191919` (**nunca branco**: 2,24:1). Hover `#BADC41`, pressionado `#54AE27`, desabilitado fundo `#292929` texto `#B6B6B6` |
| Botão secundário | Fundo `#191919`, borda 1px `#B6B6B6`, texto `#EFEFEF`. Hover `#292929`, pressionado `#454545`, desabilitado borda `#454545` |
| Foco (teclado) | Contorno 2px `#EFEFEF` afastado 4px do controle (raio 10) |
| Campo | Altura 52, padding horizontal 16, raio 6, fundo `#222`, borda 1px `#656263`; label Poppins Medium 16 `#EFEFEF`; ajuda Poppins 14 `#B6B6B6`. Foco: borda 2px `#7CB124`. Erro: borda 2px **tracejada** `#EFEFEF` + mensagem "! Erro: …". Desabilitado: fundo `#191919`, borda `#454545` |
| Card dark | Fundo `#222`, raio 8, padding 24, intervalo 24; área de destaque `#292929`; eyebrow verde 14px; acento gráfico 52×4 `#7CB124`. Sem acúmulo de sombras, bordas e efeitos |
| Ícones | Lucide, 24×24, traço 2px, uma família só |

Componentes previstos para o sistema: Botão, Campo, Card de projeto, Card de Kanban, Badge de status (texto + ícone, não só cor), Avatar, Barra de progresso de Sprint, Tabela de alocação, Estado vazio e Estado de erro/offline.

### 2.6 Acessibilidade (prancha 09) e validação

Contrastes recalculados a partir dos tokens (sRGB, luminância relativa) — coincidem com os valores do manual:

| Par | Razão | Resultado |
|---|---|---|
| `#EFEFEF` sobre `#191919` | 15,29:1 | AA |
| `#191919` sobre `#7CB124` | 6,84:1 | AA |
| `#B6B6B6` sobre `#191919` | 8,67:1 | AA |
| `#7CB124` sobre `#222222` (eyebrow em card) | 6,19:1 | AA |
| `#191919` sobre `#BADC41` / `#54AE27` | 11,22 / 6,25:1 | AA |
| `#EFEFEF` sobre `#7CB124` | 2,24:1 | **Proibido** (o próprio manual veta) |
| Borda de campo `#656263` sobre `#222222` | 2,64:1 | **Abaixo de 3:1** (WCAG 1.4.11) |

Regras adotadas: corpo ≥ 16 px, alvos de toque 48×48, foco visível em todos os controles, erros e confirmações com texto + marcador (nunca só cor), labels sempre visíveis.

**Borda de campo no tema escuro — validada pelo marketing em 2026-11-29:** mantém-se `#656263`, como no manual. Ela fica abaixo de 3:1, mas o campo continua identificável pelo label sempre visível, pelo fundo `#222` e pela borda verde de 2px no foco. A alternativa `line-strong` (`#B6B6B6`, 7,85:1) foi descartada.

### 2.7 Tema claro (extensão)

O manual **não define um tema claro**: as pranchas mostram superfícies claras só como aplicação pontual ("Clareza também no claro", prancha 02; "Duas formas de aplicar", guia de hierarquia) e pedem para não inverter o predomínio dark. O sistema oferece um tema claro **opcional**, derivado exclusivamente da paleta oficial, com o escuro como padrão ([ADR-009](adr/ADR-009-tema-claro-derivado.md)). **Validado pelo marketing em 2026-11-29.**

| Token | Escuro (manual) | Claro (derivado) | Motivo |
|---|---|---|---|
| `surface-background` | `#191919` | `#EFEFEF` | Branco oficial |
| `surface-card` | `#222222` | `#FFFFFF` | Card um degrau acima do fundo, como no escuro |
| `surface-raised` / `surface-pressed` | `#292929` / `#454545` | `#E4E4E4` / `#D6D6D6` | Degraus neutros |
| `surface-inverse` | `#EFEFEF` | `#191919` | Bloco de contraste pontual |
| `content-default` / `content-muted` | `#EFEFEF` / `#B6B6B6` | `#191919` / `#656263` | Preto e Cinza escuro oficiais |
| `content-accent`, `state-success`, `line-focus-input` | `#7CB124` | `#19720D` | Verde principal como texto no claro dá 2,24:1; Verde profundo dá 5,29:1 |
| `line-strong`, `line-focus-ring`, `line-error` | `#B6B6B6`, `#EFEFEF`, `#EFEFEF` | `#191919` | Contorno escuro sobre fundo claro |
| `line-default` (campo) | `#656263` | `#656263` | No claro passa a atender 3:1 (6,03:1) |
| `surface-header` / `content-on-header` | `#191919` / `#EFEFEF` | iguais | O logotipo disponível tem letras brancas; o cabeçalho fica escuro nos dois temas |
| `brand-*` | — | iguais | Botão primário mantém `#7CB124` com texto `#191919` (6,84:1) |

Implementação: `design-tokens/build-css.js` gera `theme.css` com variáveis CSS (`:root` = escuro; `[data-theme="light"]` = claro) e o preset Tailwind aponta as cores para essas variáveis, então a troca de tema não exige recompilar nem variantes `dark:`. `node design-tokens/check-contrast.js` valida 19 pares em cada tema (todos AA no claro).

Na aplicação (Etapa 2), `src/app/layout.tsx` renderiza o HTML estático no tema escuro e um script inline no `<head>` aplica o cookie `dproj-theme` antes da primeira pintura, sem *flash* e sem tornar as páginas dinâmicas. O botão do cabeçalho (`ThemeToggle`) alterna o tema e grava o cookie por 1 ano.

## 3. Auditoria da API REST do Redmine

Referência: documentação oficial (`https://www.redmine.org/projects/redmine/wiki/Rest_api`). Alvo: Redmine 6.1 oficial. Os comportamentos desta seção foram **validados na Etapa 1** contra a instância local pelo script `scripts/redmine/validate_api.py` (28 verificações).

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
| Workflow (matriz de transições) **não é exposto** pela API | A UI não pode montar a matriz completa | Usar `GET /issues/:id.json?include=allowed_statuses` (Redmine ≥ 5.0) por card ao abrir/arrastar. Validado: retorna só os destinos permitidos ao usuário do Switch-User (lista vazia quando não há nenhum) |
| **Validado (Redmine 6.1.6):** transição de status não permitida pelo workflow responde `204 No Content` e a mudança de status é **ignorada silenciosamente** (sem `422`, sem mensagem) | O BFF não pode confiar no código HTTP; o Kanban exibiria estado falso | Validar com `allowed_statuses` antes do `PUT` e **reler a issue após todo `PUT` de status**; divergência → erro de domínio `TransicaoBloqueadaError` e rollback na UI |
| Sem webhooks de saída no core | Mudanças feitas direto no Redmine não chegam ao BFF em tempo real | Revalidação por polling/ISR no MVP; reavaliar plugin na Etapa 4 |
| Custom fields e usuários exigem admin para listagem | Endpoints não funcionam com Switch-User de não-admin | Chamadas de metadados sem Switch-User, cacheadas no servidor |
| CORS não é tratado nativamente pelo Redmine | Navegador não pode chamar o Redmine direto | Todo acesso da aplicação passa pelo BFF (mesma origem da UI). O proxy nginx local libera CORS só para `CORS_ALLOWED_ORIGIN`, para ferramentas de desenvolvimento |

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

A regra "somente PM conclui" é imposta **no workflow do Redmine**, não no frontend: a UI apenas reflete `allowed_statuses`. A matriz completa de transições por papel, incluindo o papel `Integração (bot)`, está em [`SETUP_REDMINE.md`](SETUP_REDMINE.md#4-workflow) e é aplicada por `infra/redmine/dproj_setup.rb`.

## 5. Próximos passos

- Etapa 3: Dashboard de portfólio, Kanban da Sprint e Painel de Alocação sobre o cliente do BFF (ADR-006), com estado de fallback quando o Redmine estiver fora do ar.
- Autenticação da interface (sessão → login do Redmine, ADR-002), pré-requisito para as ações em nome do usuário.
- Logotipo com letras escuras, para o cabeçalho acompanhar o tema claro.
