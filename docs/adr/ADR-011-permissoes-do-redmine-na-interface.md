# ADR-011: Permissões do Redmine Refletidas na Interface

- **Status:** Aceito
- **Data:** 2026-12-24
- **Issues:** #20, #22

## Contexto

Quem não pode editar deve ver os campos como somente leitura, e uma chamada direta deve receber `403`. O Redmine é o dono das permissões (ADR-005), mas não informa por tarefa se o usuário pode editá-la, e responde `204`, ignorando os campos, a quem só pode comentar. Também mostra projetos públicos a quem não é membro.

## Decisão

1. Os papéis do usuário no projeto vêm de `/users/current.json?include=memberships`, em nome dele; as permissões de cada papel, de `/roles/:id.json`, com a conta de serviço.
2. Pode editar quem é membro do projeto e tem `edit_issues` em algum dos papéis (`podeEditarTarefas`).
3. A regra é aplicada em dois pontos: `carregarLista` devolve `podeEditar` para a interface, e a rota de edição a confere de novo antes de escrever.
4. As permissões não ficam em cache: mudanças de papel valem na próxima leitura.

## Alternativas Consideradas

| Alternativa | Por que não |
|---|---|
| Tabela de papéis e permissões no BFF | Duplicaria a configuração do Redmine |
| Descobrir só ao salvar | A tela ofereceria edição a quem não pode |
| Confiar apenas no `podeEditar` da interface | Uma chamada direta contornaria a regra |

## Consequências

### Positivas

- Mudanças de permissão no Redmine aparecem na interface sem alterar código.

### Trade-offs

- Uma requisição a mais por papel do usuário em cada carga e em cada edição.
- `podeEditar` vale para o projeto: restrições por tracker, status ou campo não aparecem antes; a gravação é recusada ou detectada pela releitura (ADR-010).
- A permissão `edit_own_issues` (editar só as próprias tarefas) não é considerada; nenhum papel da configuração a usa.
