# ADR-004: Infraestrutura Local com Docker Compose, PostgreSQL e Proxy nginx

- **Status:** Aceito
- **Data:** 2026-11-29
- **Issues:** #5, #7

## Contexto

O Redmine é o motor headless do sistema (ADR-001). A equipe precisa de um ambiente reproduzível em qualquer máquina de membro da InfoJr, com dados persistentes e sem instalar Ruby. Requisitos levantados:

- Subir com um comando e na ordem certa (banco pronto antes do Redmine).
- Banco relacional robusto, com backup simples.
- Não expor o Redmine nem o banco na rede local por padrão.
- Permitir CORS para ferramentas de desenvolvimento no navegador, já que o Redmine não trata CORS nativamente.
- Segredos fora do repositório.

## Decisão

1. **Docker Compose** com três serviços na rede interna `backend`:
   - `db`: `postgres:17`, volume nomeado `pgdata`, healthcheck `pg_isready`.
   - `redmine`: imagem oficial `redmine:6.1`, volume `redmine_files` para anexos, healthcheck HTTP em `/login` via Ruby (a imagem não tem curl/wget), inicia só com `db` saudável.
   - `proxy`: `nginx:1.27-alpine`, única porta publicada, em `127.0.0.1:${REDMINE_HTTP_PORT}`. Aplica CORS **somente** para `CORS_ALLOWED_ORIGIN`, com os headers `X-Redmine-API-Key` e `X-Redmine-Switch-User` liberados no preflight.
2. **Segredos em `.env`** (ignorado pelo Git) com `.env.example` versionado; o Compose falha ao subir se `POSTGRES_PASSWORD` ou `REDMINE_SECRET_KEY_BASE` não estiverem definidos.
3. `SECRET_KEY_BASE` é passado diretamente (e não `REDMINE_SECRET_KEY_BASE`) para valer também em `docker compose exec`, que não passa pelo entrypoint da imagem.
4. **Configuração como código:** `infra/redmine/dproj_setup.rb`, executado com `rails runner`, aplica status, trackers, papéis, workflow e campos (ADR-005). `scripts/redmine/validate_api.py` verifica o resultado.
5. Versões fixadas por *minor* (`redmine:6.1`, `postgres:17`, `nginx:1.27`) para receber correções sem mudanças de comportamento inesperadas.

## Alternativas Consideradas

| Alternativa | Por que não |
|---|---|
| MySQL/MariaDB | Também suportado pelo Redmine, mas o projeto já padronizou PostgreSQL; melhor suporte a JSON e ferramentas de backup conhecidas pela DTEC |
| SQLite | Inadequado para uso concorrente e sem caminho para produção |
| Redmine publicado direto (sem proxy) | Sem CORS e sem ponto para TLS e limites de upload no futuro |
| Plugin Ruby de CORS (`rack-cors`) | Exige build de imagem própria e manutenção de plugin a cada upgrade (contraria ADR-001) |
| Configuração manual via interface | Não reproduzível; divergiria entre máquinas e gestões |
| Bitnami Redmine | Imagem de terceiros com layout e variáveis próprias; a oficial é a referência da comunidade |

## Consequências

### Positivas

- `docker compose up -d --wait` entrega o ambiente pronto; o setup é idempotente e versionado.
- Nada exposto além de `127.0.0.1`; banco inacessível fora da rede interna.
- Comportamentos da API comprovados por teste automatizado (28 verificações), não por suposição.

### Trade-offs

- Três containers para manter; a imagem do Redmine tem ~600 MB.
- O CORS do proxy aceita uma única origem; múltiplas origens exigirão mudar o `map` do nginx.
- `pg_dump` manual por enquanto; política de backup e o ambiente de produção (TLS, domínio) ficam para uma decisão futura.
- O script de setup usa modelos internos do Redmine (`IssueStatus`, `WorkflowTransition`...); upgrades de versão *major* exigem revalidar o script.

## Atualização — 2026-11-30: processos do Puma

Na Etapa 3 medimos que o `rails server` da imagem oficial sobe o Puma com um único processo: 9 leituras simultâneas levavam 1,4 s, contra 0,15 s de uma isolada, e as telas da coordenação fazem várias leituras em paralelo. O serviço `redmine` passou a definir `WEB_CONCURRENCY` (padrão 2, ajustável por `REDMINE_WEB_CONCURRENCY` no `.env`), que o Puma lê do ambiente e usa para subir em modo cluster.

Não foi usado um `config/puma.rb` montado no container: o entrypoint da imagem faz `chown` dos arquivos de `config/`, o que falha em montagem somente-leitura e alteraria o dono do arquivo no host em montagem com escrita.
