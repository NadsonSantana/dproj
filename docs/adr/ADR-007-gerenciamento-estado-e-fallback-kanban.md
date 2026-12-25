# ADR-007: Gerenciamento de Estado, Sessão de Desenvolvimento e Fallback nas Telas da Coordenação

- **Status:** Aceito
- **Data:** 2026-11-30
- **Issues:** #11, #12, #13, #14

## Contexto

O MVP da coordenação tem três telas sobre o Redmine: Portfólio (saúde dos projetos), Kanban da Sprint (com arrastar e soltar) e Alocação (Story Points por membro). Restrições:

- O Redmine é a fonte da verdade e o único dono das regras de workflow (ADR-005); a interface não pode exibir um estado que ele não confirmou.
- Uma mudança de status custa 3 requisições e pode ser recusada mesmo após a checagem prévia (ADR-006).
- O Redmine pode estar fora do ar; as telas precisam dizer isso em vez de quebrar.
- O Redmine processa poucas requisições ao mesmo tempo: medimos 9 leituras simultâneas levando 1,4 s, contra 0,15 s de uma isolada.
- Com Cache Components (Next.js 16), ler cookies ou dados por requisição exige `<Suspense>`.
- **Ainda não existe autenticação da interface**, mas mover cards exige saber quem é o usuário para o `X-Redmine-Switch-User`.

## Decisão

1. **Servidor como fonte do estado.** As três telas são Server Components que leem o Redmine em nome do usuário, dentro de `<Suspense>`. Não há store global no cliente (Redux, Zustand, React Query).
2. **Kanban com atualização otimista local.** O componente cliente guarda só os movimentos em andamento:
   - ao arrastar, consulta `GET /api/issues/:id/transicoes`, destaca as colunas permitidas e esmaece as demais;
   - ao soltar, move o card na hora e chama `PATCH /api/issues/:id/status`;
   - **sucesso**: aplica o card devolvido pelo BFF e chama `router.refresh()` para reconciliar com o servidor;
   - **erro**: desfaz só aquele card (sem apagar outros movimentos em andamento) e mostra a mensagem do BFF (ex.: `409` com os destinos permitidos);
   - *drop* em coluna proibida não chama o BFF e explica o motivo;
   - existe um menu "Mover para…" em cada card, como alternativa por teclado ao arrastar (prancha 09).
3. **Fallback tipado.** Loaders retornam `Resultado<T>` (`{ ok: true, dados } | { ok: false, erro }`) via `tentar()`. A tela renderiza `FallbackState` com marcador "!" e mensagem em português, sem detalhes internos. Erros que não são do Redmine continuam sendo exceções (bugs).
4. **Leituras agrupadas.** Os loaders fazem `1 + N + 2` requisições: projetos; versões de cada projeto; tarefas de todas as Sprints atuais numa só consulta (`fixed_version_id=a|b|c`); e bugs abertos de todos os projetos. Antes eram 3 por projeto. Metadados (status, trackers, campos) ficam em cache de memória por 1 hora; não usam `"use cache"` porque o erro perderia o tipo na fronteira do cache e a tela não mostraria o fallback. As telas listam só projetos em que o usuário é membro, mesmo que o Redmine exponha projetos públicos.
5. **Puma do Redmine com 2 processos** (`WEB_CONCURRENCY`, ajustável por `REDMINE_WEB_CONCURRENCY`), complementando o ADR-004.
6. **Regras de negócio em funções puras** (`src/services/coordination.ts`): Sprint atual, saúde do projeto, colunas do Kanban e alocação. São testáveis sem rede.
7. **Sessão de desenvolvimento** (temporária, até a autenticação real — issue #19):
   - `DPROJ_DEV_LOGIN=1` habilita a tela "Entrar como", que lista usuários ativos do Redmine (sem `admin` e sem o bot);
   - o login escolhido é validado contra o Redmine e guardado em cookie `httpOnly`, `SameSite=Lax`, por 12 h;
   - contas de serviço são recusadas também na leitura do cookie, a variável é ignorada com `NODE_ENV=production` e `npm run dev` escuta apenas em `127.0.0.1`;
   - sem a variável, não há sessão: as telas pedem login e as rotas de escrita respondem `401`;
   - escritas exigem também `Origin` igual ao host (defesa contra CSRF).
8. **Regras de saúde do projeto** (portfólio):

   | Situação | Quando |
   |---|---|
   | Atrasado | Sprint vencida com tarefas abertas |
   | Atenção | Tarefas com prazo vencido, 2+ bugs abertos, ou menos de 70% concluído a até 2 dias do fim |
   | Em dia | Nenhuma das anteriores |
   | Sem Sprint | Nenhuma versão aberta no projeto |

   A Sprint atual é a versão aberta com o prazo mais antigo; uma Sprint vencida e não fechada continua sendo a atual. O progresso é medido por Story Points (ou por quantidade de tarefas, se nenhuma tiver pontos).

## Alternativas Consideradas

| Alternativa | Por que não |
|---|---|
| Store global no cliente (Redux/Zustand) | Duplicaria o estado do Redmine e exigiria sincronização manual; o volume de dados por tela é pequeno |
| React Query/SWR com cache no cliente | Útil para polling intenso; o MVP recarrega com `router.refresh()` e não justifica a dependência |
| Server Actions para mover cards | O plano define o BFF como API (Route Handlers); a mesma rota servirá a webhooks e outros clientes |
| Mover só após confirmação (sem otimismo) | 3 requisições por movimento deixam o arraste lento; o rollback por card cobre as recusas |
| Biblioteca de drag-and-drop (dnd-kit) | O arraste nativo com menu por teclado atende o MVP sem dependência; reavaliar se houver reordenação dentro da coluna |
| Esperar a autenticação real para entregar o Kanban | Bloquearia a validação do MVP; a sessão de desenvolvimento é isolada por variável e não funciona sem ela |
| Login de desenvolvimento sem validar contra o Redmine | Aceitaria qualquer texto no cookie; a validação limita a usuários ativos reais |

## Consequências

### Positivas

- O Kanban nunca mostra um card numa coluna que o Redmine não confirmou: recusa desfaz e explica.
- Cada pessoa vê e move só o que o workflow do papel dela permite, porque o destaque das colunas vem do Redmine.
- Telas degradam para uma mensagem clara quando o Redmine cai, em vez de erro 500.
- Tempo de resposta caiu de cerca de 2,1 s para 0,4–0,9 s por tela em desenvolvimento, com leituras agrupadas e 2 processos no Puma.
- 38 testes unitários (regras puras, BFF, cliente) e 4 de integração.

### Trade-offs

- **A sessão de desenvolvimento não é autenticação**: qualquer pessoa com acesso à máquina escolhe qualquer usuário. Nunca habilitar `DPROJ_DEV_LOGIN` fora do ambiente local; a autenticação real (issue #19) é pré-requisito para uso por outras pessoas.
- Mudanças feitas direto no Redmine só aparecem ao recarregar ou mover algo (`router.refresh()`); não há atualização em tempo real.
- Cada arraste faz uma consulta de transições antes do *drop*; em conexões lentas, o destaque das colunas pode aparecer com atraso, e o *drop* antes disso cai na validação do BFF.
- As regras de saúde são heurísticas da coordenação; mudanças nelas são mudanças em `coordination.ts` e nos testes.
