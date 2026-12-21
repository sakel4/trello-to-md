// Run: node tests/contrast.test.js
// Checks WCAG 2.2 AA contrast for every colour pair the popup uses, in light and dark mode.
// Text needs 4.5:1 (1.4.3); field borders, icons and focus rings need 3:1 (1.4.11).
const fs = require('node:fs');
const css = fs.readFileSync(__dirname + '/../popup.html', 'utf8');

const vars = (block) => Object.fromEntries([...block.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6})/gi)].map((m) => [m[1], m[2]]));
const light = vars(css.match(/:root\s*{([^}]*)}/)[1]);
const dark = { ...light, ...vars(css.match(/prefers-color-scheme: dark\)\s*{\s*:root\s*{([^}]*)}/)[1]) };

const lum = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

const pairs = [
  // [foreground, background, minimum, where]
  ['ink', 'paper', 4.5, 'body text, card title, About headings'],
  ['ink', 'surface', 4.5, 'Markdown text, buttons'],
  ['muted', 'paper', 4.5, 'meta line, About text, hints'],
  ['muted', 'surface', 4.5, 'blockquotes in rendered view'],
  ['accent', 'surface', 4.5, 'links, pressed eye/About button'],
  ['on-accent', 'accent', 4.5, 'Copy Markdown button'],
  ['on-accent', 'ok', 4.5, 'Copied button, copied PR name icon'],
  ['accent', 'paper', 4.5, 'links on the About page'],
  ['field', 'paper', 3, 'textarea / preview / button borders'],
  ['accent', 'paper', 3, 'focus ring'],
];

let failed = 0;
for (const [name, theme] of [['light', light], ['dark', dark]]) {
  for (const [fg, bg, min, where] of pairs) {
    const r = ratio(theme[fg], theme[bg]);
    const ok = r >= min;
    if (!ok) failed++;
    console.log(`${ok ? 'pass' : 'FAIL'}  ${name.padEnd(5)} ${fg} on ${bg}: ${r.toFixed(2)}:1 (needs ${min}) ${where}`);
  }
}
if (failed) { console.error(`${failed} pair(s) below WCAG AA`); process.exit(1); }
console.log('ok');
