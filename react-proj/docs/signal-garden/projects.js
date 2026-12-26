import { screens, storeShots } from './screens.js';

import { notes, slugs, sources } from './project-data.mjs';
import { t } from './i18n.js';
export { slugs };

/* Addresses. Published pages know their language home; the development page uses ?project=… instead. */
const root = document.documentElement, home = root.dataset.home, otherHome = root.dataset.other;
function address(i, base = home) {
  if (base) return base + (i < 0 ? '' : 'projects/' + slugs[i] + '/') + location.search;
  const url = new URL(location.href);
  if (i < 0) url.searchParams.delete('project'); else url.searchParams.set('project', slugs[i]);
  return url.pathname + url.search;
}
function languageLinks(i) {
  if (otherHome) document.querySelectorAll('a.lang').forEach(a => { a.href = address(i, otherHome); });
}

export function projectPanel(select, pause, resume) {
  const pageTitle = root.dataset.title || document.title;
  const panel = document.querySelector('#project-view');
  const find = selector => panel.querySelector(selector);
  const entries=[...document.querySelectorAll('.apps .it')];
  const cards=[...document.querySelectorAll('.track .card')];
  const gallery=find('.captures'), actions=find('.project-links');
  const exit=find('.dismiss');
  let index=-1;
  // track: how this step enters the browser history. 'push' from the garden, 'none' when history itself moved.
  function open(i, track = panel.open ? 'replace' : 'push') {
    if (track === 'push') { history.pushState({ project: i, opened: true }, '', address(i)); }
    else if (track === 'replace') history.replaceState({ ...history.state, project: i }, '', address(i));
    languageLinks(i);
    const entry=entries[i], card=cards[i];
    if (!panel.open) {
      pause();
      document.documentElement.classList.add('inspecting');
      panel.showModal();
    }
    index=i; shown=true;
    const name=entry.querySelector('b').textContent;
    find('h2').textContent=name;
    document.title=name+' · Taalay';
    find('.index').textContent=String(i+1).padStart(2,'0')+' / 09';
    find('.platform').textContent=card.querySelector('.kind').textContent;
    find('.description').textContent=t(notes[i]);
    actions.replaceChildren();
    function link(text,url) {
      const a=document.createElement('a');
      a.textContent=text+' ↗'; a.href=url; a.target='_blank'; a.rel='noopener';
      actions.append(a);
    }
    link(card.querySelector('i').textContent,card.href);
    if (i===1) link(t('Web editor'),'https://taalaydev.github.io/picell-3d/editor.html');
    if (sources[i]) link(t('Source code'),'https://github.com/TaalayDev/'+sources[i]);
    const copy=document.createElement('button');
    copy.type='button'; copy.className='copy-link'; copy.textContent=t('Copy link');
    copy.onclick=async()=>{
      try { await navigator.clipboard.writeText(new URL(home ? address(i).split('?')[0] : address(i),location.href).href); copy.textContent=t('Link copied'); }
      catch { copy.textContent=t('Copy it from the address bar'); }
      setTimeout(()=>{copy.textContent=t('Copy link');},2200);
    };
    actions.append(copy);
    gallery.replaceChildren();
    [...screens[i], ...(storeShots[i] || [])].forEach((src,j)=>{
      const image=new Image();
      image.decoding='async';
      image.alt=t('{name} screenshot {n}',{name,n:j+1});
      const button=document.createElement('button');
      button.type='button';
      button.append(image);
      if (src.startsWith('https:')) button.hidden=true;
      image.onload=()=>button.hidden=false;
      image.onerror=()=>button.remove();
      image.src=src;
      button.onclick=()=>{
        const full=find('.full-shot');
        full.querySelector('img').src=src;
        full.querySelector('img').alt=image.alt;
        full.hidden=false;
        full.focus();
        full.onclick=()=>{full.hidden=true;button.focus();};
      };
      gallery.append(button);
    });
    find('article').scrollTop=0;
    select(i);
  }
  function closeImage() {
    if (find('.full-shot').hidden) return false;
    find('.full-shot').click(); return true;
  }
  exit.onclick=()=>panel.close();
  panel.addEventListener('cancel',e=>{if(closeImage())e.preventDefault();});
  // The browser reports a closed dialog a little later, and by then Forward may have opened it again.
  let shown=false;
  function tidy(fromHistory=false) {
    if (!shown || panel.open) return;
    shown=false;
    closeImage();
    select(-1);
    document.documentElement.classList.remove('inspecting');
    resume();
    document.title=pageTitle; languageLinks(-1);
    // Closing undoes the step that opening made, so Back never leads to the same project twice.
    if (fromHistory) return;
    if (history.state?.opened) history.back();
    else history.replaceState(null,'',address(-1));
  }
  panel.addEventListener('close',()=>tidy());
  addEventListener('popstate',e=>{
    const i=e.state?.project;
    if (Number.isInteger(i)) open(i,'none');
    else if (panel.open) { panel.close(); tidy(true); }
  });
  panel.onclick=e=>{if(e.target===panel) panel.close();};
  function change(delta) {
    // Each room has its own camera position and lighting.
    const first=index<5?0:5, count=first?4:5;
    open(first+(index-first+count+delta)%count);
  }
  find('.back').onclick=()=>change(-1);
  find('.forward').onclick=()=>change(1);
  panel.addEventListener('keydown',e=>{
    if(!find('.full-shot').hidden) return;
    if (e.key==='ArrowLeft') change(-1);
    if (e.key==='ArrowRight') change(1);
  });
  entries.forEach((entry,i)=>{
    for(const image of [entry.querySelector('img'),cards[i].querySelector('img')]) {
      const fallback=()=>{ image.src=[1,2].includes(i)?screens[i][0]:'assets/icons/project-'+i+'.webp'; image.style.objectFit='cover'; };
      if (image.complete && !image.naturalWidth) fallback();
      else image.addEventListener('error',fallback,{once:true});
    }
    const button=document.createElement('button');
    button.className='it';
    button.type='button';
    button.setAttribute('aria-haspopup','dialog');
    button.append(...entry.childNodes);
    const more=button.querySelector('.more>span');
    const tip=more.querySelector('i') || document.createElement('i');
    tip.textContent=t('Explore in 3D')+' ↗'; more.append(tip);
    button.onclick=()=>open(i);
    entry.replaceWith(button);
    entries[i]=button;
  });
  return open;
}
