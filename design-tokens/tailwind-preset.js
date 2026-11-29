// Preset Tailwind com a identidade visual da InfoJr.
// Os valores vêm de infojr.tokens.json; não declare cores ou fontes direto aqui.
// Uso (Etapa 2): tailwind.config -> presets: [require("../design-tokens/tailwind-preset")]
const tokens = require("./infojr.tokens.json");

const values = (group) =>
  Object.fromEntries(Object.entries(group).map(([name, token]) => [name, token.value]));

module.exports = {
  theme: {
    extend: {
      colors: {
        brand: values(tokens.color.brand),
        surface: values(tokens.color.surface),
        content: values(tokens.color.text),
        state: values(tokens.color.state),
      },
      fontFamily: values(tokens.font.family),
      fontSize: Object.fromEntries(
        Object.entries(tokens.font.size).map(([name, t]) => [name, [t.value, { lineHeight: t.lineHeight }]]),
      ),
      fontWeight: values(tokens.font.weight),
      borderRadius: values(tokens.radius),
      boxShadow: values(tokens.shadow),
    },
  },
};
