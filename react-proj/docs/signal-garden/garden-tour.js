export { discoveries } from './discoveries.js';
import { daylightControls, greenhouse } from './greenhouse.js';
import { gardenSound } from './garden-sound.js';
export { tourControls } from './tour-controls.js';
import { mobileFoliage } from './mobile-foliage.js';
import { skyMaterial, wildlife } from './atmosphere.js';
import { furnish, miniature } from './miniatures.js';
import { companion, picking } from './pip-behavior.js';
import * as THREE from 'three';
import { MeshoptDecoder } from './assets/vendor/meshopt.js';
import { qualityControls } from './quality.js';
import { atlas, cells } from './stack-atlas.mjs';
import { t as say } from './i18n.js';
import { buildAlps } from './alpine.js';
import { GLTFLoader, mergeGeometries, EffectComposer, RenderPass, UnrealBloomPass, OutputPass } from 'three';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ease = x => { x = clamp(x); return x * x * (3 - 2 * x); };
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const small = Math.min(innerWidth, innerHeight) < 700;

/* ───────── the story, measured in screens of scroll ───────── */
export const END = 19.4;
const run = (kind, n, from, len) => Array.from({ length: n }, (_, i) => ({ kind, i, a: from + i * len, b: from + (i + 1) * len }));
export const BEATS = [ // what Pip shows, in order; the page's lists use the same numbering
  ...run('job', 8, 2.1, .4), ...run('tool', 5, 6.25, .54),
  ...run('app', 5, 10.25, .65), ...run('app', 4, 14.75, .65).map(b => ({ ...b, i: b.i + 5 })),
];
BEATS[7].b = 5.4;
const YEARS = ['2018', '2019', '2021', 'Jan 22', 'Sep 22', 'Apr 24', 'Oct 24', 'Dec 26'], STACK = [ // sign on the rack, then its icons: the first one hangs large
  ['Android', 'android', 'java', 'kotlin', 'jetpackcompose'], ['Flutter', 'flutter', 'dart'], ['Web', 'javascript', 'react', 'vuejs'], ['Backend', 'php', 'laravel'], ['iOS, macOS', 'apple', 'swift']];
const LOGO = n => `https://cdn.jsdelivr.net/gh/devicons/devicon@v2.16.0/icons/${n}/${n}-original.svg`;
const APPS = [ // name, x, z
  ['Picell', .1, -14.85],
  ['Picell 3D', .77, -14.98],
  ['Doodle Verse', 1.44, -14.9],
  ['Constellation Catcher', 2.1, -14.6],
  ['Tsuzuki Connect', 2.72, -14.1],
  ['Dialogue With The Monster', -2.36, -21.3],
  ['The Answer is Yes', -1.8, -21.55],
  ['Love Me? YES', -1.24, -21.75],
  ["While You're Here", -.68, -21.88],
];
const TREE = [2.7, -4.2], RACK = [-1.25, -7.8];
// s, camera x y z, target x y z
const CAM = [
  [0, -.95, 1.62, 3.55, -.86, 1.86, -5],
  [.55, -1.0, 1.62, 3.15, -.86, 1.80, -5],
  [1.3, -1.9, 1.75, .1, .9, 1.2, -4.2],
  [2.1, -2.15, 1.45, -3.75, 2.3, 1.1, -4.05], // low, beside the sapling…
  [3.6, -2.5, 1.6, -4.0, 2.3, 1.45, -4.1],
  [5.1, -2.85, 1.85, -4.2, 2.3, 1.9, -4.15], // …backing away as the tree grows
  [5.45, -2.8, 1.85, -4.2, 2.2, 1.85, -4.3],
  [6.2, .25, 1.72, -2.5, -1.55, 1.12, -7.2],
  [8.95, -.05, 1.62, -2.9, -1.5, 1.12, -7.2],
  [9.6, 1.15, 2.0, -7.0, -.3, 1.3, -13],
  [10.25, 1.0, 1.8, -8.3, 2.0, 1.2, -14.5],
  [13.5, .45, 1.62, -8.9, 1.95, 1.2, -14.5],
  [14.1, -1.15, 2.0, -14.5, .5, 1.3, -20],
  [14.75, .25, 1.65, -16.7, -1.75, 1.2, -21.6],
  [17.35, -.1, 1.55, -17.2, -1.7, 1.25, -21.6],
  [18.05, .85, 1.95, -20.6, .2, 1.7, -28],
  [18.7, -.45, 1.2, -22.6, -.15, 2.65, -29],
  [19.4, -.55, 1.1, -22.9, -.15, 3.0, -29],
];
// s, Pip x z
const PIP = [
  [0, 0, -1.39], [.65, 0, -1.39], [1.0, .55, -2.1], [1.55, 1.75, -2.85], [5.4, 1.75, -2.85], [5.75, 1.0, -4.6], [6.2, .45, -6.6], [8.95, .45, -6.6],
  [9.25, 1.1, -7.7], [9.6, .5, -10], [9.95, -.85, -12.5], [10.2, -.55, -13.9], [13.5, -.55, -13.9],
  [13.75, -1.1, -15], [14.1, -.2, -17.6], [14.45, .85, -19.9], [14.7, .05, -21.1], [17.35, .05, -21.1],
  [17.6, .9, -22], [18.0, .25, -24.6], [18.55, .95, -27.0], [19.4, .95, -27.0],
];
const SLIDE = [[1.6, 0], [2.1, -.11], [5.3, -.11], [6, -.015], [9.2, 0], [14.1, 0], [14.7, -.05], [17.4, -.05], [18, 0]]; // moves the tree away from the words
const C = h => new THREE.Color(h);
const SKY = [ // s, zenith, mid, horizon, glow, fog, sun colour, sun power, sky light, lamps, night
  [0, '#5f8fb5', '#c5c3b8', '#f3b98a', '#ffb067', '#b9bfc4', '#ffc184', 4.2, 1.0, .5, 0],
  [7.5, '#4d8fc4', '#a9cbdc', '#e6e2cf', '#fff0cf', '#bccdd6', '#ffe9c9', 4.6, 1.15, .3, 0],
  [12, '#4f7299', '#d5a77f', '#ff9a52', '#ff9a45', '#c49a80', '#ffa25a', 4.3, .85, .9, 0],
  [15.4, '#22315c', '#75618a', '#e08066', '#ff7d4a', '#6a6284', '#ff8a5c', 1.7, .55, 2.0, .35],
  [18.5, '#050d1f', '#0f2440', '#27506a', '#3e7f8d', '#17324a', '#9ab8ff', .75, .34, 3.0, 1],
].map(r => [r[0], ...r.slice(1, 7).map(C), ...r.slice(7)]);

/* shape-preserving cubic: no overshoot, stays still where keys repeat */
function curve(keys, col) {
  const n = keys.length, x = keys.map(k => k[0]), y = keys.map(k => k[col]), d = [], m = Array(n).fill(0);
  for (let i = 0; i < n - 1; i++) d[i] = (y[i + 1] - y[i]) / (x[i + 1] - x[i]);
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : 2 / (1 / d[i - 1] + 1 / d[i]);
  return s => {
    if (s <= x[0]) return y[0]; if (s >= x[n - 1]) return y[n - 1];
    let i = 0; while (s > x[i + 1]) i++;
    const h = x[i + 1] - x[i], t = (s - x[i]) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * y[i] + (t3 - 2 * t2 + t) * h * m[i] + (3 * t2 - 2 * t3) * y[i + 1] + (t3 - t2) * h * m[i + 1];
  };
}
const cam = [1, 2, 3, 4, 5, 6].map(c => curve(CAM, c)), pipX = curve(PIP, 1), pipZ = curve(PIP, 2), slide = curve(SLIDE, 1);
// with reduced motion the scene only shows these still views
const STILLS = [0, ...BEATS.map(b => b.b - .06), END]; // reduced motion: one still view per step

// Ten bytes a plant: position in 16 bits, then turn, size and lean in 8 bits each. See garden-tools/optimize-assets.mjs.
async function planting() {
  const get = async (url, as) => { const res = await fetch(url); if (!res.ok) throw new Error(url + ' ' + res.status); return res[as](); };
  const [head, raw] = await Promise.all([get('assets/models/planting.json', 'json'), get('assets/models/planting.bin', 'arrayBuffer')]);
  const { total: n, top, tilt } = head, w = new Int16Array(raw, 0, n * 3), f = new Uint8Array(raw, n * 6, n * 4), place = {};
  let at = 0;
  for (const [kind, count] of head.kinds) {
    place[kind] = Array.from({ length: count }, (_, j) => { const i = at + j; return [w[i] / 900, w[n + i] / 900, w[2 * n + i] / 900, f[i] / 255 * Math.PI * 2, f[n + i] / 255 * top, (f[2 * n + i] / 127.5 - 1) * tilt, (f[3 * n + i] / 127.5 - 1) * tilt]; });
    at += count;
  }
  return { place, lines: head.lines, traces: head.traces };
}
const meshes = root => { const list = []; root.traverse(o => { if (o.isMesh) list.push(o); }); return list; };

