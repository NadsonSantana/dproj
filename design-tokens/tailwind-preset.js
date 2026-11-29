// Preset Tailwind com a identidade visual da InfoJr.
// Os valores vêm de infojr.tokens.json; não declare cores ou fontes direto aqui.
// Uso (Etapa 2): tailwind.config -> presets: [require("../design-tokens/tailwind-preset")]
const tokens = require("./infojr.tokens.json");

const values = (group) =>
  Object.fromEntries(
    Object.entries(group)
      .filter(([name]) => !name.startsWith("$"))
      .map(([name, token]) => [name, token.value]),
  );

const { reserved, ...colors } = tokens.color;
const { grid } = tokens;

module.exports = {
  theme: {
    screens: {
      md: grid.tablet.minWidth,
      xl: grid.desktop.minWidth,
    },
    extend: {
      colors: {
        brand: values(colors.brand),
        surface: values(colors.surface),
        line: values(colors.border),
        content: values(colors.text),
        state: values(colors.state),
      },
      fontFamily: values(tokens.font.family),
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
