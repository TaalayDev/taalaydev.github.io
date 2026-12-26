import * as THREE from 'three';

// The lake and the sky use the same bearing for the path of light.
export function skyMaterial(uniforms) {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms,
    vertexShader: `
      varying vec3 d;
      void main(){
        d=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec3 d;
      uniform vec3 z,m,h,g,orb;
      uniform float n,uT,overcast;
      float hash(vec2 p){
        vec3 r=fract(p.xyx*vec3(.1031,.103,.0973));
        r+=dot(r,r.yzx+33.33);
        return fract((r.x+r.y)*r.z);
      }
      float noise2d(vec2 p){
        vec2 i=floor(p), f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
                   mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
      }
      float clouds(vec2 p){
        return .54*noise2d(p)+.27*noise2d(p*2.1)+.13*noise2d(p*4.4)+.06*noise2d(p*9.);
      }
      void main(){
        vec3 v=normalize(d);
        float y=max(v.y,0.);
        vec3 c=mix(h,m,smoothstep(0.,.22,y));
        c=mix(c,z,smoothstep(.16,.75,y));
        float dist=length(v-orb);
        float night=smoothstep(.34,.86,n);
        float radius=mix(.026,.033,night);
        float light=1.-smoothstep(.04,.42,n)+night;
        vec3 rim=mix(g,vec3(.29,.59,1.),night);
        c+=rim*light*(.74*exp(-dist*5.)+.96*exp(-dist*22.))*(1.-.88*night);

        if(n>.01 && y>.01){
          // Soft folds of the aurora spread across the northern horizon.
          float aX=v.x*5.+uT*.045;
          float fold=.31+.065*sin(aX)+.042*sin(2.8*aX+uT*.13);
          float curtain=exp(-abs(y-fold)*mix(36.,9.,step(fold,y)));
          float threads=.38+.62*noise2d(vec2(aX*17.,uT*.18));
          c+=mix(vec3(.015,.46,.28),vec3(.18,.08,.47),smoothstep(0.,.16,y-fold))
            *curtain*threads*night*smoothstep(.25,.92,-v.z);
          float band=pow(max(0.,1.-abs(dot(v,normalize(vec3(.75,.35,.35))))*2.2),3.);
          c+=n*band*vec3(.04,.062,.108);
          vec2 p=v.xy*175.;
          float seed=hash(floor(p));
          float star=(1.-smoothstep(.0,.32,length(fract(p)-.5)))*step(.976,seed);
          c+=n*star*vec3(1.4,1.65,2.)*(.74+.26*sin(uT*1.6+seed*900.))*smoothstep(.05,.24,y);

          // A short trail fades out before the next crossing.
          float a=mod(uT+4.,15.);
          if(a<1.5 && v.z<0.){
            vec2 path=normalize(vec2(.91,-.41));
            vec2 q=v.xy-orb.xy-vec2(-.32,.157);
            float tail=a*.34-dot(q,path);
            float width=abs(dot(q,vec2(-path.y,path.x)));
            c+=vec3(.76,.9,1.)*night*smoothstep(0.,.22,a)*(1.-smoothstep(.88,1.5,a))
              *step(0.,tail)*exp(-max(tail,0.)*24.-width*730.);
          }
        }
        if(dist<radius+.002){
          vec2 uv=(v.xy-orb.xy)/radius;
          float maria=smoothstep(.44,.69,clouds(uv*2.3+7.));
          vec3 disc=mix(vec3(5.,3.6,1.85),vec3(1.6,1.93,2.)*(1.-.46*maria-.2*uv.x),night);
          c=mix(c,disc,light*(1.-smoothstep(radius-.001,radius+.001,dist)));
        }
        if(y>.035){
          vec2 p=v.xz/(y+.085)*vec2(1.8,1.45);
          float field=clouds(p+vec2(.022,.004)*uT);
          float cover=smoothstep(.46,.72,field+.21*overcast)*smoothstep(.035,.16,y);
          vec3 vapour=mix(h*1.18+g*.39,m*.63,smoothstep(.57,.84,field+.13*overcast));
          c=mix(c,vapour,cover*mix(.74,.19,night));
        }
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
}

// Model one half of each silhouette. Mirrored instances hinge at the body.
function wings(scene, count, panels, name) {
  const positions = [], colors = [];
  for (const [color, points] of panels) {
    const tint = new THREE.Color(color);
    for (let j = 2; j < points.length; j++) {
      for (const [x,y,z] of [points[0], points[j-1], points[j]]) {
        positions.push(x,y,z);
        colors.push(tint.r,tint.g,tint.b);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors,3));
  const mesh = new THREE.InstancedMesh(geometry,
    new THREE.MeshBasicMaterial({ vertexColors:true, side:THREE.DoubleSide }), count*2);
  mesh.frustumCulled = false;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.name = name;
  scene.add(mesh);
  return mesh;
}

export function wildlife(scene) {
  const flock = wings(scene, 5, [
    ['#28394a', [[0,0,-.32],[.09,0,-.05],[.04,0,.27],[0,0,.33]]],
    ['#384456', [[0,0,-.09],[.38,.11,-.14],[.46,.1,.055],[0,0,.14]]],
    ['#293447', [[.38,.11,-.14],[.76,.04,.12],[.46,.1,.055]]],
  ], 'Swallows over the lake');
  const beds = [[-2.25,1.23,-.27], [1.1,.84,-5.65], [-2.46,.87,-5.9],
    [3.05,.89,-12.3], [2.1,.72,-10.9], [-3.2,.97,-19.7]];
  const butterflies = wings(scene, beds.length, [
    ['#31212b', [[0,0,-.35],[.07,0,-.21],[0,0,.45]]],
    ['#ffb22e', [[0,0,-.15],[.75,0,-.51],[.85,0,-.35],[.75,0,.03],[0,0,.08]]],
    ['#362535', [[.75,0,-.51],[.83,0,-.68],[1,0,-.47],[.85,0,-.35]]],
    ['#462638', [[.85,0,-.35],[1,0,-.47],[.83,0,.03],[.75,0,.03]]],
    ['#ff7932', [[0,0,.08],[.75,0,.03],[.53,0,.45],[.34,0,.5],[0,0,.26]]],
    ['#462638', [[.53,0,.45],[.61,0,.53],[.32,0,.62],[.34,0,.5]]],
  ], 'Butterflies in the flower beds');
  const pivot = new THREE.Object3D();
  function pair(mesh,i,x,y,z,yaw,pitch,angle,size) {
    pivot.position.set(x,y,z);
    for (let j=0; j<2; j++) {
      const side = j ? -1 : 1;
      pivot.rotation.set(pitch,yaw,side*angle,'YXZ');
      pivot.scale.set(side*size,size,size);
      pivot.updateMatrix();
      mesh.setMatrixAt(2*i+j,pivot.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }
  const visitor = new THREE.Vector3();
  return (t,night,pip,inspect) => {
    const fade = 1-THREE.MathUtils.smoothstep(night,.08,.42);
    flock.visible = butterflies.visible = fade>0;
    if (!fade) return;
    for (let i=0; i<5; i++) {
      const a = t*.13 - i*.052;
      const flap = Math.sin(t*9+i*4)*(.28+.25*Math.sin(t*1.7+i));
      pair(flock,i, 28*Math.sin(a), 8.1+.52*Math.sin(t*1.6+i)+.32*i,
        -45+10*Math.cos(a)+i%2*1.8, Math.atan2(-28*Math.cos(a),10*Math.sin(a)),
        -.09,flap,.76*fade);
    }
    beds.forEach(([x,y,z],i) => {
      const a=t*(.81+i*.047)+i*3;
      visitor.set(x+.29*Math.sin(a),y+.15*Math.sin(a*2)+.045*Math.sin(t*5),z+.21*Math.cos(a));
      if (i===0 && inspect>.001) {
        const perch=pip.localToWorld(new THREE.Vector3(-.43,1.43+.04*Math.sin(t*5),.42));
        visitor.lerp(perch,inspect);
      }
      pair(butterflies,i,visitor.x,visitor.y,visitor.z,a-1.57,.48,.69+.59*Math.sin(t*22+i),.097*fade);
    });
  };
}
