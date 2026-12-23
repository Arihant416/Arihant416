import * as T from 'three';

// Studio strips reflected in the metal. Work directly in display colours
// so that no external HDRI, lights or postprocessing passes are needed.
const vertexShader = `
varying vec3 n;
varying vec3 pos;
varying vec2 tex;
void main() {
  n = normalMatrix * normal;
  pos = (modelViewMatrix * vec4(position,1.)).xyz;
  tex = uv;
  gl_Position = projectionMatrix * vec4(pos,1.);
}`;

const fragmentShader = `
uniform float night;
uniform int finish;
varying vec3 n;
varying vec3 pos;
varying vec2 tex;
float band(float x, float width, float softness){
  return 1.-smoothstep(width,width+softness,abs(x));
}
void main(){
  vec3 N=normalize(n), V=normalize(-pos), R=reflect(-V,N);
  float rim=pow(1.-clamp(dot(N,V),0.,1.),3.);
  float key=dot(R,normalize(vec3(-.55,.85,.18)));
  float strip=band(key-.52,.034,.065);
  float bounce=band(key+.62,.028,.08);
  float windowLight=smoothstep(.74,.93,key);
  float edge=band(R.x-.78,.016,.045);
  float ground=band(key+.25,.11,.24);
  float grad=.21+.47*smoothstep(-.45,.45,key)+.14*R.x;
  vec3 silver=mix(vec3(.91,.94,1.),vec3(.53,.61,.78),night);
  vec3 c=silver*(grad+.24*ground-.20*band(key-.21,.06,.16));
  c+=windowLight*.6+strip*.44+bounce*.38+edge*.55+rim*.20;
  c*=.88+.12*N.y;
  if(finish==1) {
    // Cobalt enamel with a darker centre and blue light at the lower edge.
    c=mix(vec3(.012,.036,.30),vec3(.03,.27,1.),.5+.5*N.y);
    c+=vec3(.015,.20,.57)*(rim+ground*.42+bounce*.68);
    c+=vec3(.55,.7,1.)*(windowLight*.66+strip*.23+edge*.34);
    c+=.65*smoothstep(.97,.997,key);
  }
  if(finish==2) c=c*.22+vec3(.02,.03,.055)+rim*.27;
  if(finish==3) {
    // Machined index marks on the face of a lathed ring.
    float ticks=abs(fract(tex.x*120.+.5)-.5);
    float major=abs(fract(tex.x*12.+.5)-.5);
    float mark=band(ticks,.038,.035)*smoothstep(.634,.65,tex.y)*
      (1.-smoothstep(.692,.70,tex.y-0.036*band(major,.013,.01)));
    c=mix(c,vec3(.05,.07,.11),mark);
  }
  if(finish==4) c=vec3(.12,.34,1.)+rim*.6;
  float grain=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.545);
  gl_FragColor=vec4(c+(grain-.5)*.024,1.);
}`;

const tau = Math.PI * 2;
const clamp = x => Math.min(1, Math.max(0, x));
const ease = x => x*x*(3-2*x);

