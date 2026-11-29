# ADR-005: Modelagem do Workflow, Papéis e Campos Personalizados no Redmine

- **Status:** Aceito
- **Data:** 2026-11-29
- **Issues:** #6, #7

## Contexto

A esteira de entrega da DPROJ envolve três áreas: Coordenação (DPROJ), Product Manager e Tecnologia (DTEC, incluindo trainees). Regras do processo:

- Demandas entram pela Coordenação (Backlog → A Fazer).
- DTEC desenvolve e passa por code review; trainees não aprovam o próprio review.
- QA é responsabilidade da DPROJ, que aprova ou reprova.
- **Somente o PM conclui**, após o merge.
- Integrações (GitLab) devem atualizar o status dos cards sem ganhar poder de aprovação.
- Cards precisam de estimativa (Story Points), stack e links para Figma, Swagger e Merge Request.

O Redmine oferece workflow por **Tracker × Papel × (status de origem → destino)**, papéis com permissões por projeto e campos personalizados com tipos e filtros.

## Decisão

1. **8 status**: Backlog, A Fazer, Em Desenvolvimento (DTEC), Em Code Review, Em QA (DPROJ), Aguardando Merge (PM), Concluído e Cancelado (os dois últimos fechados).
2. **4 trackers** (tipos de demanda) com a **mesma matriz de workflow**: História / Funcionalidade, Tarefa Técnica, Design / UX, Bug / Reprovação QA. "Bug / Reprovação QA" é tracker, e não status, para ser contável e filtrável e para disparar notificação (Etapa 4).
3. **5 papéis**: Diretor/Coordenador DPROJ, Product Manager (PM), Dev DTEC, Trainee e Integração (bot). As permissões são cumulativas (Trainee ⊂ Dev ⊂ PM ⊂ Coordenação); o bot tem apenas ver, editar e comentar.
4. **Transições por papel** (matriz em `docs/SETUP_REDMINE.md`, seção 4): a única transição para *Concluído* é *Aguardando Merge (PM) → Concluído*, exclusiva do PM. O bot só move *Em Desenvolvimento → Em Code Review* (MR aberto) e *Em Code Review → Em QA* (MR aprovado).
5. **Campos personalizados de tarefa**: Story Points (inteiro), Link Figma, Link Swagger/API, Link Merge Request GitLab (link) e Stack (lista com seleção múltipla). **Campo de projeto**: Cliente (texto).
6. **Sprint = `Version`** do projeto, com data de término em `effective_date`.
7. Tudo aplicado e sincronizado por `infra/redmine/dproj_setup.rb`; alterações de processo são feitas no script, revisadas por Merge Request e reaplicadas.

## Alternativas Consideradas

| Alternativa | Por que não |
|---|---|
| Regras de transição no frontend/BFF | Duplicaria a regra; chamadas diretas à API ou mudanças pela interface do Redmine contornariam o bloqueio |
| Workflow diferente por tracker | Mais transições para manter sem ganho no processo atual; pode ser introduzido depois por tracker |
| Status "Reprovado em QA" | Perderia o histórico do defeito; reprovar volta o card para *Em Desenvolvimento* e o defeito vira um item do tracker *Bug / Reprovação QA* |
| Story Points como lista Fibonacci | Impede somar diretamente nos agregados do BFF; a escala é orientação de processo, não restrição de dado |
| Usar o admin para webhooks | Ignoraria o workflow (admin pode tudo) e esconderia a autoria; o bot tem um papel mínimo e aparece nos journals |
| Plugin de Agile/Scrum para Sprints | Dependência Ruby extra (contraria ADR-001); `Version` atende |

## Consequências

### Positivas

- A regra "só o PM conclui" vale em qualquer canal (UI própria, interface do Redmine, API), pois é imposta pelo motor.
- Comportamento comprovado: `scripts/redmine/validate_api.py` percorre a esteira com cada papel e confirma bloqueios e autoria.
- Mudança de processo é um diff revisável no script.

### Trade-offs

- **Transições inválidas não geram erro:** o Redmine 6.1.6 responde `204` e ignora a mudança. O BFF precisa reler a tarefa após cada `PUT` de status (a ser registrado no ADR-006).
- Cada membro precisa de papel no projeto; o bot precisa ser adicionado a cada projeto com o papel *Integração (bot)*.
- A matriz é repetida nos 4 trackers (148 transições); o script mantém a consistência, mas edições manuais na interface serão sobrescritas na próxima execução.
- Campos personalizados não são renomeáveis sem impacto: o BFF deve localizá-los por nome e cachear os ids.
