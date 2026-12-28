// Draws the cast (WebGL 2, no library) on a see-through canvas that lies between the paper and
// the small print. Five steps a frame:
//   1. the sun's view of the scene (for shadows)
//   2. a map of heights from above (for the light that comes from the whole sky)
//   3. a light map of the floor: soft sun shadows that widen with distance, and contact shade
//   4. the floor's shade, the pools of light under lamps, the blocks, the letters
//   5. a halo round every lamp
import { M, ST, clamp, cross, dot, mix, unit } from './cast.js';
import { solid } from './solid.js';

const HEAD = '#version 300 es\nprecision highp float;precision highp int;\n';
const REACH = 14; // the lit part of the floor: 28 by 28
const TALL = 9; // heights are measured up to here

const PIECE = `
layout(location=0)in vec3 dir;layout(location=1)in vec3 sgn;
layout(location=2)in vec4 i0;layout(location=3)in vec4 i1;layout(location=4)in vec4 i2;layout(location=5)in vec4 i3;layout(location=6)in vec4 i4;
uniform vec4 BALL,SPIN;
vec3 rot(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
void piece(out vec3 p,out vec3 n){
 vec3 h=i2.xyz;float r=min(i0.w,min(h.x,min(h.y,h.z)));vec3 l=sgn*(h-r)+dir*r;
 p=i0.xyz+rot(i1,l);n=rot(i1,dir);
 if(i4.x>0.){ // a panel of the ball: the box is wrapped round it
  float f=i4.y,s=f<2.5?1.:-1.;f=mod(f,3.);
  vec3 N=(f<.5?vec3(1,0,0):f<1.5?vec3(0,1,0):vec3(0,0,1))*s,A=f<.5?vec3(0,1,0):f<1.5?vec3(0,0,1):vec3(1,0,0),B=cross(N,A);
  vec2 g=tan(i4.zw+l.xy/BALL.w);vec3 d=normalize(N+A*g.x+B*g.y),X=normalize(A-d*dot(A,d)),Y=cross(d,X);
  p=mix(p,BALL.xyz+rot(SPIN,d*(BALL.w+l.z)),i4.x);n=normalize(mix(n,rot(SPIN,X*dir.x+Y*dir.y+d*dir.z),i4.x));
 }
}`;
// a letter of the name: `place` turns, scales and moves it; `lens` pins it to the glass (the header)
const LETTER = `
layout(location=0)in vec4 a0;layout(location=1)in vec3 a1;uniform mat4 AT;
void piece(out vec3 p,out vec3 n){p=(AT*vec4(a0.xyz*2.,1.)).xyz;n=normalize(mat3(AT)*a1);}`;
// how much of the sky a point sees: look outwards in eight directions for anything taller
const SKYLIGHT = `
uniform sampler2D HM;uniform float RING;
float tall(vec2 p,float l){vec4 t=textureLod(HM,p/${(REACH * 2).toFixed(1)}+.5,l);return (t.r+t.g/255.)*${TALL.toFixed(1)};}
float sky(vec3 p,vec3 n){
 float o=0.,w=.0001;p.xz+=n.xz*.07;
 for(float i=0.;i<RING;i++){float a=(i+.5)/RING*6.2831853;vec2 d=vec2(cos(a),sin(a));float f=max(0.,max(n.y,0.)*.55+dot(n.xz,d)*.85+.06),t=0.;
  t=max(t,(tall(p.xz+d*.16,0.)-p.y)/.22);t=max(t,(tall(p.xz+d*.42,1.)-p.y)/.5);t=max(t,(tall(p.xz+d*1.,2.)-p.y)/1.1);t=max(t,(tall(p.xz+d*2.2,3.)-p.y)/2.4);
  o+=f*t/sqrt(1.+t*t);w+=f;}
 return 1.-o/w;}`;
const COLOUR = `
vec3 toS(vec3 c){c=clamp(c,0.,1.);return mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));}
float grain(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))))-.5;}`;

