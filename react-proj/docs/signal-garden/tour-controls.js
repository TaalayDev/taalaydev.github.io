import { t } from './i18n.js';
// These diagrams illustrate the selected stack without loading another runtime.
const examples = [
  ['Compose a screen', 'Three controls slide into a phone layout.',
    '<rect x="28" y="2" width="28" height="48" rx="5"/><g class="arrive"><path d="M34 13h16M34 20h10"/><rect class="fill" x="34" y="29" width="16" height="8" rx="4"/></g>'],
  ['Adapt one layout', 'The same controls fit a phone and a wider display.',
    '<rect x="3" y="10" width="20" height="34" rx="4"/><rect x="30" y="10" width="51" height="34" rx="4"/><g class="arrive"><path d="M8 17h10M8 23h6M36 18h14M36 25h9"/><path class="fill" d="M8 32h10v5H8zM57 17h17v19H57z"/></g>'],
  ['Reflow a grid', 'Cards rearrange as the browser width changes.',
    '<rect x="7" y="5" width="70" height="42" rx="5"/><path d="M8 15h68M14 10h2m4 0h2"/><g class="fill"><path d="M14 21h15v8H14z"/><path class="wrap" d="M34 21h15v8H34zM54 21h15v8H54z"/></g>'],
  ['Send a request', 'An app sends a request and the server returns data.',
    '<rect x="3" y="12" width="18" height="30" rx="4"/><path d="M10 37h4M62 11h19v12H62zM62 29h19v12H62zM67 17h2m-2 18h2"/><circle class="fill packet" cx="29" cy="20" r="3"/>'],
  ['Sync a selection', 'A selection on the phone appears on the desktop.',
    '<rect x="3" y="10" width="20" height="34" rx="4"/><rect x="30" y="7" width="51" height="32" rx="4"/><path d="M55 39v6m-9 0h18"/><path class="tick" d="m8 27 4 4 6-8"/><path class="tick later" d="m46 23 6 6 12-13"/>']
];

export function tourControls(beats, navigate) {
  const rows = [...document.querySelectorAll('.st li')].slice(0,13);
  const timeline = document.querySelector('.timeline');
  const dots = [];
  const stops = beats.map(b => b.b - .11);
  const select = i => navigate(stops[i]);
  rows.forEach((row,i) => {
    const button = row.querySelector('button');
    button.onclick = () => select(i);
    if (i < 8) {
      const dot = document.createElement('button');
      dot.type = 'button';
      dot.setAttribute('aria-label', button.querySelector('b').firstChild.textContent + ', ' + button.querySelector('em').textContent);
      dot.textContent = String(i+1).padStart(2,'0');
      dot.onclick = button.onclick;
      timeline.append(dot);
      dots.push(dot);
    } else {
      const [title,description,art] = examples[i-8];
      const sample = document.createElement('span');
      sample.className = 'sample';
      sample.innerHTML = `<svg viewBox="0 0 84 52" aria-hidden="true">${art}</svg><span>${t(title)}<span class="sr">${t(description)}</span></span>`;
      button.querySelector('.more > span').append(sample);
    }
  });

  const chapters = ['Welcome','Journey','Tech stack','Projects','Stories','Contact'].map(name => t(name));
  const starts = [0,1.75,5.95,9.95,14.45,18.25];
  const targets = [0,stops[0],stops[8],stops[13],stops[18],19.4];
  const nav = document.querySelector('.chapters');
  const [back,current,next] = nav.querySelectorAll('button');
  const progress = nav.querySelector('progress');
  const menu = document.querySelector('#menu');
  const links = [...menu.querySelectorAll('nav a')];
  let chapter = 0, selected = -1;
  back.onclick = () => navigate(targets[Math.max(0,chapter-1)]);
  next.onclick = () => navigate(targets[(chapter+1)%targets.length]);
  current.onclick = () => document.querySelector('.burger').click();
  function update(s,beat) {
    const index = starts.findLastIndex(start => s >= start);
    if (index !== chapter || !current.textContent) {
      chapter = index;
      current.textContent = chapters[index];
      current.setAttribute('aria-label', chapters[index] + ', ' + t('open chapters'));
      back.setAttribute('aria-label',t('Previous chapter')+': '+chapters[Math.max(0,index-1)]);
      next.setAttribute('aria-label',t('Next chapter')+': '+chapters[(index+1)%targets.length]);
      links.forEach((link,i) => {
        if (i === index) link.setAttribute('aria-current','step');
        else link.removeAttribute('aria-current');
      });
    }
    const percent = Math.round(s/targets.at(-1)*100);
    if (progress.value !== percent) progress.value = percent;
    if (beat < 0 || selected === beat) return;
    selected = beat;
    rows.forEach((row,i) => {
      row.querySelector('button').setAttribute('aria-pressed',String(i === beat));
      dots[i]?.setAttribute('aria-pressed',String(i === beat));
    });
  }
  function step(direction,s) {
    const points = [0,...stops,targets.at(-1)];
    const point = direction > 0 ? points.find(p=>p>s+.13) : points.findLast(p=>p<s-.13);
    if (point !== undefined) navigate(point);
  }
  return {update,select,step};
}
