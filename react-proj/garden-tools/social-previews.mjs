// Photographs the running garden for link previews (1200 × 630). Needs Google Chrome.
//   1. bash deploy.sh          2. serve the repository root
//   3. node garden-tools/social-previews.mjs http://127.0.0.1:8080
//   4. bash deploy.sh again, to publish the pictures
import { mkdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import sharp from 'sharp';
import { slugs } from '../docs/signal-garden/project-data.mjs';

const site = process.argv[2] ?? 'http://127.0.0.1:8080', langs = process.argv[3]?.split(',') ?? ['en', 'ru'];
const out = fileURLToPath(new URL('../docs/signal-garden/assets/previews/', import.meta.url));
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const hide = `.nav,.dock,.grain,.captures,.project-links,.controls,#project-view header button,.index,#treasure,#terrace-scope,#discovery-note{display:none!important}
  #project-view article{width:47%!important;right:4%!important;padding:44px!important;max-height:none!important}
  #project-view .index+.platform{padding:0} #project-view .platform{font-size:21px!important} #project-view h2{font-size:58px!important} #project-view .description{font-size:25px!important;margin-top:20px}`;
await Promise.all(langs.map(async lang => {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } }), root = site + (lang === 'ru' ? '/ru/' : '/');
  await page.addInitScript(() => localStorage.setItem('signal-garden.quality.v1', 'high'));
  await page.goto(root + '?debug');
  await page.waitForFunction(() => window.garden, null, { timeout: 30000 });
  await page.evaluate(() => window.garden.g.loaded);
  await page.waitForTimeout(3500);
  const shoot = async name => sharp(await page.screenshot({ type: 'png' })).jpeg({ quality: 80, mozjpeg: true }).toFile(`${out}${name}-${lang}.jpg`);
  await page.addStyleTag({ content: hide });
  await shoot('home');
  for (const [i, slug] of slugs.entries()) {
    await page.evaluate(i => {
      const beat = i < 5 ? 11.9 : 16;
      garden.lenis()?.scrollTo(garden.stopY(beat), { immediate: true, force: true });
      document.querySelectorAll('.apps button.it')[i].click();
    }, i);
    await page.waitForTimeout(2600);
    // Picell, Picell 3D and Doodle Verse draw themselves in a loop: wait for the finished picture.
    if (i < 3) await page.waitForFunction(i => { const t = performance.now() / 1000; return i < 2 ? t % 7 > 4.3 && t % 7 < 6.3 : t % 5 > 4.1 && t % 5 < 4.7; }, i, { polling: 50 });
    await shoot(slug);
    await page.evaluate(() => document.querySelector('#project-view').close());
    await page.waitForTimeout(500);
  }
}));
await browser.close();
console.log((slugs.length + 1) * langs.length + ' previews');