const vsMain = (kind) => `${HEAD}${kind}${SKYLIGHT}
uniform mat4 VP,LP;${kind === LETTER ? 'uniform vec4 TINT;uniform vec2 FEEL;' : ''}
out vec3 vP,vN;out vec4 vL;out float vA;flat out vec4 vC;flat out vec2 vG;
void main(){vec3 p,n;piece(p,n);vP=p;vN=n;vL=LP*vec4(p+n*.03,1.);vA=sky(p,n);${kind === LETTER ? 'vC=TINT;vG=FEEL;' : 'vC=i3;vG=vec2(i2.w,0.);'}gl_Position=VP*vec4(p,1.);}`;
const FS = `${HEAD}precision highp sampler2DShadow;in vec3 vP,vN;in vec4 vL;in float vA;flat in vec4 vC;flat in vec2 vG;out vec4 o;
uniform vec3 EYE,SUN,BG,KEY;uniform float NIGHT,LAMPS,CUT;uniform sampler2DShadow SM;${COLOUR}
void main(){
 if(vP.y<CUT)discard;
 vec3 n=normalize(vN),V=normalize(EYE-vP);float nl=dot(n,SUN);
 vec3 q=vL.xyz*.5+.5;float b=.0011+.0022*(1.-clamp(nl,0.,1.)),sh=0.;
 for(int i=0;i<12;i++){float a=float(i)*2.39996+grain(gl_FragCoord.xy)*3.;sh+=textureLod(SM,vec3(q.xy+vec2(cos(a),sin(a))*sqrt(float(i)+.5)*.00052,q.z-b),0.);}sh/=12.;
 sh=mix(1.,sh,step(max(abs(q.x-.5),abs(q.y-.5)),.5));
 float dif=smoothstep(-.18,1.,nl)*mix(.06,1.,sh),up=n.y*.5+.5,a=mix(vA,1.,.08);
 vec3 paper=BG*mix(.95,.6,NIGHT);
 // light from the sky, and light the coloured floor throws back up
 vec3 amb=mix(BG,vec3(1),mix(.6,.35,NIGHT))*smoothstep(-.1,1.,up)*mix(.6,.5,NIGHT)*a;
 amb+=paper*(1.-up)*mix(.5,1.,smoothstep(0.,1.4,vP.y))*mix(.75,1.,a)*.8;
 vec3 c=vC.rgb*(amb+KEY*dif);
 // lamps: at night the coloured pieces give their own light
 float lamp=vC.w*mix(.16,1.,NIGHT)*LAMPS;c+=vC.rgb*lamp*(1.6+.9*max(dot(n,V),0.));
 // the studio in the polish: a wide soft box on the sun's side, the sky above
 float fr=pow(1.-max(dot(n,V),0.),4.);vec3 r=reflect(-V,n);
 float box=smoothstep(.34,.12,abs(dot(r,normalize(vec3(SUN.z,0.,-SUN.x)))-.08))*smoothstep(-.05,.45,dot(r,SUN));
 c+=(mix(BG,vec3(1),.55)*smoothstep(-.1,.7,r.y)*mix(1.,.35,NIGHT)+KEY*box*.9)*mix(.35,1.,sh)*a*vG.x*(.045+.42*fr);
 c+=KEY*sh*pow(max(dot(n,normalize(SUN+V)),0.),mix(24.,140.,vG.x))*vG.x*.5;
 // the grade: deeper shade keeps its colour, highlights roll off like film
 float y=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(y),c,1.+.16*smoothstep(.5,0.,y));
 vec3 k=max(c-.7,0.);c=min(c,vec3(.7))+.3*(1.-exp(-k/.4));
 c=mix(c,vC.rgb,vG.y); // 1: printed ink, not lit at all
 o=vec4(toS(c)+grain(gl_FragCoord.xy)/255.,1.);}`;
const vsDepth = (kind) => `${HEAD}${kind}uniform mat4 LP;out float vY;void main(){vec3 p,n;piece(p,n);vY=p.y;gl_Position=LP*vec4(p,1.);}`;
const FD = `${HEAD}in float vY;out vec4 o;void main(){if(vY<-.02)discard;o=vec4(1.);}`;
const vsTop = (kind) => `${HEAD}${kind}out float vY;void main(){vec3 p,n;piece(p,n);vY=p.y;gl_Position=vec4(p.xz/${REACH.toFixed(1)},1.-2.*clamp(p.y/${TALL.toFixed(1)},0.,1.),1.);}`;
const FT = `${HEAD}in float vY;out vec4 o;void main(){float h=clamp(vY/${TALL.toFixed(1)},0.,.9999)*255.;o=vec4(floor(h)/255.,fract(h),0.,1.);}`;
const VQ = `${HEAD}out vec2 p;void main(){p=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;gl_Position=vec4(p,0.,1.);}`;
// the floor's light map: how much sun arrives (red, with blue as its fine part) and how much sky
// (green and alpha); eight bits alone would show as rings on plain paper
const FF = `${HEAD}precision highp sampler2DShadow;in vec2 p;out vec4 o;uniform sampler2DShadow SM;uniform sampler2D SR;uniform mat4 LP;uniform float WIDE;${SKYLIGHT}
void main(){vec3 w=vec3(p.x,0.,p.y)*${REACH.toFixed(1)};vec3 q=(LP*vec4(w,1.)).xyz*.5+.5;
 float d=0.,c=0.;for(int x=-2;x<=2;x++)for(int y=-2;y<=2;y++){float z=textureLod(SR,q.xy+vec2(x,y)*.0074,0.).r,h=step(z,q.z-.0012);d+=(q.z-z)*h;c+=h;}
 float s=1.;if(c>0.){float g=clamp(d/c*WIDE,.0006,.0125),t=0.,v=0.;for(int x=-3;x<=3;x++)for(int y=-3;y<=3;y++){float r2=float(x*x+y*y),k=exp(-r2*.2);t+=k*textureLod(SM,vec3(q.xy+vec2(x,y)*g*.42,q.z-.0011),0.);v+=k;}s=t/v;}
 vec2 l=clamp(vec2(s,sky(w+vec3(0.,.01,0.),vec3(0.,1.,0.))),0.,.9999)*255.;o=vec4(floor(l)/255.,fract(l));}`;
