const VERTEX = `#version 300 es
precision highp float;
uniform vec4 uView;
uniform vec2 uSun;
uniform vec4 uPerson,uPeak;
uniform sampler2D tPerson,tMountain;
uniform float uPixel;
out vec2 at;
flat out float open;
flat out vec3 lods;
void main(){
  vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.;
  gl_Position=vec4(q*2.-1.,0,1);
  at=uView.xy+vec2(q.x,1.-q.y)*uView.zw;
  open=1.;
  lods=vec3(max(0.,-log2(uPixel)-.3),-log2(uPeak.z*uPixel),-log2(uPerson.z*uPixel));
#ifdef PERSON
  vec2 a=(uSun-uPerson.xy)/uPerson.z/vec2(790,950);
  if(a==clamp(a,0.,1.))open*=1.-textureLod(tPerson,a,3.).a*smoothstep(.02,.13,uPerson.z);
#endif
#ifdef MOUNTAIN
  vec2 b=((uSun-uPeak.xy)/uPeak.z+vec2(549,9))/vec2(1420,737);
  if(b==clamp(b,0.,1.))open*=1.-textureLod(tMountain,b,3.).a;
#endif
}`;

const FRAGMENT = `
precision highp float;
in vec2 at;
flat in float open;
flat in vec3 lods;
out vec4 color;
uniform vec2 uSun;
uniform vec4 uHalo,uSky,uSea,uRanges,uPerson,uPeak,uLight,uBank,uDeck,uGlobe;
uniform vec3 uSunTint;
uniform vec2 uFlare;
uniform mat3 uNear,uFar;
uniform vec4 uNearBox,uFarBox;
uniform vec3 uNearAt,uFarAt;
uniform float uMix,uPixel;
uniform sampler2D tSky,tAir,tSea,tRanges,tPerson,tMountain,tCloudA,tCloudB,tDeck,tNear,tFar;
const vec3 INK=vec3(.030,.016,.012);
float luma(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}

vec4 pick(sampler2D t,vec2 p){return textureLod(t,p,lods.x);}

vec3 sky(vec2 f,float h,float r){
  vec3 c=vec3(0);
#ifdef WARM
  if(uSky.y<1.)c=pick(tSky,vec2((f.x+uSky.x)/1920.,f.y/1080.)).rgb;
#endif
#ifdef HIGH
  vec3 blue=textureLod(tAir,vec2(h/uSky.z/660.,.5),0.).rgb;
  float thin=uSky.w*smoothstep(-.35,1.,h/(uSky.z*900.)+uSky.w-.55);
  blue=mix(blue,vec3(.007,.007,.017),thin);
#ifdef WARM
  c=mix(c,blue,clamp(uSky.y*2.1-f.y/1080.*1.1,0.,1.));
#else
  c=blue;
#endif
#endif
  vec3 tint=uSunTint;
#ifdef HIGH
  tint=mix(tint,vec3(1.,.63,.44),uSky.y*smoothstep(12.,120.,r));
#endif
  c=mix(c,tint,min(1.,1.15*exp(-r/uHalo.y))*uHalo.z);
#ifdef HIGH
  c+=uFlare.x*vec3(1,.46,.25)*(.94*exp(-r/38.)+.44*exp(-r/110.));
#endif
  c=mix(c,vec3(1),smoothstep(26.,14.,r)*uHalo.w);
  return c;
}

#ifdef PLANET
vec4 plate(sampler2D t,vec3 n,vec3 cam,vec4 box){
  vec2 p=(cam.xy+cam.z*n.xy-box.xy)/box.zw;
  vec2 end=box.xy+box.zw;
  float inside=step(0.,p.y)*(end.y<1079.?step(p.y,1.):smoothstep(0.,60.,(1.-p.y)*box.w));
  inside*=box.x>0.?step(0.,p.x):smoothstep(0.,60.,p.x*box.z);
  inside*=end.x<1919.?step(p.x,1.):smoothstep(0.,60.,(1.-p.x)*box.z);
  inside*=smoothstep(.0,.06,n.z);
  return vec4(textureLod(t,p,max(0.,lods.x-log2(cam.z/uGlobe.z))).rgb,inside);
}
#endif

vec3 ground(vec2 f,float r){
  float top=uSea.y;
#if defined(PLANET)||defined(DECK)
  vec2 d=(f-uGlobe.xy)/uGlobe.z;
  float reach=uGlobe.z*uGlobe.z-(f.x-uGlobe.x)*(f.x-uGlobe.x);
  top=reach>0.?uSea.y+(f.x-uGlobe.x)*(f.x-uGlobe.x)/(uGlobe.z+sqrt(reach)):4000.;
#endif
  float h=max(top-f.y,0.);
#if defined(PLANET)||defined(DECK)
  if(uGlobe.z<20000.)h=max((length(d)-1.)*uGlobe.z,0.);
#endif
  vec3 c=sky(f,h,r);
#ifdef SEA
  if(uSea.z>0.){
    vec2 s=vec2((f.x-uSea.x)/1920.,(f.y-uSea.y+6.)/330.);
    if(s.y>0.)c=mix(c,pick(tSea,vec2(s.x,min(s.y,.997))).rgb,smoothstep(0.,.012,s.y)*uSea.z);
  }
#endif
#ifdef RANGES
  if(uRanges.w>0.){
    vec2 s=(f-uRanges.xy)/vec2(740.*uRanges.z,280);
    if(s.y>0.){
      s.y=min(s.y,.996);
      vec4 g=pick(tRanges,vec2(max(s.x,.004),s.y));
      c=mix(c,g.rgb/max(g.a,.01),g.a*uRanges.w);
    }
  }
#endif
#ifdef DECK
  float cover=0.;
  vec3 deck=c;
  if(f.y>top-2.&&uDeck.w>0.){
    float y=f.y-top;
    y=uDeck.y<1.?y*(1.+(1./uDeck.y-1.)*max(0.,1.-y/411.)):y/uDeck.y;
    vec2 s=vec2((f.x-960.)/uDeck.x+uDeck.z,y)/vec2(1920,411);
    vec3 k=pick(tDeck,vec2(s.x,abs(s.y)+.004)).rgb;
    float l=luma(k);
    float gap=uBank.w;
    cover=smoothstep(gap-.20,gap+.16,l+.10*smoothstep(0.,300.,y)-.16*smoothstep(90.,0.,y));
    cover*=uDeck.w;
    deck=mix(k,l*vec3(.92,.93,1.12)+k*.12,.72*smoothstep(.15,.9,gap));
#ifndef PLANET
    c=mix(c,k,cover*smoothstep(-1.5,2.5,f.y-top));
#endif
  }
#endif
#ifdef PLANET
  float q=dot(d,d);
  if(q<1.0001||(uGlobe.z>20000.&&f.y>top)){
    vec3 n=vec3(d,sqrt(max(1.-q,0.)));
    vec4 a=uMix>0.?plate(tNear,uNear*n,uNearAt,uNearBox):vec4(0);
    vec4 b=plate(tFar,uFar*n,uFarAt,uFarBox);
    vec3 e=mix(b.rgb,a.rgb,a.a*uMix);
    float edge=uGlobe.z>20000.?f.y-top:(1.-sqrt(q))*uGlobe.z;
    e=mix(e,e*.75+vec3(.36,.43,.62)*.6,uGlobe.w*smoothstep(520.,0.,edge));
#ifdef DECK
    e=mix(e,deck,cover);
    c=mix(c,e,mix(smoothstep(-.7,.7,edge),smoothstep(-1.5,2.5,edge),cover));
#else
    c=mix(c,e,smoothstep(-.7,.7,edge));
#endif
  }
  float past=uGlobe.z>20000.?top-f.y:(sqrt(q)-1.)*uGlobe.z;
  float o=max(past,0.);
  vec3 rim=vec3(.14*exp(-o/3.)+.025*exp(-o/30.),.35*exp(-o/5.)+.02*exp(-o/30.),.70*exp(-o/7.)+.09*exp(-o/30.));
  c+=rim*uFlare.y*smoothstep(-2.5,0.,past);
  c+=uFlare.x*vec3(1,.62,.42)*.55*exp(-r/26.);
  c=mix(c,vec3(1),smoothstep(19.,11.,r)*uFlare.x);
#endif
  return c;
}

#ifdef MOUNTAIN
float inside(vec2 t,float lod){
  vec2 o=exp2(lod)*vec2(.35,.85)/vec2(1420,737),q=exp2(lod)*vec2(.85,-.35)/vec2(1420,737);
  return .25*(textureLod(tMountain,t+o,lod).a+textureLod(tMountain,t-o,lod).a+textureLod(tMountain,t+q,lod).a+textureLod(tMountain,t-q,lod).a);
}
vec4 rock(vec2 f){
  vec2 s=(f-uPeak.xy)/uPeak.z+vec2(549,9);
#ifdef DECK
  float far=max(62.-s.x,0.);
  if(far>0.){s.y-=far*1.02;s.x=62.+far;}
#else
  float far=max(-s.x,0.);
  if(far>0.){s.y-=far*1.02;s.x=far;}
#endif
  if(s.y<=0.||s.x>=1420.)return vec4(0);
#ifdef DECK
  float foot=uLight.w,fade=26.+50.*uPeak.z;
  if(f.y>foot-fade-34.)foot+=min(34.,90.*uPeak.z)*(textureLod(tDeck,vec2(f.x/900.,.55),1.).r-.5);
  float stand=smoothstep(foot+22.,foot-fade,f.y);
  if(stand<=0.)return vec4(0);
#endif
  vec2 t=vec2(s.x/1420.,min(s.y/737.,.998));
  vec4 m=textureLod(tMountain,t,max(lods.y-.3,0.));
  if(m.a<=0.)return vec4(0);
  vec3 k=m.rgb/max(m.a,.01);
  if(uLight.x<1.||uPeak.w>0.||far>0.){
    float away=distance(f,uSun);
    float shade=min(1.,uPeak.w*6.);
    shade=1.5*uPeak.w*smoothstep(900.,0.,s.x-far)+.6*shade*smoothstep(460.,0.,s.x-far)+.7*smoothstep(0.,260.,far);
    float g=smoothstep(0.,.85,uLight.x*2.7-away/1050.-(1.-luma(k))*.5-(uPeak.w>0.?shade:0.));
    vec3 dark=mix(INK,k*vec3(.36,.35,.44)+INK*.5,smoothstep(.30,.95,uLight.x-away/3600.));
    if(uLight.y>0.)dark+=uSunTint*vec3(.9,.42,.16)*uLight.y*(1.-inside(t,max(lods.y,0.)+3.6))*exp(-away/260.);
    k=mix(dark,k,g);
  }
#ifdef DECK
  k=mix(k,k*vec3(.50,.47,.56),smoothstep(0.,90.,far));
  m.a*=stand;
#endif
  return vec4(k,m.a);
}
#endif

#ifdef PERSON
vec4 person(vec2 f){
  vec2 s=(f-uPerson.xy)/uPerson.z/vec2(790,950);
  float cloth=uLight.z*smoothstep(.80,.96,s.y);
  if(s.y>1.)s.y=max(.998,s.y-.4);
  if(uPerson.w<=0.||s!=clamp(s,0.,1.))return vec4(0);
  vec4 m=textureLod(tPerson,s,max(lods.z-.3,0.));
  if(m.a<=0.)return vec4(0);
  vec3 k=mix(m.rgb*mix(1.,.55,uLight.z),INK*m.a,cloth);
  if(uLight.z>0.&&uPerson.z>.16){
    float soft=textureLod(tPerson,s,max(lods.z,0.)+4.).a;
    k+=m.a*(1.-soft)*(1.-cloth)*uSunTint*vec3(1.,.50,.20)*uLight.z*1.5*smoothstep(.16,.42,uPerson.z)*exp(-distance(f,uSun)/(90.+260.*uPerson.z));
  }
  return vec4(k,m.a)*uPerson.w;
}
#endif

#ifdef BANK
vec4 bank(vec2 f,float r,out float body){
  body=0.;
  vec2 s=vec2(f.x/1920.+.02,(f.y-uBank.x)/1080.);
  vec2 u=vec2(.93-f.x/1920.,(uBank.y-f.y)/1080.);
  if(uBank.z<=0.||s.y<=0.||u.y<=0.)return vec4(0);
  vec4 a=textureLod(tCloudA,s,0.),b=textureLod(tCloudB,u,0.);
  body=max(a.r,step(1.,s.y))*max(b.r,step(1.,u.y));
  if(body<=.002)return vec4(0);
  float fine=textureLod(tCloudA,s*vec2(1.7,1.9)+vec2(.31,.12),0.).r-textureLod(tCloudA,s*vec2(-1.2,1.3)+vec2(.2,-.35),0.).r;
  float l=mix(a.g,b.g,.45)+.10*fine;
  float thick=mix(uBank.z*.62+.12*fine,1.,smoothstep(480.,660.,f.y));
  vec3 k=mix(vec3(.90,.75,.69),vec3(1.,.95,.875),smoothstep(.68,1.,l));
  k=mix(k,vec3(1.,.90,.70),.8*exp(-r/190.));
  return vec4(k,clamp(body*thick,0.,1.));
}
#endif

void main(){
  vec2 f=at;
  float r=distance(f,uSun)/uHalo.x,behind=1.,left=1.;
  vec3 c=vec3(0);
#ifdef BANK
  float body;
  vec4 mist=bank(f,r,body);
  behind=1.-mist.a;
#endif
  if(behind>.003){
#ifdef PERSON
    vec4 who=person(f);
    left=1.-who.a;
#endif
#ifdef MOUNTAIN
    vec4 stone=vec4(0);
#ifdef PERSON
    float sunk=uLight.z*smoothstep(.62,.78,(f.y-uPerson.y)/uPerson.z/950.);
    if(left>.003||sunk>0.)stone=rock(f);
    who*=1.-stone.a*sunk;
    left=1.-who.a;
#else
    if(left>.003)stone=rock(f);
#endif
    left*=1.-stone.a;
#endif
    if(left>.003)c=ground(f,r);
#ifdef MOUNTAIN
    c=mix(c,stone.rgb,stone.a);
#endif
#ifdef PERSON
    c=c*(1.-who.a)+who.rgb;
#endif
#if defined(WARM)||defined(DECK)
    if(r<720.){
      float veil=open*uHalo.w*(1.-uFlare.x)*(.62*exp(-r/34.)+.20*exp(-r/120.));
      c=1.-(1.-c)*(1.-veil*vec3(1,.86,.56));
    }
#endif
  }
#ifdef BANK
  if(body>0.){
    c=mix(c,mist.rgb,mist.a);
    c=mix(c,vec3(1.,.985,.93),body*.85*exp(-r*r/1500.));
  }
#endif
  c+=(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)/255.;
  color=vec4(c,1);
}`;

