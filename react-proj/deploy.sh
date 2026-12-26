#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"
src=docs/signal-garden
out=build/static/garden
mkdir -p "$out"
# Compile the interactive homepage independently of the older React app.
# Use an installed esbuild if available, otherwise fetch the pinned CLI.
if command -v esbuild >/dev/null; then
  compiler=(esbuild)
else
  compiler=(npx --yes esbuild@0.25.12)
fi
"${compiler[@]}" "$src"/{garden-tour.js,projects.js,projects.css} \
  --bundle --format=esm --target=es2022 --minify --external:three --outdir="$out"
# Preserve relative URLs in the development page and namespace production assets.
node - "$src" "$out" <<'JS'
const fs = require('node:fs');
const [src, out] = process.argv.slice(2);
const read = file => fs.readFileSync(file, 'utf8');
const prefix = 'static/garden/';
const paths = text => text.replaceAll('assets/', prefix + 'assets/');
for (const module of ['garden-tour.js', 'projects.js']) {
  const file = out + '/' + module;
  fs.writeFileSync(file, paths(read(file)));
}
const html = paths(read(src + '/garden.html'))
  .replaceAll('../../../files/', '/files/')
  .replace('href="projects.css"', 'href="' + prefix + 'projects.css"')
  .replace("import('./garden-tour.js')", "import('./" + prefix + "garden-tour.js')")
  .replace("import('./projects.js')", "import('./" + prefix + "projects.js')");
fs.writeFileSync('build/index.html', html);
fs.cpSync(src + '/assets', out + '/assets', {
  recursive: true,
  filter: file => !/\/(README\.md|three-entry\.js|\.DS_Store)$/.test(file)
});
const files = ['index.html', ...fs.readdirSync(out, { recursive: true })
  .filter(file => fs.statSync(out + '/' + file).isFile())
  .map(file => prefix + file).sort()];
fs.writeFileSync('build/asset-manifest.json', JSON.stringify({
  files: Object.fromEntries(files.map(file => [file, '/' + file])),
  entrypoints: ['index.html']
}, null, 2) + '\n');
JS

mkdir -p ../static/garden
cp -R "$out/." ../static/garden/
cp build/asset-manifest.json build/index.html ../
echo "Signal Garden built and copied to the GitHub Pages root."