const VG = `${HEAD}uniform mat4 VP;out vec2 p;void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;p=q*${REACH.toFixed(1)};gl_Position=VP*vec4(p.x,0.,p.y,1.);}`;
const FG = `${HEAD}in vec2 p;out vec4 o;uniform sampler2D FM;uniform vec3 SH;uniform float DEEP,NIGHT;${COLOUR}
void main(){vec2 u=p/${(REACH * 2).toFixed(1)}+.5;vec4 f=texture(FM,u);vec2 l=f.rg+f.ba/255.;float y=l.g*2.;for(int i=0;i<4;i++){vec2 d=(i<2?vec2(1.,.42):vec2(-.42,1.))*(i%2==0?1.:-1.)*.0052;vec4 t=textureLod(FM,u+d,0.);y+=t.g+t.a/255.;}l.g=y/6.;float e=smoothstep(1.,.72,length(p)/${REACH.toFixed(1)});
 float k=((1.-l.r)*mix(.62,.4,NIGHT)+(1.-l.g)*mix(.62,.8,NIGHT))*DEEP*e;k=clamp(k+grain(gl_FragCoord.xy)/255.*step(.004,k),0.,.96);o=vec4(toS(SH)*k,k);}`;
// lamps: a pool of light on the floor under each, and a halo round it
const VO = `${HEAD}layout(location=2)in vec4 i0;layout(location=4)in vec4 i2;layout(location=5)in vec4 i3;uniform mat4 VP;uniform vec3 RT,UPV;uniform float POOL,LAMPS;out vec2 p;out vec3 c;
void main(){p=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;float e=i3.w*LAMPS*smoothstep(-.1,.02,i0.y+i2.y),s=max(i2.x,max(i2.y,i2.z));c=i3.rgb*e;
 vec3 w=POOL>.5?vec3(i0.x,.004,i0.z)+vec3(p.x,0.,p.y)*(s*1.6+1.1+i0.y*.7):i0.xyz+(RT*p.x+UPV*p.y)*(s*1.5+.75);
 if(POOL>.5)c*=.5/(1.+i0.y*i0.y*.5);gl_Position=e>.004?VP*vec4(w,1.):vec4(2.,2.,2.,1.);}`;
const FO = `${HEAD}in vec2 p;in vec3 c;out vec4 o;uniform float POOL;void main(){float r=length(p),k=pow(max(1.-r,0.),POOL>.5?2.2:2.6);o=vec4(c*k*(POOL>.5?.34:.2),0.);}`;
// the lens, in two steps: what is off the focus is softened at half size, then laid over the sharp picture
const COC = `uniform sampler2D CT,DT;uniform vec4 LENS;uniform vec2 PX;uniform float ZN,ZF;
float coc(vec2 u){float z=textureLod(DT,u,0.).r*2.-1.;z=2.*ZN*ZF/(ZF+ZN-z*(ZF-ZN));return clamp((z-LENS.x)/z*LENS.y,-1.,1.);}`;
const FB = `${HEAD}in vec2 p;out vec4 o;${COC}${COLOUR}
void main(){vec2 u=p*.5+.5;float c0=coc(u),a0=abs(c0);vec4 s=textureLod(CT,u,0.);float w=1.;
 for(float i=1.;i<30.;i++){float r=sqrt(i/30.),a=i*2.39996+grain(gl_FragCoord.xy)*1.2;vec2 v=u+vec2(cos(a),sin(a))*r*LENS.z*PX;float cj=coc(v),aj=abs(cj);if(cj>c0)aj=min(aj,a0*1.6);float k=smoothstep(r-.12,r+.06,aj);s+=textureLod(CT,v,0.)*k;w+=k;}
 o=s/w;}`;
