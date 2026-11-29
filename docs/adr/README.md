# Architecture Decision Records

Registro das decisões arquiteturais do Sistema de Coordenação de Projetos da InfoJr UFBA.

| ADR | Título | Status | Etapa |
|---|---|---|---|
| [ADR-001](ADR-001-arquitetura-headless-redmine.md) | Arquitetura Headless Redmine | Aceito | 0 |
| [ADR-002](ADR-002-camada-bff-e-impersonation.md) | Camada BFF em TypeScript e impersonation via `X-Redmine-Switch-User` | Aceito | 0 |
| [ADR-003](ADR-003-design-system-identidade-infojr.md) | Design system com tokens da identidade InfoJr no Tailwind CSS | Aceito (tokens pendentes do Figma) | 0 |

## Formato

Cada ADR fica em `ADR-NNN-titulo-em-kebab-case.md` e contém:

- **Status:** Proposto, Aceito, Substituído por ADR-NNN ou Descontinuado
- **Contexto:** problema e restrições
- **Decisão:** o que foi decidido
- **Alternativas Consideradas:** opções avaliadas e motivo da rejeição
- **Consequências:** positivas e trade-offs

ADRs aceitos não são reescritos: mudanças de decisão geram um novo ADR que substitui o anterior.
