# ADR-001: Arquitetura Headless Redmine

- **Status:** Aceito
- **Data:** 2026-11-29
- **Issue:** #1

## Contexto

A Diretoria de Projetos (DPROJ) da InfoJr UFBA precisa centralizar a coordenação dos projetos e a integração com Tecnologia (DTEC) e Comercial (DC): Sprints, esteira de entrega com QA, alocação de membros e rastreabilidade até o Merge Request.

Requisitos que guiam a decisão:

- Workflow com transições restritas por papel (ex.: apenas o PM conclui uma demanda).
- Permissões por projeto, histórico auditável e campos customizáveis.
- Interface alinhada à identidade visual da InfoJr e rápida para uso diário.
- Custo de licença zero e dados sob controle da empresa júnior.
- Equipe com rotatividade alta (gestões anuais) e domínio predominante de TypeScript/React.

## Decisão

Usar o **Redmine oficial auto-hospedado (Docker + PostgreSQL) como motor headless**, acessado exclusivamente pela API REST, e construir uma **interface própria em Next.js (App Router) + React + TypeScript + Tailwind CSS**, com uma camada BFF em TypeScript entre ambos (ver ADR-002).

O Redmine é a fonte da verdade para dados, workflow e permissões. O frontend não reimplementa regras de negócio; ele consulta o que o Redmine permite.

## Alternativas Consideradas

| Alternativa | Por que não |
|---|---|
| Redmine "puro" com temas | UI datada e difícil de adequar à identidade InfoJr; experiência de Kanban e dashboards limitada sem plugins |
| Plugins Ruby on Rails no Redmine | Exige domínio de Ruby/Rails, raro na equipe; plugins quebram em upgrades de versão do Redmine; acopla UI e core |
| SaaS proprietário (Jira, ClickUp, Monday) | Custo por usuário, limites de plano gratuito, dados fora do controle da InfoJr, customização visual mínima |
| Backend próprio do zero (Nest/Prisma) | Reimplementar workflow, permissões, journals e versões é caro e arriscado para uma equipe rotativa |
| Outros open-source (Taiga, OpenProject) | Viáveis, mas o Redmine tem API mais estável e documentada, workflow por Tracker × Papel nativo e ecossistema maduro |

## Consequências

### Positivas

- Regras de workflow, permissões e auditoria prontas e testadas em produção há anos.
- Frontend em stack dominada pela equipe (TypeScript/React), com identidade visual própria.
- Upgrades do Redmine não quebram a UI, desde que a API REST seja mantida.
- Sem custo de licença; dados em PostgreSQL sob controle da InfoJr.

### Trade-offs

- Duas aplicações para operar (Redmine e Next.js) e infraestrutura Docker para manter.
- A API não expõe a matriz de workflow nem possui webhooks de saída: a UI depende de `allowed_statuses` por issue e de revalidação periódica.
- Configuração do Redmine (papéis, workflow, custom fields) precisa ser documentada e reproduzível (`docs/SETUP_REDMINE.md`, Etapa 1).
- Algumas consultas agregadas (portfólio, alocação) exigem várias chamadas, concentradas e cacheadas no BFF.
