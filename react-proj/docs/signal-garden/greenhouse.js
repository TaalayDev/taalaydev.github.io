import * as T from 'three';

export function daylightControls(redraw) {
  const inputs = document.querySelectorAll('[data-light]');
  let mode = '', light;
  for (const input of inputs) {
    input.value = mode;
    input.onchange = () => {
      mode = input.value;
      for (const other of inputs) other.value = mode;
      redraw();
    };
  }
  return (s, dt, calm) => {
    const goal = mode === '' ? s : Number(mode);
    light = calm || light == null ? goal : T.MathUtils.damp(light,goal,5,dt);
    return light;
  };
}

export function greenhouse(scene,pane,sky) {
  const glass = pane.material;
  const base = glass.onBeforeCompile;
  glass.customProgramCacheKey = ()=>'rain-glass';
  glass.onBeforeCompile = shader=>{
    base(shader);
    shader.uniforms.rain=sky.overcast;
    shader.uniforms.clockTime=sky.uT;
    shader.vertexShader='varying vec3 glassPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      glassPoint=(modelMatrix*vec4(transformed,1.)).xyz;`);
    shader.fragmentShader='varying vec3 glassPoint; uniform float rain,clockTime;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      if(rain>.01){
        vec2 p=vec2(glassPoint.x+glassPoint.z,glassPoint.y)*vec2(10.,3.);
        float seed=fract(sin(floor(p.x)*71.3)*571.7);
        p.y+=seed*18.+clockTime*(.19+.54*seed);
        vec2 q=fract(p)-.5;
        float drop=1.-smoothstep(.055,.12,length(q*vec2(1.,2.1)));
        float trail=(1.-smoothstep(.01,.047,abs(q.x)))*(1.-smoothstep(.01,.38,q.y))*step(0.,q.y);
        float mask=rain*step(.53,seed)*(drop+.26*trail);
        diffuseColor.a+=mask*.52;
        outgoingLight+=vec3(.64,.83,1.)*mask;
      }
      #include <opaque_fragment>`);
  };
  // Integrate the light path through a soft cylinder along the viewing ray.
  const material=new T.ShaderMaterial({
    uniforms:sky, transparent:true, blending:T.AdditiveBlending, depthWrite:false,
    vertexShader:`
      varying vec3 local,eye;
      void main(){
        local=position;
        eye=(inverse(modelViewMatrix)*vec4(0.,0.,0.,1.)).xyz;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec3 local,eye;
      uniform float n,overcast,uT;
      uniform vec3 g;
      void main(){
        vec3 ray=normalize(local-eye);
        float r=length(ray.xz);
        float dist=abs(local.x*ray.z-local.z*ray.x)/max(.001,r);
        float intensity=pow(max(0.,1.-dist*dist),2.)*smoothstep(.0,.25,r);
        intensity*=(1.-smoothstep(.28,.5,abs(local.y)))*(1.-n)*(1.-overcast);
        gl_FragColor=vec4(g,intensity*(.065+.018*sin(uT*.59+local.y)));
      }`
  });
  const geo=new T.CylinderGeometry(1,1,1,20,1,true);
  for(const [x,z,r] of [[-.9,-2,.45],[.3,-3,.19],[1.2,-6,.53],[-1,-12,.39],[1,-17,.62],[-2,-20,.24]]){
    const beam=new T.Mesh(geo,material);
    beam.position.set(x,2.1,z);
    beam.rotation.z=.63;
    beam.scale.set(r,7,r);
    scene.add(beam);
  }
}
