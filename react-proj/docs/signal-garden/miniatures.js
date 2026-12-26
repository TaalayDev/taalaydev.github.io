import * as T from 'three';
import { mergeGeometries } from 'three';

const V = (...xyz) => new T.Vector3(...xyz);
const {sin, cos, PI} = Math;
const turn = PI * 2;
const brass = '#e2a655', cedar = '#834737', ivory = '#fff1c4', ink = '#203339', sage = '#457756';
const clay = '#c16240', leaf = '#76a942', sky = '#58ccdb', pink = '#f684a0', plum = '#623f73';

// Static parts share a single vertex-colored draw call. Moving pieces get their own pivot.
function kit(parent, material) {
  const parts = [];
  function add(g, paint, x, y, z, rx = 0, ry = 0, rz = 0) {
    if (g.index) g = g.toNonIndexed();
    g.deleteAttribute('uv');
    g.rotateX(rx).rotateZ(rz).rotateY(ry).translate(x,y,z);
    const tint = new T.Color(paint), colors = new Float32Array(g.attributes.position.count * 3);
    for (let i=0;i<colors.length;i+=3) tint.toArray(colors,i);
    g.setAttribute('color',new T.BufferAttribute(colors,3));
    parts.push(g);
  }
  const box = (w,h,d,...args) => add(new T.BoxGeometry(w,h,d),...args);
  // A box with rounded edges, for cushions and upholstery.
  function soft(w,h,d,r,...args) {
    const g = new T.BoxGeometry(1,1,1,5,5,5), p = g.attributes.position, n = g.attributes.normal, v = V();
    for (let i=0;i<p.count;i++) {
      v.fromBufferAttribute(p,i);
      const x=Math.sign(v.x)*(w/2-r), y=Math.sign(v.y)*(h/2-r), z=Math.sign(v.z)*(d/2-r);
      v.normalize(); n.setXYZ(i,v.x,v.y,v.z); p.setXYZ(i,x+v.x*r,y+v.y*r,z+v.z*r);
    }
    add(g,...args);
  }
  const oval = (w,h,d,...args) => add(new T.SphereGeometry(1,10,7).scale(w,h,d),...args);
  const cyl = (top,bottom,h,...args) => add(new T.CylinderGeometry(top,bottom,h,16),...args);
  const gem = (w,h,d,...args) => add(new T.IcosahedronGeometry(1).scale(w,h,d),...args);
  function rod(a,b,r,c,r2=r) {
    const start = V(...a), end = V(...b), mid = start.clone().lerp(end,.5);
    const g = new T.CylinderGeometry(r2,r,start.distanceTo(end),7);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0,1,0),end.sub(start).normalize()));
    add(g,c,...mid.toArray());
  }
  function line(path,r,c) {
    const curve = new T.CatmullRomCurve3(path.map(p=>V(...p)));
    add(new T.TubeGeometry(curve,path.length*4,r,6),c,0,0,0);
  }
  function finish() {
    const mesh = new T.Mesh(mergeGeometries(parts),material);
    parent.add(mesh);
    return mesh;
  }
  return {add,box,soft,oval,cyl,gem,rod,line,finish};
}

function pot(k,x,y,z,r) {
  k.cyl(r,r*.68,r*1.4,clay,x,y+r*.7,z);
  k.cyl(r*1.1,r*1.1,r*.24,'#e8895b',x,y+r*1.31,z);
  k.cyl(r*.95,r*.95,.012,'#4a3428',x,y+r*1.44,z);
  for (let i=0;i<9;i++) {
    const a=i*2.4;
    k.oval(.26*r,r*(.77+i*.044),r*.18,i%2?leaf:sage,x+r*.54*cos(a),y+2*r,z-r*.54*sin(a),0,a,-.48-i*.074);
  }
}