function sculpture(scene, night) {
  const materials = Array.from({length:5}, (_,finish) => new T.ShaderMaterial({
    uniforms:{ night, finish:{value:finish} }, vertexShader, fragmentShader,
  }));
  const group = parent => {
    const obj = new T.Group();
    parent.add(obj);
    return obj;
  };
  const mesh = (parent, geo, finish=0) => {
    const obj = new T.Mesh(geo, materials[finish]);
    parent.add(obj);
    return obj;
  };
  const ring = (parent,r,t,f=0) => mesh(parent,new T.TorusGeometry(r,t,16,144),f);
  const sphere = new T.SphereGeometry(1,64,40);
  function ball(parent,r,f) {
    const obj=mesh(parent,sphere,f);
    obj.scale.setScalar(r);
    return obj;
  }
  function bezel(parent,r,w,h,finish) {
    const b=.019;
    const profile=[[r-w,-h+b],[r-w,h-b],[r-w+b,h],[r+w-b,h],[r+w,h-b],
      [r+w,-h+b],[r+w-b,-h],[r-w+b,-h],[r-w,-h+b]];
    const geo=new T.LatheGeometry(profile.reverse().map(([x,y])=>new T.Vector2(x,y)),240);
    geo.rotateX(Math.PI/2);
    mesh(parent,geo,finish);
    ring(parent,r+w,.012,2);
    ring(parent,r-w+.016,.009,2).position.z=h;
  }

  const frame=group(scene);
  const outer=group(frame);
  bezel(outer,1.92,.14,.117,3);
  ring(outer,1.72,.017);
  ring(outer,2.12,.012);
  const middle=group(outer);
  bezel(middle,1.50,.092,.105,0);
  ring(middle,1.36,.023,2);
  ring(middle,1.32,.009,4);
  const core=group(middle);
  ball(core,.79,1);
  ring(core,.87,.016);
  ring(core,.97,.045);
  ring(core,1.06,.012,2);
  for(const sign of [-1,1]){
    // Axles and inset collars join adjacent gimbals.
    const pivot=group(outer);
    pivot.position.x=sign*1.69;
    pivot.rotation.y=Math.PI/2;
    bezel(pivot,.145,.05,.18,2);
    ring(pivot,.20,.02).position.z=.09;
    ball(pivot,.145,0).position.z=sign*.165;
    const axle=group(middle);
    axle.position.y=sign*1.22;
    axle.rotation.x=Math.PI/2;
    bezel(axle,.10,.035,.19,0);
    ring(axle,.14,.024,2);
  }
  const orbit=group(frame);
  // Two guide rails with a pivoting diverter at the near side.
  const radius=2.26;
  for (const offset of [-.058,.058]) ring(orbit,radius+offset,.016);
  const bearing=ball(orbit,.142,1);
  const gate=group(orbit);
  gate.position.y=-radius-.19;
  const arm=mesh(gate,new T.BoxGeometry(.32,.046,.05),2);
  arm.position.set(.14,0,.08);
  ball(gate,.065,0).position.z=.09;
  for(let i=0;i<8;i++){
    const a=i*tau/8;
    const clip=mesh(orbit,new T.BoxGeometry(.158,.042,.04),0);
    clip.position.set(radius*Math.cos(a),radius*Math.sin(a),-.015);
    clip.rotation.z=a;
  }
  return (t,open,scroll,turn,tilt)=>{
    frame.rotation.set(.08+tilt+scroll*.43,turn+.22*scroll,-.51+scroll*.45);
    outer.rotation.set(.33,.54+.16*Math.sin(t*.34)+open*.75,0);
    middle.rotation.x=-1.08+.25*Math.cos(t*.42)+open*1.7;
    core.rotation.y=-.84+.44*Math.sin(t*.42)+open;

    orbit.rotation.set(-1.22+scroll*.8,.14,.04);
    const a=t*.73-1.12;
    bearing.position.set(radius*Math.cos(a),radius*Math.sin(a),.145+open*.55);
    const distance=Math.acos(Math.cos(a+Math.PI/2));
    gate.rotation.z=1.2*(1-ease(clamp(2.4-distance*4)));
    frame.scale.setScalar(1-open*.13-scroll*.13);
  };
}

