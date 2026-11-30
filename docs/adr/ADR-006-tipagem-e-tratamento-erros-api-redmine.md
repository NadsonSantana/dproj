# ADR-006: Tipagem e Tratamento de Erros da API do Redmine no BFF

- **Status:** Aceito
- **Data:** 2026-11-30
- **Issues:** #9, #10

## Contexto

O BFF (ADR-002) é o único consumidor da API REST do Redmine. A validação da Etapa 1 (`scripts/redmine/validate_api.py`) mostrou comportamentos que um cliente ingênuo trataria errado:

- **Transição de status proibida pelo workflow responde `204 No Content` e é ignorada em silêncio** (Redmine 6.1.6). Não há `422` nem mensagem.
- `allowed_statuses` (via `include`) lista os destinos permitidos ao usuário do `X-Redmine-Switch-User`.
- `412` indica login de Switch-User inexistente ou bloqueado; `403`, falta de permissão no projeto; `422`, dados recusados com `{"errors": [...]}`.
- Coleções são paginadas (máximo de 100 itens), e `custom_fields.json` só responde para admin.
- A API não publica um contrato formal (OpenAPI); os formatos podem mudar entre versões.

Requisitos do projeto: tipagem estrita sem `any`, chave de API nunca exposta ao navegador e erros que a interface consiga explicar ao usuário (ex.: por que o card voltou de coluna no Kanban).

## Decisão

1. **Cliente único e só de servidor:** `src/services/redmineClient.ts` importa `server-only` e lê `REDMINE_URL` e `REDMINE_API_KEY` do ambiente do servidor. A função `createRedmineClient` recebe `fetch` por injeção, para testes.
2. **Toda resposta passa por validação em tempo de execução com zod** (`redmineSchemas.ts`); os tipos TypeScript (`Issue`, `Version`...) são inferidos dos esquemas. JSON externo entra como `unknown`; campos extras são descartados e campos esperados ausentes viram `RespostaInvalidaError`. O ESLint proíbe `any` (`@typescript-eslint/no-explicit-any: error`).
3. **Hierarquia de erros de domínio** (`redmineErrors.ts`), todos derivados de `RedmineError` com um `code`:

   | Situação | Erro | HTTP do BFF |
   |---|---|---|
   | Variáveis de ambiente ausentes | `RedmineConfigError` | 500 |
   | `401` (chave recusada) | `RedmineAutenticacaoError` | 502 |
   | `403` | `PermissaoNegadaError` | 403 |
   | `404` | `NaoEncontradoError` | 404 |
   | `412` (Switch-User inválido) | `UsuarioRedmineInvalidoError` | 403 |
   | `422` | `ValidacaoError` (com `erros[]`) | 422 |
   | Workflow não permite a transição | `TransicaoBloqueadaError` (com `permitidos[]`) | 409 |
   | Rede, timeout (10 s) ou `5xx` | `RedmineIndisponivelError` | 503 |
   | Resposta fora do contrato | `RespostaInvalidaError` | 502 |

   `redmineHttp.ts` faz a conversão para Route Handlers. Erros de configuração, autenticação e contrato vão para o log do servidor e chegam à interface só como uma mensagem genérica.
4. **Protocolo de mudança de status** (`changeIssueStatus`), sempre em nome de um usuário:
   1. lê a tarefa com `include=allowed_statuses`; se o destino não estiver na lista, lança `TransicaoBloqueadaError` **sem escrever**;
   2. envia o `PUT` com `status_id` (e comentário opcional);
   3. **relê a tarefa**; se o status não mudou, lança `TransicaoBloqueadaError`.

   Mudanças de outros campos usam `updateIssue`, que não altera status.
5. **Paginação automática** em `listAll` (100 itens por página, até `total_count`).
6. **Sem novas tentativas automáticas em escritas**: um `POST` repetido poderia duplicar tarefas. Leituras também não repetem no cliente; a interface usa o estado de fallback (Etapa 3).
7. **Metadados em cache** (`redmineMetadata.ts`, `"use cache"` + `cacheLife("hours")`): status, trackers e campos personalizados, lidos com a conta de serviço. Ids de campos são resolvidos por nome, porque mudam entre instâncias.

## Alternativas Consideradas

| Alternativa | Por que não |
|---|---|
| Interfaces TypeScript sem validação em tempo de execução | O compilador confiaria em dados externos; uma mudança no Redmine viraria `undefined` silencioso na interface |
| Cliente gerado a partir de OpenAPI | O Redmine não publica especificação oficial; manter uma manualmente é o mesmo trabalho com mais indireção |
| Confiar no código HTTP para saber se o status mudou | Comprovadamente errado: `204` mesmo quando a transição é ignorada |
| Reimplementar a matriz de workflow no BFF | Duplicaria a regra do Redmine (ADR-005) e divergiria a cada mudança do script de setup |
| Erros genéricos com mensagem do Redmine repassada | Vazaria detalhes internos e não permitiria à interface reagir por tipo (ex.: reverter o card) |
| Repetir requisições automaticamente | Arrisca escrita duplicada; a falha deve aparecer para o usuário |

## Consequências

### Positivas

- Card "fantasma" no Kanban fica impossível: toda mudança de status é confirmada pelo Redmine.
- A interface recebe erros tipados e mensagens em português, com a lista de destinos permitidos quando a transição é bloqueada.
- Mudanças de contrato do Redmine aparecem como `RespostaInvalidaError` com o campo exato, em vez de bugs silenciosos.
- Cobertura: 15 testes unitários com `fetch` simulado e 4 testes de integração contra o Redmine local (`npm run test:integration`), incluindo uma corrida real em que o Redmine responde `204` e o cliente detecta a transição ignorada.

### Trade-offs

- Cada mudança de status custa 3 requisições (leitura, `PUT`, releitura). Aceitável para ações humanas; webhooks em lote (Etapa 4) devem considerar isso.
- Entre a leitura e o `PUT`, outra pessoa pode mover o card; a releitura detecta e devolve `TransicaoBloqueadaError` com o status atual, e a interface recarrega o card.
- Esquemas zod precisam acompanhar upgrades de versão do Redmine.
- Dependência adicional (`zod`).
