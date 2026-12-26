// Writes every HTML page of the site from docs/signal-garden/garden.html:
//   /  and /ru/                          the garden
//   /projects/<name>/ and /ru/projects/  the same garden, opened at one project, with its own title and preview
// plus sitemap.xml and robots.txt. Uses only Node, so a deploy needs no extra packages.
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { notes, slugs } from '../docs/signal-garden/project-data.mjs';
import { screens } from './screens.mjs';

const [src, build] = process.argv.slice(2), SITE = 'https://taalaydev.github.io', garden = build + '/static/garden', prefix = '/static/garden/';
const read = file => readFileSync(file, 'utf8');
const save = (file, text) => { mkdirSync(dirname(build + '/' + file), { recursive: true }); writeFileSync(build + '/' + file, text); };
const escape = s => s.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');
const plain = s => s.replaceAll('&nbsp;', ' ').replaceAll('&#x27;', "'").replaceAll('&quot;', '"').replaceAll('&amp;', '&').replace(/\s+/g, ' ').trim();
const ru = JSON.parse(read(src + '/locales/ru.json'));

/* ── scripts, styles and assets ── */
// Pages live at several depths, so assets are addressed from the root of the site.
const paths = text => text.replaceAll('./assets/', 'assets/').replaceAll('assets/', prefix + 'assets/');
for (const file of ['garden-tour.js', 'projects.js']) writeFileSync(`${garden}/${file}`, paths(read(`${garden}/${file}`)));
rmSync(garden + '/assets', { recursive: true, force: true }); // build output only
cpSync(src + '/assets', garden + '/assets', { recursive: true, filter: file => !/\/(README\.md|[\w-]+-entry\.js|meshopt\.js|\.DS_Store|garden\.glb|journey\.glb|pip-hover\.glb|garden\.json)$/.test(file) || file.includes('/models/') });
const stamp = file => createHash('sha1').update(readFileSync(`${garden}/${file}`)).digest('hex').slice(0, 8);
const versioned = file => `${prefix}${file}?v=${stamp(file)}`;

const base = paths(read(src + '/garden.html'))
  .replaceAll('../../../files/', '/files/')
  .replace('href="projects.css"', `href="${versioned('projects.css')}"`)
  .replace("import('./garden-tour.js')", `import('${versioned('garden-tour.js')}')`)
  .replace("import('./projects.js')", `import('${versioned('projects.js')}')`);

/* ── what the cards say about each project ── */
const cards = [...base.matchAll(/<li><a href="([^"]+)" class="card">[\s\S]*?<b>([^<]+)<\/b><span class="kind">([^<]+)<\/span><span class="line">([^<]+)<i>([^<]+)<\/i>/g)]
  .map(([, url, name, kind, line, action], i) => ({ url, name: plain(name), kind: plain(kind), line: plain(line), action: plain(action), note: notes[i], slug: slugs[i], screen: screens[i][0] }));
if (cards.length !== slugs.length) throw new Error(`Found ${cards.length} project cards, expected ${slugs.length}`);

/* ── translation ── */
const missing = new Set(), same = /^(Taalay(Dev)?|[TalyDev]|GitHub|LinkedIn|Telegram|RU|EN|English|Русский|Android|Flutter|Dart|Swift|iOS, macOS|Java, Kotlin, Jetpack Compose|JavaScript, React, Vue|PHP, Laravel|Oracle Digital|ItAdis|Peaky Group|C Innovation LLC|a\.u\.taalay@gmail\.com|© \d+ Taalay)$/;
const names = new Set(cards.map(c => c.name));
function translate(html) {
  const say = raw => {
    const key = plain(raw);
    if (!/[A-Za-z]/.test(key) || same.test(key) || names.has(key)) return raw;
    const icon = key.match(/^(.+) icon$/);
    const out = icon && names.has(icon[1]) ? ru['{name} icon'].replace('{name}', icon[1]) : ru[key];
    if (out === undefined) { missing.add(key); return raw; }
    return raw.match(/^\s*/)[0] + escape(out) + raw.match(/\s*$/)[0];
  };
  return html.split(/(<(script|style)\b[\s\S]*?<\/\2>|<!--[\s\S]*?-->)/).map((part, i) => i % 3 === 2 ? '' : i % 3 === 1 ? part : part
    .replace(/(\s(?:aria-label|title|alt)=")([^"]+)"/g, (_, a, v) => a + say(v) + '"')
    .replace(/>([^<>]+)</g, (_, text) => '>' + say(text) + '<')).join('');
}

