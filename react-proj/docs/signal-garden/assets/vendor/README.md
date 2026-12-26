# Signal Garden runtime

The import map in garden.html uses a single local ES module so the scene can start even when the CDN is unavailable. This module includes Three.js r180 and the six add-ons used in the garden. The React app has its own dependency in package.json.

To rebuild the module, install three@0.180.0 and esbuild in a temporary directory, copy three-entry.js there, and run the following commands in that directory. Copy the two output files back into this folder.

```sh
npx esbuild three-entry.js --bundle --format=esm --minify --outfile=three.js
cp node_modules/three/LICENSE three.LICENSE
```

`ktx2.js` (the KTX2Loader add-on), `basis/` (its Basis transcoder) and `meshopt.js` (the Meshopt decoder) also come from three@0.180.0. They stay outside `three.js` so that the icon sheet can load after the first frame.

## Other assets

- `../models/` is generated. Do not edit it: run `npm install && npm run assets` in `react-proj/garden-tools`. The sources are `../garden.glb`, `../journey.glb`, `../pip-hover.glb` and `../garden.json`.
- `../previews/` holds the link previews. `garden-tools/social-previews.mjs` explains how to retake them.
- `../roboto-flex-cyrillic.woff2` is a Cyrillic subset of Roboto Flex (SIL Open Font License 1.1). Its `@font-face` must keep the same weight and stretch ranges as Archivo, or browsers stop combining the two files.
- `../../locales/ru.json` holds the Russian text. `garden-tools/build-pages.mjs` warns when a string has no translation.
