// The terrace telescope: a small night sky seen through a round eyepiece.
// Everything is painted on one canvas, and only while the dialog is open.
import { t } from './i18n.js';

const W = 720, H = 460;                 // half the size of the painted sky; the view shows a radius of 150 at zoom 1
const EDGE = [520, 290], ZOOM = [.8, 6];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, k) => a + (b - a) * k;
const smooth = (a, b, v) => { const k = clamp((v - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };

const DIPPER = [[-95,-28],[-62,-12],[-36,-8],[-8,2],[0,30],[46,32],[52,-4],[-8,2]].map(([x, y]) => [x - 330, y + 20]);
const QUEEN = [[-62,-14],[-30,18],[0,-8],[34,20],[58,-22]].map(([x, y]) => [x - 40, y - 225]);
const SISTERS = [[0,0,3],[-17,-4,2.3],[13,-13,2.2],[15,6,2.1],[-9,11,2],[25,-3,2.4],[-26,3,2.4],[4,-20,1.3],[-4,19,1.2]].map(([x, y, r]) => [x + 270, y - 190, r]);
const SIGHTS = [
  { name: 'The Moon', fact: 'Galileo sketched its mountains and craters in 1609, using a telescope he built himself.', x: 60, y: 20, z: 1.9, r: 62 },
  { name: 'Jupiter', fact: 'The four small dots are its largest moons. They change places from night to night.', x: -130, y: 190, z: 3.4, r: 20 },
  { name: 'Saturn', fact: 'The rings are mostly pieces of water ice, from tiny grains to chunks as big as a house.', x: 280, y: 120, z: 3.4, r: 17 },
  { name: 'The Pleiades', fact: 'Most people count six stars with the naked eye. The cluster holds more than a thousand.', x: 270, y: -190, z: 3, r: 30 },
  { name: 'Orion Nebula', fact: 'New stars are forming inside this cloud, about 1,300 light-years away.', x: 455, y: -40, z: 2, r: 50 },
  { name: 'Andromeda Galaxy', fact: 'The light you see tonight set out about 2.5 million years ago.', x: 110, y: -235, z: 2, r: 50 },
  { name: 'The Big Dipper', fact: 'Follow the two stars at the end of the bowl upwards to find Polaris, the North Star.', x: -335, y: 22, z: 1.15, r: 70 },
  { name: 'Cassiopeia', fact: 'Five bright stars draw a W, across the pole from the Big Dipper.', x: -40, y: -225, z: 1.7, r: 50 }
];
// Nine stars, one per project: a helmet with two leaves on top.
const PIP = [[-82,-42],[0,-58],[82,-42],[92,27],[55,66],[-55,66],[-92,27],[-24,-104],[27,-110]];
const PIP_LINES = [[0,1,2,3,4,5,6,0],[7,1,8]];

// ---- painting helpers ----
function randomizer(seed) { return () => (seed = seed * 16807 % 2147483647) / 2147483647; }
const lattice = (() => { const next = randomizer(4177); return Float32Array.from({ length: 65536 }, next); })();
function noise(x, y) {
  const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b);
  const at = (p, q) => lattice[(p & 255) + ((q & 255) << 8)];
  return mix(mix(at(i, j), at(i + 1, j), u), mix(at(i, j + 1), at(i + 1, j + 1), u), v);
}
const cloud = (x, y, n = 4) => { let sum = 0, size = .5; for (let i = 0; i < n; i++) { sum += noise(x, y) * size; x = x * 2.03 + 17; y = y * 2.03 + 9; size /= 2; } return sum; };
function sheet(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function pixels(w, h, color) {
  const c = sheet(w, h), g = c.getContext('2d'), image = g.createImageData(w, h), out = [0, 0, 0, 0];
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) {
    color(x, y, out);
    for (let k = 0; k < 3; k++) image.data[i + k] = out[k];
    image.data[i + 3] = out[3] * 255;
  }
  g.putImageData(image, 0, 0);
  return c;
}
function glow(rgb) {
  const c = sheet(64, 64), g = c.getContext('2d'), fill = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  for (const [at, a] of [[0, 1], [.09, .95], [.2, .34], [.45, .09], [1, 0]]) fill.addColorStop(at, `rgba(${rgb},${a})`);
  g.fillStyle = fill; g.fillRect(0, 0, 64, 64);
  return c;
}

const SEAS = [[-.27, -.42, .3], [.12, -.36, .19], [.3, -.12, .2], [.52, .06, .15], [.6, -.33, .11], [-.58, .02, .3], [-.18, .32, .22], [-.44, .42, .14]]; // roughly where the Moon's dark plains are
const paint = {
  // Dark sky with a band of the Milky Way running through it.
  sky: () => pixels(W, H, (x, y, o) => {
    const u = x / W * 2 - 1, v = y / H * 2 - 1, off = v + u * .75 + (cloud(x / 90, y / 90) - .5) * .5;
    const band = Math.exp(-off * off * 7), dust = smooth(.42, .7, cloud(x / 46 + 40, y / 46, 5)) * band, light = band * cloud(x / 30, y / 30 + 60, 5);
    o[0] = 7 + 58 * light - 14 * dust + 4 * v; o[1] = 14 + 56 * light - 17 * dust + 8 * v; o[2] = 33 + 78 * light - 22 * dust + 16 * v; o[3] = 1;
  }),
  moon: () => {
    const N = 600, R = N / 2 - 2, high = new Float32Array(N * N), next = randomizer(9241);
    for (let i = 0; i < 1500; i++) {
      const r = R * (.006 + next() ** 14 * .1), a = next() * 6.283, d = Math.sqrt(next()) * .95 * R, cx = N / 2 + Math.cos(a) * d, cy = N / 2 + Math.sin(a) * d;
      const flat = Math.max(.35, Math.sqrt(1 - (d / R) ** 2)), ca = Math.cos(a), sa = Math.sin(a), reach = r * 1.6; // craters look narrower towards the edge
      for (let y = Math.max(0, cy - reach | 0); y < Math.min(N, cy + reach); y++) for (let x = Math.max(0, cx - reach | 0); x < Math.min(N, cx + reach); x++) {
        const dx = x - cx, dy = y - cy, q = Math.hypot((dx * ca + dy * sa) / flat, dy * ca - dx * sa) / r;
        if (q < 1.6) high[y * N + x] += r * ((q < 1 ? (q * q - 1) * .13 : 0) + .075 * Math.exp(-(((q - 1) / .2) ** 2)));
      }
    }
    return pixels(N, N, (x, y, o) => {
      const u = (x - N / 2) / R, v = (y - N / 2) / R, d = u * u + v * v;
      o[3] = clamp((1 - Math.sqrt(d)) * R, 0, 1);
      if (d >= 1) return;
      const i = y * N + x, w = Math.sqrt(1 - d), rough = cloud(x / 9, y / 9, 3) * .5;
      const nx = u - ((high[i + 1] ?? 0) - (high[i - 1] ?? 0)) * .62 + (rough - .22) * .16, ny = v - ((high[i + N] ?? 0) - (high[i - N] ?? 0)) * .62;
      const lit = clamp((-.5 * nx - .2 * ny + .84 * w) / Math.hypot(nx, ny, w), 0, 1) ** .7;
      const coast = (cloud(u * 4 + 7, v * 4 + 3, 5) - .47) * 1.5, sea = SEAS.reduce((s, [a, b, q]) => Math.max(s, smooth(1.12, .72, Math.hypot(u - a, v - b) / q + coast)), 0) * (.3 + .12 * rough), tone = (1 - sea) * (.86 + rough * .3) * lit;
      o[0] = 7 + 246 * tone; o[1] = 12 + 233 * tone; o[2] = 24 + 203 * tone;
    });
  },
  jupiter: () => {
    const N = 320, R = N / 2 - 2;
    return pixels(N, N, (x, y, o) => {
      const u = (x - N / 2) / R, v = (y - N / 2) / R / .94, d = u * u + v * v;
      o[3] = clamp((1 - Math.sqrt(d)) * R, 0, 1);
      if (d >= 1) return;
      const w = Math.sqrt(1 - d), wave = cloud(u * 5 / (w + .5) + 3, v * 15, 5) - .47;
      const belt = smooth(.1, .75, .5 + .5 * Math.sin(v * 15 + 1.1 + wave * 3.6)) * (1 - Math.abs(v) * .55), spot = smooth(1.15, .7, Math.hypot((u - .3) / .2, (v - .36) / .105)), shade = .28 + .8 * w ** .6;
      o[0] = mix(mix(246, 186, belt), 205, spot) * shade; o[1] = mix(mix(228, 132, belt), 98, spot) * shade; o[2] = mix(mix(198, 91, belt), 66, spot) * shade;
    });
  },
  saturn: () => {
    const c = sheet(900, 460), g = c.getContext('2d'), R = 150;
    g.translate(450, 230); g.rotate(-.24);
    const rings = (from, to) => {
      for (let q = 1.24; q < 2.3; q += .008) {
        const gap = q > 1.95 && q < 2.02, a = gap ? .04 : q < 1.5 ? .16 + (q - 1.24) * 1.2 : q < 1.95 ? .72 + .2 * noise(q * 60, 2) : .5 + .14 * noise(q * 50, 5);
        g.strokeStyle = `rgba(${q < 1.5 ? '176,150,118' : '236,210,168'},${a})`; g.lineWidth = R * .0095;
        g.beginPath(); g.ellipse(0, 0, R * q * .8, R * q * .235, 0, from, to); g.stroke();
      }
    };
    rings(Math.PI, 2 * Math.PI);
    g.save(); g.scale(.8, .75);
    const bands = g.createLinearGradient(0, -R, 0, R);
    ['#a98a5f', '#d9b988', '#f3dcae', '#dcb883', '#f6e2b8', '#e3c18c', '#c49d68', '#93734c'].forEach((shade, i, all) => bands.addColorStop(i / (all.length - 1), shade));
    g.beginPath(); g.arc(0, 0, R, 0, 7); g.fillStyle = bands; g.fill();
    const side = g.createRadialGradient(-R * .35, -R * .25, R * .2, 0, 0, R);
    side.addColorStop(0, '#fff3'); side.addColorStop(.55, '#0000'); side.addColorStop(1, '#0b0713c4');
    g.fillStyle = side; g.fill(); g.restore();
    rings(0, Math.PI);
    return c;
  },
  nebula: () => {
    const N = 420;
    return pixels(N, N, (x, y, o) => {
      const u = x / N * 2 - 1, v = y / N * 2 - 1, wx = cloud(u * 2 + 5, v * 2 + 1) - .5, wy = cloud(u * 2 + 11, v * 2 + 8) - .5;
      const d = Math.hypot(u + wx * .7, v * 1.15 + wy * .7), gas = cloud(u * 3.2 + wx * 5 + 3, v * 3.2 + wy * 5, 5), core = Math.exp(-d * d * 16), body = smooth(.95, .08, d) * smooth(.24, .72, gas);
      const k = smooth(.15, .7, d + wx);
      o[0] = mix(255, 118, k); o[1] = mix(150, 116, k) + 70 * core; o[2] = mix(176, 226, k);
      o[3] = clamp(body * 1.05 + core * .7, 0, 1) * smooth(1, .72, Math.hypot(u, v));
    });
  },
  galaxy: () => {
    const N = 460;
    return pixels(N, N, (x, y, o) => {
      const u = x / N * 2 - 1, v = y / N * 2 - 1, a = u * .87 - v * .5, b = (u * .5 + v * .87) * 3.5, d = Math.hypot(a, b), core = Math.exp(-d * 8.5);
      const arm = .5 + .5 * Math.sin(Math.atan2(b, a) * 2 + Math.log(d + .05) * 7.5 + cloud(a * 5, b * 5) * 2.4), dust = cloud(a * 9 + 2, b * 9 + 4);
      o[0] = mix(172, 255, clamp(core * 2.2, 0, 1)); o[1] = mix(188, 232, core); o[2] = mix(242, 192, clamp(core * 2.2, 0, 1));
      o[3] = clamp(core * 1.15 + Math.exp(-d * 2.9) * (.22 + .62 * arm) * (.5 + dust), 0, 1) * smooth(1, .75, Math.hypot(u, v));
    });
  }
};

export function telescopeView(dialog, projects) {
  const $ = s => dialog.querySelector(s), lens = $('.eyepiece'), canvas = $('canvas'), g = canvas.getContext('2d'), list = $('ul'), calm = matchMedia('(prefers-reduced-motion: reduce)');
  const cam = { x: 0, y: 0, z: 1 }, speed = { x: 0, y: 0 }, touches = new Map(), made = {};
  let goal = null, secret = false, sights = SIGHTS, held = -2, running = 0, last = 0, drawn = 0, blur = 0, size = 0, scale = 1, moved = false, meteor = null, meteorAt = 0;
  const next = randomizer(823), tints = ['255,255,255', '190,212,255', '255,226,186', '255,196,160'].map(glow), amber = glow('255,205,110'), blue = glow('130,175,255');
  const curtain = sheet(1, 256);
  { const c = curtain.getContext('2d'), f = c.createLinearGradient(0, 0, 0, 256); for (const [at, color] of [[0, '#6a3fd000'], [.35, '#6a49c870'], [.68, '#27b98fc0'], [.9, '#5dffb4'], [1, '#5dffb400']]) f.addColorStop(at, color); c.fillStyle = f; c.fillRect(0, 0, 1, 256); }
  const stars = Array.from({ length: 3400 }, () => ({ x: (next() * 2 - 1) * W, y: (next() * 2 - 1) * H, r: .35 + next() ** 9 * 1.9, tint: Math.min(3, next() * 5 | 0), beat: next() * 6.283 }));

  // One picture per frame at most, so that opening the telescope never freezes the page.
  let budget = 0;
  const picture = name => made[name] ?? (budget-- > 0 ? made[name] = paint[name]() : null);
  const X = x => (x - cam.x) * scale + size / 2, Y = y => (y - cam.y) * scale + size / 2;
  const seen = (x, y, r) => Math.hypot(x - cam.x, y - cam.y) < 155 / cam.z + r;
  const stamp = (image, x, y, w, h = w) => image && g.drawImage(image, X(x) - w * scale / 2, Y(y) - h * scale / 2, w * scale, h * scale);
  // Stars stay points of light when you zoom in, so they grow slower than the sky does.
  const star = (image, x, y, r) => { const s = r * 11 * scale / Math.sqrt(cam.z); g.drawImage(image, X(x) - s / 2, Y(y) - s / 2, s, s); };
  function lines(points, shown) {
    g.strokeStyle = `rgba(255,218,149,${shown})`; g.lineWidth = size / 560;
    g.beginPath(); points.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](X(x), Y(y))); g.stroke();
  }

  function draw(now) {
    const time = calm.matches ? 0 : now / 1000;
    budget = 1; scale = size / 300 * cam.z;
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
    g.fillStyle = '#081024'; g.fillRect(0, 0, size, size);
    stamp(picture('sky'), 0, 0, W * 2, H * 2);
    g.globalCompositeOperation = 'lighter';
    if (secret) for (let i = 0; i < 2; i++) { // aurora: two folded curtains of light, hanging from a wavy hem
      const n = 110, wide = size / n;
      for (let k = 0; k < n; k++) {
        const u = k / n * 5 + cam.x / 70 * (1 + i * .3) + i * 3.7, fold = Math.sin(u * 1.3 + time * .16) + .45 * Math.sin(u * 3.1 - time * .23);
        const hem = size * (.6 + i * .17 + fold * .07 - cam.y / 900), tall = size * (.34 + .16 * noise(u * 2.2 + 30, time * .12 + i * 9));
        g.globalAlpha = (.1 + .5 * noise(u * 6 + 50, time * .3 + i * 5) ** 1.6) * (i ? .6 : 1);
        g.drawImage(curtain, k * wide, hem - tall, wide + 1, tall);
      }
      g.globalAlpha = 1;
    }
    for (const s of stars) if (seen(s.x, s.y, 3)) { g.globalAlpha = .62 + .3 * Math.sin(time * 2.1 + s.beat); star(tints[s.tint], s.x, s.y, s.r); }
    g.globalAlpha = 1;
    if (secret) {
      for (const path of PIP_LINES) lines(path.map(i => PIP[i]), .55);
      g.strokeStyle = '#ffe9a8'; g.lineCap = 'round'; g.shadowColor = '#ffc940'; g.shadowBlur = 5 * scale; g.lineWidth = 9 * scale;
      const blink = calm.matches || now % 5200 > 170 ? 10 : 1;
      for (const x of [-34, 34]) { g.beginPath(); g.moveTo(X(x), Y(2 - blink)); g.lineTo(X(x), Y(2 + blink)); g.stroke(); }
      g.lineWidth = 4 * scale; g.beginPath(); g.moveTo(X(-11), Y(28)); g.quadraticCurveTo(X(0), Y(38), X(11), Y(28)); g.stroke(); g.shadowBlur = 0;
      PIP.forEach(([x, y], i) => star(amber, x, y, i === held ? 5.2 : 3.6 + .3 * Math.sin(time * 2 + i)));
    } else {
      if (seen(455, -40, 90)) { stamp(picture('nebula'), 455, -40, 170); for (const [x, y] of [[-3, 0], [2, -3], [4, 2], [-1, 4]]) star(tints[1], 455 + x, y - 40, 1.5); }
      if (seen(110, -235, 90)) stamp(picture('galaxy'), 110, -235, 175);
      if (seen(-335, 22, 110)) { lines(DIPPER, .5); for (const [x, y] of DIPPER.slice(0, 7)) star(tints[1], x, y, 2.7); }
      if (seen(-248, -164, 10)) star(tints[2], -248, -164, 2.9);
      if (seen(-40, -225, 70)) { lines(QUEEN, .5); for (const [x, y] of QUEEN) star(tints[2], x, y, 2.6); }
      if (seen(270, -190, 50)) for (const [x, y, r] of SISTERS) { g.globalAlpha = .5; stamp(blue, x, y, r * 15); g.globalAlpha = 1; star(tints[1], x, y, r); }
      g.globalCompositeOperation = 'source-over';
      if (seen(60, 20, 130)) {
        const halo = g.createRadialGradient(X(60), Y(20), 58 * scale, X(60), Y(20), 125 * scale);
        halo.addColorStop(0, '#dfe6ff38'); halo.addColorStop(1, '#dfe6ff00');
        g.fillStyle = halo; g.beginPath(); g.arc(X(60), Y(20), 125 * scale, 0, 7); g.fill();
        stamp(picture('moon'), 60, 20, 124);
      }
      if (seen(-130, 190, 60)) { stamp(picture('jupiter'), -130, 190, 34); [[-41, 2.5], [-27, -1.5], [29, 1.5], [45, -2]].forEach(([x, y]) => star(tints[2], x - 130, y + 190, 1.25)); }
      if (seen(280, 120, 50)) stamp(picture('saturn'), 280, 120, 86, 44);
    }
    if (!calm.matches) shootingStar(now);
    // Paint what is still missing while nothing else happens.
    for (const name in paint) if (!secret && !made[name] && budget > 0) picture(name);
  }
  function shootingStar(now) {
    if (!meteorAt) meteorAt = now + 3500;
    if (now > meteorAt) { meteor = { x: .15 + Math.random() * .5, y: .12 + Math.random() * .35, from: now }; meteorAt = now + 9000 + Math.random() * 7000; }
    const k = meteor ? (now - meteor.from) / 850 : 2;
    if (k > 1) return;
    const x = (meteor.x + k * .34) * size, y = (meteor.y + k * .15) * size, fade = g.createLinearGradient(x, y, x - size * .16, y - size * .07);
    fade.addColorStop(0, `rgba(255,250,230,${Math.sin(k * Math.PI)})`); fade.addColorStop(1, '#fff0');
    g.globalCompositeOperation = 'lighter'; g.strokeStyle = fade; g.lineWidth = size / 300; g.beginPath(); g.moveTo(x, y); g.lineTo(x - size * .16, y - size * .07); g.stroke();
  }

  // ---- what the telescope is pointing at ----
  function caption(i) {
    if (i === held) return;
    held = i;
    const s = sights[i];
    $('h2').textContent = s ? t(s.name) : secret ? t('Pip among the stars') : t('Open sky');
    $('.fact').textContent = s ? s.fact : secret ? t('Nine stars, one for each project you explored.') : t('Keep dragging, or pick a sight from the list.');
    lens.classList.toggle('locked', !!s);
    [...list.children].forEach((item, k) => item.firstChild.setAttribute('aria-pressed', k === i));
    if (s && list.scrollWidth > list.clientWidth) { const b = list.children[i]; list.scrollTo({ left: b.offsetLeft - (list.clientWidth - b.offsetWidth) / 2, behavior: calm.matches ? 'auto' : 'smooth' }); }
  }
  function nearest() {
    let best = -1, near = 1;
    sights.forEach((s, i) => { const d = Math.hypot(s.x - cam.x, s.y - cam.y) / Math.max(s.r * .8, 32 / cam.z); if (d < near) { near = d; best = i; } });
    return best;
  }
  function go(place) {
    speed.x = speed.y = 0;
    const to = { x: place.x, y: place.y, z: place.z };
    if (calm.matches) { Object.assign(cam, to); goal = null; caption(nearest()); wake(); return; }
    goal = { from: { ...cam }, to, at: performance.now(), time: 900 + Math.min(900, Math.hypot(to.x - cam.x, to.y - cam.y) * 1.6) };
    wake();
  }
  function zoom(by) { go({ x: goal?.to.x ?? cam.x, y: goal?.to.y ?? cam.y, z: clamp((goal?.to.z ?? cam.z) * by, ...ZOOM) }); if (goal) goal.time = 350; }
  function nudge(dx, dy) { goal = null; cam.x += dx; cam.y += dy; wake(); }

  function frame(now) {
    if (!dialog.open || !size) { running = 0; return; } // the observer below wakes it once the canvas has a size
    running = requestAnimationFrame(frame);
    const step = Math.min(50, now - last); last = now;
    const active = goal || touches.size || Math.hypot(speed.x, speed.y) > .002 || blur > .05;
    if (!active && now - drawn < (calm.matches ? 400 : 45)) return; // a resting sky only twinkles
    drawn = now;
    let want = 0;
    if (goal) {
      const k = clamp((now - goal.at) / goal.time, 0, 1), e = k < .5 ? 4 * k ** 3 : 1 - (2 - 2 * k) ** 3 / 2, far = Math.hypot(goal.to.x - goal.from.x, goal.to.y - goal.from.y);
      cam.x = mix(goal.from.x, goal.to.x, e); cam.y = mix(goal.from.y, goal.to.y, e);
      // Pull back on the way, as if looking through the finder first.
      cam.z = goal.from.z * (goal.to.z / goal.from.z) ** e * (1 - Math.min(.45, far / 900) * Math.sin(Math.PI * e));
      want = Math.min(7, far / 45) * Math.sin(Math.PI * Math.min(1, k * 1.02));
      if (k === 1) goal = null;
    } else if (!touches.size) {
      cam.x += speed.x * step; cam.y += speed.y * step;
      const slow = Math.exp(-step / 260); speed.x *= slow; speed.y *= slow;
    }
    cam.x = clamp(cam.x, -EDGE[0], EDGE[0]); cam.y = clamp(cam.y, -EDGE[1], EDGE[1]); cam.z = clamp(cam.z, ZOOM[0] * .6, ZOOM[1]);
    blur = goal ? want : blur * .8;
    canvas.style.filter = blur > .1 ? `blur(${blur.toFixed(1)}px)` : '';
    lens.style.setProperty('--turn', (cam.x * .35).toFixed(2) + 'deg');
    $('output').textContent = Math.round(cam.z * 25) + '×';
    if (!goal) caption(nearest());
    draw(now);
  }
  function wake() { if (dialog.open && !running) { last = performance.now(); running = requestAnimationFrame(frame); } }
  new ResizeObserver(() => { const s = Math.round(canvas.clientWidth * Math.min(devicePixelRatio, 2)); if (s && s !== size) { canvas.width = canvas.height = size = s; drawn = 0; wake(); } }).observe(canvas);

  // ---- hands ----
  const unit = () => 300 / canvas.clientWidth / cam.z;
  canvas.onpointerdown = e => { canvas.setPointerCapture(e.pointerId); touches.set(e.pointerId, { x: e.clientX, y: e.clientY, at: e.timeStamp }); goal = null; speed.x = speed.y = 0; moved = touches.size > 1; wake(); };
  canvas.onpointermove = e => {
    const was = touches.get(e.pointerId);
    if (!was) return;
    const dx = (was.x - e.clientX) * unit() / touches.size, dy = (was.y - e.clientY) * unit() / touches.size, dt = Math.max(8, e.timeStamp - was.at);
    if (touches.size === 2) {
      const other = [...touches].find(([id]) => id !== e.pointerId)[1], before = Math.hypot(was.x - other.x, was.y - other.y);
      if (before > 10) cam.z = clamp(cam.z * Math.hypot(e.clientX - other.x, e.clientY - other.y) / before, ...ZOOM);
    } else { speed.x = mix(speed.x, dx / dt, .5); speed.y = mix(speed.y, dy / dt, .5); }
    if (Math.hypot(dx, dy) / unit() > 2) moved = true;
    cam.x += dx; cam.y += dy;
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY, at: e.timeStamp });
  };
  canvas.onpointerup = e => {
    if (e.timeStamp - (touches.get(e.pointerId)?.at ?? 0) > 80 || moved && touches.size > 1 || calm.matches) speed.x = speed.y = 0;
    if (moved) return;
    // A tap centres whatever is under the finger.
    const box = canvas.getBoundingClientRect(), x = cam.x + (e.clientX - box.left - box.width / 2) * unit(), y = cam.y + (e.clientY - box.top - box.height / 2) * unit();
    const hit = sights.find(s => Math.hypot(s.x - x, s.y - y) < Math.max(s.r, 16 / cam.z));
    go(hit ?? { x, y, z: cam.z });
  };
  canvas.onlostpointercapture = e => touches.delete(e.pointerId);
  canvas.addEventListener('wheel', e => { e.preventDefault(); goal = null; cam.z = clamp(cam.z * Math.exp(-e.deltaY * (e.ctrlKey ? .01 : .0018)), ...ZOOM); wake(); }, { passive: false });
  dialog.querySelectorAll('[data-zoom]').forEach(b => b.onclick = () => zoom(+b.dataset.zoom));
  dialog.addEventListener('keydown', e => {
    const by = 22 / cam.z, move = { ArrowLeft: [-by, 0], ArrowRight: [by, 0], ArrowUp: [0, -by], ArrowDown: [0, by] }[e.key];
    if (move) nudge(...move); else if (e.key === '+' || e.key === '=') zoom(1.4); else if (e.key === '-') zoom(1 / 1.4); else return;
    e.preventDefault();
  });

  return night => {
    secret = night;
    sights = night ? projects.map((name, i) => ({ name, fact: t('Star {n} of nine in Pip’s constellation.', { n: i + 1 }), x: PIP[i][0], y: PIP[i][1], z: 2.4, r: 14 })) : SIGHTS.map(s => ({ ...s, fact: t(s.fact) }));
    dialog.classList.toggle('secret', night);
    canvas.setAttribute('aria-label', night ? t('A constellation shaped like Pip') : t('The night sky through the telescope'));
    list.replaceChildren(...sights.map(s => { const item = document.createElement('li'), b = document.createElement('button'); b.type = 'button'; b.textContent = t(s.name); b.onclick = () => go(s); item.append(b); return item; }));
    list.scrollLeft = 0; touches.clear(); held = -2; meteorAt = 0;
    const start = night ? { x: 0, y: -14, z: 1.05 } : sights[0];
    Object.assign(cam, night ? { x: 0, y: 160, z: .8 } : { x: -120, y: -70, z: .8 });
    if (night) caption(-1); else caption(0);
    go(start);
  };
}
