# ADR-010: Escrita de Campos Confirmada por Releitura

- **Status:** Aceito
- **Data:** 2026-12-24
- **Issues:** #20, #22

## Contexto

A lista permite alterar título, responsável, Sprint, prazo, Story Points e Stack na própria linha. A interface só pode mostrar como salvo o que o Redmine de fato guardou. Verificado no Redmine 6.1 real:

- o `PUT` responde `204` também quando ignora a mudança, como no prazo de uma tarefa com subtarefas, calculado a partir delas (o mesmo vale para status, ADR-006);
- texto vazio limpa `fixed_version_id`, `assigned_to_id`, `due_date` e Story Points; a Stack, de lista múltipla, só é limpa com `[""]`;
- responsável ou Sprint inexistentes respondem `422`.

## Decisão

1. `PATCH /api/issues/[id]` altera **um campo por requisição**, para que sucesso e falha se refiram a uma única célula. O corpo é validado com zod e `null` significa limpar (na Stack, também lista vazia). O status continua na rota própria.
2. `updateIssueConfirmed` envia o `PUT`, relê a tarefa e compara os campos pedidos (listas sem considerar ordem; vazio equivale a ausente). Divergência vira `AtualizacaoNaoAplicadaError` (`NAO_APLICADA`, HTTP `409`), com os nomes dos campos.
3. A rota responde a tarefa relida, no mesmo formato das linhas da lista. A interface usa esse valor, e não o que foi enviado.
4. Sprint de destino precisa estar aberta entre as versões do projeto da tarefa; fechada ou bloqueada responde `422` antes da escrita.
5. Em edições simultâneas vale a última gravação (sem `lock_version`).

## Alternativas Consideradas

| Alternativa | Por que não |
|---|---|
| Confiar no código HTTP | Comprovadamente errado: `204` mesmo quando a mudança é ignorada |
| Reproduzir no BFF as regras de campos somente leitura e calculados | Duplicaria a configuração do Redmine e divergiria a cada mudança nela |
| Vários campos por requisição | Falha parcial deixaria a interface sem saber o que desfazer |
| Controle otimista com `lock_version` | A primeira entrega assume que vale a última gravação |

## Consequências

### Positivas

- Valor recusado ou ignorado volta ao anterior na tela, com o motivo.
- Regras novas do Redmine são respeitadas sem mudança no BFF.

### Trade-offs

- Cada edição custa várias requisições (leitura, participação, papéis, `PUT`, releitura).
- Se outra pessoa alterar o mesmo campo entre o `PUT` e a releitura, a edição é relatada como não aplicada, embora tenha sido gravada antes de ser sobrescrita.
- Se a releitura falhar por indisponibilidade, a interface informa erro mesmo que o `PUT` tenha sido aplicado; recarregar a lista mostra o valor real.
