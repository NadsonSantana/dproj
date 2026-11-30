# ADR-009: Tema Claro Opcional Derivado da Paleta InfoJr

- **Status:** Aceito (validado pelo marketing em 2026-11-29)
- **Data:** 2026-11-29
- **Issue:** #18

> Numerado como 009 para não deslocar os ADR-006 a 008 já reservados no plano das Etapas 2 a 4.

## Contexto

O Guia de Estilo Web da InfoJr (ADR-003) define a identidade como **dark-first** e não especifica um tema claro. As únicas referências claras são aplicações pontuais: "Clareza também no claro" (superfície `#EFEFEF` com texto `#191919`, prancha 02) e a peça clara de "Duas formas de aplicar" (`#EFEFEF`, `#191919` e `#7CB124` como barra de acento). O manual pede para não inverter o predomínio dark.

Mesmo assim, um tema claro é desejável para um sistema interno usado por horas: ambientes muito iluminados, projeções em reuniões de alocação, preferência individual e conforto visual.

O ponto crítico é o verde principal: `#7CB124` sobre `#EFEFEF` tem 2,24:1 e não pode ser usado como texto, rótulo ou borda de foco no claro.

## Decisão

1. Oferecer um **tema claro opcional**; o **escuro continua o padrão** e não depende da preferência do sistema operacional, preservando o predomínio dark da marca. A escolha é por usuário (`data-theme="light"` no `<html>`); na Etapa 2 ela foi persistida em cookie no navegador e aplicada por script inline antes da primeira pintura.
2. Derivar o tema claro **apenas de cores da paleta oficial** (ou de degraus neutros entre elas):
   - fundo `#EFEFEF` (Branco), card `#FFFFFF`, degraus `#E4E4E4` e `#D6D6D6`;
   - texto `#191919` (Preto) e auxiliar `#656263` (Cinza escuro);
   - **acento textual, sucesso e foco de campo em `#19720D` (Verde profundo)**, 5,29:1 sobre o fundo;
   - contornos fortes, foco e erro em `#191919`.
3. **Cores de marca não mudam entre temas**: o botão primário continua `#7CB124` com texto `#191919` (6,84:1), mantendo a assinatura visual.
4. Representar os temas como **variáveis CSS** geradas a partir de `infojr.tokens.json` (campo `light` por token; `build-css.js` gera `theme.css`). O preset Tailwind aponta para as variáveis, então componentes usam as mesmas classes nos dois temas e não usam variantes `dark:`.
5. `check-contrast.js` valida os pares de texto e de limites de componentes nos dois temas e falha o build se algum par obrigatório cair abaixo do mínimo.

## Alternativas Consideradas

| Alternativa | Por que não |
|---|---|
| Não oferecer tema claro | Atende o manual à risca, mas ignora uma necessidade real de uso prolongado e em projeção |
| Seguir `prefers-color-scheme` por padrão | Usuários com SO em modo claro nunca veriam a identidade dark da marca |
| Inverter cores automaticamente | Produziria verde-sobre-claro ilegível (2,24:1) e cinzas fora da paleta |
| Escurecer o verde principal no claro (ex.: `#5E8A1A`) | Criaria uma cor fora do manual; o Verde profundo oficial resolve o contraste |
| Variantes `dark:` do Tailwind | Duplicaria classes em todo componente e espalharia a lógica de tema |

## Consequências

### Positivas

- Todos os 18 pares verificados passam em AA no claro, inclusive a borda de campo (6,03:1), que no escuro está abaixo de 3:1 por exigência do manual.
- Trocar de tema não exige recompilar nem alterar componentes.
- A marca continua reconhecível: verde principal nos botões, Geologica/Poppins/Montserrat e o mesmo layout.

### Trade-offs

- **Extensão não prevista no manual**: aprovada pelo marketing em 2026-11-29. Mudanças futuras na paleta do tema claro também precisam de aprovação.
- Dois verdes com papéis diferentes (`#7CB124` para preenchimento, `#19720D` para texto no claro) exigem disciplina: no código, usar sempre os tokens semânticos (`content-accent`, `brand-primary`), nunca o hex.
- O botão primário sobre o fundo claro tem 2,24:1 de contraste de limite; a identificação depende do rótulo (6,84:1), como já ocorre na marca.
- Telas e capturas precisam ser revisadas nos dois temas.
