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
# Write the English and Russian pages, one page per project, and the sitemap.
node garden-tools/build-pages.mjs "$src" build

mkdir -p ../static/garden
# The uncompressed models are sources only; remove copies left by earlier builds.
rm -f ../static/garden/assets/{garden,journey,pip-hover}.glb ../static/garden/assets/garden.json
cp -R "$out/." ../static/garden/
mkdir -p ../ru ../projects
cp -R build/ru/. ../ru/
cp -R build/projects/. ../projects/
cp build/{asset-manifest.json,index.html,sitemap.xml} ../
echo "Signal Garden built and copied to the GitHub Pages root."
