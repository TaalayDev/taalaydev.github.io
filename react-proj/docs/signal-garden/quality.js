import { t } from './i18n.js';

const KEY = 'signal-garden.quality.v1', ORDER = ['low', 'medium', 'high'];
const NAMES = { low: 'Low', medium: 'Medium', high: 'High' };
// near: metres of full-detail planting ahead of the camera. pip: how far Pip keeps his full-detail parts.
const LEVELS = {
  low:    { dpr: 1,    phone: 1.1, shadow: 768,  shadowEvery: 3, bloom: false, density: .45, lake: 256, near: 2, pip: 3,  fps: 30 },
  medium: { dpr: 1.25, phone: 1.6, shadow: 1024, shadowEvery: 2, bloom: true,  density: .75, lake: 512, near: 4, pip: 7,  fps: 60 },
  high:   { dpr: 1.5,  phone: 2,   shadow: 2048, shadowEvery: 1, bloom: true,  density: 1,   lake: 768, near: 8, pip: 10, fps: 60 }
};

export function qualityControls(small, changed) {
  const inputs = [...document.querySelectorAll('[data-quality]')], status = document.querySelector('#quality-status');
  const weak = navigator.deviceMemory <= 4 || navigator.hardwareConcurrency <= 4;
  let choice = 'auto', auto = small || weak ? 'medium' : 'high', battery = null;
  try { const saved = localStorage.getItem(KEY); if (ORDER.includes(saved)) choice = saved; } catch {}
  const unplugged = () => !!battery && !battery.charging;
  const saving = () => choice === 'auto' && unplugged() && battery.level <= .25;
  const level = () => choice !== 'auto' ? choice : saving() ? 'low' : auto;

  function show() {
    for (const input of inputs) input.value = choice;
    if (status) status.textContent = saving() ? t('Battery is low, so quality is set to Low')
      : choice === 'auto' ? t('Now: {level}', { level: t(NAMES[level()]) }) : '';
  }
  function update(before) { show(); if (level() !== before) changed(); }
  for (const input of inputs) input.onchange = () => {
    const before = level();
    choice = input.value;
    try { localStorage.setItem(KEY, choice); } catch {}
    update(before);
  };
  // Chromium reports the battery. Elsewhere the frame limits below still apply.
  navigator.getBattery?.().then(b => {
    const before = level();
    battery = b;
    let last = level();
    const check = () => { const was = last; last = level(); update(was); };
    b.addEventListener('levelchange', check);
    b.addEventListener('chargingchange', check);
    update(before);
  }).catch(() => {});
  show();
  return {
    get level() { return level(); },
    now() { const q = LEVELS[level()]; return small ? { ...q, dpr: q.phone, bloom: false, density: Math.min(1, q.density + .25), lake: q.lake / 2, shadow: Math.min(1024, q.shadow) } : q; },
    // Auto only: the device cannot hold the frame rate even at the lowest resolution.
    slower() {
      const i = ORDER.indexOf(auto);
      if (choice !== 'auto' || i < 1) return false;
      const before = level();
      auto = ORDER[i - 1];
      update(before);
      return true;
    },
    // How often to draw when nobody is touching the page.
    rest: idle => idle > 60 ? 15 : unplugged() || level() === 'low' ? 20 : 30
  };
}
