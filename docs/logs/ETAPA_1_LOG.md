# Log de Execução — Etapa 1

**Data:** 2026-11-29

| Passo | Resultado | Observação |
|---|---|---|
| Issues (#5, #6, #7, #18) | OK | Criadas no GitHub e #5–#7 fechadas como concluídas; #18 aberta com andamento e aprovação do marketing comentados |
| `docker-compose.yml` | OK | `postgres:17` + `redmine:6.1` (6.1.6) + `nginx:1.27-alpine`; healthchecks encadeados; só `127.0.0.1:8080` publicado. `docker compose config` sem erros |
| Subida do ambiente | OK | `docker compose up -d --wait`: db, redmine e proxy saudáveis |
| Setup DPROJ (`infra/redmine/dproj_setup.rb`) | OK | 8 status, 4 trackers, 5 papéis, 148 transições, 5 campos de tarefa + 1 de projeto, usuário `bot-integracoes`, dados de demonstração. Segunda execução sem duplicar registros (idempotente) |
| Validação da API (`scripts/redmine/validate_api.py`) | OK — 28/28 | Autenticação, `401` sem chave, `412` para Switch-User inválido, esteira completa por papel, bloqueios, `allowed_statuses`, autoria no journal, regras do bot e CORS |
| `docs/SETUP_REDMINE.md` | OK | Passo a passo, matriz de workflow, papéis, campos e operação |
| ADR-004 e ADR-005 | OK | Indexados em `docs/adr/README.md` |
| Tema claro (pedido extra) | OK | O manual não define tema claro. Tema derivado da paleta em `design-tokens/` (`theme.css`, `check-contrast.js`), ADR-009 e issue #18. Validado pelo marketing em 2026-11-29 |

## Achados

1. **Transição de workflow inválida responde `204` e é ignorada em silêncio** (Redmine 6.1.6). Não há `422` nem mensagem. O cliente do BFF (Etapa 2) deve reler a tarefa após todo `PUT` de status; registrar no ADR-006.
2. `custom_fields.json` responde `403` para não-admin: metadados devem ser lidos sem Switch-User e cacheados.
3. A imagem oficial do Redmine não tem `curl` nem `wget`; o healthcheck usa Ruby.
4. `docker compose exec` não passa pelo entrypoint da imagem: `SECRET_KEY_BASE` precisa estar no ambiente do container, não só `REDMINE_SECRET_KEY_BASE`.
5. As portas 3000 e 5432 já estão em uso nesta máquina por outro projeto; o Redmine usa 8080 e o banco não é publicado. A origem padrão do CORS é `http://localhost:3001`.

## Ações necessárias do responsável

1. ~~Sincronizar o backlog de issues.~~ Concluído no GitHub (18 issues).
2. ~~Validar com marketing o tema claro (ADR-009) e a borda de campo no tema escuro (ADR-003).~~ Concluído em 2026-11-29: ambos aprovados, borda mantida em `#656263`.