export function mount(node, fallback) {
  const renderer=new T.WebGLRenderer({alpha:true,antialias:true});
  const canvas=renderer.domElement;
  const scene=new T.Scene();
  const camera=new T.PerspectiveCamera(32,1,.1,30);
  camera.position.z=9.45;
  const night={value:document.documentElement.dataset.theme==='dark'?1:0};
  const pose=sculpture(scene,night);
  const events=new AbortController();
  const on=(el,type,fn)=>el.addEventListener(type,fn,{signal:events.signal});
  let visible=false, paused=false, raf=0, last=0, elapsed=0, progress=0;
  let slowFrames=0;
  let grab=null, yaw=0, pitch=0, x=0, y=0, target=night.value;
  let intro=!location.hash && scrollY<2 && performance.now()<2400;
  try {
    if(sessionStorage.getItem('kinetic-seen')) intro=false;
  } catch { intro=false; }
  function draw(now) {
    raf=0;
    const dt=last?Math.min(.05,(now-last)/1000):0;
    if(last && !paused && visible) {
      slowFrames = now-last > 80 ? slowFrames+1 : 0;
      if(slowFrames>=10) { fallback(); return; }
    }
    last=now;
    if(!paused) elapsed+=dt;
    const mix=1-Math.exp(-dt*8);
    yaw+=(x-yaw)*mix;
    pitch+=(y-pitch)*mix;
    night.value+=(target-night.value)*mix;
    if(intro && elapsed>1.55) intro=false;
    pose(elapsed,intro?1-ease(clamp(elapsed/1.55)):0,paused?0:progress,yaw,pitch);
    // Arc above the track as the Experience heading enters the page.
    const angle = paused ? 0 : progress*.39;
    camera.position.set(0, -9.45*Math.sin(angle), 9.45*Math.cos(angle));
    camera.lookAt(0,0,0);
    renderer.render(scene,camera);
    if(!paused && visible && !document.hidden) raf=requestAnimationFrame(draw);
  }
  function schedule(){
    if(visible && !document.hidden && !raf) raf=requestAnimationFrame(draw);
  }
  function sync(){
    if(!visible || document.hidden){
      slowFrames=0;
      cancelAnimationFrame(raf);
      raf=last=0;
    } else schedule();
  }
  function measure(){
    const box=node.getBoundingClientRect();
    const size=Math.round(Math.min(1200,box.width*Math.min(1.65,devicePixelRatio)));
    if(size && canvas.width!==size) renderer.setSize(size,size,false);
    // Resolve the tracking shot before the object exits the viewport.
    const distance = Math.max(0, Math.min(scrollY, innerHeight*.46-box.top-box.height*.5));
    progress=ease(clamp(distance/Math.max(1,box.height*.51)));
    schedule();
  }
  function skip(){intro=false}
  function release(){grab=null;x=y=0}
  on(window,'keydown',skip);
  on(window,'pointerdown',skip);
  on(window,'scroll',()=>{skip();if(visible) measure()});
  on(document,'visibilitychange',sync);
  on(canvas,'webglcontextlost',fallback);
  on(canvas,'pointerdown',e=>{
    if(paused || !e.isPrimary) return;
    canvas.setPointerCapture(e.pointerId);
    grab=e.clientX;
  });
  on(canvas,'pointermove',e=>{
    if(paused || !e.isPrimary) return;
    if(grab!==null) x=Math.max(-.9,Math.min(.9,(e.clientX-grab)*.006));
    else if(e.pointerType==='mouse'){
      x=(e.offsetX/node.clientWidth-.5)*.32;
      y=(e.offsetY/node.clientHeight-.5)*.22;
    }
  });
  on(canvas,'pointerleave',release);
  on(canvas,'pointercancel',release);
  on(canvas,'lostpointercapture',release);
  const resize=new ResizeObserver(measure);
  const watch=new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting;
    if(visible) {
      try { sessionStorage.setItem('kinetic-seen','1'); } catch { /* private browsing */ }
      measure();
    }
    sync();
  });
  node.append(canvas);
  measure();
  draw(performance.now());
  resize.observe(node);
  watch.observe(node);
  return {
    update(dark,freeze){
      target=Number(dark);
      paused=freeze;
      last=0;
      if(paused){night.value=target;skip();release();yaw=pitch=0}
      schedule();
    },
    dispose(){
      events.abort();
      watch.disconnect();
      resize.disconnect();
      cancelAnimationFrame(raf);
      const resources=new Set();
      scene.traverse(o=>{
        if(o.isMesh) resources.add(o.geometry).add(o.material);
      });
      resources.forEach(resource=>resource.dispose());
      renderer.dispose();
      canvas.remove();
    },
  };
}
