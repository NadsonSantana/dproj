// Preset Tailwind com a identidade visual da InfoJr.
// Os valores vêm de infojr.tokens.json; não declare cores ou fontes direto aqui.
// Cores apontam para variáveis CSS de theme.css, então o tema (escuro/claro) troca sem recompilar.
// Uso (Etapa 2): tailwind.config -> presets: [require("../design-tokens/tailwind-preset")]
//                e importar design-tokens/theme.css no CSS global.
const tokens = require("./infojr.tokens.json");
const { colorGroups, cssVar } = require("./themes");

const values = (group) =>
  Object.fromEntries(
    Object.entries(group)
      .filter(([name]) => !name.startsWith("$"))
      .map(([name, token]) => [name, token.value]),
  );

// Nome da classe Tailwind por grupo de tokens: bg-surface-card, border-line-default, text-content-muted...
const CLASS_PREFIX = { brand: "brand", surface: "surface", border: "line", text: "content", state: "state" };

const colors = Object.fromEntries(
  Object.entries(colorGroups).map(([group, entries]) => [
    CLASS_PREFIX[group],
    Object.fromEntries(
      Object.keys(entries).map((name) => [name, `rgb(var(${cssVar(group, name)}) / <alpha-value>)`]),
    ),
  ]),
);

const { grid } = tokens;

// Sem darkMode: o tema troca pelas variáveis CSS; não use variantes dark: nos componentes.
module.exports = {
  theme: {
    screens: {
      md: grid.tablet.minWidth,
      xl: grid.desktop.minWidth,
    },
    extend: {
      colors,
      // A variável vem do next/font no layout (--font-infojr-sans, -ui, -display); o nome
      // da família segue como fallback para quem usar o preset sem o next/font.
      fontFamily: Object.fromEntries(
        Object.entries(values(tokens.font.family)).map(([name, stack]) => [name, [`var(--font-infojr-${name})`, ...stack]]),
      ),
      fontSize: Object.fromEntries(
        Object.entries(tokens.font.textStyle).map(([name, t]) => [
          name,
          [t.size, { lineHeight: t.lineHeight, letterSpacing: t.letterSpacing, fontWeight: String(t.weight) }],
        ]),
      ),
      spacing: Object.fromEntries(
        Object.entries(values(tokens.spacing)).map(([step, v]) => [`step-${step}`, v]),
      ),
      height: values(tokens.size),
      minHeight: values(tokens.size),
      borderRadius: values(tokens.radius),
      boxShadow: values(tokens.shadow),
      maxWidth: { container: grid.desktop.container },
      gap: { gutter: grid.desktop.gutter },
    },
  },
};
