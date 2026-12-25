# ADR-012: Autenticação da Interface com a Conta do Redmine

- **Status:** Aceito
- **Data:** 2026-12-24
- **Issues:** #19
- **Substitui:** a sessão de desenvolvimento descrita no ADR-007

## Contexto

O login de desenvolvimento deixava qualquer pessoa escolher em nome de quem agir. A identidade precisa ser comprovada antes de o BFF usar o `X-Redmine-Switch-User` (ADR-002).

## Decisão

1. A pessoa entra com usuário e senha do Redmine. O BFF confere em `/users/current.json` com autenticação básica, sem enviar a chave de serviço.
2. O login da sessão é o devolvido pelo Redmine e precisa ser igual ao digitado, porque o Redmine também aceita uma chave de API no lugar do usuário. Contas de serviço são recusadas.
3. A sessão é um cookie `httpOnly`, `SameSite=Lax`, `Secure` em produção, com login e validade de 8 horas, assinado com HMAC-SHA256 (`DPROJ_SESSION_SECRET`).
4. Após 5 tentativas falhas em 15 minutos, o usuário fica bloqueado na interface até o fim da janela.
5. `DPROJ_DEV_LOGIN` deixa de existir.

## Alternativas Consideradas

| Alternativa | Por que não |
|---|---|
| Google Workspace ou SSO do GitLab | Exigem cadastro de aplicativo externo e o casamento de contas por e-mail |
| Sessão guardada no servidor | Permitiria revogar, mas exigiria armazenamento que o BFF não tem |

## Consequências

- Não há cadastro separado: contas, senhas e bloqueios são administrados no Redmine.
- Conta bloqueada no Redmine perde o acesso na chamada seguinte (`412`).
- Sair apaga o cookie, mas uma cópia dele segue válida até expirar; trocar a senha também não a invalida. Trocar o segredo encerra todas as sessões.
- O bloqueio por tentativas é por usuário e em memória: alguém pode travar o acesso de outra pessoa por 15 minutos, e com mais de uma instância cada uma conta separado.
- Contas com autenticação em dois fatores no Redmine não conseguem entrar.
- A senha trafega pelo BFF: fora da máquina local, a interface e o Redmine precisam de HTTPS.
