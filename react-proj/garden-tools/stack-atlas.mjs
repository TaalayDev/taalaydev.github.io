// 14 icons on a 2048 × 1024 sheet: five large ones, then nine small ones. garden-tour.js uses the same order.
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { encodeToKTX2 } from 'ktx2-encoder';
import { cells } from '../docs/signal-garden/stack-atlas.mjs';

const out = fileURLToPath(new URL('../docs/signal-garden/assets/models/', import.meta.url));
const tiles = await Promise.all(Object.entries(cells).map(async ([name, [x, y, size]]) => {
  const url = `https://cdn.jsdelivr.net/gh/devicons/devicon@v2.16.0/icons/${name}/${name}-original.svg`;
  const res = await fetch(url, { signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error(url + ' ' + res.status);
  const w = Math.round(size * .72), svg = (await res.text()).replace('<svg', '<svg width="512" height="512"');
  const input = await sharp(Buffer.from(svg)).resize(w, w, { fit: 'contain', background: '#0000' }).png().toBuffer();
  return { input, left: x + Math.round((size - w) / 2), top: y + Math.round((size - w) / 2) };
}));
const png = await sharp({ create: { width: 2048, height: 1024, channels: 3, background: '#f6f7f2' } }).composite(tiles).png().toBuffer();
if (process.env.ATLAS_PNG) writeFileSync(process.env.ATLAS_PNG, png);
const ktx = await encodeToKTX2(new Uint8Array(png), {
  isUASTC: false, qualityLevel: 230, compressionLevel: 3, generateMipmap: true, isPerceptual: true, isSetKTX2SRGBTransferFunc: true,
  imageDecoder: async bytes => { const { data, info } = await sharp(bytes).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); return { width: info.width, height: info.height, data: new Uint8Array(data) }; }
});
writeFileSync(out + 'stack.ktx2', ktx);
console.log('stack.ktx2'.padEnd(14), (ktx.length / 1024).toFixed(0) + ' KB');
