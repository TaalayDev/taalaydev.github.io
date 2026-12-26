import { t } from './i18n.js';
import { telescopeView } from './telescope.js';
const finds = [
  ['Journey','Oak leaf',2.49,1.85,5.58,62,35,19,39,'M11 32Q2 9 34 6Q39 37 11 32ZM7 37L26 16'],
  ['Tech stack','Brass gear',6.68,6,9.17,71,71,83,21,'M17 5H25L26 11L32 9L36 16L31 21L36 26L32 33L26 31L25 37H17L16 31L10 33L6 26L11 21L6 16L10 9L16 11ZM15 21A6 6 0 1 0 27 21A6 6 0 1 0 15 21'],
  ['Projects','Pixel heart',10.76,10,13.67,40,74,14,20,'M5 11H11V6H17V11H25V6H31V11H37V23H31V29H25V35H17V29H11V23H5Z'],
  ['Stories','Crescent',15.16,14.5,17.54,78,32,82,37,'M28 5A17 17 0 1 0 37 27A15 15 0 0 1 28 5Z'],
  ['Terrace','North star',19.4,18.28,20,57,29,21,32,'M21 2L26 16L40 21L26 26L21 40L16 26L2 21L16 16Z']
];
const icon = path => `<svg aria-hidden="true" viewBox="0 0 42 42"><path fill-rule="evenodd" d="${path}"/></svg>`;
const key = 'signal-garden.discoveries.v1';
export function discoveries({jump,pause,resume,react}) {
  const el = id=>document.getElementById(id);
  const book=el('journal'), scope=el('telescope'), token=el('treasure'), note=el('discovery-note');
  const state = {items:0,projects:0,water:0};
  try {
    const data=JSON.parse(localStorage.getItem(key));
    for(const [k,max] of Object.entries({items:31,projects:511,water:3}))
      if(Number.isInteger(data?.[k]) && data[k]>=0 && data[k]<=max) state[k]=data[k];
  } catch {}
  const count = mask=>mask.toString(2).replaceAll('0','').length;
  let current=-1, toastTimer, pending='';
  function notify(text) {
    clearTimeout(toastTimer);
    note.textContent=text;
    toastTimer=setTimeout(()=>note.textContent='',3600);
  }
  const projects = [...document.querySelectorAll('.apps li b')].map(b=>b.textContent.trim());
  const slots=finds.map((find,i)=>{
    const [place,name,s] = find;
    const path = find.at(-1);
    const slot=document.createElement('button');
    slot.innerHTML=icon(path)+'<span>'+t(place)+'</span>';
    slot.onclick=()=>{ book.close(); requestAnimationFrame(()=>jump(s)); };
    el('collection').append(slot);
    return slot;
  });
  function refresh() {
    const n=count(state.items);
    el('journal-open').textContent=t('Garden journal')+' · '+n+'/5';
    el('journal-title').textContent=n===5?t('All five treasures found'):t('Garden journal');
    el('journal-help').textContent=n===5?t('Pip has a new expression for you.'):t('Choose a stop, then look for the golden charm.');
    slots.forEach((slot,i)=>{
      const found=!!(state.items & (1<<i));
      slot.classList.toggle('found',found);
      slot.title=t(finds[i][1])+' · '+(found?t('collected'):t('missing'));
      slot.setAttribute('aria-label',t(finds[i][0])+', '+slot.title);
    });
    el('bloom').dataset.stage=state.water;
    el('water').textContent=state.water===3?t('In bloom')+' ✓':t('Water plant')+' · '+state.water+'/3';
    el('water').disabled=state.water===3;
    el('night').disabled=state.projects!==511;
    el('night').textContent=state.projects===511?t('Enter the secret night'):t('Secret night')+' · '+count(state.projects)+'/9';
    el('night-help').textContent=state.projects===511?t('The sky remembers every project.'):t('Open all nine projects to unlock the night sky.');
    const missing=projects.filter((_,i)=>!(state.projects & (1<<i)));
    if(missing.length && missing.length<=3) el('night-help').textContent=t('Still to explore')+': '+missing.join(', ');
    token.hidden=current<0 || !!(state.items & (1<<current));
  }
  function save(){
    refresh();
    try {localStorage.setItem(key,JSON.stringify(state));} catch {}
  }
  function showBook(){pause();book.showModal();}
  el('journal-open').onclick=()=>{el('menu').close();showBook()};
  el('water').onclick=()=>{
    if(state.water>=3)return;
    state.water++;
    if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
      el('bloom').querySelectorAll('.drops circle').forEach((drop,i)=>{
        drop.animate([{translate:'0 -12px',opacity:0},{opacity:1,offset:.25},{translate:'0 49px',opacity:0}],
          {duration:600,delay:i*75});
      });
    }
    save();
    react('bloom');
  };
  token.onclick=()=>{
    if(current<0 || token.hidden)return;
    state.items|=1<<current;
    save();
    react(state.items===31?'star':'bloom');
    notify(state.items===31?t('All five found! Pip earned star eyes.'):t(finds[current][1])+' · '+count(state.items)+'/5 · '+t('Garden journal'));
  };
  const look=telescopeView(scope,projects);
  let fromJournal=false;
  function telescope(secret){
    if(secret && state.projects!==511)return;
    fromJournal=book.open;
    book.close();pause();scope.showModal();look(secret);
    react(secret?'star':'bloom');
  }
  el('night').onclick=()=>telescope(true);
  el('scope-open').onclick=()=>telescope(false);
  el('terrace-scope').onclick=()=>telescope(false);
  for(const dialog of [book,scope]){
    dialog.querySelector('.dismiss').onclick=()=>dialog.close();
    dialog.onclose=()=>{
      if(dialog===scope && fromJournal)showBook();
      else if(!document.querySelector('dialog[open]'))resume();
    };
  }
  el('project-view').addEventListener('close',()=>{
    if(pending){notify(pending);pending=''}
  });
  refresh();
  return {
    visit(i){
      if(i<0 || state.projects & (1<<i))return;
      state.projects|=1<<i;
      save();
      pending=state.projects===511?t('Secret night unlocked. Open the garden journal'):t('Projects explored')+' · '+count(state.projects)+'/9';
    },
    frame(s){
      const index=finds.findIndex(f=>s>=f[3] && s<f[4]);
      if(index===current)return;
      current=index;
      el('terrace-scope').hidden=index!==4;
      if(index>=0){
        const [,name,,,,x,y,mx,my,path]=finds[index];
        token.innerHTML=icon(path);
        token.setAttribute('aria-label',t('Collect')+': '+t(name));
        for(const [k,v] of Object.entries({x,y,mx,my}))token.style.setProperty('--'+k,v+'%');
      }
      refresh();
    }
  };
}
