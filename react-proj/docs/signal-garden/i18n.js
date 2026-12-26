// The Russian pages carry their dictionary inline (see garden-tools/build-pages.mjs).
// On the English page there is nothing to look up and the text passes straight through.
let words = {};
try { words = JSON.parse(document.getElementById('dictionary')?.textContent ?? '{}'); } catch {}
export const t = (text, values) => {
  const out = words[text] ?? text;
  return values ? out.replace(/\{(\w+)\}/g, (_, key) => values[key]) : out;
};