export function furnish(scene, time, night, small) {
  const matte = new T.MeshStandardMaterial({vertexColors:true, roughness:.78});
  const glow = new T.MeshBasicMaterial({vertexColors:true});
  const drops = [];
  let seed = 181;
  const rnd = () => (seed=seed*16807%2147483647)/2147483647;
  for (let bay=0;bay<5;bay++) {
    const z=1.86-bay*5.2727;
    const k=kit(scene,matte), bulbs=kit(scene,glow);
    for (const s of [-1,1]) {
      const x=s*3.65;
      // Scalloped cords, porcelain bulb sockets and hanging baskets.
      k.line([[x,3.62,z+2.636],[x,3.23,z],[x,3.62,z-2.636]],.014,ink);
      k.rod([x,3.62,z+2.636],[x,4.9,z+2.636],.012,ink);
      if (bay===4) k.rod([x,3.62,z-2.636],[x,4.9,z-2.636],.012,ink);
      for (let i=0;i<9;i++) {
        const dz=(i-4)*.64, y=3.23+.39*(dz/2.636)**2;
        k.cyl(.036,.042,.078,brass,x,y-.038,z+dz);
        bulbs.oval(.052,.073,.052,'#ffbd62',x,y-.125,z+dz);
      }
      const pz=z+s*.83, h=2.28+.25*rnd();
      pot(k,x,h,pz,.246);
      for (let i=0;i<3;i++) {
        const a=i*turn/3;
        k.rod([x+.25*cos(a),h+.3,pz+.25*sin(a)],[x,4.87,pz],.009,brass);
      }
      for (let i=0;i<4;i++) {
        const a=i*1.8;
        for(let j=0;j<9;j++) k.gem(.066,.105,.035,j%2?sage:leaf,x+.29*cos(a)+.05*sin(j*2),h+.34-j*.092,pz+.29*sin(a),0,a,sin(j)*.45);
      }
      // A vine winds up each side of the frame.
      const points = [];
      for (let j=0;j<=26;j++) {
        const a=j*.042, r=4.95+.065*cos(j*1.5);
        const v=[s*r*cos(a),1.5+r*sin(a),z+2.636+.08*sin(j*1.5)];
        points.push(v);
        k.gem(.1,.2,.054,j%3?sage:leaf,v[0]-.092*s,v[1],v[2],0,j*.9,j%2?.9:-.8);
      }
      k.line(points,.022,sage);
      // Copper drip line with short feeder tubes.
      k.rod([s*3.15,.36,z-2.636],[s*3.15,.36,z+2.636],.025,'#975d36');
      for (let j=-2;j<=2;j++) {
        const a=s*3.15,b=z+j;
        k.rod([a,.36,b],[a,.66,b],.015,ink);
        k.rod([a,.66,b],[a-s*.21,.66,b],.02,brass);
        drops.push([a-s*.21,b]);
      }
    }
    k.finish().receiveShadow = true;
    bulbs.finish();
  }
  // Keep a clear view through the middle of each pane.
  const dew = new T.InstancedMesh(new T.SphereGeometry(1,6,4),new T.MeshBasicMaterial({
    color:0xe3fbff,transparent:true,opacity:.27,depthWrite:false
  }),small?220:560);
  const m = new T.Matrix4();
  for(let i=0;i<dew.count;i++) {
    const r=.006+rnd()*.017;
    dew.setMatrixAt(i,m.makeScale(r,r*(1+rnd()),r).setPosition(i%2?4.985:-4.985,.32+rnd()**2*1.27,4.9-rnd()*29));
  }
  scene.add(dew);
  const water = new T.InstancedMesh(new T.SphereGeometry(.014,6,4),new T.MeshBasicMaterial({color:0xaff2ff}),drops.length);
  scene.add(water);
  for (const [x,z,angle] of [[-3.36,-3.9,.32],[3.65,-9.7,-1.57],[-3.8,-16.5,1.57],[3.51,-20,-1.57]]) {
    const g = new T.Group(); scene.add(g); g.position.set(x,0,z); g.rotation.y=angle;
    const k = kit(g,matte);
    for (const side of [-1,1]) for (const end of [-1,1]) k.box(.085,.84,.085,cedar,side*.9,.42,end*.285);
    for (let j=-1;j<=1;j++) k.box(2.12,.083,.26,j?'#ab6845':'#c98151',0,.84,j*.27);
    k.box(1.95,.05,.65,cedar,0,.37,0);
    for(let j=-2;j<=2;j++) {
      k.cyl(.11,.088,.23,clay,j*.32,.5,0);
      k.cyl(.127,.127,.054,'#df8758',j*.32,.615,0);
    }
    pot(k,-.8,.885,-.06,.147);
    // Stack of field guides, paper edges, bookmarks, corked seed jars.
    for(let j=0;j<3;j++) {
      k.box(.4,.057,.31,[sage,clay,ink][j],-.31,.913+j*.06,0,0,j*.095);
      k.box(.375,.035,.31,ivory,-.31,.913+j*.06,.008,0,j*.095);
      k.box(.036,.007,.09,brass,-.36,.931+j*.06,.17);
      const a=.02+j*.15;
      k.cyl(.059,.066,.16,'#b48c52',a,.97,-.16);
      k.cyl(.047,.047,.04,cedar,a,1.063,-.16);
      k.box(.078,.068,.015,ivory,a,.977,-.105);
      for (let n=0;n<11;n++) k.gem(.011,.009,.008,n%2?brass:ink,a+.052*cos(n*2.4),.905+.014*n,-.16+.054*sin(n*2.4));
    }
    // Enamel watering can, trowel and fork.
    k.cyl(.145,.168,.255,sage,.72,1.013,0);
    k.cyl(.153,.153,.018,brass,.72,1.145,0);
    k.line([[.84,1.11,0],[1,1.18,0],[1,.99,0],[.84,.95,0]],.021,sage);
    k.rod([.61,.98,0],[.36,1.23,0],.051,sage,.026);
    k.rod([.38,1.21,0],[.34,1.25,0],.03,brass,.077);
    for (const a of [.065,.22]) {
      k.rod([a,.915,.115],[a,.915,.35],.023,cedar);
      k.rod([a,.915,.115],[a,.915,.025],.011,ink);
    }
    k.gem(.051,.013,.09,'#97aaab',.065,.915,0);
    for (let i=-1;i<=1;i++) k.rod([.22,.915,.064],[.22+i*.041,.915,-.058],.009,'#a8b9aa');
    k.finish().receiveShadow=true;
  }
  const counter=kit(scene,matte);
  pot(counter,-.89,1.03,-.59,.116);
  for(let j=0;j<2;j++) {
    counter.box(.36,.052,.245,j?clay:sage,-.54,1.056+j*.054,-.61,0,.19-j*.32);
    counter.box(.34,.029,.25,ivory,-.54,1.056+j*.054,-.604,0,.19-j*.32);
  }
  counter.finish();
  return () => {
    glow.color.setScalar(1.45+night.value*3);
    drops.forEach(([x,z],i)=>{
      const t = (time.value*1.3+i*.618)%1;
      water.setMatrixAt(i,m.makeScale(.82,1+2*t,.82).setPosition(x,.64-t*t*.49,z));
    });
    water.instanceMatrix.needsUpdate=true;
  };
}

