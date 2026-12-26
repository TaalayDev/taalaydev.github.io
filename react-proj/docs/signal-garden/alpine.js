import * as THREE from 'three';
import { mergeGeometries } from 'three';

const { sin, cos, abs, max, min, PI } = Math;
const { smoothstep: smooth, lerp, clamp } = THREE.MathUtils;
const TAU = PI * 2, WATER = -.75, CENTER = -12;
const color = hex => new THREE.Color(hex);
const vec = (...args) => new THREE.Vector3(...args);

// Continuous noise in world coordinates keeps the banks, plant roots and depth map aligned.
function hash(x, z) {
  let h = Math.imul(x, 374761393) + Math.imul(z, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function noise(x, z) {
  const i = Math.floor(x), j = Math.floor(z), u = smooth(x - i, 0, 1), v = smooth(z - j, 0, 1);
  return lerp(lerp(hash(i, j), hash(i + 1, j), u), lerp(hash(i, j + 1), hash(i + 1, j + 1), u), v);
}

const islands = [[-13, -49, 7, 4, 2.6], [16, -56, 9, 5, 3], [39, -17, 6, 9, 3.4], [48, 6, 9, 5, 2.4]];
function elevation(x, z) {
  const rough = noise(x * .33, z * .33) - .5;
  const width = x > 0 ? 11 + 2 * sin(z * .34) : 22 + 5 * sin(z * .28);
  const edge = max(abs(x) - width, -z - 35 + .026 * x * x, z - 17 + .017 * x * x);
  const bank = edge + 1.4 * rough + 1.5 * (noise(x * .15, z * .17) - .5);
  const grass = -.14 + .15 * rough + smooth(abs(x), 5, 15) * noise(x * .19, z * .17) * .8;
  let y = lerp(grass, -2.6, smooth(bank, -2.7, 4));
  for (const [cx, cz, rx, rz, height] of islands) {
    const d = ((x - cx) / rx) ** 2 + ((z - cz) / rz) ** 2;
    y = max(y, WATER + height * (.74 - d + rough * .25));
  }
  // Preserve the recessed path and stepping stones under the greenhouse.
  return lerp(-.41, y, max(smooth(abs(x), 4.6, 5.45), smooth(-z, 29, 32), smooth(z, 4, 6)));
}

// Each range has its own winding crest. Sample around a circle so the seam is periodic.
function ridge(angle, t, layer) {
  const x = sin(angle), z = -cos(angle), k = 17 * layer;
  const field = (f, drift = 0) => noise(x * f + k + drift, z * f + 34 + k - drift * .7);
  const scale = [14, 31, 54][layer], base = [59, 96, 153][layer];
  const radius = base + (field(4) - .5) * 29 + (field(13) - .5) * 9 + t * [45, 70, 100][layer];
  const valley = smooth(abs(x + .03), .02, .38);
  const crest = .32 + .48 * field(6) + .32 * field(16) + .15 * field(39);
  const slope = 1 - abs(t - .72) / .72;
  const fold = 1 - abs(2 * field(24, t * 1.6) - 1);
  const detail = .22 * fold + .1 * field(51, t * 3) + .046 * field(117, t * 10) - .17;
  const y = -3 + scale * (crest * slope + detail * smooth(t, 0, .36)) * (.57 + .43 * valley);
  return [x * radius, y, z * radius + CENTER];
}

function grid(cols, rows, sample, paint, wrap = false) {
  const g = new THREE.BufferGeometry(), positions = [], indices = [], colors = [];
  const stride = wrap ? cols : cols + 1;
  for (let j = 0; j <= rows; j++) for (let i = 0; i < stride; i++) {
    positions.push(...sample(i / cols, j / rows));
    if (i === cols || j === rows) continue;
    const a = j * stride + i, b = j * stride + (i + 1) % stride;
    indices.push(a, b, a + stride, b, b + stride, a + stride);
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  const normals = g.attributes.normal;
  for (let i = 0; i < positions.length; i += 3) {
    const c = paint(positions[i], positions[i + 1], positions[i + 2], normals.getY(i / 3));
    colors.push(c.r, c.g, c.b);
  }
  // Retain the full grid for smooth bank normals, then drop submerged triangles.
  if (!wrap) {
    const dry = [];
    for (let i=0; i<indices.length; i+=3) {
      const a=indices[i], b=indices[i+1], c=indices[i+2];
      if (max(positions[3*a+1],positions[3*b+1],positions[3*c+1]) >= WATER) dry.push(a,b,c);
    }
    g.setIndex(dry);
  }
  g.userData.cols = cols;
  g.userData.rows = rows;
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return g;
}

function mountainColor(x, y, z, up) {
  const vein = noise(x * .23, z * .23), patch = noise(x * .07, z * .07);
  const rock = color('#536077').lerp(color('#b5a597'), .3 * vein + .48 * patch);
  const grass = color('#25494b').lerp(color('#859760'), patch * .8 + .2 * vein);
  const stone = smooth(y + 24 * (1 - up) + patch * 6, 13, 24);
  const snow = smooth(y + up * 22 + vein * 10 + patch * 5, 51, 55);
  return grass.lerp(rock, stone).lerp(color('#fff8ed'), snow);
}

function meadowColor(x, y, z) {
  const c = color('#476433').lerp(color('#b4b953'), noise(x * .35, z * .35));
  return c.lerp(color('#cbb68d'), 1 - smooth(y, WATER + .02, WATER + .45))
    .multiplyScalar(.77 + .3 * noise(x * 2, z * 2));
}

// A shared lighting model for the landscape and its reflection, independent of the greenhouse lights.
function outdoorMaterial(uniforms, wind = 0, rock = false) {
  return new THREE.ShaderMaterial({
    uniforms: { ...uniforms, wind: { value: wind } }, vertexColors: true,
    vertexShader: `
      uniform float uT, wind;
      varying vec3 tint, world, norm;
      void main() {
        vec3 p = position;
        tint = color;
        norm = normal;
        #ifdef USE_INSTANCING
          vec3 root = instanceMatrix[3].xyz;
          float gust = sin(uT * 1.1 + dot(root.xz, vec2(.42,.26))) + .32*sin(uT*2.2+root.z);
          p = (instanceMatrix * vec4(p,1.)).xyz;
          p.xz += vec2(1.,.35) * gust * wind * max(0.,p.y-root.y);
          norm = normalize(mat3(instanceMatrix)*normal);
          tint *= instanceColor;
        #endif
        world = (modelMatrix * vec4(p,1.)).xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(world,1.);
      }`,
    fragmentShader: `
      uniform vec3 lightDir, sunlight, haze, m;
      uniform float n, level, overcast, uT;
      varying vec3 tint, world, norm;
      void main() {
        if (world.y < level) discard;
        vec3 normalW = normalize(norm);
        ${rock ? 'normalW = normalize(mix(normalW, normalize(cross(dFdx(world),dFdy(world))),.36));' : ''}
        float sun = max(dot(lightDir, normalW),0.);
        float d = distance(cameraPosition,world);
        float mist = 1.-exp(-d*(.0019 + .0027*exp(-max(world.y,0.)*.09)));
        float valley = exp(-max(world.y,0.)*.32)*smoothstep(12.,62.,d);
        mist += (1.-mist)*valley*(.15+.25*overcast)*(1.-n);
        vec3 ambient = mix(vec3(.27,.34,.43) + m*.18,vec3(.045,.083,.16),n);
        float shade = sin(world.x*.32+uT*.3)+sin(world.z*.45+world.x*.15-uT*.12);
        sun *= 1.-(.22+.39*overcast)*smoothstep(.2,1.65,shade);
        vec3 lit = tint * (ambient*(.72+.28*normalW.y) + sunlight * sun);
        ${rock ? `
        // Break up broad faces with narrow seams running down the rock.
        float u = (world.x + world.z*.67) * 1.7 + world.y*.45;
        float seam = sin(u + 1.8*sin(u*.38 + world.y*.13) + sin(world.z*1.4));
        lit *= 1. - smoothstep(.32,.94,seam)*.20*(1.-abs(normalW.y));` : ''}
        gl_FragColor = vec4(mix(lit, haze, mist), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
}

// Red stores depth below the shoreline. Filtering the field keeps the shallows smooth on phones.
function depthMap() {
  const size = 384, data = new Uint8Array(size * size);
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    const h = elevation(((i + .5) / size - .5) * 128, ((j + .5) / size - .5) * 128 + CENTER);
    data[j * size + i] = 255 * clamp((WATER - h) / 1.85, 0, 1);
  }
  const texture = new THREE.DataTexture(data, size, size, THREE.RedFormat);
  texture.magFilter = texture.minFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

function addLake(scene, uniforms, small) {
  const mirror = new THREE.PerspectiveCamera(), projection = new THREE.Matrix4();
  const width = small ? 320 : 768;
  const target = new THREE.WebGLRenderTarget(width, width / 2);
  mirror.layers.set(1);
  const lake = new THREE.Mesh(new THREE.PlaneGeometry(210, 210).rotateX(-PI / 2), new THREE.ShaderMaterial({
    uniforms: { ...uniforms, reflected: { value: target.texture }, depthMap: { value: depthMap() },
      reflectionVP: { value: projection } },
    vertexShader: `
      varying vec3 world;
      void main(){
        world = (modelMatrix*vec4(position,1.)).xyz;
        gl_Position = projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader: `
      varying vec3 world;
      uniform sampler2D reflected,depthMap;
      uniform mat4 reflectionVP;
      uniform vec3 g,orb;
      uniform float n,uT;
      float hash(vec2 p) {
        vec3 v = fract(p.xyx*vec3(.1031,.103,.0973));
        v += dot(v,v.yzx+33.33);
        return fract((v.x+v.y)*v.z);
      }
      float noise(vec2 p) {
        vec2 i=floor(p), f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
      }
      void main() {
        vec2 p = world.xz;
        float depth = texture2D(depthMap,(p-vec2(0.,${CENTER.toFixed(1)}))/128.+.5).r;
        vec3 eye = normalize(cameraPosition-world);
        vec4 clip = reflectionVP * vec4(world,1.);
        vec2 uv = clip.xy/clip.w*.5+.5;
        float swell = noise(p*.58 + vec2(uT*.31,0.));
        float chop = noise(p*vec2(2.3,3.7) + vec2(-uT*.58,uT*.19));
        float wave = swell + chop*.55 - .775;
        float rings = sin(depth*57.-uT*2.7+wave*3.);
        vec2 ripple = vec2(chop-.5,wave)*vec2(.008,.028) * (.6+depth);
        vec3 reflection = texture2D(reflected,clamp(uv+ripple,.002,.998)).rgb;
        vec3 pool = mix(vec3(.046,.48,.40),vec3(.009,.084,.17),smoothstep(.01,.98,depth+wave*.1));
        pool *= (1.-n*.89)*(.91+wave*.16);
        float fresnel = .24+.53*pow(1.-abs(eye.y),4.);
        vec3 c = mix(pool,reflection,fresnel*(.6+.4*depth));
        if(distance(cameraPosition,world)<32.){
          vec2 cell=floor(p/3.);
          float age=fract(uT*.38+hash(cell));
          float r=length(mod(p,3.)-1.5);
          float ring=1.-smoothstep(.01,.052,abs(r-age*1.16));
          c+=vec3(.12,.32,.31)*ring*age*(1.-age)*smoothstep(.4,.85,hash(cell+3.));
          // Small shoals below the surface, with independently moving tails.
          vec2 f=mod(p+vec2(uT*.52,.18*sin(p.x*2.+uT)),vec2(6.,4.))-vec2(3.,2.);
          for(int j=0;j<3;j++){
            vec2 q=f-vec2(.44,.26)*float(j);
            q.y+=.032*sin(uT*6.+float(j))*smoothstep(.05,.25,q.x);
            float fish=1.-smoothstep(.8,1.,length(q*vec2(5.,17.)));
            if(q.x>.12 && q.x<.26 && abs(q.y)<(q.x-.1)*.48) fish=1.;
            c=mix(c,vec3(.92,.39,.09),fish*.65*(1.-n*.8)*smoothstep(.1,.4,depth));
          }
        }
        float edge = (1.-smoothstep(.01,.25,depth)) * smoothstep(.62,.99,rings);
        c += vec3(.32,.45,.4)*edge*(1.-.85*n);
        // The bright band follows the glow on the sky dome.
        float track = max(0.,dot(normalize(-eye.xz),normalize(orb.xz)));
        float sparkle = pow(track,68.) * smoothstep(.34,.6,wave) * (1.-smoothstep(45.,100.,distance(world,cameraPosition)));
        c += g * (sparkle*2.6 + .08*pow(track,16.));
        gl_FragColor = vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }));
  lake.name = 'Alpine lake';
  lake.position.set(0, WATER, CENTER);
  scene.add(lake);

  // Reuse the last reflection while the visitor is reading. Ripples continue in the water shader.
  const last = vec(Infinity, 0, 0), rotation = new THREE.Quaternion();
  let lastS = -1, aspect = 0;
  function reflect(renderer, camera, dome, s) {
    if (abs(s - lastS) < .018 && aspect === camera.aspect && last.distanceToSquared(camera.position) < .001 &&
        rotation.angleTo(camera.quaternion) < .003) return;
    last.copy(camera.position);
    rotation.copy(camera.quaternion);
    lastS = s;
    aspect = camera.aspect;
    mirror.position.copy(last);
    mirror.position.y = WATER * 2 - last.y;
    mirror.quaternion.set(-rotation.x, rotation.y, -rotation.z, rotation.w);
    mirror.aspect = aspect;
    mirror.fov = camera.fov * 1.36;
    mirror.far = camera.far;
    mirror.updateProjectionMatrix();
    mirror.updateMatrixWorld();
    projection.multiplyMatrices(mirror.projectionMatrix, mirror.matrixWorldInverse);
    dome.layers.enable(1);
    dome.position.copy(mirror.position);
    const previous = renderer.getRenderTarget(), shadows = renderer.shadowMap.autoUpdate;
    renderer.shadowMap.autoUpdate = false;
    renderer.setRenderTarget(target);
    renderer.render(scene, mirror);
    renderer.setRenderTarget(previous);
    renderer.shadowMap.autoUpdate = shadows;
    dome.position.copy(camera.position);
  }
  reflect.resize = width => { target.setSize(width, width / 2); lastS = -1; };
  return reflect;
}

// Bake the small parts of each prop into one colored mesh before instancing it.
function model() {
  const parts = [];
  function add(geometry, tint, x, y, z, rx = 0, ry = 0, rz = 0) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    g.deleteAttribute('uv');
    const rgb = new Float32Array(g.attributes.position.count * 3), c = color(tint);
    for (let i = 0; i < rgb.length; i += 3) c.toArray(rgb, i);
    if (!g.attributes.color) g.setAttribute('color', new THREE.BufferAttribute(rgb, 3));
    g.rotateX(rx).rotateZ(rz).rotateY(ry).translate(x, y, z);
    parts.push(g);
  }
  const box = (w, h, d, ...args) => add(new THREE.BoxGeometry(w, h, d), ...args);
  const pole = (r, h, ...args) => add(new THREE.CylinderGeometry(r * .82, r, h, 6), ...args);
  const pebble = (w, h, d, ...args) => add(new THREE.IcosahedronGeometry(1).scale(w, h, d), ...args);
  function rod(a, b, r, tint) {
    const delta = b.clone().sub(a), mid = a.clone().lerp(b, .5);
    const g = new THREE.CylinderGeometry(r * .7, r, delta.length(), 5);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(vec(0, 1, 0), delta.normalize()));
    add(g, tint, mid.x, mid.y, mid.z);
  }
  return { add, box, pole, pebble, rod, finish: () => mergeGeometries(parts) };
}

function jetty() {
  const dock = model();
  for (let i = 0; i < 27; i++) {
    dock.box(.244, .11, 1.63, ['#b17a4a', '#cc9358', '#c58a53'][i % 3], i * .26, .32, 0);
  }
  for (const sign of [-1, 1]) {
    dock.box(7, .19, .14, '#67422e', 3.36, .18, sign * .56);
    for (const x of [0, 2.2, 4.4, 6.66]) {
      dock.pole(.103, 1.7, '#795037', x, -.14, sign * .77);
      dock.pole(.114, .065, '#e4be84', x, .69, sign * .77);
      dock.pole(.117, .092, '#453e36', x, .58, sign * .77);
    }
  }
  // Dark keel, flared clinker sides, ivory gunwales and two inset seats.
  const boat = model();
  const sections = [[-1.65,.04],[-1.1,.52],[-.32,.68],[.57,.64],[1.28,.4],[1.78,.012]];
  boat.box(2.48,.1,.73,'#75452c',0,.07,0);
  for (let i = 1; i < sections.length; i++) {
    const [a, wa] = sections[i - 1], [b, wb] = sections[i];
    for (const side of [-1,1]) {
      const angle = -side * Math.atan2(wb - wa, b - a), length = Math.hypot(b - a, wb - wa);
      for (let j = 0; j < 3; j++) {
        const h = [.06,.25,.416][j], scale = [.73,.91,1][j];
        boat.box(length + .05, j === 2 ? .07 : .24, .085, ['#31534c','#b84727','#ffdfa1'][j],
          (a+b)/2, h, side * (wa+wb)/2 * scale, side * .34, angle);
      }
    }
  }
  for (const x of [-.78, .52]) boat.box(.29,.065,1.1,'#d5a160',x,.31,0);
  boat.rod(vec(-1.18,.42,-.25),vec(1,.42,.28),.04,'#703f23');
  boat.box(.58,.055,.16,'#cf904b',.94,.42,.26,0,-.24);
  const rope = new THREE.CatmullRomCurve3([vec(4.4,.59,.77),vec(4.12,.07,1.09),vec(3.7,.06,1.72)]);
  dock.add(new THREE.TubeGeometry(rope,10,.021,5), '#e6cb92',0,0,0);
  const deck = dock.finish().translate(0,.32,0);
  return [deck,boat.finish()];
}

function tree(kind, rnd) {
  const t = model(), birch = kind === 'birch', pine = kind === 'pine';
  const bark = birch ? '#eee4cc' : '#624330';
  t.pole(birch ? .023 : .036, .78, bark, 0,.39,0);
  if (pine) {
    for (let i = 0; i < 5; i++) {
      const r = (.235 - .026 * i) * (.88 + rnd() * .24);
      const crown = new THREE.ConeGeometry(r, .36, 16);
      const pos = crown.attributes.position;
      for (let j = 0; j < pos.count; j++) {
        const x = pos.getX(j), z = pos.getZ(j);
        if (pos.getY(j) < 0) {
          const tip = cos(Math.atan2(x,z)*8);
          const scale = 1 + .16*tip + .08*sin(x*41+z*17);
          pos.setXYZ(j,x*scale,-.145-.025*tip+.026*sin(x*40+z*30),z*scale);
        }
      }
      const facets = crown.toNonIndexed();
      facets.computeVertexNormals();
      t.add(facets,['#153e3b','#1e5149','#286555','#357461','#49896a'][i],0,.34+i*.126,0,0,rnd()*TAU);
    }
  } else {
    if (birch) for (let i = 0; i < 6; i++) t.pole(.024,.016,'#594d41',0,.08+i*.07,0);
    const palette = birch ? ['#729036','#a0b846','#c0ca60'] : ['#356635','#57893b','#8bac44'];
    for (let i = 0; i < 8; i++) {
      const a = i * 2.4, r = (birch ? .13 : .23) * (1-i/9), y = .51+i*.054;
      const x = cos(a)*r, z = sin(a)*r, w = (birch ? .13 : .2) * (.82+rnd()*.32);
      if (i < 5) t.rod(vec(0,y-.2,0),vec(x,y,z),.018,bark);
      t.pebble(w,.19,w,palette[Math.floor(i/3)],x,y,z,0,a,.2);
    }
  }
  return t.finish();
}

// light: the same plant with half the blades and plain petals, for the far side of the glass.
function groundCover(kind, rnd, light = false) {
  const t = model();
  if (kind === 'stone' || kind === 'moss') {
    t.pebble(.64,.44,.51,'#837f71',0,.15,0,.1,.4,.18);
    if (kind === 'moss') t.pebble(.59,.28,.46,'#738536',0,.34,0,.1,.4,.18);
  } else if (kind === 'log') {
    t.pole(.095,1.5,'#61402b',0,.08,0,0,0,PI/2);
    t.pole(.073,.018,'#d6a96d',.75,.08,0,0,0,PI/2);
    t.rod(vec(-.25,.08,0),vec(-.4,.35,.15),.04,'#664127');
  } else if (kind === 'mushroom') {
    for (const x of [0,.14]) {
      const h = x ? .09 : .15;
      t.pole(.034,h,'#ffe7ba',x,h/2,0);
      t.pebble(.095,.067,.095,'#ce5126',x,h,0);
      t.pebble(.017,.01,.017,'#fff4d5',x+.032,h+.054,0);
    }
  } else if (kind === 'fern') {
    for (let i=0; i<6; i++) {
      const a = i*2.4, length = .3+rnd()*.22;
      const point = f => vec(cos(a)*length*f, length*sin(f*2.1)*.83, sin(a)*length*f);
      for (let j=1; j<=5; j++) {
        const mid = point(j/5), w = .11-.013*j;
        const leaf = new THREE.BufferGeometry();
        const tip = point(j/5+.09), base = point((j-1)/5);
        const out = vec(-sin(a)*w,.03,cos(a)*w);
        leaf.setFromPoints([base,mid.clone().add(out),tip,base,tip,mid.clone().sub(out)]);
        leaf.computeVertexNormals();
        t.add(leaf,j%2?'#70a842':'#59923e',0,0,0);
      }
    }
  } else if (kind === 'flower') {
    t.pole(.009,.31,'#679332',0,.155,0);
    for (let i = 0; i < 5; i++) {
      const a = TAU*i/5;
      const petal = light ? new THREE.OctahedronGeometry(1).scale(.05,.02,.028) : new THREE.IcosahedronGeometry(1).scale(.047,.019,.025);
      t.add(petal,'#fff6e0',.044*cos(a),.315,.044*sin(a),0,-a,.28);
    }
    t.pebble(.034,.034,.034,'#ffac24',0,.323,0);
  } else {
    const reed = kind === 'reed';
    for (let i = 0; i < (light ? 4 : 8); i++) {
      const a = i * 2.4, h = (.55 + .45*rnd()) * (reed ? .92 : .26);
      const r = .14*rnd(), w = light ? .03 : .018;
      const blade = new THREE.BufferGeometry();
      blade.setAttribute('position', new THREE.Float32BufferAttribute([
        r,0,-w, r,0,w, r+h*.31,h*.69,w, r+h*.31,h*.69,-w, r+h*.54,h,0
      ],3));
      blade.setIndex([0,1,2,0,2,3,3,2,4,2,1,0,3,2,0,4,2,3]);
      const faces = blade.toNonIndexed();
      faces.computeVertexNormals();
      t.add(faces,i%2?'#93ad42':'#688633',0,0,0,0,a);
      if (reed && i < 2) {
        t.pole(.012,h,'#8a9c3a',r,h/2,0);
        t.pole(.034,.19,'#874e2d',r,h,0);
      }
    }
  }
  return t.finish();
}

function plant(scene, uniforms, small, rnd, dockZ, ground, foliage) {
  const groups = new Map();
  function place(kind,x,y,z,h,shade = 1, width = 1) {
    if (!groups.has(kind)) groups.set(kind, []);
    groups.get(kind).push({x,y,z,h,shade,width,angle:rnd()*TAU});
  }
  // Far pines follow the actual relief of the first range, including the low passes.
  for (let i = 0; i < 1850; i++) {
    const a = rnd()*TAU, t = .13 + rnd()*.39;
    const [x,y,z] = ridge(a,t,0);
    if (y < WATER || noise(x*.077,z*.077) < .36) continue;
    place('forest',x,y-.6,z,2.3+rnd()*3.6,.55+rnd()*.55);
  }
  const clearDock = (x,z) => x > 5 && x < 19 && abs(z-dockZ)<3;
  for (let i = 0; i < 550; i++) {
    const x = rnd()*82-25, z = rnd()*79-62, y = elevation(x,z);
    if (y < WATER+.44 || clearDock(x,z) || (abs(x)<8 && z<6) || noise(x*.21,z*.21)<.34) continue;
    if (abs(x)<10 && z>-31) continue;
    const species = rnd()<.59 ? 'pine' : rnd()<.59 ? 'birch' : 'oak';
    place(species,x,y-.13,z,2.4+rnd()*4,.73+rnd()*.47,.75+rnd()*.46);
  }
  for (const [cx,cz,rx,rz] of islands) {
    for (let i=0;i<10;i++) {
      const x=cx+rx*(rnd()-.5)*1.14, z=cz+rz*(rnd()-.5)*1.14;
      place(i%4?'pine':'birch',x,elevation(x,z)-.19,z,1.7+rnd()*3.2,.74+rnd()*.35);
    }
    for (let i=0;i<22;i++) {
      const a=rnd()*TAU,x=cx+.82*rx*sin(a),z=cz+.82*rz*cos(a);
      place('stone',x,elevation(x,z)-.18,z,.42+rnd()*.98);
    }
  }
  // Smaller clumps near the glass frame the view without covering the project labels.
  for (const [x,z,h,kind] of [[8,-12,4.1,'birch'],[7.8,2,3.7,'oak'],[-7.8,-9,4,'birch'],
    [-9,-26,4.8,'pine'],[8,-31,3.8,'pine'],[-7,-33,3.4,'birch'],[9,-29,3.2,'birch']]) {
    place(kind,x,elevation(x,z)-.1,z,h);
  }
  for (let i = 0; i < 2100; i++) {
    const x = rnd()*54-23,z=rnd()*65-49,y=elevation(x,z);
    if ((abs(x)<5.6 && z>-32 && z<6) || abs(y-WATER)>.4 || clearDock(x,z)) continue;
    if (noise(x*.52,z*.52)>.46 && y>WATER-.24) {
      place('reed',x,y-.08,z,.55+rnd()*.74);
    } else {
      place('stone',x,y-.12,z,.38+rnd()*1.24,.67+rnd()*.61);
    }
  }
  for (let i=0;i<1050;i++) {
    const x = (rnd()<.5?-1:1)*(5.38+rnd()*9), z = rnd()*40-34, y=elevation(x,z);
    if (y<WATER+.42 || clearDock(x,z)) continue;
    const patch = noise(x*.55,z*.55);
    if (patch<.22) continue;
    if (rnd()<.18) {
      const k=rnd();
      const kind = k<.48?'fern':k<.73?'moss':k<.91?'mushroom':'log';
      place(kind,x,y-.025,z,.55+rnd()*.82);
    }
    const flowers = patch>.54 && rnd()<.54;
    for (let j=0;j<8;j++) {
      const px=x+.94*(rnd()-.5), pz=z+.94*(rnd()-.5);
      if (abs(px)<5.17) continue;
      const kind = flowers && j<3 ? 'flower':'grass';
      const shade = kind==='grass' ? .72+rnd()*.58 : [0xffbf73,0xfffaf0,0xc5b3ff,0xff9d99][i%4];
      place(kind,px,elevation(px,pz)-.03,pz,.65+rnd()*.85,shade);
    }
  }
  // Bake soft contact shadows directly into the meadow colors.
  const {position, color: shades} = ground.attributes;
  const {cols, rows} = ground.userData;
  const dxCell = (position.getX(cols) - position.getX(0))/cols;
  const dzCell = (position.getZ(0) - position.getZ(position.count-1))/rows;
  for (const kind of ['pine','birch','oak','stone','moss','log']) {
    for (const {x,z,h} of groups.get(kind) || []) {
      const radius = max(.48,h*.68);
      const cx = (x-position.getX(0))/dxCell, cz = (position.getZ(0)-z)/dzCell;
      const span = Math.ceil(radius/min(dxCell,dzCell));
      for (let row=max(0,Math.floor(cz)-span);row<=min(rows,cz+span);row++)
      for (let col=max(0,Math.floor(cx)-span);col<=min(cols,cx+span);col++) {
        const i = row*(cols+1)+col;
        const dx=position.getX(i)-x, dz=position.getZ(i)-z;
        if (abs(dx)>radius || abs(dz)>radius) continue;
        const ao = .44 + .56*smooth(Math.hypot(dx,dz)/radius,0,1);
        shades.setXYZ(i,shades.getX(i)*ao,shades.getY(i)*ao,shades.getZ(i)*ao);
      }
    }
  }
  const materials = new Map(), matrix = new THREE.Matrix4(), up = vec(0,1,0), q = new THREE.Quaternion();
  for (const [kind, list] of groups) {
    const woody = ['pine','oak','birch'].includes(kind);
    const wind = woody ? .023 : ['flower','reed','grass','fern'].includes(kind) ? .14 : 0;
    if (!materials.has(wind)) materials.set(wind,outdoorMaterial(uniforms,wind));
    const meadow = kind==='grass' || kind==='flower', variants = woody || meadow ? 2 : 1; // meadow: near the glass, then beyond it
    for (let v=0;v<variants;v++) {
      const geometry = woody ? tree(kind,rnd) : kind==='forest' ? distantPine() : groundCover(kind,rnd,meadow && v===1);
      const items = list.filter((p,i)=>(meadow ? +(abs(p.x)>8) : i%variants)===v && (!small || woody || i%3!==1));
      const mesh = new THREE.InstancedMesh(geometry, materials.get(wind), items.length);
      mesh.name = 'Alpine '+kind;
      items.forEach(({x,y,z,h,shade,width,angle},i)=>{
        mesh.setMatrixAt(i,matrix.compose(vec(x,y,z),q.setFromAxisAngle(up,angle),vec(h*width,h,h*width)));
        mesh.setColorAt(i,shade>2 ? color(shade) : color('#ffffff').multiplyScalar(shade));
      });
      if (woody || ['forest','stone','reed'].includes(kind)) mesh.layers.enable(1);
      foliage?.add(mesh, wind);
      scene.add(mesh);
    }
  }
}

function distantPine() {
  const t = model();
  t.add(new THREE.ConeGeometry(.23,.78,5,1,true),'#1f5144',0,.39,0);
  t.add(new THREE.ConeGeometry(.17,.63,5,1,true),'#326655',0,.68,0);
  return t.finish();
}

export function buildAlps(scene, sky, small, foliage) {
  let seed = 7541;
  const rnd = () => (seed = seed*16807%2147483647)/2147483647;
  const uniforms = { ...sky, lightDir: {value:vec()}, sunlight: {value:color('#ffffff')},
    haze: {value:color('#ffffff')}, level: {value:WATER} };
  const peaks = outdoorMaterial(uniforms,0,true), earth = outdoorMaterial(uniforms);
  for (let layer=0;layer<3;layer++) {
    const g = grid(small?288:536,small?17:29,(u,t)=>ridge(u*TAU,t,layer),mountainColor,true);
    const range = new THREE.Mesh(g,peaks);
    range.name = ['Wooded foothills','Granite ridge','Snow peaks'][layer];
    range.layers.enable(1);
    scene.add(range);
  }
  const ground = grid(small?134:208,small?130:204,(u,v)=>{
    const x = -32+96*u,z = 25-92*v;
    return [x,elevation(x,z),z];
  },meadowColor);
  const meadow = new THREE.Mesh(ground,earth);
  meadow.name = 'g_meadow';
  meadow.layers.enable(1);
  scene.add(meadow);

  const dockZ = -9.5;
  const [deck,hull] = jetty();
  const boat = new THREE.Mesh(hull,earth);
  boat.layers.enable(1);
  const drift = boat.clone();
  drift.scale.setScalar(.85);
  scene.add(boat,drift);
  const dock = new THREE.Mesh(deck,earth);
  dock.name = 'Cedar dock and rowboat';
  dock.position.set(9.55,WATER,dockZ);
  dock.layers.enable(1);
  scene.add(dock);
  plant(scene,uniforms,small,rnd,dockZ,ground,foliage);
  const reflect = addLake(scene,uniforms,small);
  const update = (renderer,camera,dome,sun,s) => {
    uniforms.lightDir.value.subVectors(sun.position,sun.target.position).normalize();
    uniforms.sunlight.value.copy(sun.color).multiplyScalar(sun.intensity*.36);
    uniforms.haze.value.copy(scene.fog.color).lerp(sky.h.value,.22);
    const t = sky.uT.value;
    drift.position.set(6*sin(t*.055),WATER+.045*sin(t*1.55),-43+2*cos(t*.055));
    drift.rotation.set(.03*sin(t),.22*sin(t*.055),.03*cos(t));
    boat.position.set(14.89+.08*sin(.65*t),WATER+.04*sin(t*1.72),dockZ+1.72+.08*cos(.81*t));
    boat.rotation.set(.046*sin(1.42*t),.05*cos(.53*t),.019*sin(t));
    reflect(renderer,camera,dome,s);
  };
  update.resize = reflect.resize;
  return update;
}
