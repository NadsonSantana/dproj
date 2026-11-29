#!/usr/bin/env node
// Gera theme.css com as variáveis de cor dos temas escuro (padrão) e claro.
// Uso: node design-tokens/build-css.js   (rodar após alterar infojr.tokens.json)
const fs = require("fs");
const path = require("path");
const { cssVar, hexToChannels, resolve } = require("./themes");

const block = (selector, theme) => {
  const lines = Object.entries(resolve(theme)).flatMap(([group, entries]) =>
    Object.entries(entries).map(([name, hex]) => `  ${cssVar(group, name)}: ${hexToChannels(hex)}; /* ${hex} */`),
  );
  return `${selector} {\n  color-scheme: ${theme};\n${lines.join("\n")}\n}\n`;
};

const css = [
  "/* Gerado por design-tokens/build-css.js a partir de infojr.tokens.json. Não editar. */",
  "/* Tema escuro é o padrão da marca; o claro é ativado com data-theme=\"light\" no <html>. */",
  "",
  block(':root,\n[data-theme="dark"]', "dark"),
  block('[data-theme="light"]', "light"),
].join("\n");

const out = path.join(__dirname, "theme.css");
fs.writeFileSync(out, css);
console.log(`theme.css gerado (${css.length} bytes)`);