const paint = new T.MeshStandardMaterial({vertexColors:true, roughness:.63});
paint.onBeforeCompile = shader => {
  shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>',
    '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * .38;');
};
paint.customProgramCacheKey = ()=>'miniature-paint';
const luminous = new T.MeshBasicMaterial({vertexColors:true});

// A round foot that fits the top of the pedestal.
function foot(k,top=true) {
  k.add(new T.CylinderGeometry(.66,.68,.06,64),cedar,0,0,0);
  if(top) k.add(new T.CylinderGeometry(.63,.63,.03,64),brass,0,.042,0);
}

// s is the side the sofa stands on; it faces the middle of the room.
function sofa(k,x,z,s,cloth,seat,cushion) {
  for(const a of [-1,1]) for(const b of [-1,1]) k.cyl(.024,.017,.07,brass,x+a*.15,.215,z+b*.34);
  k.soft(.42,.15,.84,.04,cloth,x,.315,z);
  k.soft(.15,.44,.84,.06,cloth,x+s*.15,.49,z);
  for(const b of [-1,1]) {
    k.soft(.42,.27,.13,.055,cloth,x,.415,z+b*.375);
    k.soft(.29,.11,.305,.04,seat,x-s*.055,.43,z+b*.155);
  }
  k.soft(.09,.2,.2,.04,cushion,x+s*.045,.575,z-.17,0,0,-s*.25);
}

