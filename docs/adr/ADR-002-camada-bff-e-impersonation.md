# ADR-002: Camada BFF em TypeScript e Impersonation via X-Redmine-Switch-User

- **Status:** Aceito
- **Data:** 2026-11-29
- **Issue:** #2

## Contexto

Com o Redmine como motor headless (ADR-001), o frontend precisa ler e escrever dados respeitando as permissões de cada membro. Pontos levantados na auditoria da API (`docs/ARQUITETURA_E_IDENTIDADE.md`, seção 3):

- A autenticação da API é por chave (`X-Redmine-API-Key`); expor chaves no navegador permitiria que qualquer membro as copiasse e usasse fora da aplicação.
- O Redmine não trata CORS nativamente.
- Com chave de administrador, o header `X-Redmine-Switch-User: <login>` executa a requisição com as permissões e o workflow do usuário informado e registra esse usuário como autor nos journals.
- Telas como o Dashboard de portfólio e o Painel de Alocação precisam agregar várias chamadas.
- Webhooks do GitLab e notificações do Discord precisam de um ponto de entrada no servidor.

## Decisão

Criar uma camada **Backend-for-Frontend em Next.js Route Handlers (TypeScript)**, na mesma origem da UI, que:

1. Guarda **uma chave de serviço de administrador** do Redmine apenas em variável de ambiente server-side (`REDMINE_API_KEY`), nunca enviada ao navegador.
2. Autentica o usuário na UI (sessão em cookie `httpOnly`) e mapeia a sessão para o `login` do Redmine.
3. Envia **`X-Redmine-Switch-User` em toda requisição em nome de um usuário**, para que o Redmine aplique as permissões e o workflow daquele usuário e registre a autoria real.
4. Usa um usuário técnico não-admin (`bot-integracoes`) via Switch-User para eventos sem usuário humano (webhooks).
5. Chama sem Switch-User apenas leituras de metadados que exigem admin (custom fields, listagem de usuários), com cache no servidor.
6. Agrega e normaliza payloads para a UI e traduz erros HTTP (401/403/404/412/422) em erros de domínio tipados.

## Alternativas Consideradas

| Alternativa | Por que não |
|---|---|
| Navegador chamando o Redmine direto com a chave de cada usuário | Chave exposta no cliente; exige configurar CORS no Redmine/proxy; sem ponto para agregação e webhooks |
| Proxy reverso simples (Nginx) adicionando a chave | Resolve CORS, mas sem impersonation por usuário, sem agregação e sem tipagem; toda ação seria do mesmo usuário |
| Chave de API individual armazenada no BFF por usuário | Cada membro precisaria gerar e cadastrar a chave; rotação e revogação descentralizadas; mais segredos sensíveis armazenados |
| BFF em serviço separado (Express/Nest) | Mais um deploy; o Next.js já oferece Route Handlers na mesma origem e no mesmo repositório |

## Consequências

### Positivas

- Nenhuma credencial do Redmine chega ao navegador; sem necessidade de CORS (mesma origem).
- Permissões e workflow continuam sendo decididos pelo Redmine para cada usuário real.
- Auditoria fiel: journals mostram quem de fato fez a alteração.
- Ponto único para tipagem, tratamento de erros, cache e integrações externas.

### Trade-offs

- A chave de serviço é de **administrador**: seu vazamento compromete toda a instância. Mitigações: variável de ambiente fora do repositório, rede interna entre BFF e Redmine, rotação periódica e logs do BFF sem o header.
- Um bug no BFF que envie o `login` errado executaria ações como outro usuário: o mapeamento sessão → login deve ser coberto por testes.
- Usuários precisam existir no Redmine com o mesmo login usado pela autenticação da UI.
- O BFF torna-se dependência crítica: indisponibilidade do BFF tira a UI do ar mesmo com o Redmine ativo.
