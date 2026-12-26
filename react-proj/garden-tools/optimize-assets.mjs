// Turns the Blender exports into the files the site loads.
//   source:  docs/signal-garden/assets/{garden,journey,pip-hover}.glb, garden.json
//   output:  docs/signal-garden/assets/models/*
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { dedup, prune, quantize, reorder, simplifyPrimitive, weld, weldPrimitive } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';

const assets = fileURLToPath(new URL('../docs/signal-garden/assets/', import.meta.url));
const out = assets + 'models/';
mkdirSync(out, { recursive: true });
await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });

const nodes = doc => doc.getRoot().listNodes();
const triangles = node => { let n = 0; node.traverse(o => o.getMesh()?.listPrimitives().forEach(p => n += (p.getIndices() ?? p.getAttribute('POSITION')).getCount() / 3)); return Math.round(n); };
const drop = node => { const all = []; node.traverse(o => all.push(o)); all.reverse().forEach(o => o.dispose()); };

function reduce(node, ratio, error, lockBorder = false) {
  node.traverse(o => o.getMesh()?.listPrimitives().forEach(p => {
    weldPrimitive(p);
    simplifyPrimitive(p, { simplifier: MeshoptSimplifier, ratio, error, lockBorder });
  }));
}
// A second, lighter copy of a node, stored beside it as lo_<name>.
function lighter(doc, node, ratio, error) {
  const copy = o => {
    const mesh = o.getMesh(), twin = doc.createNode(o.getName()).setTranslation(o.getTranslation()).setRotation(o.getRotation()).setScale(o.getScale());
    if (mesh) {
      const m = mesh.clone();
      m.listPrimitives().forEach(p => { m.removePrimitive(p); m.addPrimitive(p.clone()); });
      twin.setMesh(m);
    }
    o.listChildren().forEach(c => twin.addChild(copy(c)));
    return twin;
  };
  const twin = copy(node).setName('lo_' + node.getName());
  doc.getRoot().listScenes()[0].addChild(twin);
  reduce(twin, ratio, error);
}
// The shaders read positions in model space, so positions stay in metres. Clearing the
// unused low bits is enough for Meshopt to pack them.
function snap(doc, step) {
  const seen = new Set();
  for (const mesh of doc.getRoot().listMeshes()) for (const p of mesh.listPrimitives()) for (const name of p.listSemantics()) {
    const a = p.getAttribute(name);
    if (!/^(POSITION|_)/.test(name) || seen.has(a)) continue;
    seen.add(a);
    a.setArray(Float32Array.from(a.getArray(), v => Math.round(v / step) * step));
  }
}
async function save(doc, name, { step = 1 / 4096, normal = 8 } = {}) {
  await doc.transform(prune({ keepLeaves: true }), dedup(), weld()); // Pip's joints are empty nodes
  snap(doc, step);
  await doc.transform(
    reorder({ encoder: MeshoptEncoder }),
    quantize({ pattern: /^(NORMAL|COLOR)/, quantizeNormal: normal, quantizeColor: 12 })
  );
  doc.createExtension(EXTMeshoptCompression).setRequired(true)
    .setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
  const bytes = await io.writeBinary(doc);
  writeFileSync(out + name, bytes);
  console.log(name.padEnd(14), (bytes.length / 1024).toFixed(0) + ' KB');
}

