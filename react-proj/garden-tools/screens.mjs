import { readFileSync } from 'node:fs';
const text = readFileSync(new URL('../docs/signal-garden/screens.js', import.meta.url), 'utf8');
export const { screens } = await import('data:text/javascript,' + encodeURIComponent(text));
