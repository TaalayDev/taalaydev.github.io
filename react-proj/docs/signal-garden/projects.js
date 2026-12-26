import { screens, storeShots } from './screens.js';

const notes = [
  'Build a sprite one layer at a time. Mirror a pencil stroke, save a palette, then step through frames to animate the result.',
  'Paint a silhouette, then turn it around. A live voxel preview shows how marks on the front, side and top fit together.',
  'Sketch with brushes and geometric shapes on separate layers. The editor shares its Kotlin code across Android, iOS, desktop and the web.',
  'Follow a pattern of stars across an interactive sky map. Open a constellation to read the story behind its name.',
  'Learn Japanese through a visual novel. Pick up vocabulary in dialogue, practice grammar and check what you remember with quizzes.',
  'The only way to face the monster is to talk. Each reply changes the conversation and can lead to a different ending.',
  'An intake appointment awaits. Step into the office and follow the conversation as the questions unfold.',
  'A conversation starts to feel personal. Your replies shape the relationship and lead to different endings.',
  'A quiet visual novel about two people getting closer. Decide how to answer and see where the conversation takes you.'
];
const sources=['PixelVerse',null,'DoodleVerse-ComposeMultiplatform','constellation_catcher','tsuzuki_connect'];

export function projectPanel(select, pause, resume) {
  const panel = document.querySelector('#project-view');
  const find = selector => panel.querySelector(selector);
  const entries=[...document.querySelectorAll('.apps .it')];
  const cards=[...document.querySelectorAll('.track .card')];
  const gallery=find('.captures'), actions=find('.project-links');
  const exit=find('.dismiss');
  let index=-1;
  function open(i) {
    const entry=entries[i], card=cards[i];
    if (!panel.open) {
      pause();
      document.documentElement.classList.add('inspecting');
      panel.showModal();
    }
    index=i;
    const name=entry.querySelector('b').textContent;
    find('h2').textContent=name;
    find('.index').textContent=String(i+1).padStart(2,'0')+' / 09';
    find('.platform').textContent=card.querySelector('.kind').textContent;
    find('.description').textContent=notes[i];
    actions.replaceChildren();
    function link(text,url) {
      const a=document.createElement('a');
      a.textContent=text+' ↗'; a.href=url; a.target='_blank'; a.rel='noopener';
      actions.append(a);
    }
    link(card.querySelector('i').textContent,card.href);
    if (i===1) link('Web editor','https://taalaydev.github.io/picell-3d/editor.html');
    if (sources[i]) link('Source code','https://github.com/TaalayDev/'+sources[i]);
    gallery.replaceChildren();
    [...screens[i], ...(storeShots[i] || [])].forEach((src,j)=>{
      const image=new Image();
      image.decoding='async';
      image.alt=name+' screenshot '+(j+1);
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
  panel.addEventListener('close',()=>{
    closeImage();
    select(-1);
    document.documentElement.classList.remove('inspecting');
    resume();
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
    tip.textContent='Explore in 3D ↗'; more.append(tip);
    button.onclick=()=>open(i);
    entry.replaceWith(button);
    entries[i]=button;
  });
  return open;
}
