// Resolve os tokens de cor por tema a partir de infojr.tokens.json.
// Cada token de cor pode ter "light"; sem ele, o mesmo valor vale para os dois temas.
const tokens = require("./infojr.tokens.json");

const THEMES = ["dark", "light"];
// "reserved" guarda cores que não podem ir para a interface (ex.: amarelo exclusivo da LugoBots).
const colorGroups = Object.fromEntries(Object.entries(tokens.color).filter(([group]) => group !== "reserved"));

const cssVar = (group, name) => `--infojr-${group}-${name}`;

const hexToChannels = (hex) => {
  const h = hex.replace("#", "");
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)).join(" ");
};

// { dark: { surface: { card: "#222222", ... }, ... }, light: { ... } }
const resolve = (theme) =>
  Object.fromEntries(
    Object.entries(colorGroups).map(([group, entries]) => [
      group,
      Object.fromEntries(
        Object.entries(entries).map(([name, token]) => [
          name,
          theme === "light" && token.light ? token.light : token.value,
        ]),
      ),
    ]),
  );

module.exports = { THEMES, colorGroups, cssVar, hexToChannels, resolve };
