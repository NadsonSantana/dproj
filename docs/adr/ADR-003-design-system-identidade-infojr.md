# ADR-003: Design System com Tokens da Identidade InfoJr no Tailwind CSS

- **Status:** Aceito (valores dos tokens pendentes de extração do Figma)
- **Data:** 2026-11-29
- **Issue:** #3

## Contexto

A interface deve seguir a identidade visual oficial da InfoJr, mantida no Figma (`PGeNoafQKBypO0grHzUVhS`, nó `1:4`). O frontend usará Tailwind CSS (ADR-001). Sem uma camada de tokens, cores e fontes tendem a ser escritas diretamente nos componentes, o que torna cada ajuste de marca uma busca-e-substitui pelo código.

Na Etapa 0, o MCP do Figma estava autenticado, mas o arquivo não está compartilhado com a conta com permissão de edição, requisito do MCP para leitura. Portanto os valores exatos ainda não foram extraídos.

## Decisão

1. Manter os tokens de design em um **arquivo JSON único** (`design-tokens/infojr.tokens.json`): cores (marca, superfícies, texto, estados), tipografia, raios, espaçamento e sombras, cada token com campo `figmaRef` para rastrear o estilo/variável de origem no Figma.
2. Expor os tokens ao Tailwind por um **preset** (`design-tokens/tailwind-preset.js`) consumido pelo `tailwind.config` na Etapa 2.
3. Usar **nomes semânticos** (`brand-primary`, `surface-card`, `content-muted`, `state-danger`) em vez de nomes de cor (`blue-700`), para que uma mudança de marca altere apenas o JSON.
4. Exigir contraste **WCAG AA** (≥ 4.5:1) para todos os pares texto/fundo definidos.
5. Enquanto o Figma estiver bloqueado, usar valores **provisórios neutros** marcados com `"status": "provisorio"`; a extração real é critério de aceite da issue #3.

## Alternativas Consideradas

| Alternativa | Por que não |
|---|---|
| Valores diretamente no `tailwind.config` | Sem rastreabilidade para o Figma; JSON é reaproveitável por outras ferramentas (Style Dictionary, documentação) |
| Biblioteca de componentes pronta (MUI, Chakra) com tema | Peso extra e estética própria difícil de sobrescrever; Tailwind já é a escolha da stack |
| CSS Variables puras sem Tailwind | Perde utilitários e consistência da stack; pode ser adicionado depois sobre o mesmo JSON (ex.: modo escuro) |
| Aguardar o Figma para criar a estrutura | Bloquearia a Etapa 2; a estrutura semântica independe dos valores finais |

## Consequências

### Positivas

- Troca de identidade visual sem alterar componentes.
- Rastreabilidade token → Figma via `figmaRef`.
- Acessibilidade verificável de forma automatizada sobre o JSON.

### Trade-offs

- Até a liberação do Figma, telas construídas terão aparência provisória e exigirão revisão visual após a extração.
- Nomes semânticos exigem disciplina: classes de cor crua do Tailwind (`bg-blue-500`) devem ser evitadas em revisão de código.
- Se o Figma não definir algum token (ex.: estados), a escolha ficará com a DTEC e deverá ser validada com a área de marketing.
