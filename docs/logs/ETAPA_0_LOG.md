# Log de Execução — Etapa 0

**Data:** 2026-11-29 (ciclo da tarde)

| Passo | Resultado | Observação |
|---|---|---|
| Identidade Git | OK | Repositório local com `user.name=NadsonSantana` e `user.email=nadson.sousa@ufba.br` |
| Remote GitHub | OK | `origin` na conta `NadsonSantana` (repositório privado `dproj`) |
| Figma (MCP) | **BLOQUEADO** | MCP autenticado como `nadson.sousa@ufba.br` (seat View). `create_session`, `get_metadata` e `get_variable_defs` no arquivo `PGeNoafQKBypO0grHzUVhS` retornaram "you don't have edit access to this file". Nenhum asset de estilo no workspace. Tokens criados com valores provisórios (WCAG AA verificado). |
| Auditoria API Redmine | OK | `docs/ARQUITETURA_E_IDENTIDADE.md`, seção 3 e 4. Itens marcados "validar na Etapa 1" dependem da instância local. |
| Issues GitLab | **PENDENTE DE SINCRONIZAÇÃO** | Sem `glab`, MCP do GitLab ou token no ambiente. Backlog de 17 issues em `scripts/gitlab/issues.json` e `docs/GITLAB_ISSUES_BACKLOG.md`; importação via `scripts/gitlab/import_issues.py --apply`. |
| ADRs | OK | ADR-001, ADR-002, ADR-003 e índice em `docs/adr/` |

## Ações necessárias do responsável

1. Compartilhar o arquivo Figma com `nadson.sousa@ufba.br` com permissão de edição (ou duplicá-lo para um time com seat Full/Dev) e reexecutar a extração da issue #3.
2. Disponibilizar `GITLAB_URL`, `GITLAB_TOKEN` (escopo `api`) e `GITLAB_PROJECT_ID`, ou instalar e autenticar o `glab`, e executar `python3 scripts/gitlab/import_issues.py --apply`.