function easel(k, group) {
  foot(k);
  // Legs, ledge and canvas lean back together, so nothing cuts through the picture.
  const lean=.2, front=.13, frame=new T.Group();
  frame.position.set(0,.05,front); frame.rotation.x=-lean; group.add(frame);
  const f=kit(frame,paint);
  for(const s of [-1,1]) f.rod([s*.46,0,0],[s*.13,1.8,0],.05,cedar,.042);
  f.rod([-.385,.42,0],[.385,.42,0],.032,cedar);
  f.box(.42,.11,.1,cedar,0,1.7,.005);
  f.box(1.24,1.24,.04,ivory,0,.98,.085);
  for(const s of [-1,1]) {
    f.box(.07,1.3,.09,cedar,s*.615,.98,.1);
    f.box(1.16,.07,.09,cedar,0,.98+s*.615,.1);
  }
  f.box(1.36,.06,.2,brass,0,.3,.13);
  f.box(1.36,.1,.035,brass,0,.32,.232);
  f.box(.2,.09,.13,brass,0,1.645,.11);
  f.finish();
  // The back leg meets the top bar from behind.
  k.rod([0,.05,-.54],[0,.05+1.66*cos(lean),front-1.66*sin(lean)-.05],.05,cedar,.042);
  const picture=kit(frame,paint);
  const sprite=['.....ggg.','....sgg..','..rrsrr..','.rrrrrrr.','rwwrrrrrd','rwrrrrrdd','rrrrrrrdd','.rrrrrdd.','..rr.dd..'];
  const colors={g:sage,s:cedar,r:'#ef4936',d:'#952847',w:'#fffbb7'};
  sprite.forEach((row,j)=>[...row].forEach((c,i)=>{
    if(colors[c]) picture.box(.114,.114,.03,colors[c],(i-4)*.12,1.47-j*.12,.115);
  }));
  const pixels=picture.finish();
  return t=>pixels.geometry.setDrawRange(0,36*Math.ceil(pixels.geometry.attributes.position.count/36*Math.min(1,(t%7)/4+.1)));
}

function castle(k,group) {
  k.cyl(.78,.85,.13,sage,0,.08,0);
  const blocks=[];
  for(let i=0;i<5;i++) {
    const x=i===4?0:i%2?.43:-.43, z=i===4?0:i<2?-.35:.35, h=i===4?1.28:.78;
    const part=kit(group,paint);
    for(let j=0;j<5;j++) part.box(.344,h/5,.344,j%2?'#e3ae7c':ivory,0,h*(j+.5)/5,0);
    for(let j=0;j<3;j++) part.box(.5-j*.14,.13,.5-j*.14,j%2?'#36778b':'#205077',0,h+j*.13,0);
    part.box(.085,.16,.025,ink,0,h-.19,.18);
    if(i===4) {
      part.rod([0,h+.2,0],[0,h+.63,0],.022,brass);
      part.box(.32,.17,.04,'#ff5134',.16,h+.53,0);
    }
    const tower=part.finish(); tower.position.set(x,.15,z); blocks.push(tower);
  }
  k.box(1,.45,.53,clay,0,.36,0);
  k.box(.26,.33,.12,cedar,0,.29,.28);
  return t=>blocks.forEach((o,i)=>o.scale.y=Math.max(.001,T.MathUtils.smoothstep(t%7,.38*i,.38*i+.68)));
}

