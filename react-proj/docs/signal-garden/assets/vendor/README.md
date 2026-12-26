# Signal Garden runtime

The import map in garden.html uses a single local ES module so the scene can start even when the CDN is unavailable. This module includes Three.js r180 and the six add-ons used in the garden. The React app has its own dependency in package.json.

To rebuild the module, install three@0.180.0 and esbuild in a temporary directory, copy three-entry.js there, and run the following commands in that directory. Copy the two output files back into this folder.

```sh
npx esbuild three-entry.js --bundle --format=esm --minify --outfile=three.js
cp node_modules/three/LICENSE three.LICENSE
```