// The sharp picture stays wherever a pixel, or one right beside it, is in focus (so edges keep their
// smoothing); blur is laid over it where everything around is out of focus, or something nearer is.
const FC = `${HEAD}in vec2 p;out vec4 o;${COC}uniform sampler2D BT;void main(){vec2 u=p*.5+.5;float own=abs(coc(u)),near=0.;for(int i=0;i<8;i++){float a=float(i)*.7853982;vec2 d=vec2(cos(a),sin(a));own=min(own,abs(coc(u+d*PX*1.4)));near=max(near,-coc(u+d*PX*LENS.z*.4)*.85);}
 vec4 s=textureLod(CT,u,0.),b=textureLod(BT,u,0.);o=mix(s,b,smoothstep(.05,.28,max(own,near)));}`;

const mul = (a, b) => {
  const o = new Float32Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; }
  return o;
};
const look = (e, c) => {
  const z = unit([e[0] - c[0], e[1] - c[1], e[2] - c[2]]);
  const x = unit(Math.abs(z[1]) > 0.9999 ? [1, 0, 0] : cross([0, 1, 0], z)), y = cross(z, x);
  return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, e), -dot(y, e), -dot(z, e), 1]);
};
const NEAR = 0.6, FAR = 220;

// Where the camera stands for a view: { at, el, az, D, fov, x, y } and the canvas shape.
export const camera = (s, as) => {
  const ce = Math.cos(s.el), eye = [s.at[0] + s.D * ce * Math.sin(s.az), s.at[1] + s.D * Math.sin(s.el), s.at[2] + s.D * ce * Math.cos(s.az)];
  const V = look(eye, s.at), t = 1 / Math.tan(s.fov / 2);
  const P = new Float32Array([t / as, 0, 0, 0, 0, t, 0, 0, -s.x, -s.y, (FAR + NEAR) / (NEAR - FAR), -1, 0, 0, (2 * FAR * NEAR) / (NEAR - FAR), 0]);
  return { eye, V, VP: mul(P, V), t, as, x: s.x, y: s.y };
};
// a point of the scene on the screen, as shares of the canvas (0-1, from the top left)
export const project = (cam, p) => {
  const m = cam.VP, w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15];
  return [((m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]) / w) * 0.5 + 0.5, 0.5 - ((m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]) / w) * 0.5, w];
};
// the line of sight through a point of the screen (-1..1, up is positive)
export const sight = (cam, x, y) => {
  const a = ((x - cam.x) * cam.as) / cam.t, b = (y - cam.y) / cam.t, m = cam.V;
  return unit([0, 1, 2].map((j) => m[j * 4] * a + m[j * 4 + 1] * b - m[j * 4 + 2]));
};

const BALL = [0, 3, 0, 2.5]; // the ball's place and size, for a scene that has none
// The floor's light map covers 28 by 28. A page shows a part of that, and its blocks shade a part of
// that: only where the two meet is the light worked out, which is half the work of a picture on a
// laptop. Returns left, top, right and bottom on the floor. `near`: how far a block darkens the sky.
const plot = (s, cam, sun, letters, near) => {
  const { data: d } = s, ball = s.ball || BALL, lean = 1 / Math.max(0.05, sun[1]), lit = [99, 99, -99, -99], seen = [99, 99, -99, -99];
  const add = (box, x, z, r) => { box[0] = Math.min(box[0], x - r); box[1] = Math.min(box[1], z - r); box[2] = Math.max(box[2], x + r); box[3] = Math.max(box[3], z + r); };
  const piece = (x, y, z, r) => {
    if (y + r <= 0) return; // it waits under the floor
    add(lit, x, z, r + near); // the sky it hides, and its shadow with the soft edge
    for (const h of [Math.max(0, y - r), y + r]) add(lit, x - sun[0] * lean * h, z - sun[2] * lean * h, r + 0.62 * lean);
  };
  for (let i = 0; i < d.length; i += ST) { // (or it is on the ball, or on its way there)
    const on = d[i + 16], r = Math.sqrt(d[i + 8] ** 2 + d[i + 9] ** 2 + d[i + 10] ** 2);
    piece(mix(d[i], ball[0], on), mix(d[i + 1], ball[1], on), mix(d[i + 2], ball[2], on), r + on * (ball[3] + r));
  }
  for (const { m, air } of letters) if (!air) piece(m[12] + m[0] * 0.3 + m[4] * 0.35, m[13] + m[1] * 0.3 + m[5] * 0.35, m[14] + m[2] * 0.3 + m[6] * 0.35, Math.hypot(m[0], m[1], m[2]) * 0.75);
  // the lines of sight through the four corners of the picture, down to the floor
  for (const X of [-1, 1]) for (const Y of [-1, 1]) {
    let y = Y, r = sight(cam, X, y);
    while (r[1] > -0.03 && y > -1) r = sight(cam, X, (y -= 0.1)); // a corner over the horizon sees none of it
    if (r[1] > -0.03) return lit;
    const k = -cam.eye[1] / r[1];
    add(seen, cam.eye[0] + r[0] * k, cam.eye[2] + r[2] * k, 0.3);
  }
  return lit.map((v, i) => (i < 2 ? Math.max(v, seen[i]) : Math.min(v, seen[i])));
};