function brush(k,group) {
  const stroke = new T.CatmullRomCurve3([[-.77,.29,.18],[-.5,1.15,0],[-.28,.72,.1],
    [.05,1.53,-.08],[.34,.62,.06],[.68,1.13,0]].map(p=>V(...p)));
  const g = new T.TubeGeometry(stroke,90,.079,8);
  const colors=[];
  for(let i=0;i<=90;i++) for(let j=0;j<=8;j++)
    colors.push(...new T.Color().setHSL(.94-i*.006,.84,.58).toArray());
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  group.add(new T.Mesh(g,paint));
  const handle=kit(group,paint);
  handle.cyl(.054,.077,.62,clay,0,.64,0);
  handle.cyl(.087,.1,.21,brass,0,.29,0);
  handle.cyl(.101,.009,.2,ink,0,.1,0);
  const pen=handle.finish(); pen.rotation.z=-.52;
  for(let j=0;j<6;j++) k.oval(.105,.058,.105,[pink,brass,leaf,sky,plum,clay][j],-.58+j*.23,.105,.26);
  return t=>{
    const u=Math.min(1,(t%5)/4);
    g.setDrawRange(0,48*Math.ceil(u*90)); pen.position.copy(stroke.getPointAt(u));
    pen.rotation.z=-.42-.22*sin(u*turn*2);
  };
}

function galaxy(k,group) {
  const stars=kit(group,luminous);
  for(let j=0;j<235;j++) {
    const f=j/235,a=f*7.3+j%3*turn/3+.35*sin(j*37),r=.095+.8*f+.08*cos(j*67);
    const size=.01+.021*(1-f);
    stars.gem(size,size,size,[sky,ivory,'#baa1ff',pink][j%4],cos(a)*r,.065*sin(j*13),sin(a)*r);
  }
  stars.oval(.128,.128,.128,'#ffcf65',0,0,0);
  const galaxy=stars.finish(); galaxy.position.y=.9; galaxy.rotation.x=.72;
  const orbit=kit(group,luminous);
  const points=[[-.72,1.34,0],[-.36,1.61,0],[.03,1.38,0],[.35,1.69,0],[.74,1.45,0]];
  points.forEach((p,i)=>{orbit.gem(.055,.055,.055,ivory,...p); if(i) orbit.rod(points[i-1],p,.009,sky);});
  orbit.finish();
  k.oval(.18,.18,.18,plum,-.56,.39,.36);
  k.cyl(.28,.28,.026,brass,-.56,.39,.36,.48);
  return t=>galaxy.rotation.y=t*.34;
}

function sakura(k,group) {
  k.cyl(.79,.82,.15,sage,0,.09,0);
  k.oval(.6,.04,.36,sky,.05,.16,.3);
  for(let i=-4;i<=4;i++) k.box(.118,.05,.38,clay,i*.12,.35-.007*i*i,.33,0,0,-i*.11);
  for(const x of [-.23,.29]) k.cyl(.045,.056,1.04,'#da4529',x,.68,-.29);
  k.box(.92,.079,.12,ink,.03,1.24,-.29);
  k.box(.77,.068,.068,'#da4529',.03,1.06,-.29);
  k.rod([-.52,.16,0],[-.61,1.21,.03],.1,cedar,.047);
  for(let i=0;i<12;i++) {
    const a=i*2.4,x=-.48+.36*cos(a),y=1.48+sin(i*5)*.22,z=.24*sin(a);
    k.rod([-.59,.93,0],[x,y,z],.033,cedar);
    k.gem(.255,.21,.22,[pink,'#ffaec3','#ffdae1'][i%3],x,y,z);
  }
  const petals=kit(group,paint);
  for(let j=0;j<15;j++) petals.oval(.031,.015,.026,pink,.63*sin(j*17),j*.05,.28*cos(j));
  const rain=petals.finish();
  return t=>{rain.position.y=.95-.73*sin(t*.94);rain.rotation.y=t*.3;};
}

