# Log de Execução — Etapa 3

**Data:** 2026-11-30

| Passo | Resultado | Observação |
|---|---|---|
| Issues (#11, #12, #13, #14) | OK | Fechadas no GitHub; criada a #19 (autenticação real) |
| Dados de demonstração | OK | `infra/redmine/demo_data.rb`: Clínica Vida (Sprint em dia) e Atlética Computação (Sprint vencida, 3 bugs), 5 usuários novos, uma dev em 2 projetos. Idempotente |
| Portfólio (#11) | OK | Cards de saúde por projeto: progresso por Story Points, QA, aguardando merge, bugs, prazos vencidos e motivos. Fallback quando o Redmine falha |
| Kanban (#12) | OK | Arrastar e soltar com destaque das colunas permitidas pelo workflow do usuário, atualização otimista com rollback por card, menu "Mover para…" por teclado, Stack, Story Points, responsável e links Figma/MR |
| Alocação (#13) | OK | Story Points e tarefas abertas por membro nas Sprints atuais, com divisão por projeto, aviso de alocação em 2+ projetos e membros disponíveis |
| ADR-007 e testes (#14) | OK | 38 testes unitários (regras puras, proteções do BFF, cliente) e 4 de integração |
| `npm run lint` / `typecheck` / `build` | OK | Sem avisos |
| `scripts/redmine/validate_api.py` | OK — 28/28 | Revalidado após a mudança do Puma |
| Verificação no navegador | OK | Login como Coordenador; portfólio; arraste permitido (Em QA → Aguardando Merge) gravado no Redmine com o Coordenador como autor; arraste proibido explicado sem chamar o BFF; menu mostra só destinos do workflow; alocação; tema claro; largura de celular sem rolagem horizontal da página |
| Rotas do BFF via `curl` | OK | `403` sem `Origin` ou com outra origem, `401` sem sessão, `409` com destinos permitidos quando o workflow bloqueia, `400` com corpo inválido, PM conclui |

## Achados

1. **Mover cards exige identidade.** A autenticação da interface não estava em nenhuma etapa do plano. Foi criada uma sessão de desenvolvimento, que só funciona com `DPROJ_DEV_LOGIN=1` (ADR-007), e a issue #19 para a autenticação real, pré-requisito para uso por outras pessoas.
2. **O Redmine processava uma requisição por vez** (9 leituras simultâneas em 1,4 s; uma isolada em 0,15 s). Corrigido com 2 processos no Puma (`WEB_CONCURRENCY`) e leituras agrupadas (`fixed_version_id=a|b|c`). As telas caíram de cerca de 2,1 s para 0,4–0,9 s em desenvolvimento.
3. Montar um `config/puma.rb` no container falha: o entrypoint da imagem faz `chown` nos arquivos de `config/`. Usada a variável de ambiente.
4. No Redmine 6.1, `update_columns` logo após o `save!` de uma tarefa nova não persiste o status; o script de demonstração usa `update_all`.
5. A mensagem de transição bloqueada mostrava o destino como `#7` e incluía o status atual entre os permitidos; corrigido no cliente.
6. O cabeçalho ocupava 3 linhas no celular; reorganizado para 2.

## Ações necessárias do responsável

1. Decidir o provedor de identidade da autenticação real (issue #19): credenciais do Redmine, Google Workspace da InfoJr ou SSO do GitLab.
