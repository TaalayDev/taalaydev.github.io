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
  return {box,oval,cyl,gem,rod,line,finish};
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

function easel(k, group) {
  k.box(1.35,1.38,.13,cedar,0,.87,-.09);
  k.box(1.23,1.23,.06,ivory,0,.89,0);
  k.box(1.6,.1,.42,brass,0,.21,.09);
  for(const s of [-1,1]) k.rod([s*.54,0,.14],[s*.24,1.64,-.18],.065,cedar);
  k.rod([0,.05,-.56],[0,1.5,-.18],.07,cedar);
  const picture=kit(group,paint);
  const sprite=['...gg..g.','....ggg..','....g....','..rrrrr..','.rwwrrrd.','rwwrrrrrd','rrrrrrrdd','.rrrrddd.','..ddddd..'];
  const colors={g:sage,r:'#ef4936',d:'#952847',w:'#fffbb7'};
  sprite.forEach((row,j)=>[...row].forEach((c,i)=>{
    if(colors[c]) picture.box(.126,.126,.04,colors[c],(i-4)*.13,1.41-j*.13,.056);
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
  const bedroom=i===7, office=i===6, horror=i===5;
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
  k.box(.64,.65,.05,ink,-.16,1.06,-.47);
  for(const x of [-.305,-.015]) for(const y of [.92,1.2]) k.box(.26,.25,.038,bedroom?'#fee0bf':'#7289bb',x,y,-.43);
  if(bedroom) {
    k.box(.89,.29,.99,ivory,-.18,.34,.02);
    k.box(.93,.19,.71,'#bd4b7a',-.18,.46,.163);
    k.oval(.31,.101,.16,'#ffcedd',-.18,.54,-.286);
    k.box(.3,.39,.32,clay,.467,.373,.047);
    const heart=kit(group,luminous);
    for(const s of [-1,1]) heart.oval(.082,.147,.058,'#ff325a',s*.06,0,0,0,0,-s*.65);
    const shape=heart.finish(); shape.position.set(-.14,.85,.26);
    return t=>shape.scale.setScalar(.95+.12*sin(t*4));
  }
  k.box(.94,.31,.39,sage,-.13,.347,-.14);
  k.box(.94,.36,.14,'#427968',-.13,.528,-.304);
  for(const x of [-.54,.28]) k.box(.16,.19,.44,sage,x,.506,-.12);
  k.oval(.17,.143,.075,brass,-.32,.57,-.16);
  k.cyl(.31,.31,.045,cedar,-.05,.41,.31);
  k.cyl(.04,.087,.23,brass,-.05,.29,.31);
  k.cyl(.067,.055,.113,ivory,-.14,.489,.31);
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
  k.cyl(.91,.86,.095,ink,0,.016,0);
  k.cyl(.92,.92,.027,brass,0,.058,0);
  const animate=([easel,castle,brush,galaxy,sakura][i] || room)(k,group,i);
  k.finish();
  return {group,animate};
}