export async function start(canvas, onFrame, tick = () => {}, openProject = () => {}, selectStop = () => {}) {
  const quality = qualityControls(small, () => { if (settled) applyQuality(); }); // the battery may report before the scene is built
  let settled = false;
  let Q = quality.now();
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: small }); // let the system pick the GPU: the faster one costs battery
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = .92;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(32, 1, .08, 500);
  scene.fog = new THREE.Fog('#b9bfc4', 45, 460);
  // First the greenhouse, Pip and the rack behind him. Everything further along loads after the first frame.
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), model = name => loader.loadAsync('assets/models/' + name + '.glb');
  const [gltf, hover, shelf, data] = await Promise.all([model('garden'), model('pip'), model('rack'), planting(), document.fonts.load('650 40px Archivo', 'A' + say('Backend'))]);
  const node = n => gltf.scene.getObjectByName(n), time = { value: 0 }, sunK = { value: 1 };

  /* ───────── materials ───────── */
  const std = (color, roughness = .5, o = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...o });
  const lin = (r, g, b) => new THREE.Color().setRGB(r, g, b);
  const leafy = (color, sway = .05, rough = .55) => {
    const m = std(color, rough, { side: THREE.DoubleSide });
    m.userData.sway = sway;
    m.customProgramCacheKey = () => 'leaf' + sway; // each wind strength is its own shader
    m.onBeforeCompile = s => {
      s.uniforms.uT = time; s.uniforms.uS = sunK;
      s.vertexShader = 'uniform float uT;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
          vec3 ip = instanceMatrix[3].xyz; float bend = position.y * position.y * ${(sway * 4).toFixed(3)};
          transformed.x += sin(uT * 1.1 + ip.x * 1.7 + ip.z * .9) * bend; transformed.z += cos(uT * .9 + ip.x + ip.z * 1.3) * bend * .7;
        #endif`);
      // a little sunlight glows through every leaf
      s.fragmentShader = 'uniform float uS;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vec3(.018,.15,.09) * (1.-smoothstep(.18,.45,uS)) * smoothstep(.35,.8,diffuseColor.g) + diffuseColor.rgb * vec3(1.15, 1.1, .5) * .20 * uS;');
    };
    return m;
  };
  // the visor: near black at the top, lit teal from below
  const deepGlow = m => { m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vH;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvH = position.y;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vH;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(.004, .085, .075) * smoothstep(.40, .06, vH);');
  }; return m; };
  // soft white that drifts to garden green underneath, like light bouncing off leaves
  const leafLit = m => { m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vUp;').replace('#include <defaultnormal_vertex>', '#include <defaultnormal_vertex>\nvUp = mat3(modelMatrix) * objectNormal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vUp;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= mix(vec3(1.), vec3(.26, .56, .42), smoothstep(.45, -.95, normalize(vUp).y));');
  }; return m; };
  const M = {
    'SG Moss': std('#fff', .95, { vertexColors: true }), 'SG Granite': std('#fff', .68, { vertexColors: true }),
    'SG Ceramic': std(lin(.80, .82, .79), .28), 'SG Frame': std(lin(.74, .78, .76), .42),
    'SG Leaf': leafy(lin(.055, .15, .03)), 'SG Fern': leafy(lin(.085, .19, .03)), 'SG Glaucous': leafy(lin(.10, .19, .15), .03),
    'SG Grass': leafy(lin(.11, .175, .032), .3, .7), 'SG Petal': leafy(lin(.84, .85, .78)), 'SG Pollen': std(lin(.85, .45, .06), .6),
    'SG Signal': new THREE.MeshBasicMaterial({ color: lin(3.2, 1.35, .22) }),
    // Pip's own finishes: glazed ceramic, deep enamel, warm brass
    'Cream glaze': new THREE.MeshPhysicalMaterial({ color: lin(.80, .765, .68), roughness: .42, clearcoat: .7, clearcoatRoughness: .16, envMapIntensity: 1.3 }),
    'Enamel trim': new THREE.MeshPhysicalMaterial({ color: lin(.045, .135, .055), roughness: .38, clearcoat: 1, clearcoatRoughness: .1, envMapIntensity: 1.5 }),
    'Pip Sage': new THREE.MeshPhysicalMaterial({ color: lin(.33, .46, .27), roughness: .4, clearcoat: .8, clearcoatRoughness: .14, envMapIntensity: 1.3 }),
    'Pip White': leafLit(new THREE.MeshPhysicalMaterial({ color: lin(.71, .705, .675), roughness: .46, clearcoat: .35, clearcoatRoughness: .3, envMapIntensity: 1.25 })),
    'Pip Socket': std(lin(.012, .045, .035), .5), 'Pip Shine': std(lin(.03, .13, .12), .2, { emissive: lin(.012, .05, .05) }), 'Pip Spark': new THREE.MeshBasicMaterial({ color: lin(.95, .9, .72) }),
    'Pip Face': deepGlow(new THREE.MeshPhysicalMaterial({ color: lin(.006, .022, .02), roughness: .14, clearcoat: 1, clearcoatRoughness: .05, envMapIntensity: .8 })),
    Brass: std(lin(.80, .47, .17), .27, { metalness: .85, envMapIntensity: 2.6 }), Gold: std(lin(.50, .44, .32), .7), 'Pip Moss': std(lin(.07, .15, .025), .95), 'Pip Glow': new THREE.MeshBasicMaterial({ color: lin(1.05, .62, .2) }),
  };

  const glass = (base, edge) => {
    const m = std('#e9f5f2', .04, { transparent: true, depthWrite: false, side: THREE.DoubleSide, metalness: .1 });
    m.customProgramCacheKey = () => 'glass' + base + edge;
    m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `
      float fr = pow(max(0., 1. - abs(dot(normalize(vViewPosition), normal))), 2.6); diffuseColor.a = opacity * mix(${base}, ${edge}, fr);
      #include <opaque_fragment>`); };
    return m;
  };
  M['Pip Glass'] = glass('.05', '.6'); M['Pip Glass'].roughness = .05; M['Pip Glass'].envMapIntensity = 2;
  const dress = root => root.traverse(o => {
    if (!o.isMesh) return;
    const n = o.material.name; if (M[n]) o.material = M[n]; else o.material.vertexColors = false;
    if (n === 'Visor') { o.material.roughness = .12; }
    if (n === 'Mint' || n === 'Freckle') { o.material = new THREE.MeshBasicMaterial({ color: n === 'Mint' ? (small ? lin(1.9, 1.0, .3) : lin(3.4, 1.75, .5)) : lin(2, .7, .15) }); }
    o.castShadow = o.receiveShadow = true;
  });
  dress(gltf.scene); dress(hover.scene); dress(shelf.scene);

  /* ───────── the place ───────── */
  for (const n of ['g_beds', 'g_slabs', 'g_terrace', 'g_frame', 'g_plinth', 'g_bench', 'g_benchglow', 'g_benchbody', 'mug']) {
    const o = node(n); scene.add(o); if (['g_beds', 'g_benchglow'].includes(n)) o.traverse(k => k.castShadow = false);
  }
  const pane = node('g_glass'); pane.material = glass('.025', '.22'); pane.castShadow = pane.receiveShadow = false; scene.add(pane);
  const skyU = { orb: { value: V() }, overcast: { value: 0 }, z: { value: new THREE.Color() }, m: { value: new THREE.Color() }, h: { value: new THREE.Color() }, g: { value: new THREE.Color() }, n: { value: 0 }, uT: time };
  greenhouse(scene,pane,skyU);
  const daylight = daylightControls(()=>redraw());
  const waterPlants = furnish(scene, time, skyU.n, small);
  const foliage = small ? mobileFoliage() : null;
  const updateAlps = buildAlps(scene, skyU, small, foliage);

  const ray = new THREE.Raycaster(), beds = scene.getObjectByName('g_beds'), ground = (x, z) => { beds.updateMatrixWorld(true); ray.set(V(x, 4, z), V(0, -1, 0)); return ray.intersectObject(beds, true)[0]?.point.y ?? 0; };
  const clear = [[...TREE, .62], [1.75, -2.85, .62], ...APPS.map(a => [a[1], a[2], .34]), ...[-1.2, -.8, -.4, 0, .4, .8, 1.2].map(k => [RACK[0] + k * .97, RACK[1] - k * .25, .3])];
  const free = p => clear.every(c => Math.hypot(p[0] - c[0], p[2] - c[1]) > c[2]);
  const thin1 = p => { if (!foliage?.keep(p.im, Q.density)) p.im.count = Math.ceil(p.full * Q.density); };
  // instanced planting, chunked along the path so off-screen plants are skipped
  const mat4 = new THREE.Matrix4(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1), col = new THREE.Color();
  const petals = ['#ffffff', '#ffffff', '#8fc4ff', '#ffb0b4', '#ffe0a3'].map(C);
  const patches = [], later = []; // patches: planting that swaps to a lighter shape far from the camera
  let rs = 7; const rnd = () => (rs = (rs * 16807) % 2147483647) / 2147483647;
  for (const [k, list] of Object.entries(data.place)) {
    const thin = small ? { moss0: .4, moss1: .4, grass0: .6, grass1: .6, flower0: .7, flower1: .7 }[k] ?? 1 : { moss0: .5, moss1: .5, grass0: .85, grass1: .85 }[k] ?? 1;
    const grow = /moss/.test(k) ? 1.25 : 1;
    const parts = meshes(node('p_' + k)), light = meshes(node('lo_p_' + k));
    const chunks = new Map(); for (const p of list) { if (rnd() > thin || (/fern/.test(k) && p[5] > .5) || !free(p)) continue; const c = Math.floor(p[2] / 5); (chunks.get(c) ?? chunks.set(c, []).get(c)).push(p); }
    for (const [c, items] of chunks) {
      const make = () => {
      const tint = items.map(() => [.72 + rnd() * .6, petals[Math.floor(rnd() * petals.length)]]);
      parts.forEach((part, j) => {
        const im = new THREE.InstancedMesh(part.geometry, part.material, items.length);
        items.forEach((p, i) => {
          q.setFromAxisAngle(Y, p[3]).multiply(q2.setFromAxisAngle(Z, -p[6])).multiply(q2.setFromAxisAngle(X, p[5]));
          im.setMatrixAt(i, mat4.compose(V(p[0], p[1], p[2]), q, V(p[4], p[4], p[4]).multiplyScalar(grow)));
          im.setColorAt(i, part.material === M['SG Petal'] ? tint[i][1] : col.setScalar(tint[i][0]));
        });
        im.receiveShadow = true;
        im.castShadow = /fern|hosta/.test(k) && !small;
        if (foliage) foliage.add(im);
        else im.computeBoundingSphere();
        scene.add(im);
        const patch = { im, near: part.geometry, far: light[j].geometry, z: c * 5 + 2.5, low: false, full: items.length, thins: /moss|grass|flower/.test(k) };
        patches.push(patch); if (patch.thins) thin1(patch);
      });
      };
      if (c * 5 < -13) later.push(make); else make();
    }
  }
  // signal lines with light running through them
  const tube = (pts, r, poly) => new THREE.TubeGeometry(poly ? pts.reduce((c, p, i) => (i && c.add(new THREE.LineCurve3(V(...pts[i - 1]), V(...p))), c), new THREE.CurvePath()) : new THREE.CatmullRomCurve3(pts.map(p => V(...p))), poly ? pts.length * 7 : pts.length * 3, r, 5);
  const signal = new THREE.ShaderMaterial({
    uniforms: { uT: time, uK: { value: 1 } }, vertexShader: 'varying float u; varying float ph; void main(){u=uv.x; ph=position.x*3.1+position.z*.01; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform float uT,uK; varying float u,ph; void main(){ float p=fract(u*2.-uT*.16+floor(ph)*.13); float g=pow(p,14.);
      gl_FragColor=vec4(vec3(1.,.40,.06)*(1.1+g*5.)*uK,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` });
  scene.add(new THREE.Mesh(mergeGeometries([...data.lines.filter(l => l.length > 2).map(l => tube(l, .0065)), ...data.traces.map(l => tube(l, .0048, true))]), signal));
  const dots = mergeGeometries(data.traces.map(l => new THREE.SphereGeometry(.014, 10, 8).translate(...l.at(-1)))); scene.add(new THREE.Mesh(dots, M['SG Signal']));

  /* ───────── miniature project scenes ───────── */
  const lathe = (pts, n = 40) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), n);
  const pedG = lathe([[0, 0], [.27, 0], [.27, .05], [.235, .09], [.2, .35], [.215, .62], [.255, .7], [.262, .72], [.262, .755], [.25, .77], [0, .77]]);
  const ringG = lathe([[.264, .722], [.27, .73], [.27, .745], [.264, .753]]); const amber = (k = 3) => new THREE.MeshBasicMaterial({ color: lin(k, k * .42, k * .07) });
  const mesh = (g, m, p) => { const o = new THREE.Mesh(g, m); o.castShadow = true; if (p) o.position.set(...p); return o; };
  const round = (w, h, r) => { const s = new THREE.Shape(), x = w / 2, y = h / 2; s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, -y + r); s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y); s.lineTo(-x + r, y); s.quadraticCurveTo(-x, y, -x, y - r); s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x + r, -y); return s; };
  // a thin rounded plate with a picture or a word on its face
  const plate = (w, h, r, draw, px = 512, side = std(lin(.80, .82, .79), .3)) => {
    const g = new THREE.Group(), c = document.createElement('canvas'); c.width = px; c.height = Math.round(px * h / w); const x = c.getContext('2d'), map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
    const face = new THREE.ShapeGeometry(round(w, h, r), 10), p = face.attributes.position, uv = face.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + .5, p.getY(i) / h + .5);
    const m = std('#fff', .42, { map, emissive: '#fff', emissiveMap: map, emissiveIntensity: .12 }), slab = mesh(new THREE.ExtrudeGeometry(round(w, h, r), { depth: .02, bevelEnabled: true, bevelSize: .007, bevelThickness: .006, bevelSegments: 3, curveSegments: 10 }), side);
    slab.position.z = -.0275; g.add(slab, mesh(face, m)); g.children[1].castShadow = false; draw(x, c, () => { map.needsUpdate = true; }); return { g, m };
  };
  const word = (text, bg = '#eef0e8', ink = '#16241a', k = .62) => (x, c) => { x.fillStyle = bg; x.fillRect(0, 0, c.width, c.height); x.fillStyle = ink; x.textAlign = 'center'; x.textBaseline = 'middle'; let f = c.height * k; x.font = `650 ${f}px Archivo, sans-serif`; f *= Math.min(1, c.width * .86 / x.measureText(text).width); x.font = `650 ${f}px Archivo, sans-serif`; x.fillText(text, c.width / 2, c.height * .54); };
  let redraw = () => {};
  const apps = BEATS.filter(b => b.kind === 'app');
  const pods = APPS.map(([name, x, z], i) => {
    const g = new THREE.Group(); g.position.set(x, ground(x, z) - .03, z); const ring = mesh(ringG, amber(2)); ring.castShadow = false; const ped = mesh(pedG, M['SG Ceramic']); ped.receiveShadow = true;
    const tile = new THREE.Group(); // furnishPod() puts the miniature on it
    g.name=name; g.add(ped, ring, tile); scene.add(g);
    return {g,ring,tile,animate:()=>{},built:false,a:0,yaw:Math.atan2(cam[0](apps[i].a)-x,cam[2](apps[i].a)-z)};
  });
  function furnishPod(i) {
    const p=pods[i];
    if (p.built) return;
    p.built=true;
    const {group,animate}=miniature(i);
    p.tile.add(group); p.animate=animate;
  }
  const detail = {index:-1, open:false, zoom:0};
  function select(index) {
    detail.open = index>=0;
    if (detail.open) {
      detail.index=index;
      furnishPod(index);
      sound?.project(index,focus[13+index]);
    }
    redraw();
  }
  /* ───────── the career tree: grows one bough per job ───────── */
  const grown = { value: 0 }, wood = std(lin(.13, .085, .055), .92), leaf = std(lin(.085, .21, .035), .6, { side: 2 }), blossom = std(lin(.92, .60, .58), .6, { side: 2 });
  const growing = (m, soft) => { // each vertex swells out from its own centre line when its moment comes
    const patch = s => { s.uniforms.uG = grown; s.uniforms.uT = time; s.uniforms.uS = sunK;
      s.vertexShader = 'attribute vec3 _axis; attribute float _birth; uniform float uG, uT;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        float gk = ${soft ? 'smoothstep(0., 1., (uG - _birth) / .05)' : 'sqrt(clamp((uG - _birth) / ((1. - _birth) * .75 + .005), 0., 1.))'}; transformed = _axis + (transformed - _axis) * gk;
        ${soft ? 'transformed += vec3(sin(uT * 1.3 + _axis.y * 3. + _axis.z * 4.), .5 * sin(uT * 1.7 + _axis.x * 5.), cos(uT * 1.1 + _axis.x * 4.)) * .012;' : ''}`);
      if (soft) s.fragmentShader = 'uniform float uS;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * vec3(1.1, 1.05, .6) * .22 * uS;'); };
    m.onBeforeCompile = patch; m.customProgramCacheKey = () => 'grow' + soft; return m;
  };
  const shade = soft => { const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: 2 }); d.onBeforeCompile = s => { s.uniforms.uG = grown; s.vertexShader = 'attribute vec3 _axis; attribute float _birth; uniform float uG;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n transformed = _axis + (transformed - _axis) * ${soft ? 'smoothstep(0., 1., (uG - _birth) / .05)' : 'sqrt(clamp((uG - _birth) / ((1. - _birth) * .75 + .005), 0., 1.))'};`); }; d.customProgramCacheKey = () => 'growShade' + soft; return d; };
  let tree = null;
  async function plantTree() {
    const root = (await model('tree')).scene; dress(root);
    const young = root.getObjectByName('journey_tree'); young.position.set(TREE[0], ground(...TREE) + .02, TREE[1]);
    for (const [n, m, soft] of [['tree_wood', wood, false], ['tree_leaf', leaf, true], ['tree_bloom', blossom, true]]) { const o = young.getObjectByName(n); o.material = growing(m, soft); o.customDepthMaterial = shade(soft); o.frustumCulled = false; }
    const mound = new THREE.Mesh(lathe([[0, .05], [.3, .04], [.52, .01], [.66, -.06]], 48), std('#3a2c1c', 1)); mound.position.copy(young.position); mound.receiveShadow = true;
    await renderer.compileAsync(young, camera, scene);
    scene.add(young, mound); tree = young;
    // Hang the two latest milestones on opposite sides of the crown.
    for (const [i,z] of [[6,-.45],[7,.74]]) {
      const anchor = new THREE.Group();
      anchor.name = 'tree_tag'+i;
      anchor.position.set(-1.02, i===6 ? 2.96 : 2.65,z);
      young.add(anchor);
    }
    years.forEach((y, i) => { y.at.removeFromParent(); y.at = young.getObjectByName('tree_tag' + i); y.at.add(y.g); });
    tree.updateWorldMatrix(true, true);
    years.forEach((y, i) => y.g.getWorldPosition(focus[i]));
  }
  const cord = std('#c9b48a', .8), years = YEARS.map((y, i) => { // the year signs wait near the trunk until the tree has loaded
    const at = new THREE.Group(), { g, m } = plate(.36, .15, .03, word(say(y)), 384); g.position.y = -.17; for (const k of [-1, 1]) g.add(mesh(new THREE.CylinderGeometry(.003, .003, .11, 5), cord, [k * .12, .13, -.01]));
    at.position.set(TREE[0], .8 + .2 * i, TREE[1]); at.add(g); return { at, g, m, a: 0 };
  });
  /* ───────── the rack: tech stack icons, one column per part of the stack ───────── */
  const rack = shelf.scene.getObjectByName('tool_rack'); rack.position.set(RACK[0], ground(...RACK) + .02, RACK[1]); rack.rotation.y = .25; scene.add(rack);
  { const stone = std(lin(.36, .36, .34), .75); rack.traverse(o => { if (o.isMesh && o.material === M['SG Granite']) o.material = stone; }); }
  const slots = []; // faces waiting for their icon
  const logo = n => word(n[0].toUpperCase(), '#f6f7f2', '#16241a', .5);
  // One GPU-compressed sheet for all the icons. If it cannot be used, fall back to the separate SVG files.
  async function hangIcons() {
    try {
      const { KTX2Loader } = await import(new URL('assets/vendor/ktx2.js', document.baseURI).href);
      const ktx = new KTX2Loader().setTranscoderPath(new URL('assets/vendor/basis/', document.baseURI).href).detectSupport(renderer);
      const map = await ktx.loadAsync('assets/models/stack.ktx2');
      ktx.dispose(); map.anisotropy = 8;
      for (const { n, face, m } of slots) {
        const [x, y, size] = cells[n], uv = face.geometry.attributes.uv;
        for (let i = 0; i < uv.count; i++) uv.setXY(i, (x + uv.getX(i) * size) / atlas[0], (y + (1 - uv.getY(i)) * size) / atlas[1]);
        uv.needsUpdate = true; m.map.dispose(); m.map = m.emissiveMap = map;
      }
      redraw();
    } catch (e) {
      console.info('Icon sheet unavailable:', e?.message ?? e);
      for (const { n, m } of slots) fetch(LOGO(n)).then(r => { if (!r.ok) throw 0; return r.text(); }).then(t => {
        const c = m.map.image, x = c.getContext('2d'), im = new Image(); // these SVGs carry no size of their own, and Firefox will not draw them without one
        im.onload = () => { x.fillStyle = '#f6f7f2'; x.fillRect(0, 0, c.width, c.height); const w = c.width * .72, o = (c.width - w) / 2; x.drawImage(im, o, o, w, w); m.map.needsUpdate = true; redraw(); };
        im.src = 'data:image/svg+xml,' + encodeURIComponent(t.replace('<svg', '<svg width="512" height="512"'));
      }).catch(() => {});
    }
  }
  const tools = STACK.map(([n, first, ...rest], i) => {
    const X = (i - 2) * .48, o = new THREE.Group(), sign = plate(.415, .125, .03, word(say(n), '#eef0e8', '#16241a', .66), 512), ms = [sign.m]; sign.g.position.set(X, 1.885, .02); rack.add(sign.g); o.position.set(X, 1.38, .1); rack.add(o);
    const put = (name, size, x, y, px) => { const t = plate(size, size, size * .225, logo(name), px); t.g.position.set(x, y, 0); o.add(t.g); ms.push(t.m); slots.push({ n: name, face: t.g.children[1], m: t.m }); };
    put(first, .4, 0, .2, 128); rest.forEach((name, k) => { const last = k === rest.length - 1 && k % 2 === 0; put(name, .195, last ? 0 : k % 2 ? .108 : -.108, -.13 - .22 * (k >> 1), 64); });
    return { o, g: sign.g, ms, home: o.position.clone(), a: 0 };
  });
  scene.updateMatrixWorld(true);
  const focus = BEATS.map(b => b.kind === 'job' ? years[b.i].g.getWorldPosition(V()) : b.kind === 'tool' ? tools[b.i].o.getWorldPosition(V()).add(V(.05, 0, .2)) : pods[b.i].g.position.clone().add(V(0, 1.08, 0)));

  /* ───────── Pip: body, look and two-bone arms ───────── */
  const SIZE = .96, pip = new THREE.Group(), inner = new THREE.Group(); inner.position.z = 1.39; inner.add(node('pip_root')); pip.add(inner); pip.scale.setScalar(SIZE); scene.add(pip);
  const J = n => pip.getObjectByName('pip_' + n), chest = J('chest'), headJ = J('head'), headQ = headJ.quaternion.clone(), sprout = J('sprout'), eyes = ['eye_L', 'eye_R'].map(J), needle = J('needle'), needleQ = needle.quaternion.clone(), chestY = chest.position.y;
  const waist = J('waist'), parts = Object.fromEntries(hover.scene.children.map(o => [o.name.replace('hv_', ''), o])), H = n => parts[n], headY = headJ.position.y + .004;
  const pipParts = Object.entries(parts).filter(([n]) => !n.startsWith('lo_')).flatMap(([n, o]) => { const far = meshes(parts['lo_' + n]); return meshes(o).map((mesh, i) => ({ mesh, near: mesh.geometry, far: far[i].geometry })); });
  headJ.position.y = headY; headJ.scale.setScalar(1.08); headJ.add(H('head')); sprout.position.set(0, .675, .045); sprout.scale.multiplyScalar(.8); chest.add(H('body'));
  eyes.forEach((e, i) => { const k = i ? -1 : 1; e.position.set(k * .108, .291, .326); e.rotation.set(0, k * .2, 0); e.scale.x = 1.12; });

  for (const s of ['L', 'R']) { const o = J('shoulder_' + s), k = s === 'L' ? 1 : -1; J('palm_' + s).add(H('hand_' + s)); for (const n of ['fore_', 'wrist_']) J(n + s).position.setLength(.15); pip.updateMatrixWorld(true); const at = chest.worldToLocal(J('upper_' + s).getWorldPosition(V())), to = V(k * .232, 1.245, -1.39); o.position.add(o.parent.worldToLocal(chest.localToWorld(to)).sub(o.parent.worldToLocal(chest.localToWorld(at)))); } // short, plump arms, centred in their sockets
  pip.updateMatrixWorld(true);
  const inv = chest.matrixWorld.clone().invert(), cp = o => o.getWorldPosition(V()).applyMatrix4(inv), cq = o => { const p = V(), k = new THREE.Quaternion(), s = V(); inv.clone().multiply(o.matrixWorld).decompose(p, k, s); return k; };
  const arms = ['L', 'R'].map(s => { const u = J('upper_' + s), f = J('fore_' + s), w = J('wrist_' + s), gr = J('grip_' + s), S = cp(u), E = cp(f), W = cp(w), G = cp(gr); return { s: s === 'L' ? 1 : -1, u, f, w, S, a: E.clone().sub(S), b: W.clone().sub(E), h: G.clone().sub(W).normalize(), qp: cq(u.parent).invert(), qu: cq(u), qf: cq(f), qw: cq(w), t: V((s === 'L' ? 1 : -1) * .46, .86, .3), d: V(0, -.6, .8).normalize() }; });
  const sound = gardenSound();
  const friend = companion({sound,pip,eyes,head:headJ,sprout,calm,redraw:()=>redraw()});
  const pose = friend.state;
  let preview = -1, returning = false;
  const greetingEnd = performance.now()/1000+6;
  try {
    returning = localStorage.getItem('garden.visited') === 'yes';
    localStorage.setItem('garden.visited','yes');
  } catch {}
  document.querySelectorAll('.apps li').forEach(row=>{
    row.onpointerenter=e=>{ if(e.pointerType==='mouse') preview=Number(row.dataset.i); };
    row.onfocusin=()=>{preview=Number(row.dataset.i)};
    row.onpointerleave=row.onfocusout=()=>{preview=-1};
  });
  const targets = [
    ...pods.map(p=>[p.g]),
    ...years.map(y=>[y.g]),
    ...tools.map(k=>[k.g,k.o])
  ];
  picking(canvas,camera,pip,targets,friend,
    i=>i<pods.length ? openProject(i) : selectStop(i-pods.length),
    i=>!detail.open && (i<5 ? S.s>9.9 && S.s<13.9 :
      i<pods.length ? S.s>14.35 && S.s<17.7 :
      i<pods.length+years.length ? S.s>1.75 && S.s<5.65 : S.s>5.95 && S.s<9.25),
    i=>{ preview=Number.isInteger(i) && i<pods.length ? 13+i : -1; });
  const off = chest.worldToLocal(pip.localToWorld(V(0, 0, 0))); // Pip's own origin, in chest space
  const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), qc = new THREE.Quaternion();
  const wavePose = new THREE.Quaternion();
  function reach(A) {
    const T = A.t.clone().add(off), d = T.sub(A.S), la = A.a.length(), lb = A.b.length(), L = clamp(d.length(), .16, (la + lb) * .985); d.normalize();
    const pole = V(A.s * .55, -.6, -.75), n = pole.addScaledVector(d, -pole.dot(d)).normalize(), x = (la * la - lb * lb + L * L) / (2 * L), y = Math.sqrt(Math.max(0, la * la - x * x));
    const e = d.clone().multiplyScalar(x).addScaledVector(n, y), f = d.clone().multiplyScalar(L).sub(e), nz = v => v.clone().normalize();
    qa.setFromUnitVectors(nz(A.a), nz(e)).multiply(A.qu); A.u.quaternion.copy(A.qp).multiply(qa);
    qb.setFromUnitVectors(nz(A.b), nz(f)).multiply(A.qf); A.f.quaternion.copy(qa.clone().invert()).multiply(qb);
    qc.setFromUnitVectors(A.h, A.d).multiply(A.qw);
    // The grip direction alone leaves wrist roll unconstrained. Face both raised palms forward.
    if (A.d.y > .15) qc.slerp(wavePose.setFromUnitVectors(Y, A.d), ease((A.d.y - .15) / .6));
    A.w.quaternion.copy(qb.clone().invert()).multiply(qc);
  }
  // each arm and leg is one smooth limb, bent afresh every frame through its three joints
  const cuffProfile = [0, .004, .005, .004, -.005];
  const limb = (joints, r0, bulge, r1, cuff = false) => {
    const N = 44, R = 24, size = (N + 1) * R, pos = new Float32Array(size * 3), nor = new Float32Array(size * 3), g = new THREE.BufferGeometry(), ix = [];
    for (let i = 0; i < N; i++) for (let j = 0; j < R; j++) { const k = i * R + j, l = i * R + (j + 1) % R; ix.push(k, l, k + R, l, l + R, k + R); }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setIndex(ix);
    const cuffStart = N + 1 - cuffProfile.length;
    if (cuff) {
      // Keep the sage wrist band on the moving forearm, just behind the hand.
      const seam = cuffStart * R * 6;
      g.addGroup(0, seam, 0);
      g.addGroup(seam, ix.length - seam, 1);
    }
    const m = new THREE.Mesh(g, cuff ? [M['Pip White'], M['Pip Sage']] : M['Pip White']); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; pip.add(m);
    const [a, b, c] = [V(), V(), V()], p = V(), d = V(), u = V(1, 0, 0), v = V(), e = V();
    return () => {
      joints(a, b, c); b.multiplyScalar(2).addScaledVector(a, -.5).addScaledVector(c, -.5);
      for (let i = 0; i <= N; i++) {
        const cap = i < 9, f = cap ? i / 9 * Math.PI / 2 : 0, w = cap ? 0 : (i - 9) / (N - 9), x = 1 - w, big = r0 + bulge * Math.sin(Math.PI * w) + (r1 - r0) * w, rad = cap ? r0 * Math.sin(f) + .0003 : big + (cuff && i >= cuffStart ? cuffProfile[i - cuffStart] : 0), back = cap ? r0 * Math.cos(f) : 0;
        p.set(0, 0, 0).addScaledVector(a, x * x).addScaledVector(b, 2 * x * w).addScaledVector(c, w * w); d.copy(b).sub(a).multiplyScalar(x).addScaledVector(e.copy(c).sub(b), w).normalize(); p.addScaledVector(d, -back);
        u.addScaledVector(d, -u.dot(d)).normalize(); v.crossVectors(d, u); const n0 = cap ? Math.sin(f) : 1, n1 = cap ? -Math.cos(f) : 0;
        for (let j = 0; j < R; j++) { const q = j / R * Math.PI * 2, X = Math.cos(q), Y = Math.sin(q), k = (i * R + j) * 3; e.set(0, 0, 0).addScaledVector(u, X).addScaledVector(v, Y); pos[k] = p.x + e.x * rad; pos[k + 1] = p.y + e.y * rad; pos[k + 2] = p.z + e.z * rad; nor[k] = e.x * n0 + d.x * n1; nor[k + 1] = e.y * n0 + d.y * n1; nor[k + 2] = e.z * n0 + d.z * n1; }
      }
      g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true;
    };
  };
  const stems = ['L','R'].map(s=>{
    const at=['upper_', 'fore_', 'wrist_'].map(k=>J(k+s));
    return limb((...points)=>points.forEach((v,i)=>pip.worldToLocal(at[i].getWorldPosition(v))),.070,.014,.049,true);
  });

  /* ───────── walking: a foot stays where it is planted while the body passes over it ───────── */
  const HIP = .965, BONE = .236, STAND = .445; // hip height on the model, length of thigh and shin, hip to ankle when standing
  const feet = ['L', 'R'].map((s, i) => { const o = H('boot_' + s); pip.add(o); return { k: i ? -1 : 1, o, p: V(), a: V(), b: V(), hip: V(), knee: V(), ank: V(), t: 1, d: .3, yaw: 0, ya: 0, yb: 0, up: 0, tip: 0, seen: false }; });
  const SOLE = -new THREE.Box3().setFromBufferAttribute((feet[0].o.isMesh ? feet[0].o : feet[0].o.children[0]).geometry.attributes.position).min.y;
  for (const f of feet) f.draw = limb((a, b, c) => { a.copy(f.hip); b.copy(f.knee); c.copy(f.ank); }, .088, .014, .090);
  const stone = (w, d, top, low, x, z, ry = 0) => { // steps that keep Pip in view behind the counter and out in the meadow
    const q = .09, s = new THREE.Shape(), a = w / 2 - .025, b = d / 2 - .025; s.moveTo(-a + q, -b); s.lineTo(a - q, -b); s.quadraticCurveTo(a, -b, a, -b + q); s.lineTo(a, b - q); s.quadraticCurveTo(a, b, a - q, b); s.lineTo(-a + q, b); s.quadraticCurveTo(-a, b, -a, b - q); s.lineTo(-a, -b + q); s.quadraticCurveTo(-a, -b, -a + q, -b);
    const m = mesh(new THREE.ExtrudeGeometry(s, { depth: top - low - .05, bevelEnabled: true, bevelSize: .025, bevelThickness: .025, bevelSegments: 4, curveSegments: 8 }).rotateX(-Math.PI / 2), std('#9c9a90', .9), [x, low + .025, z]); m.rotation.y = ry; m.castShadow = m.receiveShadow = true; scene.add(m); return m;
  };
  const land = [stone(.95, .62, .36, 0, 0, -1.40), stone(.80, .36, .21, 0, .22, -1.86, -.25), stone(1.15, .95, .33, -.6, .95, -27, .2), stone(.85, .45, .08, -.6, .78, -26.25, .25), stone(.8, .42, -.15, -.6, .56, -25.72, .3)];
  scene.traverse(o => { if (o.isMesh && !o.isInstancedMesh && ['g_beds', 'g_slabs', 'g_plinth', 'g_terrace', 'g_meadow'].some(n => o.name.startsWith(n) || o.parent.name === n)) land.push(o); });
  scene.updateMatrixWorld(true);
  const drop = new THREE.Raycaster(), down = V(0, -1, 0), sky0 = V(), groundAt = (x, z) => { drop.set(sky0.set(x, .75, z), down); const h = drop.intersectObjects(land, false)[0]; return h ? h.point.y : 0; };
  const heel = (f, out) => out.set(S.x + Math.cos(S.yaw) * f.k * .118 * SIZE, 0, S.z - Math.sin(S.yaw) * f.k * .118 * SIZE); // where a foot rests under the hip
  const spot = V(), lead = V();
  function walk(dt, vx, vz, v) {
    const away = f => { heel(f, spot); return Math.hypot(spot.x - f.p.x, spot.z - f.p.z); };
    if (calm || !feet[0].seen || feet.some(f => away(f) > 1.15)) { for (const f of feet) { heel(f, f.p); f.p.y = groundAt(f.p.x, f.p.z); f.t = 1; f.up = f.tip = 0; f.yaw = S.yaw + f.k * .14; f.seen = true; } S.py = null; }
    const aim = (f, rest) => { heel(f, f.b); lead.set(vx, 0, vz).multiplyScalar(rest + f.d * .5).clampLength(0, .38); f.b.x += lead.x; f.b.z += lead.z; };
    for (const f of feet) if (f.t < 1) {
      f.t = Math.min(1, f.t + dt / f.d); const y = f.b.y; aim(f, (1 - f.t) * f.d); f.b.y = y; if (!f.sure && f.t > .55) { f.b.y = groundAt(f.b.x, f.b.z); f.sure = true; }
      const e = f.t * f.t * (3 - 2 * f.t), w = Math.sin(Math.PI * f.t); f.p.lerpVectors(f.a, f.b, e); f.p.y = f.a.y + (f.b.y - f.a.y) * Math.min(1, e * 1.5) ; f.up = w * (.055 + .05 * clamp(v / 1.5) + Math.abs(f.b.y - f.a.y) * .35);
      f.tip = clamp(v / .8) * (f.t < .5 ? .55 * Math.sin(Math.PI * f.t * 2) : -.32 * Math.sin(Math.PI * (f.t - .5) * 2)); f.yaw = f.ya + wrap(S.yaw + f.k * .14 - f.ya) * e;
      if (f.t === 1) {
        f.p.y = groundAt(f.p.x, f.p.z);
        f.up = f.tip = 0;
        if (pip.visible && pose.sit < .1 && !detail.open) sound?.foot(f.p,f.k);
      }
    }
    if (feet.every(f => f.t === 1)) { // both feet down: the one left furthest behind goes next
      const late = f => { heel(f, spot); return v > .12 ? ((spot.x - f.p.x) * vx + (spot.z - f.p.z) * vz) / v : Math.hypot(spot.x - f.p.x, spot.z - f.p.z) + Math.abs(wrap(S.yaw + f.k * .14 - f.yaw)) * .2; };
      const [A, B] = feet, f = late(A) > late(B) ? A : B;
      if (late(f) > (v > .12 ? .03 : .06)) { f.d = clamp(.37 / Math.max(v, .1), .17, .40); f.a.copy(f.p); f.ya = f.yaw; f.t = 0; f.sure = false; aim(f, f.d); f.b.y = groundAt(f.b.x, f.b.z); }
    }
    // the hips ride as high as the planted legs allow, which gives the walk its bounce
    let top = Infinity, base = (feet[0].p.y + feet[1].p.y) / 2; for (const f of feet) { heel(f, spot); const h = Math.hypot(spot.x - f.p.x, spot.z - f.p.z) / SIZE; if (f.t === 1 || f.t > .8) top = Math.min(top, f.p.y / SIZE + SOLE + Math.sqrt(Math.max(.05, (BONE * 1.97) ** 2 - h * h))); }
    const want = Math.min(top, Math.max(feet[0].p.y, feet[1].p.y) / SIZE + SOLE + STAND, base / SIZE + SOLE + STAND + .03) * SIZE - HIP * SIZE; S.py = S.py == null ? want : damp(S.py, want, 16, dt); return base;
  }
  function placeLegs() { // knees and boots, once the body is posed
    for (const f of feet) {
      pip.worldToLocal(chest.localToWorld(f.hip.set(f.k * .112, HIP, -1.375))); pip.worldToLocal(f.ank.copy(f.p)); f.ank.y += SOLE + f.up / SIZE;
      f.ank.lerp(V(f.k*.12,.78+.037*f.k*pose.swing,.32+.09*f.k*pose.swing),pose.sit);
      const d = f.ank.clone().sub(f.hip), L = clamp(d.length(), .12, BONE * 1.985); d.normalize(); f.ank.copy(f.hip).addScaledVector(d, L);
      const n = V(f.k * .12, .1, 1).addScaledVector(d, -(d.x * f.k * .12 + d.y * .1 + d.z)).normalize(); f.knee.copy(f.hip).addScaledVector(d, L / 2).addScaledVector(n, Math.sqrt(Math.max(0, BONE * BONE - L * L / 4)));
      f.o.position.copy(f.ank); f.o.rotation.set(f.tip+pose.swing*f.k*.26, wrap(f.yaw - S.yaw)*(1-pose.sit), 0, 'YXZ'); f.draw();
    }
  }
  // warm pool of light under Pip
  const pool = new THREE.Mesh(new THREE.CircleGeometry(.62, 40).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { k: { value: .5 } }, vertexShader: 'varying vec2 u;void main(){u=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;uniform float k;void main(){float r=length(u)*2.;gl_FragColor=vec4(vec3(1.,.42,.08)*pow(max(0.,1.-r),2.)*k,1.);}' })); pool.position.y = .02; scene.add(pool);

  /* ───────── light and sky ───────── */
  const sun = new THREE.DirectionalLight('#fff', 4); sun.castShadow = true; sun.shadow.mapSize.setScalar(Q.shadow); Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 40 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .025; scene.add(sun, sun.target);
  const hemi = new THREE.HemisphereLight('#dcebf5', '#56603a', 1); scene.add(hemi);
  const face = new THREE.PointLight('#ffeeda', 3, 6, 1.6); scene.add(face);
  const lamps = [[-1.4, 1.7, -6.6], [1.5, 1.7, -13.7], [-1.3, 1.7, -20.7]].map(p => { const l = new THREE.PointLight('#ffb066', 0, 6, 1.5); l.position.set(...p); scene.add(l); return l; });
  const sky = skyMaterial(skyU);
  const animateWildlife = wildlife(scene);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(400, 48, 24), sky); scene.add(dome);
  { // soft reflections for ceramic and glass
    const e = new THREE.Scene(), sm = new THREE.MeshBasicMaterial({ side: THREE.BackSide, vertexColors: true }), g = new THREE.SphereGeometry(10, 32, 16), c = [], p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 10, k = y < 0 ? C('#4b5536').lerp(C('#b9b8a4'), clamp(1 + y * 3)) : C('#ffe3c4').lerp(C('#9fc0da'), clamp(y * 1.6)); c.push(k.r, k.g, k.b); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); e.add(new THREE.Mesh(g, sm)); for (const [x, y, z, w] of [[-6, 5, 3, 3.4], [6, 3, 5, 2]]) { const b = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 1.6), new THREE.MeshBasicMaterial({ color: lin(2.2, 2.1, 1.95), side: 2 })); b.position.set(x, y, z); b.lookAt(0, 0, 0); e.add(b); }
    const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(e, .03).texture; pm.dispose();
  }
  // pollen by day, fireflies by night
  const N = small ? 130 : 320, mp = new Float32Array(N * 3), ms = new Float32Array(N); for (let i = 0; i < N; i++) { mp.set([(rnd() - .5) * 9, .3 + rnd() * 3, 3 - rnd() * 32], i * 3); ms[i] = rnd(); }
  const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.BufferAttribute(mp, 3)); mg.setAttribute('r', new THREE.BufferAttribute(ms, 1));
  const motes = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT: time, n: { value: 0 }, px: { value: 1 } },
    vertexShader: 'attribute float r;uniform float uT,px;varying float w;void main(){vec3 p=position;p.x+=sin(uT*.3+r*40.)*.35;p.y+=sin(uT*.4+r*70.)*.25;p.z+=cos(uT*.25+r*50.)*.35;w=.5+.5*sin(uT*(1.+r)+r*60.);vec4 m=modelViewMatrix*vec4(p,1.);gl_PointSize=min(26.,(10.+r*16.)*px/-m.z);gl_Position=projectionMatrix*m;}',
    fragmentShader: 'varying float w;uniform float n;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(mix(vec3(.5,.45,.32)*.35,vec3(1.8,1.1,.3),n)*pow(max(0.,1.-d),2.)*w,1.);}' });
  const mo = new THREE.Points(mg, motes); mo.frustumCulled = false; scene.add(mo);

  let composer, bloom;
  if (!small) { composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 })); composer.addPass(new RenderPass(scene, camera)); composer.addPass(bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), .22, .55, 1.0)); composer.addPass(new OutputPass()); }
  let portrait = false, top = Math.min(devicePixelRatio, Q.dpr), dpr = top;
  function size() { const w = canvas.clientWidth, h = canvas.clientHeight; portrait = w / h < .8; renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); if (composer) { composer.setPixelRatio(dpr); composer.setSize(w, h); } camera.aspect = w / h; motes.uniforms.px.value = dpr * h / 800; }
  const meadow = []; scene.traverse(o => { if (/^Alpine (grass|flower|reed|fern)$/.test(o.name)) meadow.push({ im: o, full: o.instanceMatrix.count }); });
  function applyQuality() {
    Q = quality.now();
    top = Math.min(devicePixelRatio, Q.dpr); dpr = top;
    if (sun.shadow.mapSize.x !== Q.shadow) { sun.shadow.mapSize.setScalar(Q.shadow); sun.shadow.map?.dispose(); sun.shadow.map = null; }
    if (bloom) bloom.enabled = Q.bloom;
    for (const p of patches) if (p.thins) thin1(p);
    meadow.forEach(thin1);
    updateAlps.resize(Q.lake); size(); pace.reset(); redraw();
  }
  // Swap shapes by distance, with half a metre of slack so nothing flickers at the border.
  function detailLevels() {
    for (const p of patches) {
      const d = Math.abs(p.z - camera.position.z) - 2.5, low = d > Q.near + (p.low ? -.5 : .5);
      if (low !== p.low) { p.low = low; p.im.geometry = low ? p.far : p.near; }
    }
    const low = camera.position.distanceTo(pip.position) > Q.pip + (pipLow ? -.3 : .3);
    if (low !== pipLow) { pipLow = low; for (const p of pipParts) p.mesh.geometry = low ? p.far : p.near; }
  }
  let pipLow = false, drawn = 0;
  renderer.shadowMap.autoUpdate = false;
  size(); addEventListener('resize', size);

  /* ───────── one loop drives everything ───────── */
  const goalS = () => { const st = canvas.closest('.story'), r = st.getBoundingClientRect(); return clamp(-r.top / (r.height - innerHeight)) * END; };
  const S = { s: goalS(), x: 0, z: 0, yaw: 0, sp: 0, hy: 0, hp: 0, lift: 0, mx: 0, my: 0, tx: 0, ty: 0, beat: -1, fx: 0, fz: -1.4, px: 0, wave: 0, fw: 0, sw: 0, py: null, roll: 0 }; S.x = pipX(S.s); S.z = pipZ(S.s);
  if (!calm) addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { S.tx = e.clientX / innerWidth - .5; S.ty = e.clientY / innerHeight - .5; } }, { passive: true });
  const tgt = V(), tmp = V(), skyCol = (s, i, out) => { let k = 0; while (k < SKY.length - 2 && s > SKY[k + 1][0]) k++; const A = SKY[k], B = SKY[k + 1], u = ease((s - A[0]) / (B[0] - A[0])); return out ? out.copy(A[i]).lerp(B[i], u) : A[i] + (B[i] - A[i]) * u; };
  const still = () => { const g = goalS(); return STILLS.reduce((a, b) => Math.abs(b - g) < Math.abs(a - g) ? b : a); };
  const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

  function step(dt, now, draw = true) {
    const t = calm ? 2 : now; time.value = t;
    S.s = calm ? still() : damp(S.s, goalS(), 14, dt); const s = S.s;
    /* camera */
    const wide = Math.max(...[[5.6, 6.2, 8.95, 9.55], [9.65, 10.25, 13.5, 14.1], [14.15, 14.75, 17.35, 18]].map(k => ease((s - k[0]) / (k[1] - k[0])) * (1 - ease((s - k[2]) / (k[3] - k[2]))))), trip1 = ease((s - 1.5) / .6) * (1 - ease((s - 5.5) / .6)), lens = 32 + (s > 9.65 && s < 14.1 ? 10 : 7.5) * wide + trip1 * (6 + 5 * ease((s - 2.1) / 2.9));
    camera.fov = portrait ? 47 : lens; camera.position.set(cam[0](s), cam[1](s), cam[2](s)); tgt.set(cam[3](s), cam[4](s), cam[5](s));
    if (portrait) { // phones: keep Pip and the plant he shows inside the narrow frame, above the words
      const w = ease((s - .6) / .7) * (1 - ease((s - 17.6) / .5)), e = ease((s - 18) / .6), h = 1 - ease(s / 1.2), b = S.beat >= 0 && s > 6 ? focus[S.beat] : null;
      S.fx = damp(S.fx, b ? (b.x * 1.04 + S.x * .96) / 2 : S.x, 3.2, dt); S.fz = damp(S.fz, b ? (b.z + S.z) / 2 : S.z, 3.2, dt);
      camera.fov = 47 + 14 * wide + 13 * Math.abs(S.px) + 14 * trip1; camera.position.x = THREE.MathUtils.lerp(camera.position.x, -.12, h); tgt.x = THREE.MathUtils.lerp(tgt.x, -.02, h);
      tgt.lerp(tmp.set(S.fx, 1.2 - .62 * wide, S.fz), w); tgt.lerp(tmp.set(2.45, .55 + .95 * grown.value, -3.95), trip1); tgt.lerp(tmp.set(1.62, 1.6, -29), e);
    } else if (camera.aspect < 1.5) camera.fov = lens * Math.min(1.35, 1.6 / camera.aspect);
    else camera.fov = lens;
    S.mx = damp(S.mx, S.tx, 3, dt); S.my = damp(S.my, S.ty, 3, dt); camera.position.x += S.mx * .22; camera.position.y -= S.my * .1;
    const low = portrait ? 0 : ease((s - 1.2) / .7) * (1 - ease((s - 17.4) / .6)); camera.fov *= 1 + .07 * low; // room for Pip's feet
    // Ease to the pedestal and leave space for the HTML project panel.
    detail.zoom = calm ? +detail.open : damp(detail.zoom,+detail.open,6,dt);
    const zoom = ease(detail.zoom), compact = innerWidth<=820 || portrait;
    if (pose.sit>.001) {
      camera.position.z+=pose.sit*.85;
      tgt.y-=pose.sit*1.63;
    }
    if (pose.show>.001) {
      const viewAngle=Math.atan2(camera.position.x-S.x,camera.position.z-S.z);
      tgt.lerp(V(S.x+.29*Math.cos(viewAngle),S.py+1.56,S.z-.29*Math.sin(viewAngle)),pose.show);
      if(portrait) camera.fov+=pose.show*9;
    }
    if (zoom>0) {
      const active=pods[detail.index], a=active.yaw;
      const center=active.g.position.clone().add(V(0,1.08,0));
      const distance=compact ? Math.max(1.27,.82/camera.aspect) : 1.39;
      camera.position.lerp(center.clone().add(V(Math.sin(a+.16)*distance,distance*.285,Math.cos(a+.16)*distance)),zoom);
      tgt.lerp(center,zoom);
      camera.fov=THREE.MathUtils.lerp(camera.fov,compact?62:43,zoom);
    }
    camera.lookAt(tgt);
    { const W = canvas.clientWidth, H = canvas.clientHeight; camera.setViewOffset(W, H, W*((portrait ? 0 : slide(s))*(1-zoom)+(compact?0:.198)*zoom), H*((portrait ? .06 * wide : (.055 * low + .1 * ease((s - 18.2) / .9)))*(1-zoom)+(compact?.245:0)*zoom), W, H); } dome.position.copy(camera.position);

    /* Pip travels */
    const shown = S.beat >= 0 && portrait && s > 6 ? focus[S.beat].x - pipX(s) : 0; // on phones he steps closer to the far plants
    S.px = damp(S.px, Math.sign(shown) * .55 * clamp((Math.abs(shown) - 1.1) / 1.2), 3, dt);
    const nx = damp(S.x, pipX(s) + S.px, 7+pose.startle*4, dt), nz = damp(S.z, pipZ(s), 7+pose.startle*4, dt), vx = (nx - S.x) / Math.max(dt, .001), vz = (nz - S.z) / Math.max(dt, .001), v = Math.hypot(vx, vz); S.x = nx; S.z = nz; S.sp = damp(S.sp, Math.min(v, 3), 6, dt);
    const go = ease((S.sp - .12) / .5); let beat = BEATS.findIndex(b => s >= b.a - .12 && s < b.b); if (go > .6 && !portrait) beat = -1; S.beat = beat;
    const pointing = preview>=13 && !detail.open &&
      (preview<18 ? s>9.9 && s<13.9 : s>14.35 && s<17.7);
    const pod = pointing ? focus[preview] : beat >= 0 ? focus[beat] : null, u = beat>=0 ? clamp((s - BEATS[beat].a) / (BEATS[beat].b - BEATS[beat].a)) : 0;
    const toCam = Math.atan2(camera.position.x - S.x, camera.position.z - S.z); let want = toCam; const hello = now < S.wave;
    friend.step(dt,t,s,go,hello,S.mx,S.my,detail.open);
    pip.visible=zoom<.42;
    if (pod) want = toCam + wrap(Math.atan2(pod.x - S.x, pod.z - S.z) - toCam) * .34;
    if (hello || pose.show>.01 || pose.adjust>.01) want = toCam;
    if (go > .35 && v > .1) want = Math.atan2(vx, vz); S.yaw += wrap(want - S.yaw) * (1 - Math.exp(-5.5 * dt));
    S.lift = damp(S.lift, go, 6, dt); const base = walk(dt, vx, vz, v), fwd = clamp((vx * Math.sin(S.yaw) + vz * Math.cos(S.yaw)) / 3, -1, 1), sway = clamp(wrap(want - S.yaw), -1, 1);
    S.fw = damp(S.fw, fwd, 4, dt); S.sw = damp(S.sw, sway, 4, dt); pip.position.set(S.x, S.py-.41*pose.sit+.042*pose.startle, S.z+.335*pose.sit); pip.rotation.set(0, S.yaw, 0);
    const stance = feet[0].t < 1 ? -feet[0].up : feet[1].t < 1 ? feet[1].up : 0; S.roll = damp(S.roll, stance, 12, dt); // weight shifts over the standing foot
    waist.rotation.set(S.fw * .10 + pose.startle*.17, 0, -S.sw * .04 + S.roll * .55 + Math.sin(t * 1.1) * .008); chest.position.y = chestY + Math.sin(t * 1.5 - .5) * .003;
    headJ.position.y = headY + Math.sin(t * 1.5 - .9) * .009 + S.lift * .012;

    pool.position.set(S.x, base + .02, S.z); pool.material.uniforms.k.value = .16;
    pip.updateMatrixWorld(true);

    /* gaze: at the plant first, then at you */
    const see = hello ? tmp.copy(camera.position) : pod && (pointing || u < .42 || (u > .7 && u < .85)) ? tmp.copy(pod) : s > 18.3 && Math.sin(t * .6) > .1 ? tmp.set(-3, 14, -60) : tmp.copy(camera.position);
    const local = pip.worldToLocal(see.clone()).sub(V(0, 1.65, 0)), hy = clamp(Math.atan2(local.x, local.z), -1.05, 1.05) * (1 - go * .75), hp = clamp(-Math.atan2(local.y, Math.hypot(local.x, local.z)), -.42, .3);
    const follow = (1-pose.show)*(1-pose.sleep);
    S.hy = damp(S.hy, (hy+pose.lookX*.43+pose.inspect*.48)*follow*(1-pose.adjust*.85), 5, dt);
    S.hp = damp(S.hp, (hp+pose.lookY*.37+pose.inspect*.52+pose.adjust*.06)*follow+.36*pose.sleep, 5, dt);
     headJ.quaternion.setFromEuler(new THREE.Euler(S.hp, S.hy, Math.sin(t * .9) * .025 + S.hy * -.06 + pose.adjust*.24, 'YXZ')).multiply(headQ);
    const bl = (t % 4.3) < .12 || (t % 4.3 > .3 && t % 4.3 < .4 && t % 13 < 5) ? .08 : 1.02; eyes.forEach(e => e.scale.y = damp(e.scale.y, bl, 38, dt)); sprout.rotation.z = Math.sin(t * 1.5) * .06 + pose.adjust*.26*Math.cos(7*t) + S.lift * -.05; sprout.rotation.x = -S.lift * .3; needle.quaternion.copy(needleQ).multiply(q.setFromAxisAngle(Z, Math.sin(t * .8) * .18 - S.lift * .8));

    pip.updateMatrixWorld(true);
    /* arms */
    for (const A of arms) {
      const T = V(A.s * .335, .985, .05), D = V(A.s * .05, -.75, .6);
      if (hello && A.s < 0) { const w = Math.sin(t * 9); T.set(-.47 + w * .025, 1.385, .13); D.set(-.42 + w * .38, 1, .14); }
      else if (go > .3) { const f = feet[A.s > 0 ? 0 : 1], w = clamp(-((f.p.x - S.x) * Math.sin(S.yaw) + (f.p.z - S.z) * Math.cos(S.yaw)) * 1.15, -.34, .34); T.set(A.s * .325, .985 + Math.abs(w) * .22, .02 + w * .62); D.set(A.s * .06, -.9, .15 + w * 1.6); } // arms swing against the legs
      else if (pod) {
        const p = pip.worldToLocal(pod.clone()), side = p.x > 0 ? 1 : -1, sh = V(A.s * .232, 1.245, 0), d = p.clone().sub(sh).normalize();
        if (A.s === side) { T.copy(sh).addScaledVector(d, Math.min(.285, Math.max(.2, p.distanceTo(sh) - .34)) + .012 * Math.sin(t * 2.6)); T.y += .02 * Math.sin(t * 2.6); D.copy(d).add(V(0, .12, 0)); }
        else if (u > .45) { T.set(A.s * .34, 1.10 + .015 * Math.sin(t * 2), .20); D.set(A.s * .55, .35, .75); }
      } else if (s < .75) {
        if (returning && t < greetingEnd && A.s > 0) { T.set(.44,1.38,.14); D.set(.34+.36*Math.sin(t*7),1,.1); }
        else if (A.s < 0) { const w = Math.sin(t * 5.2) * (.6 + .4 * Math.sin(t * .8)); T.set(-.47 + w * .025, 1.385, .13); D.set(-.42 + w * .38, 1, .14); } else { T.set(.45, 1.29, .17); D.set(.25, -.3, 1); }
      } else if (s > 18.2) {
        if (A.s < 0) { T.set(-.47, 1.40 + .01 * Math.sin(t), .12); D.set(-.55, 1, .12); } else { const w = Math.sin(t * 7); T.set(.44 + w * .02, 1.395, .14); D.set(.35 + w * .45, 1, .15); }
      }
      if (A.s < 0 && s < .75) {
        T.lerp(V(-.38,1.24,.27),pose.inspect);
        D.lerp(V(-.24,.4,1),pose.inspect);
      }
      if (pose.sit+pose.sleep>.001) {
        const rest=Math.max(pose.sit,pose.sleep);
        T.lerp(V(A.s*.33,1,.10),rest); D.lerp(V(A.s*.09,-.54,.87),rest);
      }
      if (A.s<0 && pose.adjust>.001) {
        // The head leans down to the hand; the fingers rub the helmet just in front of the ear.
        const rub=Math.sin(t*13);
        T.lerp(V(-.41,1.355+rub*.012,.2),pose.adjust); D.lerp(V(-.05+rub*.14,1,-.03),pose.adjust);
      }
      if (pose.show>.001) {
        T.lerp(A.s>0?V(.53,1.18,.26):V(-.31,1.15,.23),pose.show);
        D.lerp(A.s>0?V(.42,.87,.02):V(.86,.48,.21),pose.show);
      }
      A.t.lerp(T, 1 - Math.exp(-7 * dt)); A.d.lerp(D.normalize(), 1 - Math.exp(-9 * dt)).normalize(); reach(A);
    }
    pip.updateMatrixWorld(true); stems.forEach(f => f()); placeLegs();

    /* the tree grows, the stack icons lift off the rack, the miniatures step forward */
    grown.value = .006 + BEATS.slice(0, 8).reduce((g, b) => g + ease((s - b.a + .14) / .39), 0) * .994 / 8;
    if (tree) tree.visible = s < 9.4;
    years.forEach((y, i) => { const on = beat === i ? 1 : 0, up = ease((grown.value * 8 - i - .55) / .4); y.a = damp(y.a, on, 5, dt); y.g.scale.setScalar(Math.max(.001, up * (1 + .32 * y.a))); y.g.visible = !!tree && up > .01; y.at.rotation.y = Math.atan2(camera.position.x - TREE[0], camera.position.z - TREE[1]); y.at.rotation.z = Math.sin(t * 1.2 + i * 1.7) * .05; y.m.emissiveIntensity = .12 + .5 * y.a; });
    tools.forEach((k, i) => { const on = beat === 8 + i ? 1 : 0; k.a = damp(k.a, on, on ? 4 : 5, dt); const a = ease(k.a); k.o.position.set(k.home.x, k.home.y - .1 * a, k.home.z + .24 * a); k.o.scale.setScalar(1 + .09 * a); k.o.rotation.set(-.04 * a, Math.sin(t * 1.3) * .16 * a, 0); k.ms.forEach(m => { m.emissiveIntensity = .1 + .22 * a; }); k.g.scale.setScalar(1 + .1 * a); });
    pods.forEach((p, i) => {
      const selected=detail.index===i;
      const on=detail.open?selected:(pointing?preview:beat)===13+i;
      p.a=damp(p.a,+on,on?4:5,dt);
      const a=ease(p.a)*(1-zoom);
      p.g.visible=Math.abs(p.g.position.z-camera.position.z)<18 && (zoom<.68 || selected);
      const lift=i===0||i>6?0:a; p.tile.position.set(Math.sin(p.yaw)*.12*lift,.78+.083*lift,Math.cos(p.yaw)*.12*lift); // Picell and the last two rooms stay seated on their pedestals
      p.tile.scale.setScalar(.266+.061*a+.064*zoom);
      p.tile.rotation.y=p.yaw+Math.sin(t*.9)*.1*a;
      p.animate(calm?2.95:t);
      p.ring.material.color.setRGB(1.6+a*3.4,.66+a*1.4,.1+a*.25);
    });

    /* daylight to starlight */
    const light = daylight(s,dt,calm);
    const n = skyCol(light, 10), U = sky.uniforms; skyCol(light, 1, U.z.value); skyCol(light, 2, U.m.value); skyCol(light, 3, U.h.value); skyCol(light, 4, U.g.value); skyCol(light, 5, scene.fog.color); skyCol(light, 6, sun.color); U.n.value = n; motes.uniforms.n.value = n;
    const cloud = ease((light-4.6)/2) * (1-ease((light-8)/2.4));
    U.overcast.value = cloud;
    const moon = ease((n-.34)/.52);
    U.orb.value.set(-.06 + moon*(portrait ? .34 : .06),
      .175 + .46*Math.sin(Math.PI*clamp(light/12)) - .105*ease((light-12)/3) + .24*moon, -1).normalize();
    sun.intensity = skyCol(light, 7) * (1-.24*cloud); const sl = skyCol(light, 8), lp = skyCol(light, 9); hemi.intensity = sl * .55; scene.environmentIntensity = sl * .5; sunK.value = Math.max(.12, sun.intensity / 4.4); signal.uniforms.uK.value = .8 + lp * .25;
    lamps.forEach(l => l.intensity = lp * 1.5); face.position.copy(camera.position).lerp(pip.position.clone().setY(2.1), .55); face.position.y = 2.2; face.intensity = 1.6 + lp * .9;
    const cz = THREE.MathUtils.clamp(tgt.z, -28, -1.2), cx = tgt.x * .4; sun.target.position.set(cx, .5, cz + 1); sun.position.set(cx - 9.5, 8.2 - ease((light - 9.6) / 7) * 2.2, cz + 1 + (-5.2 + ease(light / 4) * 8.2 + ease((light - 17.2) / .8)));
    if (!draw) return;
    animateWildlife(t,n,pip,pose.inspect*(1-ease(s/.75)));
    waterPlants();
    detailLevels();
    foliage?.update(camera);
    updateAlps(renderer, camera, dome, sun, light);
    if (calm || drawn++ % Q.shadowEvery === 0) renderer.shadowMap.needsUpdate = true; // after the lake, which draws from another camera
    if (bloom) bloom.strength = .16 + n * .22;
    composer ? composer.render(dt) : renderer.render(scene, camera);
    sound?.frame(light,beat,camera,pip,pod);
    onFrame(s, beat, pods, camera, light);
  }
  let last = performance.now(), run = true, touched = last;
  for (const ev of ['pointermove', 'pointerdown', 'touchmove', 'wheel', 'scroll', 'keydown']) addEventListener(ev, () => { touched = performance.now(); }, { passive: true });
  // Frame pacing. Full rate while something is happening, fewer frames while the visitor reads or has left,
  // and never more than about 60 on fast displays. On slow devices the resolution drops first, then the level.
  const pace = {
    gap: 1000 / 60, slow: 1000 / 60, frames: 0, lifts: 0, before: 0, stuck: 0, capped: false,
    reset() { this.slow = this.gap; this.frames = this.lifts = this.before = this.stuck = 0; this.capped = false; },
    due(now) {
      const idle = (now - touched) / 1000, busy = idle < 4 || now / 1000 < S.wave || Math.abs(goalS() - S.s) > .01 || Math.abs(+detail.open - detail.zoom) > .01;
      const covered = document.querySelector('dialog[open]:not(#project-view)');
      const fps = covered ? 12 : busy ? Q.fps : Math.min(Q.fps, quality.rest(idle)), gap = 1000 / fps;
      if (gap !== this.gap) { this.gap = gap; this.slow = gap; this.frames = 0; }
      this.full = fps === Q.fps;
      return now - last >= (fps >= 60 ? 9.7 : gap - 5);
    },
    measure(elapsed) {
      if (!this.full || elapsed <= 0) return;
      this.frames++; this.slow += (Math.min(elapsed, 100) - this.slow) * .05;
      const late = this.slow > this.gap * 1.22, wait = small && this.slow > this.gap * 2.05 ? 30 : 90;
      if (late && this.frames > wait && !this.capped) {
        // Low Power Mode holds the browser at 30 fps whatever we draw: stop trading sharpness for nothing.
        this.stuck = this.before && this.slow > this.before * .95 && Math.abs(this.slow - 33.4) < 1.6 ? this.stuck + 1 : 0;
        this.before = this.slow; this.frames = 0;
        if (this.stuck > 1) { this.capped = true; dpr = Math.max(dpr, Math.min(top, 1.25)); size(); }
        else if (dpr > .85) { dpr = Math.max(.85, dpr * .82); size(); }
        else quality.slower();
      } else if (this.frames > 240 && this.slow < this.gap * 1.05 && dpr < top && this.lifts < 2) {
        dpr = Math.min(top, dpr * 1.18); this.lifts++; this.frames = 0; size();
      }
    }
  };
  renderer.info.autoReset = false;
  let shown = -1; redraw = () => { shown = -1; }; addEventListener('resize', redraw);
  const loop = now => {
    tick(now);
    if (calm) { // still views: draw once per change, with a short fade
      const g = still(); if (run && g !== shown) { shown = g; for (let i = 0; i < 3; i++) step(10, 0, i === 2); canvas.animate([{ opacity: .35 }, { opacity: 1 }], 260); }
      return requestAnimationFrame(loop);
    }
    if (run) {
      if (!pace.due(now)) return requestAnimationFrame(loop);
      renderer.info.reset();
      const elapsed = now - last;
      last = now;
      pace.measure(elapsed);
      step(clamp(elapsed / 1000, 0, .1), now / 1000);
    }
    requestAnimationFrame(loop);
  };
  new IntersectionObserver(e => { run = e[0].isIntersecting; last = performance.now(); }).observe(canvas);
  { // a stitched leaf on Pip's back, for the far side of the orbit
    pip.updateMatrixWorld(true); const o = pip.localToWorld(V(0, 1.13, -1.2)), d = V(0, 0, 1).transformDirection(pip.matrixWorld), hit = new THREE.Raycaster(o, d).intersectObject(chest, true)[0];
    if (hit) {
      const sh = new THREE.Shape(); sh.moveTo(0, -.5); sh.bezierCurveTo(-.48, -.2, -.42, .28, 0, .55); sh.bezierCurveTo(.42, .28, .48, -.2, 0, -.5);
      const patch = new THREE.Group(), cloth = mesh(new THREE.ExtrudeGeometry(sh, { depth: .05, bevelEnabled: true, bevelSize: .03, bevelThickness: .03, curveSegments: 16 }), std('#f09a2c', .85)), vein = mesh(new THREE.BoxGeometry(.035, .8, .03), std('#fff1d2', .9), [0, -.04, .09]);
      patch.add(cloth, vein); patch.scale.setScalar(.13); patch.position.copy(chest.worldToLocal(hit.point.clone().addScaledVector(d, -.004))); patch.rotation.set(0, Math.PI, -.5); chest.add(patch);
    }
  }
  /* ───────── the rest of the garden arrives in stages, nearest first ───────── */
  const pause = () => new Promise(r => window.requestIdleCallback ? requestIdleCallback(r, { timeout: 300 }) : setTimeout(r, 50));
  const furnishAll = async (from, to) => { for (let i = from; i < to; i++) { await pause(); furnishPod(i); } redraw(); };
  const stages = [
    { at: 3.5, load: async () => { await plantTree(); redraw(); } },
    { at: 12, load: () => furnishAll(0, 5) },
    { at: 16, load: async () => { while (later.length) { await pause(); later.shift()(); } await furnishAll(5, 9); } }
  ].sort((a, b) => Math.abs(a.at - S.s) - Math.abs(b.at - S.s));
  hangIcons();
  settled = true; applyQuality();
  if (S.s > 1) await stages.shift().load(); // the page opened partway through the tour
  await renderer.compileAsync(scene, camera); step(.05, 0); requestAnimationFrame(loop);
  const loaded = (async () => { for (const stage of stages) try { await stage.load(); } catch (e) { console.info('Part of the garden did not load:', e?.message ?? e); } })();
  return { select, loaded, quality, reward:part=>friend.touch(part), hello() { friend.touch('hand'); S.wave = performance.now() / 1000 + 1.6; }, parts: { THREE, renderer, scene, camera, pods, pip, size, canvas, sun, hemi, face, step }, settle(n = 90) { for (let i = 0; i < n; i++) step(.05, 20 + i * .05, i === n - 1); }, info: renderer.info, get dpr() { return dpr; }, get ms() { return pace.slow; }, get fps() { return 1000 / pace.gap; } };
}
