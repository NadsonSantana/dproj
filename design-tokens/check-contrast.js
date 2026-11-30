#!/usr/bin/env node
// Verifica o contraste WCAG dos pares de cor usados pela interface, nos dois temas.
// Sai com código 1 se algum par obrigatório ficar abaixo do mínimo.
// Uso: node design-tokens/check-contrast.js
const { THEMES, resolve } = require("./themes");

const luminance = (hex) => {
  const h = hex.replace("#", "");
  const [r, g, b] = [0, 2, 4].map((i) => {
    const c = parseInt(h.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

const ratio = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

// [primeiro plano, fundo, mínimo, descrição]. 4.5 = texto; 3 = limites de componentes (WCAG 1.4.11).
const PAIRS = [
  ["text.default", "surface.background", 4.5, "texto principal"],
  ["text.default", "surface.card", 4.5, "texto em card"],
  ["text.muted", "surface.background", 4.5, "texto auxiliar"],
  ["text.muted", "surface.card", 4.5, "texto auxiliar em card"],
  ["text.muted", "surface.raised", 4.5, "texto desabilitado / área secundária"],
  ["text.accent", "surface.background", 4.5, "rótulo verde"],
  ["text.accent", "surface.card", 4.5, "rótulo verde em card"],
  ["text.on-primary", "brand.primary", 4.5, "texto do botão primário"],
  ["text.on-primary", "brand.primary-hover", 4.5, "botão primário em hover"],
  ["text.on-primary", "brand.primary-pressed", 4.5, "botão primário pressionado"],
  ["text.default", "surface.pressed", 4.5, "botão secundário pressionado"],
  ["text.on-inverse", "surface.inverse", 4.5, "bloco de contraste"],
  ["text.on-header", "surface.header", 4.5, "cabeçalho"],
  ["state.success", "surface.card", 4.5, "mensagem de confirmação"],
  ["state.error", "surface.card", 4.5, "mensagem de erro"],
  ["border.focus-ring", "surface.background", 3, "anel de foco"],
  ["border.focus-input", "surface.card", 3, "campo em foco"],
  ["border.strong", "surface.background", 3, "borda do botão secundário"],
  ["border.default", "surface.card", 3, "borda de campo", { knownIssue: "dark" }],
];

let failed = false;
for (const theme of THEMES) {
  const colors = resolve(theme);
  const get = (ref) => {
    const [group, name] = ref.split(".");
    return colors[group][name];
  };
  console.log(`\nTema ${theme}`);
  for (const [fg, bg, min, label, opts = {}] of PAIRS) {
    const r = ratio(get(fg), get(bg));
    const ok = r >= min;
    const known = !ok && opts.knownIssue === theme;
    if (!ok && !known) failed = true;
    const status = ok ? "ok" : known ? "ACEITO (validado; ADR-003)" : "FALHA";
    console.log(`  ${status.padEnd(28)} ${r.toFixed(2).padStart(5)}:1 (mín ${min})  ${label}: ${get(fg)} sobre ${get(bg)}`);
  }
}
process.exit(failed ? 1 : 0);