// Cutaway story rooms face the visitor. Their tiny props stay visible after dusk.
function room(k,group,i) {
  const lounge=i===7, office=i===6, horror=i===5;
  const wall=['#293044','#365854','#ee94b3','#366279'][i-5];
  k.box(1.46,.12,1.12,cedar,0,.09,0);
  k.box(1.46,1.36,.09,wall,0,.83,-.53);
  k.box(.08,1.36,1.12,wall,-.7,.83,0);
  for(let j=0;j<8;j++) k.box(.172,.033,1.08,j%2?cedar:'#a46948',-.607+j*.175,.165,0);
  k.box(1.5,.06,.13,brass,0,1.51,-.53);
  k.box(.1,.06,1.12,brass,-.7,1.51,0);
  if(horror) {
    k.box(.84,1.19,.06,'#dd502f',0,.76,-.455);
    k.oval(.25,.37,.11,'#130e1a',0,.83,-.33);
    k.oval(.39,.42,.16,'#130e1a',0,.36,-.33);
    const eyes=kit(group,luminous);
    for(const x of [-.09,.09]) eyes.oval(.046,.03,.021,'#ffdf8a',x,.88,-.22);
    const stare=eyes.finish();
    const door=kit(group,paint);
    door.box(.79,1.14,.06,cedar,.395,.74,0);
    for(let j=0;j<2;j++) door.box(.63,.43,.048,'#65313a',.395,.49+j*.51,.04);
    door.oval(.044,.044,.044,brass,.691,.74,.089);
    const hinge=door.finish(); hinge.position.set(-.4,0,-.17);
    return t=>{hinge.rotation.y=-.74-.66*sin(.89*t); stare.visible=t%4>.18;};
  }
  if(!office) k.box(.64,.65,.05,ink,lounge?.03:-.16,1.06,-.47);
  if(lounge) {
    for(const x of [-.115,.175]) for(const y of [.92,1.2]) k.box(.26,.25,.038,'#fee0bf',x,y,-.43);
    k.add(new T.CylinderGeometry(1,1,.014,48).scale(.33,1,.44),'#ffd9e2',.035,.189,.05);
    sofa(k,-.43,.05,-1,'#bd4b7a','#d9668f',ivory);
    sofa(k,.5,.05,1,'#bd4b7a','#d9668f','#ffcedd');
    // Round table with two cups and a candle between the sofas.
    k.add(new T.CylinderGeometry(.18,.17,.034,40),ivory,.035,.43,.05);
    k.cyl(.026,.03,.22,brass,.035,.305,.05);
    k.cyl(.09,.105,.022,brass,.035,.206,.05);
    for(const [x,z] of [[-.065,.09],[.135,.09]]) {
      k.cyl(.05,.05,.008,'#ffcedd',x,.451,z);
      k.cyl(.034,.024,.05,'#ee94b3',x,.478,z);
      k.cyl(.028,.028,.004,'#6b3a2c',x,.504,z);
    }
    k.cyl(.02,.02,.08,'#fff6e2',.035,.487,-.04);
    const candle=kit(group,luminous); candle.oval(.012,.027,.012,'#ffcf6f',0,.022,0);
    const flame=candle.finish(); flame.position.set(.035,.53,-.04);
    const heart=kit(group,luminous);
    for(const s of [-1,1]) heart.oval(.082,.147,.058,'#ff325a',s*.06,0,0,0,0,-s*.65);
    const shape=heart.finish(); shape.position.set(.035,.86,.05);
    return t=>{
      shape.scale.setScalar(.8+.1*sin(t*4)); shape.position.y=.86+.025*sin(t*1.3);
      flame.scale.set(1,1+.16*sin(t*9)+.1*sin(t*23),1);
    };
  }
  const lit=kit(group,luminous);
  const lx=office?-.43:.46,ly=office?1.04:.94;
  k.cyl(.021,.036,ly-.25,brass,lx,ly/2+.08,.05);
  lit.cyl(.108,.19,.225,'#ffcf6f',lx,ly,.05);
  const lamp=lit.finish();
  if(office) {
    k.box(1.18,.1,.61,'#8a5039',0,.67,.02);
    for(const x of [-.48,.48]) k.box(.12,.5,.55,cedar,x,.42,.02);
    for(let j=0;j<4;j++) k.box(.33,.033,.34,j%2?ivory:'#e8bd79',.25,.74+j*.036,.04,0,.12*j);
    k.cyl(.235,.235,.052,ivory,.23,1.15,-.44,PI/2);
    k.rod([.23,1.15,-.4],[.23,1.32,-.4],.015,ink);
    k.rod([.23,1.15,-.4],[.36,1.09,-.4],.016,ink);
    k.box(.39,.085,.29,ink,-.09,.48,.39);
    k.box(.39,.48,.06,ink,-.09,.69,.51);
    return t=>lamp.visible=sin(t*22)>.5 || sin(t*1.95)<.88;
  }
  for(const x of [-.305,-.015]) for(const y of [.92,1.2]) k.box(.26,.25,.038,'#7289bb',x,y,-.43);
  // A round table with one sealed letter waiting on it.
  k.add(new T.CylinderGeometry(.42,.4,.05,48),cedar,-.12,.56,.08);
  k.cyl(.045,.06,.36,brass,-.12,.36,.08);
  k.add(new T.CylinderGeometry(.18,.2,.03,32),brass,-.12,.196,.08);
  const desk=new T.Group(), note=kit(desk,paint);
  desk.position.set(-.12,.585,.1); desk.rotation.y=.2; group.add(desk);
  note.box(.5,.022,.33,ivory,0,.011,0);
  const flap=new T.BufferGeometry();
  flap.setAttribute('position',new T.Float32BufferAttribute([-.25,.024,-.165, 0,.03,.05, .25,.024,-.165],3));
  flap.computeVertexNormals(); note.add(flap,'#f3cf97',0,0,0);
  for(const s of [-1,1]) {
    note.rod([s*.25,.024,-.165],[0,.03,.05],.005,'#a9764f');
    note.rod([s*.25,.022,.165],[s*.075,.024,.0],.0035,'#cfa577');
  }
  note.add(new T.CylinderGeometry(.043,.047,.018,24),'#c22f3f',0,.037,.04);
  note.finish();
  const drops=kit(group,luminous);
  for(let j=0;j<17;j++) drops.rod([0,.04,0],[.008,0,0],.006,'#b5dfff');
  const rain=drops.finish(), pos=rain.geometry.attributes.position, orig=pos.array.slice();
  return t=>{
    for(let j=0;j<pos.count;j++) {
      const n=Math.floor(j*17/pos.count);
      pos.setXYZ(j,orig[3*j]-.16+.265*sin(n*41),orig[3*j+1]+1.29-((t*1.41+n*.618)%1)*.51,-.399);
    }
    pos.needsUpdate=true;
  };
}

export function miniature(i) {
  const group=new T.Group(), k=kit(group,paint);
  if (i>6) foot(k,false);
  else if (i) { // the easel brings its own foot
    k.cyl(.91,.86,.095,ink,0,.016,0);
    k.cyl(.92,.92,.027,brass,0,.058,0);
  }
  const animate=([easel,castle,brush,galaxy,sakura][i] || room)(k,group,i);
  k.finish();
  return {group,animate};
}
