# Architecture Decision Records

Registro das decisões arquiteturais do Sistema de Coordenação de Projetos da InfoJr UFBA.

| ADR | Título | Status | Etapa |
|---|---|---|---|
| [ADR-001](ADR-001-arquitetura-headless-redmine.md) | Arquitetura Headless Redmine | Aceito | 0 |
| [ADR-002](ADR-002-camada-bff-e-impersonation.md) | Camada BFF em TypeScript e impersonation via `X-Redmine-Switch-User` | Aceito | 0 |
| [ADR-003](ADR-003-design-system-identidade-infojr.md) | Design system com tokens da identidade InfoJr no Tailwind CSS | Aceito (tokens extraídos do Figma) | 0 |
| [ADR-004](ADR-004-infraestrutura-docker-postgresql.md) | Infraestrutura local com Docker Compose, PostgreSQL e proxy nginx | Aceito | 1 |
| [ADR-005](ADR-005-modelagem-workflow-e-custom-fields-redmine.md) | Modelagem do workflow, papéis e campos personalizados no Redmine | Aceito | 1 |
| [ADR-006](ADR-006-tipagem-e-tratamento-erros-api-redmine.md) | Tipagem e tratamento de erros da API do Redmine no BFF | Aceito | 2 |
| [ADR-007](ADR-007-gerenciamento-estado-e-fallback-kanban.md) | Gerenciamento de estado, sessão de desenvolvimento e fallback nas telas da coordenação | Aceito | 3 |
| ADR-008 | Reservado para a Etapa 4 (webhooks GitLab e Discord) | — | 4 |
| [ADR-009](ADR-009-tema-claro-derivado.md) | Tema claro opcional derivado da paleta InfoJr | Aceito (validado pelo marketing) | 1 |
| [ADR-010](ADR-010-escrita-de-campos-confirmada.md) | Escrita de campos confirmada por releitura | Aceito | Planejamento em lista |
| [ADR-011](ADR-011-permissoes-do-redmine-na-interface.md) | Permissões do Redmine refletidas na interface | Aceito | Planejamento em lista |
| [ADR-012](ADR-012-autenticacao-com-conta-do-redmine.md) | Autenticação da interface com a conta do Redmine | Aceito | Autenticação |
| [ADR-013](ADR-013-exclusao-de-tarefas.md) | Exclusão de tarefas com bloqueio | Aceito | Planejamento em lista |

## Formato

Cada ADR fica em `ADR-NNN-titulo-em-kebab-case.md` e contém:

- **Status:** Proposto, Aceito, Substituído por ADR-NNN ou Descontinuado
- **Contexto:** problema e restrições
- **Decisão:** o que foi decidido
- **Alternativas Consideradas:** opções avaliadas e motivo da rejeição
- **Consequências:** positivas e trade-offs

ADRs aceitos não são reescritos: mudanças de decisão geram um novo ADR que substitui o anterior.