const POINTS = [`#version 300 es
precision highp float;
uniform vec4 uView;
uniform vec4 uGlobe,uDots;
uniform float uSize;
in vec4 spot;
out float glow;
void main(){
  vec2 p=vec2(mod(spot.x+uDots.x*spot.w,uDots.z),spot.y+uDots.y*spot.w);
  float hidden=step(distance(p,uGlobe.xy),uGlobe.z+2.);
  glow=spot.z*uDots.w*(1.-hidden);
  gl_Position=vec4((p.x-uView.x)/uView.z*2.-1.,1.-(p.y-uView.y)/uView.w*2.,0,1);
  gl_PointSize=uSize;
}`, `#version 300 es
precision highp float;
in float glow;
uniform vec3 uInk;
out vec4 color;
void main(){float r=length(gl_PointCoord-.5)*2.;color=vec4(uInk*glow*smoothstep(1.,.15,r),0);}`];

const GLASS = [`#version 300 es
precision highp float;
uniform vec4 uQuad;
uniform vec2 uScreen;
out vec2 at;
void main(){
  vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1);
  at=uQuad.xy+q*uQuad.zw;
  gl_Position=vec4(at.x/uScreen.x*2.-1.,1.-at.y/uScreen.y*2.,0,1);
}`, `#version 300 es
precision highp float;
in vec2 at;
out vec4 color;
uniform vec4 uBar,uStrip,uTint,uEdge;
uniform float uRadius;
uniform sampler2D tStrip;
vec3 under(vec2 p){vec2 s=(p-uStrip.xy)/uStrip.zw;return textureLod(tStrip,vec2(s.x,1.-s.y),0.).rgb;}
void main(){
  vec2 h=uBar.zw*.5,p=at-uBar.xy-h,q=abs(p)-h+uRadius;
  float d=length(max(q,0.))+min(max(q.x,q.y),0.)-uRadius;
  vec2 n=max(q.x,q.y)>0.?normalize(max(q,0.)+1e-4)*sign(p):vec2(0,sign(p.y));
  if(d>.5){
    float s=.16*exp(-max(d-2.,0.)/9.)*smoothstep(-h.y,h.y*1.4,p.y);
    color=vec4(vec3(.22,.10,.10)*s*uTint.a,s*uTint.a);
    return;
  }
  float bend=pow(1.-clamp(-d/(uRadius*.62),0.,1.),2.2);
  vec2 o=at-n*bend*uRadius*.95;
  float w=2.+3.*(1.-bend);
  vec3 c=under(o)*.24+(under(o+vec2(w,w*.4))+under(o-vec2(w,w*.4))+under(o+vec2(-w*.4,w))+under(o+vec2(w*.4,-w)))*.19;
  float g=dot(c,vec3(.2126,.7152,.0722));
  c=mix(vec3(g),c,1.35);
  c=mix(c,uTint.rgb,uTint.a*(1.-.35*bend));
  float lit=smoothstep(-1.8,-.4,d);
  c=mix(c,uEdge.rgb,uEdge.a*lit*(.55+.45*smoothstep(h.y,-h.y,p.y)));
  c+=.10*uEdge.a*bend*smoothstep(.2,-1.,p.y/h.y);
  float a=smoothstep(.5,-.5,d);
  color=vec4(c*a,a);
}`];

