import { t } from './i18n.js';
// All audio is local. Nothing is fetched or decoded until a user gesture.
export function gardenSound() {
  const buttons = [...document.querySelectorAll('[data-sound]')];
  const sliders = [...document.querySelectorAll('[data-mix]')];
  const status = document.querySelector('#sound-status');
  const key = 'signal-garden.audio.v1';
  const defaults = { enabled:false, music:38, nature:62, effects:52 };
  let settings = { ...defaults };
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (saved?.enabled === true) settings.enabled = true;
    for (const {dataset:{mix}} of sliders) {
      if (Number.isFinite(saved?.[mix])) settings[mix] = Math.max(0,Math.min(100,saved[mix]));
    }
  } catch {} // Storage may be disabled.
  const Context = window.AudioContext || window.webkitAudioContext;
  if (!Context) return;
  document.documentElement.classList.add('has-audio');
  const buffers = new Map(), pending = new Set(), channels = {}, layers = {};
  const files = ['garden','canopy','lake','crickets','pip','step','servo','leaves'];
  let context, master, tone, enabled = false, timer, sceneTime = 0, lastBeat = -1;
  let lastStep = -1, lastCue = -1, camera, pip;
  const save = () => { try { localStorage.setItem(key,JSON.stringify(settings)); } catch {} };
  const fade = (param,value,seconds=.05) => param.setTargetAtTime(value,context.currentTime,seconds);
  function gain(output,value) {
    const node = context.createGain();
    node.gain.value = value;
    node.connect(output);
    return node;
  }
  function init() {
    context = new Context({latencyHint:'interactive'});
    master = gain(context.destination,0);
    for (const {dataset:{mix}} of sliders) channels[mix] = gain(master,settings[mix]/100);
    tone = context.createBiquadFilter();
    tone.type = 'lowpass';
    tone.connect(channels.music);
    layers.canopy = gain(tone,0);
    layers.garden = gain(channels.nature,0);
    layers.lake = gain(channels.nature,0);
    layers.crickets = gain(channels.nature,0);
    blend();
  }
  function blend() {
    const dusk = Math.max(0,Math.min(1,(sceneTime-12)/6));
    fade(layers.garden.gain,.68*Math.cos(dusk*Math.PI/2),.65);
    fade(layers.lake.gain,1.12*Math.sin(dusk*Math.PI/2),.65);
    fade(layers.crickets.gain,.22*dusk*dusk,.95);
    fade(layers.canopy.gain,.78-.18*dusk,.8);
    fade(tone.frequency,9500-7750*dusk,.8);
  }
  async function load(name) {
    if (pending.has(name) || buffers.has(name)) return;
    pending.add(name);
    try {
      const res = await fetch('assets/audio/'+name+'.mp3');
      if (!res.ok) throw Error(name);
      const buffer = await context.decodeAudioData(await res.arrayBuffer());
      buffers.set(name,buffer);
      if (layers[name]) {
        const loop = context.createBufferSource();
        loop.buffer = buffer;
        loop.loop = true;
        const entrance = gain(layers[name],0);
        loop.connect(entrance);
        loop.start();
        fade(entrance.gain,1,.45);
      }
    } catch {
      status.textContent = t('Some sounds could not load. Toggle audio to retry.');
    } finally { pending.delete(name); }
  }
  function display() {
    for (const button of buttons) button.setAttribute('aria-pressed',String(enabled));
  }
  function resume() {
    if (!enabled || document.hidden) return;
    clearTimeout(timer);
    context.resume().catch(()=>{
      enabled = false;
      display();
      status.textContent = t('Sound unavailable. Tap to try again.');
    });
    fade(master.gain,.8,.08);
  }
  function toggle(value) {
    if (value && !context) {
      try { init(); } catch {
        status.textContent = t('This browser could not start audio.');
        return;
      }
    }
    settings.enabled = enabled = value;
    save();
    display();
    status.textContent = '';
    if (enabled) {
      resume();
      files.forEach(load);
    } else {
      fade(master.gain,0,.018);
      timer = setTimeout(()=>context.suspend(),120);
    }
  }
  buttons.forEach(button=>button.addEventListener('click',()=>toggle(!enabled)));
  sliders.forEach(input=>{
    const name = input.dataset.mix;
    input.value = settings[name];
    input.addEventListener('input',()=>{
      settings[name] = Number(input.value);
      if (context) fade(channels[name].gain,settings[name]/100);
      save();
    });
  });
  // A saved opt-in still needs a fresh gesture after a page reload.
  function unlock(event) {
    if (event.target.closest?.('[data-sound]') || !settings.enabled || document.hidden) return;
    if (!enabled) toggle(true);
    else if (context.state !== 'running') resume();
  }
  addEventListener('pointerup',unlock);
  addEventListener('keydown',unlock);
  document.addEventListener('visibilitychange',()=>{
    if (!enabled) return;
    if (document.hidden) context.suspend();
    else resume();
  });

  // Positions in camera space keep the listener at the Web Audio origin.
  function play(name,position,volume,speed=1,delay=0) {
    if (!enabled || document.hidden || context.state!=='running' || !buffers.has(name)) return;
    const source = context.createBufferSource();
    source.buffer = buffers.get(name);
    source.playbackRate.value = speed;
    const pan = context.createPanner();
    pan.panningModel = 'equalpower';
    pan.refDistance = 3;
    pan.rolloffFactor = .55;
    if (position && camera) {
      const point = position.clone().applyMatrix4(camera.matrixWorldInverse);
      pan.positionX.value = point.x;
      pan.positionY.value = point.y;
      pan.positionZ.value = point.z;
    }
    const level = gain(channels.effects,volume);
    source.connect(pan).connect(level);
    source.onended = () => { source.disconnect(); pan.disconnect(); level.disconnect(); };
    source.start(context.currentTime+delay);
  }
  function frame(s,beat,view,robot,focus) {
    camera = view;
    pip = robot;
    const light = Math.max(12,Math.min(18,s));
    if (Math.abs(light-sceneTime)>.025) {
      sceneTime = light;
      if (context) blend();
    }
    if (beat < 0 || beat === lastBeat) return;
    lastBeat = beat;
    if (!enabled || context.currentTime-lastCue<.32) return;
    lastCue = context.currentTime;
    if (beat<6) play('leaves',focus,.5,.85+.04*beat);
    else if (beat<11) play('step',focus,.52,1.45+.1*(beat-6));
    else play('step',focus,.35,1.15);
  }
  function foot(position,side) {
    if (!enabled || context.currentTime-lastStep<.14) return;
    lastStep = context.currentTime;
    play('step',position,.42,1+.065*side);
  }
  function greet(part) {
    play('servo',pip?.position,.28,1.24);
    play('pip',pip?.position,.34,part === 'head' ? 1.16 : part === 'sprout' ? .86 : 1,.14);
  }
  function project(i,position) {
    const speed = [.9,1.06,1.3,.8,1.14,.67,.75,1.22,.94][i];
    play('step',position,.48,speed);
    play(i<5?'pip':'leaves',position,.22,speed,.08);
  }
  return {frame,foot,greet,project};
}
