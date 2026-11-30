# Log de Execução — Etapa 2

**Data:** 2026-11-30

| Passo | Resultado | Observação |
|---|---|---|
| Issues (#8, #9, #10, #18) | OK | Fechadas no GitHub com referência aos commits |
| Next.js (#8) | OK | Next.js 16.4.6 (App Router, Cache Components, Partial Prefetching), React 19.3, TypeScript `strict`, Tailwind CSS 4.3 via `@config` com o preset de `design-tokens/`. Fontes Montserrat, Poppins e Geologica via `next/font/google` |
| Cliente Redmine (#9) | OK | `src/services/redmineClient.ts`: respostas validadas com zod, erros de domínio, Switch-User, paginação, `changeIssueStatus` com checagem prévia e releitura |
| ADR-006 (#10) | OK | Indexado em `docs/adr/README.md` |
| Seletor de tema (#18) | OK | Botão no cabeçalho; cookie `dproj-theme` aplicado por script inline antes da pintura; testado com recarga nos dois temas |
| `npm run lint` | OK | Inclui `no-explicit-any` como erro |
| `npm run typecheck` | OK | `next typegen && tsc --noEmit` |
| `npm test` | OK — 15/15 | Testes unitários do cliente com `fetch` simulado |
| `npm run test:integration` | OK — 4/4 (3 execuções seguidas) | Contra o Redmine local: esteira por papel, bloqueio prévio, corrida com `204` ignorado e detectado, bot sem permissão de criar |
| `npm run build` | OK | `/` com pré-render parcial (shell estático, status do Redmine em streaming), `/api/health` dinâmica |
| `npm run tokens:check` | OK | 19 pares por tema |
| Verificação no navegador | OK | Tema escuro e claro, fontes carregadas, nenhum erro no console. `/api/health`: `200` com o Redmine no ar e `503` com mensagem amigável quando o proxy é parado |

## Achados

1. O scaffold do Next.js 16.4 já vem com Cache Components: ler `cookies()` no layout tornaria o app inteiro dinâmico. O tema segue o padrão da documentação do Next (script inline lendo o cookie).
2. Com Cache Components, `GET` em Route Handler é pré-renderizado por padrão; `/api/health` chama `connection()` para rodar só por requisição.
3. O scaffold fixa `@types/node@^20`, incompatível com o Vitest 5 e com o runtime Node 24; ajustado para `^24`.
4. O logotipo disponível tem letras brancas e some no fundo claro. O cabeçalho usa o novo token `surface-header` (Preto nos dois temas) até existir uma versão com letras escuras.
5. O logotipo original (SVG com PNG embutido, 108 KB) foi recortado e reduzido para `public/brand/infojr-logo-horizontal-branco.png` (19 KB), sem alterar o desenho.
6. Há um `package-lock.json` fora do repositório (`/home/nadsan`) que confundia a detecção de raiz do Turbopack; `turbopack.root` foi fixado no `next.config.ts`.
7. As portas 3000 e 5432 estão ocupadas nesta máquina; o app usa `3001`, a mesma origem já liberada no CORS do proxy.

## Ações necessárias do responsável

1. Obter com o marketing um logotipo com letras escuras (para o cabeçalho acompanhar o tema claro).
