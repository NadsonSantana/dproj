# Log de Execução — Etapa 0

**Data:** 2026-11-29 (ciclo da tarde)

| Passo | Resultado | Observação |
|---|---|---|
| Identidade Git | OK | Repositório local com `user.name=NadsonSantana` e `user.email=nadson.sousa@ufba.br` |
| Remote GitHub | OK | `origin` na conta `NadsonSantana` (repositório privado `dproj`) |
| Figma (MCP) | OK (após bloqueio) | Arquivo original `PGeNoafQKBypO0grHzUVhS` sem acesso para a conta do MCP (seat View); cópia `FPlaH3W2XCih2lbVrGFkfe` não visível para a conta. Extração concluída no arquivo `6aK1ZSqufdDjCm1wMqhuKn` (Guia de Estilo Web InfoJr): variáveis, contexto de componentes e 7 pranchas em `docs/design/`. Contrastes recalculados coincidem com o manual. |
| Auditoria API Redmine | OK | `docs/ARQUITETURA_E_IDENTIDADE.md`, seção 3 e 4. Itens pendentes de validação foram confirmados na Etapa 1 (ver `ETAPA_1_LOG.md`). |
| Issues GitLab | **PENDENTE DE SINCRONIZAÇÃO** | Sem `glab`, MCP do GitLab ou token no ambiente. Backlog de 17 issues (18 após a Etapa 1) em `scripts/gitlab/issues.json` e `docs/GITLAB_ISSUES_BACKLOG.md`; importação via `scripts/gitlab/import_issues.py --apply`. |
| ADRs | OK | ADR-001, ADR-002, ADR-003 e índice em `docs/adr/` |

## Ações necessárias do responsável

1. ~~Validar com marketing a borda de campo (`#656263`, 2,64:1, abaixo de 3:1).~~ Concluído em 2026-11-29: borda aprovada como no manual.
2. Disponibilizar `GITLAB_URL`, `GITLAB_TOKEN` (escopo `api`) e `GITLAB_PROJECT_ID`, ou instalar e autenticar o `glab`, e executar `python3 scripts/gitlab/import_issues.py --apply`.