/* ── the greenhouse and Pip's rig ── */
{
  const doc = await io.read(assets + 'garden.glb'), find = n => nodes(doc).find(o => o.getName() === n);
  // Never drawn: alpine.js grows its own mountains, meadow and trees.
  for (const n of ['g_mountains', 'g_meadow', 'p_spruce']) if (find(n)) drop(find(n));
  // The old joints that pip-hover.glb replaces. The page used to remove these after loading.
  const joints = ['root', 'chest', 'head', 'needle', ...['L', 'R'].flatMap(s => ['shoulder_', 'upper_', 'fore_', 'wrist_', 'palm_', 'f0_', 'f1_', 'f2_', 'd0_', 'd1_', 'd2_'].map(k => k + s))];
  for (const n of joints) for (const c of find('pip_' + n).listChildren()) if (/^m_pip_/.test(c.getName())) drop(c);
  // Only nodes the page asks for by name need to travel.
  const keep = /^(g_|p_|mug$|pip_root$)/;
  for (const c of doc.getRoot().listScenes()[0].listChildren()) if (!keep.test(c.getName())) { console.log('  unused', c.getName()); drop(c); }
  reduce(find('g_beds'), .5, .0006);
  reduce(find('mug'), .4, .002);
  for (const o of nodes(doc).filter(o => /^p_/.test(o.getName()))) {
    const kind = o.getName(), [ratio, error] = /fern/.test(kind) ? [.2, .08] : /moss|grass/.test(kind) ? [.4, .2] : [.3, .1], full = triangles(o);
    lighter(doc, o, ratio, error);
    console.log('  LOD', kind.padEnd(12), full, '→', triangles(find('lo_' + kind)));
  }
  await save(doc, 'garden.glb');
}
/* ── Pip's finished parts, close up and at a distance ── */
{
  const doc = await io.read(assets + 'pip-hover.glb');
  for (const o of doc.getRoot().listScenes()[0].listChildren()) {
    if (!/^hv_/.test(o.getName())) { console.log('  unused', o.getName()); drop(o); continue; }
    const full = triangles(o);
    reduce(o, .28, .0012);
    lighter(doc, o, .3, .006);
    console.log('  LOD', o.getName().padEnd(12), full, '→', triangles(o), '→', triangles(nodes(doc).find(k => k.getName() === 'lo_' + o.getName())));
  }
  await save(doc, 'pip.glb', { step: 1 / 8192, normal: 11 });
}
/* ── the rack stands in the first view, the tree is around the corner ── */
for (const [name, keep] of [['rack', 'tool_rack'], ['tree', 'journey_tree']]) {
  const doc = await io.read(assets + 'journey.glb');
  for (const c of doc.getRoot().listScenes()[0].listChildren()) if (c.getName() !== keep) drop(c);
  for (const o of nodes(doc).filter(o => /^tool_\d/.test(o.getName()))) drop(o); // icons took their place
  await save(doc, name + '.glb', { step: 1 / 1024 });
}
/* ── planting: ten bytes a plant ── */
{
  const data = JSON.parse(readFileSync(assets + 'garden.json', 'utf8'));
  let seed = 11; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const kinds = Object.entries(data.place).filter(([k]) => k !== 'spruce'), total = kinds.reduce((n, [, l]) => n + l.length, 0);
  // Shuffled within each bed, so drawing the first part of a list thins it evenly.
  const rows = kinds.flatMap(([, list]) => list.map(p => [rnd(), p]).sort((a, b) => a[0] - b[0]).map(r => r[1]));
  const wide = new Int16Array(total * 3), fine = new Uint8Array(total * 4), TAU = Math.PI * 2;
  const top = Math.max(...rows.map(p => p[4])), tilt = Math.max(...rows.flatMap(p => [Math.abs(p[5]), Math.abs(p[6])]));
  rows.forEach((p, i) => {
    for (let k = 0; k < 3; k++) wide[k * total + i] = Math.round(p[k] * 900);
    fine[i] = Math.round((p[3] % TAU + TAU) % TAU / TAU * 255); fine[total + i] = Math.round(p[4] / top * 255);
    fine[total * 2 + i] = Math.round((p[5] / tilt + 1) * 127.5); fine[total * 3 + i] = Math.round((p[6] / tilt + 1) * 127.5);
  });
  writeFileSync(out + 'planting.bin', Buffer.concat([Buffer.from(wide.buffer), Buffer.from(fine.buffer)]));
  const head = JSON.stringify({ total, top, tilt, kinds: kinds.map(([k, l]) => [k, l.length]), lines: data.lines, traces: data.traces });
  writeFileSync(out + 'planting.json', head);
  console.log('planting', total, 'plants', ((total * 10 + gzipSync(head).length) / 1024).toFixed(0) + ' KB');
}
/* ── tech stack icons in one GPU-compressed texture ── */
if (!process.argv.includes('--models')) await import('./stack-atlas.mjs');
