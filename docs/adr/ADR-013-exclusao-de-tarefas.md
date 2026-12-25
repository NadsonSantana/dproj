# ADR-013: Exclusão de Tarefas com Bloqueio

- **Status:** Aceito
- **Data:** 2026-12-24
- **Issues:** #28

## Contexto

No Redmine a exclusão é definitiva, e a API apaga junto subtarefas e horas registradas, respondendo `204` sem pedir confirmação.

## Decisão

1. Só exclui quem tem `delete_issues` num papel no projeto (ADR-011).
2. Antes de excluir, o BFF procura subtarefas e horas com a conta de serviço, para ver também o que o usuário não vê. Havendo qualquer uma, recusa com `409` e orienta o status "Cancelado".
3. A exclusão é feita em nome do usuário e a linha só sai da lista depois da confirmação.

## Alternativas Consideradas

| Alternativa | Por que não |
|---|---|
| Confiar na confirmação da interface | Não protege subtarefas e horas, nem chamadas diretas |
| Não permitir excluir, só cancelar | Itens criados por engano ou duplicados ficariam para sempre |

## Consequências

- O histórico de trabalho não se perde pela interface; pelo Redmine, continua possível.
- Uma subtarefa ou hora registrada entre a conferência e a exclusão ainda seria apagada: a API não tem exclusão condicional.