// The stage is set up in small steps, so that a tap or a scroll never waits long for it.
export const breath = () => new Promise((next) => { setTimeout(next); });

// Resolves to the painter, or null where there is no WebGL 2. The shaders compile in the background
// where the browser can do that, so the page never stops for them.
export async function createPainter(canvas, { low = false } = {}) {
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true, powerPreference: 'high-performance' });
  if (!gl) return null;
  await breath();
  const card = gl.getExtension('WEBGL_debug_renderer_info'), named = card ? gl.getParameter(card.UNMASKED_RENDERER_WEBGL) : '';
  const noChip = /swiftshader|llvmpipe|softpipe|basic render|software/i.test(named), thrifty = low || noChip || /intel.*\bu?hd graphics/i.test(named); // (a laptop's built-in one): no lens, and smaller maps
  const prog = (v, f) => {
    const p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const q = gl.createShader(t); gl.shaderSource(q, s); gl.compileShader(q); gl.attachShader(p, q); }
    gl.linkProgram(p);
    return p;
  };
  const list = {
    main: [vsMain(PIECE), FS], depth: [vsDepth(PIECE), FD], top: [vsTop(PIECE), FT],
    mainL: [vsMain(LETTER), FS], depthL: [vsDepth(LETTER), FD], topL: [vsTop(LETTER), FT],
    floor: [VQ, FF], ground: [VG, FG], lamp: [VO, FO], lens: [VQ, FB], glass: [VQ, FC],
  };
  const P = {};
  for (const k of Object.keys(list)) P[k] = { p: prog(...list[k]), c: {} };
  const side = gl.getExtension('KHR_parallel_shader_compile');
  if (side) while (!Object.values(P).every(({ p }) => gl.getProgramParameter(p, side.COMPLETION_STATUS_KHR))) await new Promise((next) => { setTimeout(next, 12); });
  await breath();
  for (const k of Object.keys(P)) {
    const { p, c } = P[k];
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      console.error('stage:', k, gl.getProgramInfoLog(p), gl.getAttachedShaders(p).map((s) => gl.getShaderInfoLog(s)).join('\n'));
      return null;
    }
    P[k].u = (n) => (n in c ? c[n] : (c[n] = gl.getUniformLocation(p, n)));
    P[k].u('VP'); // the first question about a program waits for the graphics chip: ask before there is anything to draw
  }

  // ---- one rounded box that every piece shares: each corner knows its direction ----------------
  const K = low || noChip ? 2 : 3, line = [], v = [], ix = [];
  for (const s of [-1, 1]) for (let i = 0; i <= K; i++) line.push([s, s < 0 ? -Math.tan((Math.PI / 4) * (1 - i / K)) : Math.tan(((Math.PI / 4) * i) / K)]);
  for (let ax = 0; ax < 3; ax++) {
    for (const f of [-1, 1]) {
      const base = v.length / 6, m = line.length;
      for (const [sa, a] of line) for (const [sb, b] of line) {
        const d = [0, 0, 0], g = [0, 0, 0];
        d[ax] = f; g[ax] = f; d[(ax + 1) % 3] = a; g[(ax + 1) % 3] = sa; d[(ax + 2) % 3] = b; g[(ax + 2) % 3] = sb;
        v.push(...unit(d), ...g);
      }
      for (let i = 0; i < m - 1; i++) for (let j = 0; j < m - 1; j++) { const A = base + i * m + j, B = A + m; ix.push(...(f > 0 ? [A, B, A + 1, A + 1, B, B + 1] : [A, A + 1, B, B, A + 1, B + 1])); }
    }
  }
  const buf = (d, t = gl.ARRAY_BUFFER, u = gl.STATIC_DRAW) => { const b = gl.createBuffer(); gl.bindBuffer(t, b); gl.bufferData(t, d, u); return b; };
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  buf(new Float32Array(v));
  for (let i = 0; i < 2; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 24, i * 12); }
  buf(new Uint16Array(ix), gl.ELEMENT_ARRAY_BUFFER);
  const inst = buf(new Float32Array(M * ST), gl.ARRAY_BUFFER, gl.DYNAMIC_DRAW);
  const each = () => { for (let i = 0; i < 5; i++) { gl.enableVertexAttribArray(i + 2); gl.vertexAttribPointer(i + 2, 4, gl.FLOAT, false, ST * 4, i * 16); gl.vertexAttribDivisor(i + 2, 1); } };
  each();
  const spots = gl.createVertexArray(); // the lamps read the same pieces, one quad each
  gl.bindVertexArray(spots);
  gl.bindBuffer(gl.ARRAY_BUFFER, inst);
  each();
  gl.bindVertexArray(null);
  const empty = gl.createVertexArray();

  // ---- the letters, when they have loaded -------------------------------------------------------
  const glyphs = {};
  const setLetters = (shapes) => {
    for (const [ch, shape] of Object.entries(shapes)) {
      const a = gl.createVertexArray(), { bytes, order } = solid(shape);
      gl.bindVertexArray(a);
      buf(bytes);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.SHORT, true, 12, 0);
      gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.BYTE, true, 12, 8);
      buf(order, gl.ELEMENT_ARRAY_BUFFER);
      gl.bindVertexArray(null);
      glyphs[ch] = { a, n: order.length };
    }
  };

  // ---- textures and the small canvases behind the picture ---------------------------------------
  const tex = (fmt, w, h, set, levels = 1) => {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, levels, fmt, w, h);
    const all = { WRAP_S: 'CLAMP_TO_EDGE', WRAP_T: 'CLAMP_TO_EDGE', MAG_FILTER: 'LINEAR', MIN_FILTER: 'LINEAR', ...set };
    for (const [k, w2] of Object.entries(all)) gl.texParameteri(gl.TEXTURE_2D, gl[`TEXTURE_${k}`], gl[w2]);
    return t;
  };
  const raw = gl.createSampler(); // reads the same shadow map as plain distances
  gl.samplerParameteri(raw, gl.TEXTURE_COMPARE_MODE, gl.NONE);
  for (const k of ['MIN_FILTER', 'MAG_FILTER']) gl.samplerParameteri(raw, gl[`TEXTURE_${k}`], gl.NEAREST);
  for (const k of ['WRAP_S', 'WRAP_T']) gl.samplerParameteri(raw, gl[`TEXTURE_${k}`], gl.CLAMP_TO_EDGE);
  const bench = (color, depth, z) => {
    const f = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    if (color) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, color, 0); else { gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); }
    if (depth) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth, 0);
    if (z) { const r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, z, z); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, r); f.z = r; }
    return f;
  };
  // the sun's view, the heights and the floor's light: smaller where time is short, which hardly shows
  let small = null, SZ, HZ, FZ, sm, hm, fm, sunBench, topBench, floorBench;
  const lighten = (on) => {
    if (on === small) return;
    if (sm) { gl.deleteRenderbuffer(topBench.z); [sm, hm, fm].forEach((t) => gl.deleteTexture(t)); [sunBench, topBench, floorBench].forEach((f) => gl.deleteFramebuffer(f)); }
    small = on; [SZ, HZ, FZ] = on ? [1024, 256, 352] : [2048, 512, 640];
    sm = tex(gl.DEPTH_COMPONENT16, SZ, SZ, { COMPARE_MODE: 'COMPARE_REF_TO_TEXTURE', COMPARE_FUNC: 'LEQUAL' });
    hm = tex(gl.RGBA8, HZ, HZ, { MIN_FILTER: 'LINEAR_MIPMAP_NEAREST' }, 5); fm = tex(gl.RGBA8, FZ, FZ, {});
    sunBench = bench(null, sm); topBench = bench(hm, null, HZ); floorBench = bench(fm);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  };
  lighten(thrifty);

  // the film for the lens: made at the canvas size when a page first asks for soft focus
  let film = null;
  const reel = (W, H) => {
    if (film && film.W === W && film.H === H) return film;
    if (film) { gl.deleteTexture(film.c); gl.deleteTexture(film.d); gl.deleteFramebuffer(film.f); gl.deleteFramebuffer(film.ms); film.rb.forEach((r) => gl.deleteRenderbuffer(r)); gl.deleteTexture(film.b); gl.deleteFramebuffer(film.h); }
    const c = tex(gl.RGBA8, W, H, {}), d = tex(gl.DEPTH_COMPONENT24, W, H, { MIN_FILTER: 'NEAREST', MAG_FILTER: 'NEAREST' }), f = bench(c, d);
    const w2 = Math.max(1, W >> 1), h2 = Math.max(1, H >> 1), b = tex(gl.RGBA8, w2, h2, {}), h = bench(b);
    const n = Math.min(4, gl.getParameter(gl.MAX_SAMPLES)), ms = gl.createFramebuffer(), rb = [gl.createRenderbuffer(), gl.createRenderbuffer()];
    gl.bindFramebuffer(gl.FRAMEBUFFER, ms);
    [[gl.RGBA8, gl.COLOR_ATTACHMENT0], [gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT]].forEach(([fmt, at], i) => { gl.bindRenderbuffer(gl.RENDERBUFFER, rb[i]); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, fmt, W, H); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, at, gl.RENDERBUFFER, rb[i]); });
    return (film = { W, H, c, d, f, ms, rb, b, h, w2, h2 });
  };

  const bind = (unitNo, t, sampler = null) => { gl.activeTexture(gl.TEXTURE0 + unitNo); gl.bindTexture(gl.TEXTURE_2D, t); gl.bindSampler(unitNo, sampler); };

  // One picture. `s`: { data, at, el, az, D, fov, x, y, sun, bg, key, night, deep, lamps, ball, spin,
  // letters: [{ ch, m, c, e, solid }], lens: { focus, open, size }, cut }
  const draw = (s) => {
    const W = canvas.width, H = canvas.height, sun = unit(s.sun), cam = camera(s, W / H), { eye, VP } = cam;
    const LP = mul(new Float32Array([1 / REACH, 0, 0, 0, 0, 1 / REACH, 0, 0, 0, 0, -2 / 64, 0, 0, 0, -68 / 64, 1]), look([sun[0] * 34, sun[1] * 34, sun[2] * 34], [0, 0, 0]));
    const letters = (s.letters || []).filter((l) => glyphs[l.ch]);
    gl.bindBuffer(gl.ARRAY_BUFFER, inst);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, s.data);
    const use = (k) => { gl.useProgram(P[k].p); return P[k].u; };
    const pieces = (k, more) => {
      const u = use(k);
      gl.uniform4f(u('BALL'), ...(s.ball || BALL)); gl.uniform4f(u('SPIN'), ...(s.spin || [0, 0, 0, 1]));
      more(u);
      gl.bindVertexArray(vao);
      gl.drawElementsInstanced(gl.TRIANGLES, ix.length, gl.UNSIGNED_SHORT, 0, M);
    };
    const words = (k, more, all) => {
      if (!letters.length) return;
      const u = use(k);
      more(u);
      for (const l of letters) {
        if (!all && l.air) continue; // on its way to the header: no longer part of the set
        gl.uniformMatrix4fv(u('AT'), false, l.m);
        if (all) { gl.uniform4f(u('TINT'), ...l.c, l.e || 0); gl.uniform2f(u('FEEL'), 0.75, l.flat || 0); gl.uniform1f(u('CUT'), l.air ? -99 : -0.01); }
        gl.bindVertexArray(glyphs[l.ch].a);
        gl.drawElements(gl.TRIANGLES, glyphs[l.ch].n, gl.UNSIGNED_SHORT, 0);
      }
    };

    gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND); gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK);
    // 1. the sun's view
    gl.bindFramebuffer(gl.FRAMEBUFFER, sunBench); gl.viewport(0, 0, SZ, SZ); gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 2);
    const setLP = (u) => gl.uniformMatrix4fv(u('LP'), false, LP);
    pieces('depth', setLP); words('depthL', setLP);
    gl.disable(gl.POLYGON_OFFSET_FILL);
    // 2. heights from above
    gl.disable(gl.CULL_FACE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, topBench); gl.viewport(0, 0, HZ, HZ); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    pieces('top', () => {}); words('topL', () => {});
    bind(1, hm); gl.generateMipmap(gl.TEXTURE_2D);
    // 3. the floor's light map
    gl.disable(gl.DEPTH_TEST); gl.depthMask(false);
    gl.bindFramebuffer(gl.FRAMEBUFFER, floorBench); gl.viewport(0, 0, FZ, FZ);
    gl.clearColor(254 / 255, 254 / 255, 0.9745, 0.9745); gl.clear(gl.COLOR_BUFFER_BIT); // in the open: all of the sun and the sky
    const [x0, y0, x1, y1] = plot(s, cam, sun, letters, 2.5 + (12 * 2 * REACH) / HZ).map((v, i) => clamp(Math[i < 2 ? 'floor' : 'ceil']((v / (2 * REACH) + 0.5) * FZ), 0, FZ));
    gl.enable(gl.SCISSOR_TEST); gl.scissor(x0, y0, Math.max(0, x1 - x0), Math.max(0, y1 - y0));
    bind(0, sm); bind(2, sm, raw);
    let u = use('floor');
    gl.uniform1i(u('SM'), 0); gl.uniform1i(u('HM'), 1); gl.uniform1i(u('SR'), 2); gl.uniform1f(u('RING'), 10); gl.uniformMatrix4fv(u('LP'), false, LP); gl.uniform1f(u('WIDE'), 0.11 * (s.soft ?? 1));
    gl.bindVertexArray(empty); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.disable(gl.SCISSOR_TEST);
    // 4. the picture
    const lens = s.lens && s.lens.open > 0.02 && !low ? s.lens : null, r = lens ? reel(W, H) : null;
    gl.bindFramebuffer(gl.FRAMEBUFFER, r ? r.ms : null); gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    bind(2, fm);
    u = use('ground');
    gl.uniformMatrix4fv(u('VP'), false, VP); gl.uniform1i(u('FM'), 2); gl.uniform1f(u('DEEP'), s.deep); gl.uniform1f(u('NIGHT'), s.night);
    gl.uniform3f(u('SH'), ...s.bg.map((c, j) => c * c * 0.42 * (s.night > 0.5 ? 1 : [0.88, 0.95, 1.16][j]))); // under a warm sun the shadows are cool
    gl.depthMask(Boolean(r)); gl.bindVertexArray(empty); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    const basis = cam.V, lamps = (s.lamps ?? 1) * (0.1 + 0.9 * s.night);
    const glow = (pool) => {
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false);
      const g = use('lamp');
      gl.uniformMatrix4fv(g('VP'), false, VP); gl.uniform1f(g('POOL'), pool); gl.uniform1f(g('LAMPS'), lamps);
      gl.uniform3f(g('RT'), basis[0], basis[4], basis[8]); gl.uniform3f(g('UPV'), basis[1], basis[5], basis[9]);
      gl.bindVertexArray(spots); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, M);
      gl.disable(gl.BLEND);
    };
    if (lamps > 0.01) glow(1);
    gl.depthMask(true); gl.enable(gl.CULL_FACE);
    const scene = (w) => {
      gl.uniformMatrix4fv(w('VP'), false, VP); setLP(w); gl.uniform1i(w('SM'), 0); gl.uniform1i(w('HM'), 1); gl.uniform1f(w('RING'), small ? 6 : 8);
      gl.uniform3f(w('EYE'), ...eye); gl.uniform3f(w('SUN'), ...sun); gl.uniform3f(w('BG'), ...s.bg); gl.uniform3f(w('KEY'), ...s.key);
      gl.uniform1f(w('NIGHT'), s.night); gl.uniform1f(w('LAMPS'), s.lamps ?? 1); gl.uniform1f(w('CUT'), -0.012);
    };
    pieces('main', scene); words('mainL', scene, true);
    if (lamps > 0.01) { gl.disable(gl.CULL_FACE); glow(0); }
    // 5. the lens
    if (r) {
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, r.ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, r.f);
      gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT, gl.NEAREST);
      gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.bindVertexArray(empty);
      bind(3, r.c); bind(4, r.d);
      const through = (k) => {
        const w = use(k);
        gl.uniform1i(w('CT'), 3); gl.uniform1i(w('DT'), 4); gl.uniform4f(w('LENS'), lens.focus, lens.open, (lens.size ?? 0.02) * H, 0); gl.uniform2f(w('PX'), 1 / W, 1 / H); gl.uniform1f(w('ZN'), NEAR); gl.uniform1f(w('ZF'), FAR);
        if (k === 'glass') { bind(5, r.b); gl.uniform1i(w('BT'), 5); }
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      };
      gl.bindFramebuffer(gl.FRAMEBUFFER, r.h); gl.viewport(0, 0, r.w2, r.h2); through('lens');
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); through('glass');
    }
    gl.bindVertexArray(null);
    return cam;
  };
  return { draw, setLetters, lighten, gl, noChip, thrifty, reach: REACH, get ready() { return Object.keys(glyphs).length > 0; } };
}