const AIR = [[0,236,162,110],[3,228,157,106],[20,230,158,99],[50,205,146,101],[100,169,129,103],[170,131,112,105],[260,96,95,104],[370,69,82,107],[500,50,74,107],[660,38,67,109]];
const SCENES = {
  shore: 'WARM SEA PERSON',
  restage: 'WARM SEA RANGES MOUNTAIN PERSON',
  climb: 'WARM HIGH RANGES MOUNTAIN BANK',
  above: 'WARM HIGH DECK MOUNTAIN BANK',
  deck: 'HIGH DECK PLANET',
  orbit: 'HIGH PLANET',
};
const NEEDS = {
  shore: ['sky', 'sea', 'person'],
  restage: ['sky', 'sea', 'person', 'mountain', 'ranges'],
  climb: ['sky', 'mountain', 'ranges', 'clouda', 'cloudb'],
  above: ['sky', 'mountain', 'clouda', 'cloudb', 'deck'],
  deck: ['deck', 'earth6', 'earth5'],
  orbit: ['earth6', 'earth5', 'earth4', 'earth3', 'earth2', 'earth1', 'earth0'],
};

function createFilm(canvas, media, stars, plates) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' });
  if (!gl) return null;
  const textures = new Map(), programs = new Map(), units = ['tSky', 'tAir', 'tSea', 'tRanges', 'tPerson', 'tMountain', 'tCloudA', 'tCloudB', 'tDeck', 'tNear', 'tFar'];
  const files = ['sky', 'air', 'sea', 'ranges', 'person', 'mountain', 'clouda', 'cloudb', 'deck'];
  const compile = gl.getExtension('KHR_parallel_shader_compile');
  let live = false;
  const shader = (type, source) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, source);
    gl.compileShader(s);
    return s;
  };
  function link(vertex, fragment) {
    const p = gl.createProgram();
    gl.attachShader(p, shader(gl.VERTEX_SHADER, vertex));
    gl.attachShader(p, shader(gl.FRAGMENT_SHADER, fragment));
    gl.bindAttribLocation(p, 0, 'spot');
    gl.linkProgram(p);
    return { p, at: null };
  }
  const until = (test) => new Promise((go) => {
    const look = () => (gl.isContextLost() || test() ? go() : setTimeout(look, 12));
    look();
  });
  const linked = ({ p, at }) => until(() => at || !compile || gl.getProgramParameter(p, compile.COMPLETION_STATUS_KHR));
  function finished() {
    const mark = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    return until(() => gl.getSyncParameter(mark, gl.SYNC_STATUS) === gl.SIGNALED);
  }
  function use(entry) {
    if (!entry.at) {
      if (!gl.getProgramParameter(entry.p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(entry.p) + gl.getAttachedShaders(entry.p).map((s) => gl.getShaderInfoLog(s)).join('\n'));
      entry.at = {};
      const n = gl.getProgramParameter(entry.p, gl.ACTIVE_UNIFORMS);
      gl.useProgram(entry.p);
      for (let i = 0; i < n; i++) {
        const { name } = gl.getActiveUniform(entry.p, i);
        entry.at[name] = gl.getUniformLocation(entry.p, name);
        const unit = units.indexOf(name);
        if (unit >= 0) gl.uniform1i(entry.at[name], unit);
      }
    }
    gl.useProgram(entry.p);
    return entry.at;
  }
  function program(scene) {
    if (!programs.has(scene)) {
      const head = '#version 300 es\n' + SCENES[scene].split(' ').map((d) => '#define ' + d + '\n').join('');
      programs.set(scene, link(VERTEX.replace('#version 300 es\n', head), head + FRAGMENT));
    }
    return programs.get(scene);
  }
  const dots = link(...POINTS), glass = link(...GLASS);

  function keep(name, source, options = {}) {
    const t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE15);
    gl.bindTexture(gl.TEXTURE_2D, t);
    if (source.data) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, source.width, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, source.data);
    else {
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !(self.ImageBitmap && source instanceof ImageBitmap));
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, source);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    }
    if (!options.flat) gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, options.flat ? gl.LINEAR : gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, options.mirror ? gl.MIRRORED_REPEAT : gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, options.mirror ? gl.MIRRORED_REPEAT : gl.CLAMP_TO_EDGE);
    textures.set(name, t);
    if (source.close) source.close();
  }
  const air = new Uint8Array(1024);
  for (let i = 0, k = 0; i < 256; i++) {
    const h = i / 255 * 660;
    while (AIR[k + 2] && h > AIR[k + 1][0]) k++;
    const [a, ...from] = AIR[k], [b, ...to] = AIR[k + 1], t = clamp((h - a) / (b - a));
    from.forEach((v, j) => (air[i * 4 + j] = mix(v, to[j], t)));
    air[i * 4 + 3] = 255;
  }
  keep('air', { data: air, width: 256 }, { flat: true });

  const mirrored = { sky: 1, sea: 1, ranges: 1, deck: 1, clouda: 1, cloudb: 1 };
  async function picture(url) {
    const blob = await (await fetch(url, live ? {} : { priority: 'low' })).blob();
    try {
      return await createImageBitmap(blob, { premultiplyAlpha: 'premultiply', colorSpaceConversion: 'none' });
    } catch {
      const image = new Image();
      image.src = URL.createObjectURL(blob);
      await image.decode();
      URL.revokeObjectURL(image.src);
      return image;
    }
  }
  const waiting = new Map(), ready = new Set(), queue = [];
  const idle = () => new Promise((go) => (self.requestIdleCallback ? requestIdleCallback(go, { timeout: 180 }) : setTimeout(go, 24)));
  const held = new Map();
  function hold(name) {
    if (!held.has(name)) held.set(name, picture(media[name]).then(async (source) => {
      await idle();
      keep(name, source, { mirror: mirrored[name] });
    }));
    return held.get(name);
  }
  function load(scene, poses = []) {
    if (!waiting.has(scene)) waiting.set(scene, (async () => {
      program(scene);
      await Promise.all(NEEDS[scene].map(hold));
      await finished();
      for (const entry of [program(scene), dots, glass]) {
        await linked(entry);
        use(entry);
      }
      for (const s of poses) {
        if (live) queue.push(s);
        else {
          rehearse(s);
          await finished();
        }
      }
      ready.add(scene);
    })());
    return waiting.get(scene);
  }

  const cloud = gl.createBuffer(), spots = gl.createVertexArray();
  gl.bindVertexArray(spots);
  gl.bindBuffer(gl.ARRAY_BUFFER, cloud);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(stars.flatMap(([x, y, v], i) => [x, y, v / 200, .6 + (i % 5) * .1])), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
  const none = gl.createVertexArray();
  gl.bindVertexArray(none);
  gl.disable(gl.DEPTH_TEST);

  const strip = { t: gl.createTexture(), f: gl.createFramebuffer(), w: 0, h: 0 };
  function sizeStrip(w, h) {
    if (strip.w === w && strip.h === h) return;
    Object.assign(strip, { w, h });
    gl.activeTexture(gl.TEXTURE15);
    gl.bindTexture(gl.TEXTURE_2D, strip.t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.bindFramebuffer(gl.FRAMEBUFFER, strip.f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, strip.t, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  function layers(s, view, bare, pixels) {
    const u = use(program(s.scene));
    files.forEach((name, i) => {
      if (!u[units[i]] || !textures.has(name)) return;
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, textures.get(name));
    });
    const put = (name, ...v) => u[name] && gl['uniform' + v.length + 'f'](u[name], ...v);
    put('uView', ...view);
    put('uPixel', pixels / view[3]);
    for (const name of ['uSun', 'uHalo', 'uSunTint', 'uSky', 'uSea', 'uRanges', 'uPerson', 'uPeak', 'uLight', 'uBank', 'uDeck', 'uGlobe', 'uFlare']) put(name, ...s[name]);
    if (s.globe && u.tNear) {
      const { near, far, blend, matrices } = s.globe;
      [near, far].forEach((k, j) => {
        gl.activeTexture(gl.TEXTURE9 + j);
        gl.bindTexture(gl.TEXTURE_2D, textures.get('earth' + k) || null);
        const tag = j ? 'uFar' : 'uNear';
        gl.uniformMatrix3fv(u[tag], true, matrices[j]);
        put(tag + 'Box', ...plates[k].box);
        put(tag + 'At', ...plates[k].c, plates[k].R);
      });
      put('uMix', blend);
    }
    gl.bindVertexArray(none);
    gl.disable(gl.BLEND);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (bare || !(s.stars > 0)) return;
    const d = use(dots);
    gl.uniform4f(d.uView, ...view);
    gl.uniform4f(d.uGlobe, ...s.uGlobe);
    gl.uniform4f(d.uDots, s.drift[0], s.drift[1], Math.max(1920, view[2]), s.stars);
    gl.uniform1f(d.uSize, Math.max(2, 3.1 * canvas.height / 1080));
    gl.uniform3f(d.uInk, .86, .88, 1);
    gl.bindVertexArray(spots);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.drawArrays(gl.POINTS, 0, stars.length);
  }

  function rehearse(s) {
    sizeStrip(strip.w || 64, strip.h || 36);
    for (const target of [strip.f, null]) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, target);
      gl.viewport(0, 0, 8, 8);
      layers(s, [0, 0, 1920, 1080], !!target, 8);
    }
  }

  function draw(s, frame, bar) {
    const unit = 1080 / frame.height, next = queue.shift();
    if (bar) {
      const pad = bar.height * .8, box = [bar.x - pad, bar.y - pad, bar.width + pad * 2, bar.height + pad * 2];
      sizeStrip(Math.round(box[2] / 3), Math.round(box[3] / 3));
      gl.bindFramebuffer(gl.FRAMEBUFFER, strip.f);
      if (next) {
        gl.viewport(0, 0, 8, 8);
        layers(next, [0, 0, 1920, 1080], true, 8);
      }
      gl.viewport(0, 0, strip.w, strip.h);
      layers(s, box.map((v) => v * unit), true, strip.h);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      bar.box = box;
    }
    if (next) {
      gl.viewport(0, 0, 8, 8);
      layers(next, [0, 0, 1920, 1080], false, 8);
    }
    gl.viewport(0, 0, canvas.width, canvas.height);
    layers(s, [0, 0, frame.width * unit, 1080], false, canvas.height);
    if (!bar) return;
    const u = use(glass), m = 34;
    gl.activeTexture(gl.TEXTURE15);
    gl.bindTexture(gl.TEXTURE_2D, strip.t);
    gl.uniform1i(u.tStrip, 15);
    gl.uniform4f(u.uQuad, bar.x - m, bar.y - m, bar.width + m * 2, bar.height + m * 2);
    gl.uniform2f(u.uScreen, frame.width, frame.height);
    gl.uniform4f(u.uBar, bar.x, bar.y, bar.width, bar.height);
    gl.uniform4f(u.uStrip, ...bar.box);
    gl.uniform1f(u.uRadius, bar.height / 2);
    gl.uniform4f(u.uTint, ...bar.tint);
    gl.uniform4f(u.uEdge, ...bar.edge);
    gl.bindVertexArray(none);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  return { gl, load, ready, queue, draw, finished, start: () => (live = true) };
}