/* ── one page ── */
function page(lang, card) {
  const say = s => lang === 'ru' ? ru[s] ?? (names.has(s) ? s : (missing.add(s), s)) : s;
  const home = lang === 'ru' ? '/ru/' : '/', other = lang === 'ru' ? '/' : '/ru/', tail = card ? `projects/${card.slug}/` : '';
  const homeTitle = say('Taalay, software engineer in Kyrgyzstan');
  const title = card ? `${card.name} · Taalay` : homeTitle;
  const description = card ? `${say(card.line)} ${say(card.note)}` : say('Mobile apps, creative tools and strange little games by Taalay. Follow Pip the robot through a garden of nine projects.');
  const image = `${SITE}${prefix}assets/previews/${card?.slug ?? 'home'}-${lang}.jpg`, url = SITE + home + tail, me = { '@type': 'Person', '@id': SITE + '/#taalay', name: 'Taalay', url: SITE + '/' };
  const facts = card
    ? { '@context': 'https://schema.org', '@type': /Story/.test(card.kind) ? 'VideoGame' : 'SoftwareApplication', name: card.name, description: say(card.note), url: card.url, image, inLanguage: lang, author: me, mainEntityOfPage: url,
        applicationCategory: /Story/.test(card.kind) ? 'GameApplication' : /Learning/.test(card.kind) ? 'EducationalApplication' : 'DesignApplication' }
    : { '@context': 'https://schema.org', '@graph': [
        { '@type': 'WebSite', '@id': SITE + '/#site', url, name: 'Taalay', inLanguage: lang, author: { '@id': me['@id'] } },
        { ...me, jobTitle: say('Software engineer, Kyrgyzstan').split(',')[0], sameAs: ['https://github.com/TaalayDev', 'https://www.linkedin.com/in/taalaydev/', 'https://t.me/taalay_dev'] },
        { '@type': 'ItemList', itemListElement: cards.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.name, url: `${SITE}${home}projects/${c.slug}/` })) }] };
  const seo = `<link rel="canonical" href="${url}">
<link rel="alternate" hreflang="en" href="${SITE}/${tail}">
<link rel="alternate" hreflang="ru" href="${SITE}/ru/${tail}">
<link rel="alternate" hreflang="x-default" href="${SITE}/${tail}">
<meta name="theme-color" content="#c9cdc6">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Taalay">
<meta property="og:locale" content="${lang === 'ru' ? 'ru_RU' : 'en_US'}">
<meta property="og:locale:alternate" content="${lang === 'ru' ? 'en_US' : 'ru_RU'}">
<meta property="og:title" content="${escape(title)}">
<meta property="og:description" content="${escape(description)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${image}">
<meta property="og:image:type" content="image/jpeg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${escape(title)}">
<meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">${JSON.stringify(facts).replaceAll('<', '\\u003c')}</script>`;
  // Readable without 3D and by search engines: the project itself comes first on its own page.
  const article = card ? `  <section class="sec project-page" id="project" style="background:#f3f5ef">
    <div><p class="kind">${escape(say(card.kind))}</p><h2>${escape(card.name)}</h2><p>${escape(say(card.note))}</p><a class="pill main" href="${card.url}">${escape(say(card.action))}</a></div>
    <img src="${paths(card.screen)}" loading="lazy" alt="${escape(say('{name} screenshot {n}').replace('{name}', card.name).replace('{n}', 1))}">
  </section>` : '';
  let html = lang === 'ru' ? translate(base) : base;
  if (lang === 'ru') html = html
    .replaceAll('class="lang" href="/ru/" hreflang="ru" lang="ru"', 'class="lang" href="/" hreflang="en" lang="en"')
    .replace('title="Русская версия">RU<', 'title="English version">EN<').replace('>Русский<', '>English<')
    .replace('<script type="module">', `<script id="dictionary" type="application/json">${JSON.stringify(spoken).replaceAll('<', '\\u003c')}</script>\n<script type="module">`);
  html = html.replaceAll(`class="lang" href="${other}"`, `class="lang" href="${other}${tail}"`);
  return html
    .replace('<html lang="en">', `<html lang="${lang}" data-home="${home}" data-other="${other}" data-title="${escape(homeTitle)}"${card ? ` data-project="${card.slug}"` : ''}>`)
    .replace(/<title>[^<]*<\/title>/, `<title>${escape(title)}</title>`)
    .replace(/(<meta name="description" content=")[^"]*/, (_, a) => a + escape(description))
    // After the import map: a module that starts loading earlier makes browsers ignore the map.
    .replace(/<script type="importmap">.*<\/script>/, map => `${map}\n<link rel="modulepreload" href="${prefix}assets/vendor/three.js">\n<link rel="modulepreload" href="${versioned('garden-tour.js')}">`)
    .replace('<!--seo-->', () => seo).replace('<!--project-->\n', () => article ? article + '\n' : '');
}
// Only text used by the scripts travels inside the page; the rest is already translated in the HTML.
const code = readdirSync(src).filter(f => /\.m?js$/.test(f) && f !== 'garden3d.js').map(f => read(src + '/' + f)).join('\n') + read(src + '/garden.html').match(/<script type="module">([\s\S]*)<\/script>/)[1];
const spoken = Object.fromEntries(Object.entries(ru).filter(([key]) => code.includes(key) || code.includes(key.replaceAll("'", "\\'"))));
for (const [, key] of code.matchAll(/\b(?:t|say)\('((?:[^'\\]|\\.)+)'/g)) if (ru[key] === undefined) missing.add(key);

