import * as T from 'three';

const {damp} = T.MathUtils;
const seconds = () => performance.now()/1000;
const faces = {
  star: ['00100','10101','01110','11111','01110','01010'],
  delighted: ['00100','01110','11011','10001'],
  heart: ['01010','11111','11111','01110','00100'],
  amazed: ['01110','11011','10001','10001','11011','01110'],
  sleeping: ['00000','10001','01110'],
  wink: ['00000','11111','00000']
};

function pixelEyes(eyes) {
  const glow = new T.MeshBasicMaterial({color:new T.Color(2.45,1.52,.47)});
  const geometry = new T.BoxGeometry(.014,.014,.008);
  const pixels = eyes.map(eye=>{
    const mesh = new T.InstancedMesh(geometry,glow,30);
    mesh.frustumCulled=false;
    eye.parent.add(mesh);
    return mesh;
  });
  let previous;
  return (mood,x,y)=>{
    eyes.forEach((eye,i)=>{
      const display = pixels[i], shape = faces[mood];
      eye.visible = !shape || (mood==='wink' && i===1);
      display.visible = !eye.visible;
      eye.position.set((i===0?.108:-.108)+x,.291+y,.326+(i?x:-x)*.31);
      display.position.copy(eye.position);
      display.rotation.copy(eye.rotation);
      if (previous===mood || !shape) return;
      display.count=0;
      shape.forEach((row,j)=>[...row].forEach((pixel,col)=>{
        if (pixel==='1') display.setMatrixAt(display.count++,new T.Matrix4().makeTranslation((col-2)*.015,(shape.length-1-2*j)*.0075,.01));
      }));
      display.instanceMatrix.needsUpdate=true;
    });
    previous=mood;
  };
}

export function companion({sound,pip,eyes,head,sprout,calm,redraw}) {
  const drawEyes=pixelEyes(eyes);
  const sign = new T.Group();
  const board = new T.Mesh(new T.BoxGeometry(.72,.72,.045),new T.MeshStandardMaterial({color:'#c18343'}));
  const qr = new T.TextureLoader().load('assets/github-qr.png',()=>redraw());
  qr.magFilter=T.NearestFilter;
  const label = new T.Mesh(new T.PlaneGeometry(.68,.68),new T.MeshBasicMaterial({map:qr,toneMapped:false}));
  label.position.z=.024;
  sign.add(board,label); pip.add(sign);
  sign.visible=false; sign.position.set(.62,1.45,.29);
  let idleSince=seconds(), reaction='', until=0, lastTap=-10, count=0, lastScroll=scrollY, scrollTime=seconds();
  const state={sleep:0,inspect:0,adjust:0,sit:0,show:0,lookX:0,lookY:0,startle:0};
  const wake=()=>{idleSince=seconds();};
  addEventListener('pointermove',wake,{passive:true});
  addEventListener('pointerdown',wake,{passive:true});
  addEventListener('keydown',wake);
  addEventListener('scroll',()=>{
    wake();
    const speed=Math.abs(scrollY-lastScroll)/Math.max(.04,seconds()-scrollTime);
    if (!calm && speed>innerHeight*3.8 && reaction!=='card') {
      reaction='amazed'; until=seconds()+.85;
    }
    if (Math.abs(scrollY-lastScroll)>2) {
      if (reaction==='card') {until=0; reaction='';}
      count=0;
    }
    scrollTime=seconds(); lastScroll=scrollY;
  },{passive:true});
  function touch(part) {
    sound?.greet(part);
    wake();
    count=seconds()-lastTap<2.1 ? count+1 : 1; lastTap=seconds();
    reaction=part==='star'?'star':part==='bloom'?'heart':count>=3?'card':part==='sprout'?'adjust':part==='head'?'heart':part==='hand'?'delighted':'wink';
    if(reaction==='card') count=0;
    until=seconds()+(reaction==='card'?7:2.3);
    redraw();
    if(calm) setTimeout(redraw,(until-seconds())*1000+50);
  }
  function step(dt,t,s,go,hello,mx,my,viewing) {
    const idle=calm||viewing||hello ? 0 : seconds()-idleSince;
    const active=seconds()<until && !viewing ? reaction : '';
    const seated = s>18.48 && idle>4;
    const nap = idle>29;
    const phase = idle%18;
    const inspect = !nap && !seated && phase>5 && phase<9;
    const adjust = !nap && (active==='adjust' || (phase>12 && phase<14.4));
    const show = active==='card';
    const mood = show?'delighted':nap?'sleeping':adjust?'delighted':active;
    for (const [key,goal] of Object.entries({sit:+seated,sleep:+nap,inspect:+inspect,adjust:+adjust,show:+show,startle:+(active==='amazed')})) {
      state[key]=damp(state[key],goal*(1-go),key==='sit'?3.7:7,dt);
    }
    const gaze = 1-Math.max(state.sleep,state.adjust,state.show,go);
    state.lookX = mx*gaze;
    state.lookY = my*gaze;
    drawEyes(mood,state.lookX*.041,-state.lookY*.035);
    sign.visible=state.show>.02;
    sign.scale.setScalar(state.show);
    sign.position.y=1.57-.24*(1-state.show);
    state.swing = Math.sin(t*3.4)*state.sit*(1-state.sleep);
    return state;
  }
  function partOf(o) {
    if (o===label || o===board) return 'link';
    while(o && o!==pip) {
      if(o===sprout) return 'sprout';
      if(o===head) return 'head';
      if(o.name.startsWith('hv_hand')) return 'hand';
      o=o.parent;
    }
    return 'body';
  }
  return {touch,partOf,step,state};
}

// Ignore drags and let native scrolling and the HTML controls take precedence.
export function picking(canvas,camera,pip,targets,friend,open,available,hover) {
  const ray=new T.Raycaster(), point=new T.Vector2();
  let down=null;
  function hit(e) {
    const rect=canvas.getBoundingClientRect();
    point.set((e.clientX-rect.left)/rect.width*2-1,1-(e.clientY-rect.top)/rect.height*2);
    ray.setFromCamera(point,camera);
    const meshes=[];
    if (pip.visible) pip.traverseVisible(o=>{if(o.isMesh) meshes.push(o);});
    targets.forEach((groups,i)=>{
      if (available(i)) for (const group of groups) {
        group.traverseVisible(o=>{if(o.isMesh) meshes.push(o);});
      }
    });
    const result=ray.intersectObjects(meshes,false)[0];
    if(!result) return;
    let parent=result.object;
    while(parent) {
      if(parent===pip) return friend.partOf(result.object);
      const index=targets.findIndex(groups=>groups.includes(parent));
      if(index>=0) return index;
      parent=parent.parent;
    }
  }
  canvas.addEventListener('pointerdown',e=>{down=[e.clientX,e.clientY];});
  canvas.addEventListener('pointercancel',()=>{down=null;});
  canvas.addEventListener('pointermove',e=>{
    if(e.pointerType!=='mouse') return;
    const target=hit(e);
    canvas.style.cursor=target!==undefined?'pointer':'';
    hover(target);
  });
  canvas.addEventListener('pointerleave',()=>hover());
  canvas.addEventListener('click',e=>{
    if(!down || Math.hypot(e.clientX-down[0],e.clientY-down[1])>9) return;
    down=null;
    const target=hit(e);
    if (target==='link') window.open('https://github.com/TaalayDev','_blank','noopener');
    else if(typeof target==='number') open(target);
    else if(target) friend.touch(target);
  });
}
