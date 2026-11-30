# Setup do Redmine (Core Engine)

Guia da **Etapa 1** (issues #5, #6, #7). O ambiente sobe com Docker Compose e a configuração da DPROJ é aplicada por um script idempotente. As seções 3 a 6 descrevem o que o script faz, para auditoria ou para configurar à mão em `/settings` e `/admin`.

## 1. Subir o ambiente

Pré-requisitos: Docker 20.10+ com Compose v2.

```bash
cp .env.example .env
```

Edite o `.env` e troque `POSTGRES_PASSWORD`, `REDMINE_SECRET_KEY_BASE` e `REDMINE_ADMIN_PASSWORD` (gere com `openssl rand -hex 32`). Depois:

```bash
docker compose up -d --wait
```

| Serviço | Imagem | Exposição |
|---|---|---|
| `db` | `postgres:17` | só na rede interna `backend`; volume `pgdata` |
| `redmine` | `redmine:6.1` (6.1.6), Puma com 2 processos (`REDMINE_WEB_CONCURRENCY`) | só na rede interna; volume `redmine_files` |
| `proxy` | `nginx:1.27-alpine` | `127.0.0.1:${REDMINE_HTTP_PORT}` (padrão 8080) |

A ordem de inicialização é garantida por healthchecks: `db` (`pg_isready`) → `redmine` (HTTP `/login`) → `proxy`. Nenhuma porta fica exposta fora de `127.0.0.1`.

## 2. Aplicar a configuração da DPROJ

```bash
docker compose exec redmine bundle exec rails runner /dproj-setup/dproj_setup.rb
```

Para criar também o projeto `demo-dproj`, a `Sprint 01` e um usuário por papel (`coord.demo`, `pm.demo`, `dev.demo`, `trainee.demo`):

```bash
docker compose exec -e SEED_DEMO=1 redmine bundle exec rails runner /dproj-setup/dproj_setup.rb
```

O script é idempotente: rodá-lo de novo sincroniza permissões, transições e campos com o que está versionado, sem duplicar registros.

Para o MVP da coordenação (Etapa 3), há também dados de demonstração mais completos: dois projetos de clientes (Clínica Vida e Atlética Computação), Sprints em dia e atrasada, bugs, tarefas em QA e membros em mais de um projeto. Requer o comando anterior com `SEED_DEMO=1`:

```bash
docker compose exec redmine bundle exec rails runner /dproj-setup/demo_data.rb
```

Por fim, obtenha a chave de API do admin para o BFF e grave em `REDMINE_API_KEY` no `.env` (nunca no repositório):

```bash
docker compose exec redmine bundle exec rails runner 'print User.find_by!(login: "admin").api_key'
```

Acesse `http://localhost:8080` com `admin` e a senha de `REDMINE_ADMIN_PASSWORD`.

## 3. Configurações gerais (`/settings`)

| Aba | Configuração | Valor |
|---|---|---|
| API | Habilitar serviço web REST | ✔ |
| Autenticação | Exigir autenticação | ✔ (sem chave → `401`) |
| Exibição | Idioma padrão | Português (Brasil) |
| Geral | Formatação de texto | CommonMark |
| Projetos | Novos projetos são públicos | ✘ |
| Projetos | Módulos padrão | Tarefas, Tempo gasto, Calendário, Gantt |
| Projetos | Trackers padrão | os 4 trackers da seção 4 |

Enumerações criadas: prioridades **Baixa, Normal (padrão), Alta, Urgente**; atividades de tempo **Desenvolvimento (padrão), Design, QA, Reunião, Gestão**.

## 4. Status, trackers e workflow

**Status** (`/issue_statuses`): Backlog, A Fazer, Em Desenvolvimento (DTEC), Em Code Review, Em QA (DPROJ), Aguardando Merge (PM), **Concluído** (fechado), **Cancelado** (fechado).

**Trackers** (`/trackers`), todos com status padrão *Backlog*: História / Funcionalidade, Tarefa Técnica, Design / UX, Bug / Reprovação QA.

### Workflow

Mesma matriz para os 4 trackers (`/workflows/edit`). Tarefas nascem em *Backlog*.

| De → Para | Coordenador DPROJ | PM | Dev DTEC | Trainee | Integração (bot) |
|---|:-:|:-:|:-:|:-:|:-:|
| Backlog → A Fazer | ✔ | ✔ | | | |
| A Fazer → Backlog | ✔ | ✔ | | | |
| A Fazer → Em Desenvolvimento | | | ✔ | ✔ | |
| Em Desenvolvimento → A Fazer | | | ✔ | ✔ | |
| Em Desenvolvimento → Em Code Review | | | ✔ | ✔ | ✔ (MR aberto) |
| Em Code Review → Em Desenvolvimento | | | ✔ | ✔ | |
| Em Code Review → Em QA | | | ✔ | | ✔ (MR aprovado) |
| Em QA → Aguardando Merge (QA aprovado) | ✔ | ✔ | | | |
| Em QA → Em Desenvolvimento (QA reprovado) | ✔ | ✔ | | | |
| Aguardando Merge → Em QA | ✔ | ✔ | | | |
| **Aguardando Merge → Concluído** | | **✔** | | | |
| Concluído → Em QA (reabrir) | | ✔ | | | |
| Qualquer aberto → Cancelado | ✔ | ✔ | | | |
| Cancelado → Backlog | ✔ | ✔ | | | |

Regras de negócio que a matriz garante:

- **Só o PM conclui**, e somente a partir de *Aguardando Merge (PM)*.
- Trainee não envia para QA: o code review precisa ser aprovado por um Dev DTEC.
- Coordenação controla a entrada (Backlog/A Fazer) e o resultado do QA.
- O bot só reflete eventos de Merge Request; não aprova QA nem conclui.

## 5. Papéis e permissões (`/roles`)

Todos com visibilidade de tarefas, usuários e horas = *todos*.

| Papel | Atribuível | Permissões (acumulativas) |
|---|:-:|---|
| Trainee | ✔ | ver tarefas, comentar, editar próprios comentários, ver/registrar horas, observadores (ver), salvar consultas, calendário, Gantt, **editar tarefas** |
| Dev DTEC | ✔ | Trainee + criar tarefas, relações, subtarefas, adicionar observadores |
| Product Manager (PM) | ✔ | Dev + gerenciar versões (Sprints), copiar/excluir tarefas, editar comentários e horas de todos, notas privadas, remover observadores |
| Diretor/Coordenador DPROJ | ✔ | PM + gerenciar membros, editar projeto, categorias, consultas públicas, importar tarefas |
| Integração (bot) | ✘ | ver tarefas, editar tarefas, comentar |

Papéis definem **o que** cada um pode fazer; o workflow (seção 4) define **quais mudanças de status** cada um pode fazer.

## 6. Campos personalizados (`/custom_fields`)

| Campo | Tipo | Aplicação | Filtro |
|---|---|---|---|
| Story Points | Inteiro | todas as tarefas, 4 trackers | ✔ |
| Link Figma | Link | todas as tarefas | |
| Link Swagger/API | Link | todas as tarefas | |
| Link Merge Request GitLab | Link | todas as tarefas | ✔ (vínculo do webhook, Etapa 4) |
| Stack | Lista, seleção múltipla | todas as tarefas | ✔ |
| Cliente | Texto | projetos | ✔ |

Valores de **Stack**: Next.js, React, React Native, Flutter, TypeScript, Node.js, NestJS, Laravel, PHP, Python, Django, WordPress, PostgreSQL, MySQL, Docker, Figma. Para incluir uma tecnologia, edite `STACK_OPTIONS` em `infra/redmine/dproj_setup.rb` e rode o script de novo.

## 7. Usuários de serviço

| Login | Uso |
|---|---|
| `admin` | Dono da chave de API do BFF (`REDMINE_API_KEY`). Necessário para `X-Redmine-Switch-User` |
| `bot-integracoes` | Usuário técnico dos webhooks (Etapa 4). O BFF age como ele via Switch-User; precisa ser membro de cada projeto com o papel *Integração (bot)* |

## 8. Validação

```bash
python3 scripts/redmine/validate_api.py
```

Exige o setup com `SEED_DEMO=1`. Executa 28 verificações: autenticação, `412` para Switch-User inválido, metadados, esteira completa com cada papel, bloqueios de workflow, `allowed_statuses`, autoria no journal, regras do bot e CORS do proxy. Cada execução cria duas tarefas no `demo-dproj`.

> **Comportamento importante (Redmine 6.1.6):** uma mudança de status não permitida pelo workflow responde `204 No Content` e é **ignorada em silêncio**. Quem chama a API deve reler a tarefa após o `PUT` para saber se a transição aconteceu.

## 9. Operação

| Tarefa | Comando |
|---|---|
| Logs | `docker compose logs -f redmine` |
| Parar | `docker compose stop` |
| Backup do banco | `docker compose exec db pg_dump -U redmine redmine > backup.sql` |
| Apagar tudo (inclusive dados) | `docker compose down -v` |
| Trocar a origem do CORS | editar `CORS_ALLOWED_ORIGIN` e `docker compose up -d proxy` |