const pages = [];
for (const lang of ['en', 'ru']) for (const card of [null, ...cards]) {
  const file = `${lang === 'ru' ? 'ru/' : ''}${card ? `projects/${card.slug}/` : ''}index.html`;
  save(file, page(lang, card)); pages.push(file);
}
if (missing.size) console.warn('No Russian text yet for:\n  ' + [...missing].join('\n  '));

const today = new Date().toISOString().slice(0, 10);
save('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${['', ...slugs.map(s => `projects/${s}/`)].flatMap(tail => ['', 'ru/'].map(lang => `  <url><loc>${SITE}/${lang}${tail}</loc><lastmod>${today}</lastmod><xhtml:link rel="alternate" hreflang="en" href="${SITE}/${tail}"/><xhtml:link rel="alternate" hreflang="ru" href="${SITE}/ru/${tail}"/></url>`)).join('\n')}
</urlset>
`);
for (const card of ['home', ...slugs]) for (const lang of ['en', 'ru']) if (!existsSync(`${garden}/assets/previews/${card}-${lang}.jpg`)) console.warn(`No preview picture: ${card}-${lang}.jpg (npm run previews)`);
const files = [...pages, ...readdirSync(garden, { recursive: true }).filter(f => statSync(`${garden}/${f}`).isFile()).map(f => 'static/garden/' + f).sort()];
save('asset-manifest.json', JSON.stringify({ files: Object.fromEntries(files.map(f => [f, '/' + f])), entrypoints: ['index.html'] }, null, 2) + '\n');
console.log(`${pages.length} pages, ${files.length} files`);
