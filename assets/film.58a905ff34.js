(()=>{'use strict';
const MEDIA=((m,at)=>{for(const n in m)if(!m[n].startsWith('data:'))m[n]=at+m[n];return m})({"wave-lines":"assets/wave-lines.1641ab86f9.bin","wave-tone":"assets/wave-tone.a67b11eef2.webp","wave-clear":"assets/wave-clear.3b6ab5cbce.webp","wave-warm":"assets/wave-warm.28e633b265.webp","wave-white":"assets/wave-white.fc818d9c1f.webp","person-lines":"assets/person-lines.87d3c9e22d.bin","person-tone":"assets/person-tone.bdb2b29965.webp","person-skin":"assets/person-skin.6c272eed15.webp","person-ink":"assets/person-ink.6569e839fb.webp","face-lines":"assets/face-lines.6eab8e4b23.bin","mountain-lines":"assets/mountain-lines.41ba74910e.bin","mountain-tone":"assets/mountain-tone.edf010dc82.webp","mountain-clear":"assets/mountain-clear.683ee275a1.webp","mountain-warm":"assets/mountain-warm.f92c30b694.webp","climber":"assets/climber.7f098a358a.webp","earth-land":"assets/earth-land.1e3159024c.webp","earth-light":"assets/earth-light.eff31f24e8.webp"},((document.currentScript||{}).src||'').replace(/assets\/[^/]*$/,''));
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (x, a = 0, b = 1) => { const t = clamp((x - a) / (b - a)); return t * t * t * (t * (t * 6 - 15) + 10); };

const QUAD = '#version 300 es\nin vec2 p;out vec2 uv;void main(){uv=p*.5+.5;gl_Position=vec4(p,0.,1.);}';
function createGL(canvas, options = {}) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance', ...options });
  if (!gl) return null;
  const quad = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const aside = gl.getExtension('KHR_parallel_shader_compile');
  const api = {
    gl,
    program(fragment, vertex = QUAD) {
      const p = gl.createProgram(), parts = [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]].map(([type, source]) => {
        const s = gl.createShader(type);
        gl.shaderSource(s, source.trim());
        gl.compileShader(s);
        gl.attachShader(p, s);
        return s;
      });
      gl.bindAttribLocation(p, 0, 'p');
      gl.linkProgram(p);
      const made = {
        p, done: null,
        get ready() { return !!made.done || !aside || gl.getProgramParameter(p, aside.COMPLETION_STATUS_KHR); },
        finish() {
          if (made.done) return made.done;
          if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error([gl.getProgramInfoLog(p), ...parts.map((s) => gl.getShaderInfoLog(s))].join('\n'));
          const at = {}, count = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
          for (let i = 0; i < count; i++) { const u = gl.getActiveUniform(p, i); at[u.name.replace('[0]', '')] = { where: gl.getUniformLocation(p, u.name), type: u.type, many: u.size > 1 }; }
          return made.done = at;
        },
      };
      return made;
    },
    set(program, values) {
      const at = program.finish();
      gl.useProgram(program.p);
      let unit = 0;
      for (const [name, u] of Object.entries(at)) {
        const value = values[name];
        if (value === undefined) continue;
        if (u.type === gl.SAMPLER_2D) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, value.texture || value); gl.uniform1i(u.where, unit++); }
        else if (u.type === gl.FLOAT) u.many ? gl.uniform1fv(u.where, value) : gl.uniform1f(u.where, value);
        else if (u.type === gl.INT || u.type === gl.BOOL) gl.uniform1i(u.where, value);
        else if (u.type === gl.FLOAT_VEC2) gl.uniform2fv(u.where, value);
        else if (u.type === gl.FLOAT_VEC3) gl.uniform3fv(u.where, value);
        else if (u.type === gl.FLOAT_VEC4) gl.uniform4fv(u.where, value);
        else if (u.type === gl.FLOAT_MAT3) gl.uniformMatrix3fv(u.where, false, value);
        else if (u.type === gl.FLOAT_MAT4) gl.uniformMatrix4fv(u.where, false, value);
      }
    },
    fill(target = null) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, target ? target.frame : null);
      gl.viewport(0, 0, target ? target.width : canvas.width, target ? target.height : canvas.height);
      gl.bindBuffer(gl.ARRAY_BUFFER, quad);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    texture(source, { wrap = gl.CLAMP_TO_EDGE, mip = true, flip = true } = {}) {
      const texture = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, flip);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      if (mip) gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
      return { texture, width: source.width, height: source.height };
    },
    async load(url, options) {
      const image = new Image();
      image.src = url;
      await image.decode();
      return api.texture(image, options);
    },
    target(width, height, { half = false, wrap = gl.CLAMP_TO_EDGE } = {}) {
      if (half) gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float');
      const texture = gl.createTexture(), frame = gl.createFramebuffer();
      gl.bindTexture(gl.TEXTURE_2D, texture);
      if (half) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, width, height, 0, gl.RGBA, gl.HALF_FLOAT, null);
      else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
      gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
      return { texture, frame, width, height };
    },
    size(state) {
      const w = Math.round(state.width * state.ratio), h = Math.round(state.height * state.ratio);
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      return [w, h];
    },
  };
  return api;
}

const HEAD = (n) => `#version 300 es
#define MOVE ${n % 4}
#define NIGHT ${n > 3 ? 1 : 0}
precision highp float;
precision highp sampler2D;
`;
const VERTEX = `
in vec2 p;
uniform vec2 size, breath, lens, zero;
uniform vec4 push, sun, glass, sky;
uniform vec2 high;
uniform float face;
out vec3 wire, wind;
out vec4 here;
out vec2 air;
vec4 spline(float t){ float s=1.-t; return vec4(s*s*s, 4.+3.*t*t*(t-2.), 4.+3.*s*s*(s-2.), t*t*t)/6.; }
vec4 slant(float t){ float s=1.-t; return vec4(-.5*s*s, 1.5*t*t-2.*t, -1.5*t*t+t+.5, .5*t*t); }
mat2x3 field(sampler2D m, vec2 q, vec3 box){
  ivec2 n=textureSize(m,0);
  vec2 u=clamp((q-box.xy)/box.z-.5, vec2(0.), vec2(n-1)), i=floor(u);
  vec4 x=spline(u.x-i.x), y=spline(u.y-i.y), dx=slant(u.x-i.x), dy=slant(u.y-i.y);
  mat2x3 s=mat2x3(0.);
  for(int r=0;r<4;r++) for(int c=0;c<4;c++){
    vec2 a=texelFetch(m, clamp(ivec2(i)+ivec2(c-1,r-1), ivec2(0), n-1), 0).rg;
    vec3 w=vec3(x[c]*y[r], dx[c]*y[r], x[c]*dy[r]);
    s[0]+=a.x*w; s[1]+=a.y*w;
  }
  s[0].yz/=box.z; s[1].yz/=box.z;
  return s;
}
float stone(vec2 q, vec4 s){ vec2 d=q-s.xy; float r=s.z*s.z, l=dot(d,d); return -d.y*r/max(l,r*.7)*s.w*(1.-.8*smoothstep(1.4,3.4,sqrt(l)/s.z)); }
#if MOVE<3
out vec4 maps;
#endif
#if MOVE<2
uniform sampler2D personField;
uniform vec4 person, sea, water;
uniform float dry, reach;
out vec3 skin;
out vec4 tide;
vec2 wavelet(vec2 k, float a, vec2 w, float t, float shift){
  float lam=6.283*(t+.05)*(t+.05)*sea.y/k.y, f=min(a,.20*(t+.05)*(t+.05)/(max(t,.004)*k.y*max(sea.w,.02)))*smoothstep(14.,46.,lam), o=dot(k,w)+shift;
  return f*vec2(cos(o)+.3*cos(2.*o), -sin(o)-.6*sin(2.*o));
}
vec2 ocean(vec2 q){
  float t=max(q.y-sea.x,0.)/sea.y;
  if(t<=0.) return vec2(0.);
  vec2 w=vec2((q.x-size.x*.5)/sea.y,1.)/(t+.05);
  vec2 h=wavelet(vec2(.5,1.7),.50,w,t,sea.z+1.)+wavelet(vec2(-.9,2.9),.34,w,t,sea.z*1.3+2.1)+wavelet(vec2(1.6,4.3),.20,w,t,sea.z*1.7+.4)+wavelet(vec2(-2.4,6.7),.12,w,t,sea.z*2.1+4.)+wavelet(vec2(3.4,10.),.07,w,t,sea.z*2.6+1.7);
  return vec2(h.x*sea.y*t*sea.w, h.y);
}
vec2 dress(vec2 w){ return ((w-person.xy)/person.z+vec2(40.,60.))/1080.; }
#endif
#if MOVE==0
uniform sampler2D waveField;
uniform vec4 wave;
uniform float waveOn;
#endif
#if NIGHT
uniform vec2 ember;
out float glow;
#endif
#if MOVE==1||MOVE==2
uniform sampler2D mountField;
uniform vec4 mountTurn;
uniform vec2 mountShift, folk;
uniform float mountOn, mountScale, cliff;
out vec2 perch;
#endif
#if MOVE==1
uniform vec4 lensA, lensB, thread, hemline[48], ridge[48];
out vec2 edge;
#endif
#if MOVE>1
uniform vec4 globe;
uniform vec2 drift;
float stream(vec2 q){ vec2 d=q-globe.xy; float r=globe.z*globe.z; return d.y*(1.-r/max(dot(d,d),r))*drift.x+drift.y; }
#endif
#if MOVE<2
vec3 before(vec2 w){
  vec3 r=vec3(w.y,0.,1.);
  skin=r;
  if(person.w>0.){ mat2x3 f=field(personField,(w-person.xy)/person.z,vec3(-290.,-190.,6.)); vec3 k=person.w*vec3(person.z,1.,1.); r+=k*f[0]; skin+=k*f[1]; }
#if MOVE==0
  if(waveOn>0.){ vec3 f=field(waveField,(w-wave.xy)/wave.zw,vec3(-360.,-360.,8.))[0]; r+=waveOn*vec3(wave.w*f.x,wave.w/wave.z*f.y,f.z); }
#endif
  vec2 o=ocean(w);
  r+=vec3(o.x,(ocean(w+vec2(1.5,0.)).x-o.x)/1.5,(ocean(w+vec2(0.,1.5)).x-o.x)/1.5);
  float t=max(w.y-sea.x,0.)/sea.y, x=abs(w.x-sun.x)/reach, d=.34+water.w*t;
  tide=vec4(smoothstep(.36,.64,water.x+water.y*o.y+water.z*t), 1.-smoothstep(0.,d,x), sky.w-x/(d*1.45+.12), t);
  return r;
}
#else
vec3 around(vec2 w){ float a=stream(w); return vec3(a,stream(w+vec2(1.,0.))-a,stream(w+vec2(0.,1.))-a); }
#endif
#if MOVE==1||MOVE==2
vec3 after(vec2 w){
  vec3 r=vec3(w.y,0.,1.);
#if MOVE==2
  if(globe.w>0.) r=mix(r,around(w),globe.w);
#endif
  if(mountOn>0.){ mat2 m=mat2(mountTurn); vec2 q=m*w+mountShift; mat2x3 g=field(mountField,q,vec3(-440.,-420.,8.)); vec3 f=mix(g[0],g[1],max(cliff,1.-smoothstep(-70.,30.,q.y))); r+=mountOn*mountScale*vec3(f.x,transpose(m)*f.yz); }
  return r;
}
void climb(vec2 rock){ maps.zw=rock/vec2(1420.,737.); perch=((rock-vec2(872.,10.))*folk.y+vec2(24.,60.))/vec2(84.,76.); }
#endif
float stones(vec2 q){
  float s=stone(q,push);
#if MOVE<2
  s*=1.-dry*smoothstep(-60.,18.,q.y-sea.x);
#endif
  return s;
}
void main(){
  vec2 at=p, pos=vec2(face<0.?1.-p.x:p.x,p.y)*size;
  if(glass.w>0.){
    vec2 q=p*2.-1.;
    q*=sqrt(1.-.5*q.yx*q.yx)*glass.z;
    pos=glass.xy+q/glass.w;
    at=(lens+q)/size;
    if(face<0.) at.x=1.-at.x;
  }
  wire=vec3(0.);
  float near=1.;
#if MOVE<3
  maps=vec4(0.);
#endif
#if MOVE==0
  wire=before(pos)-vec3(zero.x,0.,0.);
  maps=vec4(dress(pos),(pos-wave.xy)/wave.zw/vec2(1500.,1000.));
#elif MOVE==1
  near=lensA.w*lensA.z+lensB.w*lensB.z;
  float u=clamp(pos.x/size.x,0.,1.)*190., t=fract(u);
  int i=int(u), j=i+1;
  vec2 y0=vec2(hemline[i>>2][i&3],ridge[i>>2][i&3]), y1=vec2(hemline[j>>2][j&3],ridge[j>>2][j&3]), y=mix(y0,y1,t), dy=(y1-y0)*190./size.x;
  float e=mix(y.x,y.y,lensB.w), de=mix(dy.x,dy.y,lensB.w);
  edge=vec2((pos.y-e)/sqrt(1.+de*de), 2.*thread.z*clamp((pos.x-thread.x)/thread.w,0.,1.)*clamp((thread.y-pos.x)/thread.w,0.,1.));
  vec2 qa=pos+vec2(0.,y.x-e), qb=pos+vec2(0.,y.y-e);
  climb(mat2(mountTurn)*(qb*lensB.z+lensB.xy)+mountShift);
  maps.xy=dress(qa*lensA.z+lensA.xy);
  skin=vec3(0.,0.,1.); tide=vec4(0.);
  if(lensA.w>0.){ vec3 a=before(qa*lensA.z+lensA.xy); a.y+=a.z*(dy.x-de); wire+=lensA.w*vec3(a.x-zero.x,lensA.z*a.yz); skin.yz*=lensA.z; }
  if(lensB.w>0.){ vec3 b=after(qb*lensB.z+lensB.xy); b.y+=b.z*(dy.y-de); wire+=lensB.w*vec3(b.x-zero.y,lensB.z*b.yz); }
#elif MOVE==2
  wire=after(pos)-vec3(zero.y,0.,0.);
  climb(mat2(mountTurn)*pos+mountShift);
#else
  wire=around(pos)-vec3(zero.y,0.,0.);
#endif
  if(breath.x>0.){
    vec3 o=vec3(5.8,2.1,0.)/size.y;
    float r=dot(pos,o.xy)-breath.y;
    wire+=near*breath.x*vec3(sin(r),cos(r)*o.xy);
  }
  float s=stones(pos);
  wind=wire+near*vec3(s,stones(pos+vec2(1.,0.))-s,stones(pos+vec2(0.,1.))-s);
  here=vec4(pos,face<0.?1.-pos.x/size.x:pos.x/size.x,pos.y/size.y);
  air=vec2(sky.z*(1.-length((pos-high)/sky.xy)), 1.6-1.9*length((pos-high)/(sun.z*vec2(2.6,1.7))));
#if NIGHT
  glow=3.4*max(0.,1.-abs(pos.x-ember.x)*ember.y);
#endif
  gl_Position=vec4(at.x*2.-1., 1.-at.y*2., 0., 1.);
}`;
const FRAGMENT = `
in vec3 wire, wind;
in vec4 here;
in vec2 air;
out vec4 color;
uniform sampler2D quiet;
uniform vec4 sun;
uniform vec3 paper;
uniform mat3 tint;
uniform vec2 talk;
uniform float keen, gap, thin;
float inv, P, id, off, f, r;
vec2 dc;
float ramp(float x, float a, float k){ return clamp((x-a)*k,0.,1.); }
float hash(float n){ return fract(sin(n*78.233)*43758.5453); }
void lay(vec3 l, float k){ P=gap*k; id=floor(l.x/P+.5); off=l.x-id*P; dc=l.yz*(off*inv*inv); r=hash(id*k); }
void plain(vec3 l, float k){ inv=inversesqrt(max(dot(l.yz,l.yz),1e-9)); f=0.; lay(l,k); }
void octave(vec3 l, float k){ inv=inversesqrt(max(dot(l.yz,l.yz),1e-9)); float q=-log2(inv), n=floor(q); f=ramp(q-n,.19,1.6); lay(l,k*exp2(n)); }
float rag(float x){ return clamp(x*3.4-.408-1.972*r,0.,1.); }
float comb(float a, float amp){ return clamp((a+amp*(fract(r*3.17)-.5))*30.-14.5,0.,1.); }
float line(float w, float a){ w*=keen; return min(clamp(w*.5-a*keen+.5,0.,1.),w); }
float cover(float T){
  float p=.5*P*inv, a=abs(off)*inv, h=T*p, o=h*(fract(id*.5)>.25?-f:f), w=h+o;
  if(T>.5){ w=max(p-h,0.); a=abs(a-p-o); }
  w*=.91*keen;
  float c=min(clamp(w-a*.91*keen+.5,0.,1.),2.*w);
  return T>.5?1.-c:c;
}
#if MOVE<3
in vec4 maps;
vec3 s;
#else
vec4 s;
#endif
#if MOVE<2
in vec3 skin;
in vec4 tide;
uniform sampler2D personMap, personInk, grain;
uniform vec4 pen;
uniform vec2 swell;
uniform vec2 sweep;
uniform float weave, shore;
float T, C, W;
float gone(vec2 front){ return clamp((front.x-here.x)*front.y+hash(floor(wire.x/gap+.5))*1.7-.85,0.,1.); }
void water(){
  float n=texture(grain,vec2(((here.x-dc.x)*swell.x+swell.y)/(tide.w+.10),r*7.)).r;
  W=clamp((tide.y*.78+(n-.5)*min(tide.y*4.93,1.7))*12.-5.26,0.,1.);
  T=min(max(tide.x,2.6-tide.w*22.),1.)*(1.-W);
  C=tide.z;
}
void figure(float d){
  bool bare=d>.75;
  octave(bare?skin:wire,bare?weave*.5:weave);
  vec2 m=max(textureLod(personMap,maps.xy-dc*pen.y,pen.w).rg,textureLod(personMap,maps.xy,pen.w).rg);
  T=bare?m.y:m.x; C=bare?1.:0.;
}
void strokes(vec3 d, float hem){
  vec3 q=clamp(vec3(d.r*16.-12.,4.-d.r*16.,d.g*12.-9.+pen.z)*pen.x+.5,0.,1.);
  s-=s*(q.x+q.y); s.x+=q.x;
  q.z*=hem;
  s-=s*q.z; s.y+=q.z;
}
#endif
#if MOVE==1||MOVE==2
in vec2 perch;
uniform sampler2D mountMap, climber, cloudMap;
uniform vec4 carve, cloud;
uniform float crisp, crag;
uniform vec3 grit;
void foreground(bool summit){
  if(cloud.w>0.&&here.y>cloud.y){
    vec2 n=textureLod(cloudMap,(here.xy-cloud.xy)*cloud.zw,grit.z).rg;
    float t=max(n.r,n.g);
    s-=s*t; s+=vec3(n.r,0.,t-n.r);
  } else if(summit&&min(perch.x,perch.y)>0.&&max(perch.x,perch.y)<1.){
    vec3 t=textureLod(climber,perch,grit.y).rgb, e=clamp((t-.5)*grit.x+.5,0.,1.);
    float a=clamp((t.z-.5)*grit.x+.5+1.4*keen,0.,1.)*step(.02,t.z);
    e.x-=e.x*e.y;
    s-=s*a; s+=vec3(e.x,e.y,max(e.z-e.x-e.y,0.));
  }
}
#endif
#if MOVE>1
uniform sampler2D earthMap;
uniform vec4 ball;
uniform vec2 axis, spin, tile;
uniform vec3 day;
uniform vec4 crust;
uniform float streams, blank, corona, every, bite;
float earth(vec2 v, float rr, out float B){
  vec2 q=vec2(dot(v,axis),axis.x*v.y-axis.y*v.x);
  float z=inversesqrt(max(1.-rr,1e-5)), c=1./max(1.-q.x*q.x,1e-5);
  octave(vec3(asin(clamp(q.y*sqrt(c),-1.,1.))*ball.w,(q.x*q.y*c*axis+vec2(-axis.y,axis.x))*(z*crust.x)),1.);
  vec2 e=v-dc*ball.z;
  float l=dot(e,e);
  if(l>.9998){ e*=inversesqrt(l)*.9999; l=.9998; }
  vec2 m=vec2(dot(e,spin),spin.x*e.y-spin.y*e.x);
  vec2 t=textureLod(earthMap,m*tile+.5,crust.z).rg*vec2(1.,crust.w)*ramp(-m.y,-.93,20.);
  float L=ramp(t.x,.485,33.), D=dot(vec3(e,sqrt(1.-l)),day), lit=ramp(D,-.06,1.92);
  float T=mix(mix(.965-.09*t.y,.80-.36*t.y,L),mix(.60-.42*t.y,.13,L),lit);
  T=ramp(T,.2375,1.6);
  B=comb(1.-abs(D-.15)*crust.y,.95);
  T-=T*B*bite;
  return mix(T,1.-ramp(D,-.1,2.5),ramp((sqrt(rr)-1.)/ball.z,-2.6,.7));
}
void limb(vec2 v, float rr, float e){
  float lit=ramp(dot(v,day.xy)*inversesqrt(rr),-.25,1.43), a=clamp((.45+.9*lit-abs(e))*keen+.5,0.,1.)*(.35+.65*lit);
  s-=s*a; s.z+=a*lit;
}
#endif
#if MOVE==0
uniform sampler2D waveMap;
uniform vec4 wake;
#if NIGHT
in float glow;
uniform vec3 deepInk;
uniform mat3 dusk;
uniform vec4 dawn;
#else
uniform float human;
#endif
void main(){
  vec3 z=texture(quiet,here.zw).rgb;
  vec4 v=vec4(0.);
  float calm=0., cov, hide=0., t=0., w=0.;
  if(wake.z>0.) v=textureLod(waveMap,maps.zw,wake.w)*wake.z;
#if NIGHT
  bool sky=here.y<shore, wave=v.g>.3;
#else
  vec3 d=vec3(.5,0.,0.);
  float be=0.;
  if(human>0.){ d=texture(personInk,maps.xy).rgb; be=gone(sweep); }
  bool on=d.b>.25&&be>.5, sky=here.y<shore, wave=v.g>.3&&be<.5;
  if(on){
    figure(d.b);
    cov=cover(T*min(1.,be*4.-2.));
    s=vec3(cov-cov*C,cov*C,0.);
    strokes(d,1.);
  } else {
#endif
    T=C=W=0.;
    if(wave) octave(wire,1.); else if(sky) plain(wind,4.); else octave(wind,2.);
    calm=1.-rag(max(dot(z.xy,talk),z.z));
    if(sky){ float far=length(here.xy-sun.xy)-sun.z; t=clamp(.5-far*keen,0.,1.); w=thin*rag(air.x)*clamp(far*.4-.4,0.,1.); C=air.y; } else water();
#if !NIGHT
    if(be>.5) calm*=clamp(1.-d.b*5.,0.,1.);
#endif
    if(wave){
      vec3 m=textureLod(waveMap,maps.zw-dc*wake.xy,wake.w).rgb;
      hide=ramp(v.g,.42,6.);
      T=mix(T,m.r,ramp(m.g,.25,3.3));
      C=mix(C,m.b*1.4,m.g);
      W=mix(W,ramp(v.a,.37,4.8),hide);
      float rim=ramp(v.g,.12,7.)*(1.-ramp(v.g,.54,6.))*ramp(v.a,.055,8.);
#if !NIGHT
      float was=min(1.,2.-be*4.);
      T*=was; W*=was; hide*=was; rim*=was;
#endif
      cov=cover(T*calm);
      C=comb(C,.42);
      s=vec3(cov-cov*C,cov*C,W*calm*(1.-cov));
      if(sky){ t*=1.-hide; s-=s*t; s.z+=t; }
      s-=s*rim; s.x+=rim;
    } else {
      w*=calm;
      C=comb(C,.42);
      if(sky){
        cov=line(w,abs(off)*inv);
        s=vec3(cov-cov*C,cov*C,0.);
        s-=s*t; s.z+=t;
      } else {
        cov=cover(T*calm);
        s=vec3(cov-cov*C,cov*C,W*calm*(1.-cov));
      }
    }
#if NIGHT
    vec3 k=wave?wire:wind;
    float n=floor(k.x/gap+.5), o=k.x-n*gap, q=line(wave?1.2-1.2*T:sky?w*.8:.95*rag(.42+.75*tide.y-.3*tide.x)*calm,abs(off)*inv), h=line(glow,abs(here.y-shore));
    vec2 e=here.xy-k.yz*(o*inv*inv*(1.-t))-dawn.xy;
    float day=clamp((dawn.z+(hash(n+.5)*.1-.05)*abs(e.x)-length(e))*dawn.w+.5,0.,1.);
    if(day>0.&&day<.25+abs(o)/gap*.7) s=vec3(0.,s.x+s.y,s.z);
    color=vec4(mix(deepInk+dusk*vec3(q-q*h,h,0.),paper+tint*s,day<1.?line((gap*inv+2.)*day,abs(o)*inv):1.),1.);
#else
    if(be>.5) strokes(d,1.);
  }
  color=vec4(paper+tint*s,1.);
#endif
}
#elif MOVE==1
in vec2 edge;
uniform vec3 melt;
uniform vec2 both, thaw;
void main(){
  vec3 d=vec3(.5,0.,0.), z=texture(quiet,here.zw).rgb;
  vec4 v=vec4(0.);
  float turn=0., t, cov;
  if(both.x>0.) d=texture(personInk,maps.xy).rgb;
  if(both.y>0.){ v=textureLod(mountMap,maps.zw,crag); turn=both.x>0.?gone(sweep):1.; }
  bool past=turn>.5;
  if(!past&&d.b>.25){
    figure(both.y>0.?min(d.b,.75):d.b);
    cov=cover(mix(T,ramp(T,melt.y,melt.z),melt.x)*(1.-rag(z.z)));
    s=vec3(cov-cov*C,cov*C,0.);
    strokes(d,both.y>0.?0.:1.);
  } else {
    float far=length(here.xy-sun.xy)-sun.z, hide=past?clamp((v.g-.5)*crisp+.5,0.,1.):0., calm;
    t=clamp(.5-far*keen,0.,1.)*(1.-hide);
    W=hide*(1.-ramp(v.r,.10,16.));
    if(past&&v.g>.5){
      octave(wire,1.);
      vec3 m=textureLod(mountMap,maps.zw-mat2(carve)*dc,crag).rgb;
      C=comb(m.b*1.3*(1.-melt.x),.42);
      cov=cover(max(ramp(m.r,.17,2.),1.3-1.6*gone(thaw))*(1.-rag(max(dot(z.xy,talk),z.z))));
      s=vec3(cov-cov*C,cov*C,W-W*cov);
      s-=s*t; s.z+=t;
    } else {
      bool sky=past||here.y<shore;
      if(sky) plain(wind,4.); else octave(wind,2.);
      calm=1.-rag(max(dot(z.xy,talk),z.z));
      if(!past) calm*=clamp(1.-d.b*5.,0.,1.);
      if(sky){
        C=comb(air.y,.42);
        cov=past||both.y<=0.?line(thin*rag(air.x)*calm*clamp(far*.4-.4,0.,1.),abs(off)*inv):0.;
      } else {
        water();
        calm*=1.-melt.x;
        C=comb(C,.42);
        cov=cover(T*calm);
        W*=calm;
        t=0.;
      }
      s=vec3(cov-cov*C,cov*C,W-W*cov);
      s-=s*t; s.z+=t;
      if(!past) strokes(d,both.y>0.?0.:1.);
    }
  }
  if(both.y>0.){ t=line(edge.y,abs(edge.x)); s-=s*t; s.y+=t; }
  foreground(past);
  color=vec4(paper+tint*s,1.);
}
#elif MOVE==2
uniform vec2 night;
uniform float mountOn, cliff;
void main(){
  vec3 z=texture(quiet,here.zw).rgb;
  vec2 v=(here.xy-ball.xy)*ball.z;
  float rr=dot(v,v), still=max(z.x*talk.x,z.z);
  if(ball.w>0.&&rr<1.){
    float B, T=earth(v,rr,B);
    T=mix(T,blank,rag(z.z));
    float cov=cover(T);
    s=vec3(cov,B-B*cov,0.);
    foreground(false);
  } else {
    vec4 k=vec4(0.);
    if(mountOn>0.){ k=textureLod(mountMap,maps.zw,crag); k.g*=mix(1.,k.a,cliff)*mountOn*step(dot(v,axis),0.); }
    float cov, C, hide=clamp((k.g-.5)*crisp+.5,0.,1.), W=hide*(1.-ramp(k.r,.10,16.)), far=length(here.xy-sun.xy)-sun.z;
    if(k.g>.5){
      octave(wire,1.);
      vec3 m=textureLod(mountMap,maps.zw-mat2(carve)*dc,crag).rgb;
      cov=cover(ramp(m.r,.17,2.)*(1.-rag(still)));
      C=comb(m.b*1.3,.42);
    } else {
      plain(wind,1.);
      float hush=max(still,z.y*talk.y), dark=clamp((night.x-here.y)*night.y+r*1.6-.8,0.,1.);
      bool black=dark>.5;
      cov=cover(mix(dark,blank,rag(hush)));
      C=comb(black?1.-far*corona-hush:air.y,.42);
      float u=wind.x/(gap*every), n=floor(u+.5);
      r=hash(n*4.);
      float w=black?streams*rag(1.65-length(v*vec2(.62,.80))*.78)*(ball.w>0.?ramp((sqrt(rr)-1.)/ball.z,5.,.125):1.):thin*rag(air.x)*clamp(far*.4-.4,0.,1.);
      w=line(w*(1.-rag(hush)),abs(u-n)*gap*every*inv);
      cov=black?cov-cov*w:max(cov,w);
    }
    s=vec3(cov-cov*C,cov*C,W-W*cov);
    float t=clamp(.5-far*keen,0.,1.)*(1.-hide);
    s-=s*t; s.z+=t;
    foreground(mountOn>.5);
  }
  float e=(sqrt(rr)-1.)/ball.z;
  if(ball.w>0.&&abs(e)<3.) limb(v,rr,e);
  color=vec4(paper+tint*s,1.);
}
#else
uniform vec4 slit;
void main(){
  vec2 v=(here.xy-ball.xy)*ball.z;
  float rr=dot(v,v), e=(sqrt(rr)-1.)/ball.z;
  if(rr<1.){
    float B, T=earth(v,rr,B), cov=cover(T);
    s=vec4(cov,B-B*cov,0.,0.)*(1.-slit.y*clamp(.5+e*keen,0.,1.));
    s.w=slit.y*clamp(.5+e*keen,0.,1.);
  } else {
    vec3 z=texture(quiet,here.zw).rgb;
    float hush=max(dot(z.xy,talk),z.z), far=length(here.xy-sun.xy)-sun.z;
    plain(wind,1.);
    float C=comb(1.-far*corona-hush,.42), u=wind.x/(gap*every), n=floor(u+.5), a=abs(u-n)*gap*every*inv;
    r=hash(n*4.);
    float w=line(streams*rag(1.65-length(v*vec2(.62,.80))*.78)*ramp(e,5.,.125)*(1.-rag(hush)),a);
    s=vec4(1.-C,C,0.,0.)*(1.-w);
    vec2 l=v/ball.z-wind.yz*((u-n)*gap*every*inv*inv);
    float wide=clamp((slit.x+(hash(n+.5)*.16-.08)*abs(l.x)-length(l))*slit.z+.5,0.,1.), o=wide<1.?line((gap*every*inv+2.)*wide,a):1.;
    s-=s*o; s.w+=o;
    float t=clamp(.5-far*keen,0.,1.);
    s-=s*t; s.z+=t;
    t=slit.y*clamp(.5-e*keen,0.,1.);
    s-=s*t; s.x+=t;
  }
  if(abs(e)<3.) limb(v,rr,e);
  color=vec4(paper*(1.-s.w)+tint*s.xyz,1.-s.w);
}
#endif`;
const MERGE = `#version 300 es
precision highp float;
in vec2 uv;
out vec4 c;
uniform sampler2D r, g, b, a;
uniform float whole, cliff;
void main(){
  c=vec4(texture(r,uv).r,texture(g,uv).r,texture(b,uv).r,texture(a,uv).r);
  if(whole>0.) c.r/=max(c.g,.2);
  if(cliff>0.){ float x=uv.x*1420., d=x-1060.; c.a=smoothstep(0.,16.,uv.y*737.-120.-d*(d>0.?.5+d*.0036:1.1)-26.*sin(x*.031)-12.*sin(x*.083+1.)-5.*sin(x*.21)); }
}`;

const INSCRIPTION = '<svg class="inscription" aria-hidden="true"></svg><svg class="inscription" aria-hidden="true" style="display:none"></svg><i class="rim" aria-hidden="true"></i>';
const BANK = [1680, 460], MAG = 2.6, LIFT = 92, SEAM = [656, 511.372], CREST = [548, 211.4375], SEAM_LINE = 20.3475, CREST_LINE = 298.9734;
const RIDGE = [738, 738, 738, 738, 723, 703, 687, 667, 647, 627, 607, 602, 593, 575, 570, 556, 534, 509, 489, 481, 465, 464, 463, 457, 439, 431, 427, 423, 414, 398, 390, 383, 381, 370, 365, 359, 356, 354, 349, 340, 335, 333, 328, 322, 322, 325, 328, 327, 324, 320, 318, 315, 310, 302, 296, 292, 283, 274, 268, 260, 258, 252, 244, 240, 236, 232, 227, 221, 214, 209, 203, 199, 194, 189, 186, 183, 181, 178, 176, 171, 166, 159, 151, 145, 140, 135, 132, 127, 123, 119, 113, 108, 102, 96, 91, 87, 83, 79, 75, 71, 66, 56, 48, 45, 39, 33, 30, 18, 11, 10, 18, 26, 33, 46, 53, 59, 64, 70, 76, 85, 89, 91, 92, 91, 98, 108, 114, 118, 120, 127, 136, 141, 147, 149, 147, 153, 151, 154, 163, 175, 188, 198, 198, 197, 197, 186, 187, 192, 198, 203, 207, 214, 220, 224, 233, 231, 234, 242, 251, 256, 257, 255, 255, 261, 271, 277, 281, 286, 291, 294, 295, 294, 293, 292, 294, 297, 287, 283];
const HEMLINE = [590.9, 597.6, 603.1, 607.4, 610.8, 613, 614.2, 614.6, 614.2, 613.2, 611.7, 609.7, 607.4, 604.7, 601.5, 597.2, 591.8, 584.8, 576.1, 565.2, 552.2, 537.9, 523.1, 508.5, 494.6, 481.7, 470, 459.7, 450.7, 443.7, 439.6, 439.2, 440.7, 440.3, 434];
const along = (a, u) => {
  if (u < 0) return a[0] + u * (a[1] - a[0]);
  const n = a.length - 1, i = Math.min(Math.floor(u), n - 1), t = Math.min(u - i, 1), p = a[Math.max(i - 1, 0)], q = a[i], r = a[i + 1], s = a[Math.min(i + 2, n)];
  return q + 0.5 * t * (r - p + t * (2 * p - 5 * q + 4 * r - s + t * (3 * (q - r) + s - p)));
};
const ridgeline = (x) => along(RIDGE, x / 8), seam = (x) => along(HEMLINE, (x - 200) / 20);
const hex = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16) / 255);
const PAPER = ['#ffc49c', '#ffd9c6', '#cfd9fb', '#f6ecdc', '#f6ecdc'].map(hex), INK = ['#251a6b', '#2a1660', '#1f1a66', '#0b0a2a', '#0b0a2a'].map(hex), WARM = ['#e8452f', '#e9432c', '#f0512f', '#ff7446', '#ff7446'].map(hex), WHITE = hex('#fffaf0'), NIGHT = hex('#120c38'), PALE = hex('#8d86d6');
const blend = (list, i, f) => list[i].map((c, k) => mix(c, list[i + 1][k], f));
const mix2 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t)];
const soft = (u, a, b) => { const t = clamp((u - a) / (b - a)); return t * t * (3 - 2 * t); };
const quick = (u) => Math.min(1, u) ** 2 * (3 - 2 * Math.min(1, u));
const detail = (texels, pixels) => Math.max(0, Math.log2(texels / Math.max(pixels, 1e-4)));
const far = (x, y, list) => { let d = 1e18; for (const [a, b, c, e] of list) { const p = Math.max(a - x, 0, x - c), q = Math.max(b - y, 0, y - e); d = Math.min(d, p * p + q * q); } return Math.sqrt(d); };
const mirrored = (W, b) => [W - b[2], b[1], W - b[0], b[3]];
const isTall = (W, V) => W < V * 0.95;
const sunrise = (s, light) => {
  const { width: W, height: H, seen: V } = s, tall = isTall(W, V), X = W * (tall ? 0.36 : 0.5), Y = V * (tall ? 0.765 : 0.69);
  return { x: s.face < 0 ? W - X : X, y: Y, r: light * 1.12 * Math.hypot(Math.max(X, W - X), Math.max(Y, H - Y)) };
};
const lit = (s) => (s.x >= 1 ? 1 : Math.max(clamp(s.light), soft(s.x, 0.3, 0.55)));

function average(data, w, h) {
  let from = data, to = new Float32Array(data.length);
  const pass = (rows, n, step, jump, size) => {
    const half = size >> 1;
    for (let r = 0; r < rows; r++) {
      const o = r * jump;
      let sum = from[o] * half;
      for (let i = 0; i <= half; i++) sum += from[o + Math.min(i, n - 1) * step];
      for (let i = 0; i < n; i++) {
        to[o + i * step] = sum / size;
        sum += from[o + Math.min(i + half + 1, n - 1) * step] - from[o + Math.max(i - half, 0) * step];
      }
    }
    [from, to] = [to, from === data ? new Float32Array(data.length) : from];
  };
  for (const size of [9, 9, 11]) { pass(h, w, 1, w, size); pass(w, h, w, 1, size); }
  return from;
}
function grains() {
  const n = 256, data = new Uint8Array(n * n), sums = new Float32Array(n * n);
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (const [s, part] of [[16, 0.45], [32, 0.35], [64, 0.2]]) {
    const a = Float32Array.from({ length: s * s }, rnd), at = Uint8Array.from({ length: n }, (_, i) => i * s / n), ease = Float32Array.from({ length: n }, (_, i) => smooth(i * s / n - at[i]));
    for (let y = 0; y < n; y++) {
      const j = at[y] * s, k = (at[y] + 1) % s * s, v = ease[y];
      for (let x = 0; x < n; x++) {
        const i = at[x], o = (i + 1) % s, u = ease[x], top = a[i + j] + (a[o + j] - a[i + j]) * u, low = a[i + k] + (a[o + k] - a[i + k]) * u;
        sums[x + y * n] += (top + (low - top) * v) * part;
      }
    }
  }
  for (let i = 0; i < data.length; i++) data[i] = sums[i] * 255;
  return data;
}
function* billow(c, k) {
  const TW = BANK[0], TH = BANK[1];
  c.width = Math.round(TW * k); c.height = Math.round(TH * k);
  const g = c.getContext('2d', { alpha: false });
  g.scale(c.width / TW, c.height / TH);
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, among = (a, b) => a + (b - a) * rnd();
  const thrice = (x, r, f) => { for (const s of [-TW, 0, TW]) if (x + s + r > 0 && x + s - r < TW) { g.save(); g.translate(s, 0); f(); g.restore(); } };
  const ribbon = (n, at, t, peak) => {
    const l = [], r = [];
    for (let i = 0; i <= n; i++) { const q = i / n, w = t * Math.sin(Math.PI * (q < peak ? 0.5 * q / peak : 0.5 + 0.5 * (q - peak) / (1 - peak))) ** 0.9 / 2 + 0.1, [x, y, u, v] = at(q); l.push([x + u * w, y + v * w]); r.push([x - u * w, y - v * w]); }
    g.beginPath(); for (const p of l) g.lineTo(...p); for (const p of r.reverse()) g.lineTo(...p);
    g.fillStyle = '#ff0'; g.fill();
  };
  const arc = (x, y, r, sq, a, b, t, peak = 0.5) => ribbon(Math.max(8, Math.ceil(Math.abs(b - a) * r / 8)), (q) => { const m = a + (b - a) * q, u = Math.cos(m), v = Math.sin(m); return [x + r * u, y + r * sq * v, u, v]; }, t, peak);
  const PI = Math.PI, clamp01 = (q) => Math.max(0.06, Math.min(0.8, q)), clamp11 = (q) => Math.max(-1, Math.min(1, q));
  const head = (x, y, r, dark, far, flat) => {
    const p = far ? 5 : 5.8, sq = flat || among(0.84, 0.96), n = Math.round(r * dark / p), wob = Array.from({ length: n + 1 }, () => [among(0.75, 1.15), among(-0.10, 0.10)]), tilt = among(-0.12, 0.10) * PI;
    thrice(x, r + 6, () => {
      g.beginPath(); g.ellipse(x, y, r, r * sq, 0, 0, 7); g.rect(x - r, y, r * 2, r * 0.9); g.fillStyle = '#0f0'; g.fill();
      for (let i = 1; i <= n; i++) {
        const q = i / (n + 1), up = (0.62 - 0.5 * q) * PI * wob[i][0];
        arc(x - i * p * 0.10, y - i * p * 0.04, r - i * p, sq, tilt + wob[i][1] - up, tilt + wob[i][1] + 0.42 * PI, p * (0.80 - 0.58 * q), 0.62);
      }
      arc(x, y, r, sq, -1.05 * PI, 0.14 * PI, (far ? 1.5 : 1.8) + dark * 1.5, 0.62 + dark * 0.2);
    });
  };
  const TOWERS = [[120, 250, 150], [430, 190, 96], [742, 300, 236], [1050, 190, 120], [1330, 260, 190], [1560, 150, 84]], base = 330, all = [];
  for (const [cx, w, h] of TOWERS) {
    const rows = Math.max(2, Math.round(h / 40));
    for (let i = 0; i < rows; i++) {
      const v = (i + 0.5) / rows, half = w * Math.pow(1 - Math.pow(1 - v, 1.9), 0.62) * 0.92, r0 = (28 + 40 * v) * (0.8 + h / 620), n = Math.max(1, Math.round(half * 2 / (r0 * 1.02)));
      for (let j = 0; j < n; j++) { const q = n > 1 ? j / (n - 1) * 2 - 1 : among(-0.2, 0.2), r = r0 * 2 ** among(-0.75, 0.55) * (1 - 0.2 * q * q); all.push([cx + q * (half - r * 0.4) + among(-9, 9), base - h * (1 - v) + 30 * q * q + among(-9, 9), r, clamp01(0.10 + 0.30 * v + 0.46 * (q + 0.35) * (0.5 + 0.5 * v))]); }
    }
  }
  for (let i = 0; i < 26; i++) {
    const x = (i + among(-0.4, 0.4)) * TW / 26, near = TOWERS.reduce((m, q) => { const d = (x - q[0]) / q[1]; return Math.abs(d) < Math.abs(m) ? d : m; }, 9), low = i % 2;
    all.push([x, base + (low ? among(26, 46) : among(-4, 14)), low ? among(70, 128) : among(30, 74), clamp01((low ? 0.2 : 0.3) + 0.34 * clamp11(near * 1.4)), low ? among(0.36, 0.5) : 0]);
  }
  all.sort((a, b) => a[1] + a[2] * 0.2 - b[1] - b[2] * 0.2);
  for (const [x, y, r, d, flat] of all) { head(x, y, r, d, r < 40, flat); yield; }
  g.fillStyle = '#0f0'; g.fillRect(0, base + 42, TW, TH);
  for (let y = base + 40, i = 0; y < TH - 10; i++) {
    const deep = (y - base - 40) / (TH - base - 48);
    for (let x = among(0, 200); x < TW + 200;) { const len = among(120, 520) * (1 - 0.35 * deep), a = x, t = among(1.6, 4.6) * (1 - deep * 0.75), h = among(-5, 5), y0 = y + among(-1.5, 1.5); thrice(a + len / 2, len / 2 + 8, () => ribbon(18, (q) => [a + len * q, y0 + h * Math.sin(PI * q), 0, 1], t, among(0.3, 0.7))); x += len + among(20, 150) * (1 + deep * 2); }
    y += 6 + 6 * deep;
    yield;
  }
}

function layout(W, V, base, words) {
  const tall = isTall(W, V), X = W * (tall ? 0.36 : 0.5), low = words.map((l) => Math.max(0, ...l.map((b) => b[3])));
  const hor = V * (tall ? 0.765 : 0.69), r0 = Math.max(Math.min(tall ? W * 0.27 : V * 0.205, far(X, hor, words[0]) - 18), V * 0.1);
  const crown = Math.max(V * 0.42, low[1] + 14), k = tall ? Math.min(0.56 * W / 390, (V - crown) / 790) : 0.88 * V / 900;
  const o = [X - 112 * k, tall ? crown - 66 * k : V * 0.105], y1 = o[1] + 395 * k, r1 = Math.max(Math.min(185 * k, far(X, y1, words[1]) - 14), 120 * k);
  const sw = tall ? Math.min(0.62 * W / 390, 0.95 * V / 900) : V / 900;
  const mk = tall ? (V - Math.max(V * 0.5, low[2] + 40)) / 665 : Math.max(W / 1420, V / 900) * 1.02, mo = [W * (tall ? 0.64 : 0.715) - 872 * mk, tall ? V - 675 * mk : V - 702 * mk];
  const ry = mo[1] + mk * ridgeline((X - mo[0]) / mk), r2 = Math.max(Math.min(tall ? W * 0.13 : V * 0.115, far(X, ry, words[2]) - 14), V * 0.045);
  const r3 = tall ? Math.min(W * 0.085, V * 0.045) : V * 0.066;
  let R = Math.min(V * 0.385, W * 0.27), c = [Math.min(W * 0.685, W - R * 1.12), V * 0.545];
  if (tall) {
    const ground = base - 38;
    let best = -1e9;
    R = V * 0.08; c = [X + R * 0.7, ground - R];
    for (let q = 0.53; q < 0.74; q += 0.015) for (let r = Math.min(W * 0.425, V * 0.2, W * (1 - q) - 10); r > V * 0.05 && W * q - X < r * 0.95; r--) {
      const y = ground - r, up = y - Math.sqrt(r * r - (W * q - X) ** 2) - W * 0.02;
      if (far(W * q, y, words[3]) < r + 14 || far(X, up, words[3]) < r3 + 20) continue;
      if (r - W * (q - 0.53) * 0.12 > best) { best = r - W * (q - 0.53) * 0.12; R = r; c = [W * q, y]; }
      break;
    }
  } else { R = Math.max(Math.min(R, far(c[0], c[1], words[3]) - 30), V * 0.26); c[0] = Math.min(c[0], X + R * 0.8); }
  const dx = c[0] - X, Sy = c[1] - Math.sqrt(Math.max(R * R - dx * dx, 0));
  const puff = tall ? clamp(W / 800, 0.42, 0.9) : 0.8 * V / 900, bank = Math.max(V * (tall ? 0.79 : 0.7), low[2] + (tall ? 150 : 40));
  const sun = [[hor, r0], [y1, r1], [ry - r2 * 0.12, r2], [Sy - (tall ? W * 0.02 : V * 0.012), r3]];
  return { tall, X, k, o, sw, puff, bank, stand: Math.max(1, (tall ? 44 : 50) / (56 * mk)), sun, mk, mo, R, c, Sy, th: Math.atan2(dx, c[1] - Sy), hor };
}

function engrave(canvas, lid) {
  const stage = document.querySelector('.stage'), scenes = [...stage.querySelectorAll('.scene')], kit = createGL(canvas, { alpha: true });
  if (!kit) return Promise.reject(new Error('no WebGL 2'));
  const gl = kit.gl, root = document.documentElement, { signal } = lid, still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  stage.insertAdjacentHTML('beforeend', INSCRIPTION);
  const [under, lens] = stage.querySelectorAll('.inscription'), rim = stage.querySelector('.rim');
  const merge = kit.program(MERGE), plates = [], cut = (n) => plates[n] || (plates[n] = kit.program(HEAD(n) + FRAGMENT, HEAD(n) + VERTEX));
  const maps = {}, fields = {}, came = {}, warmed = new Set(), lines = [new Float32Array(192), new Float32Array(192)];
  let mesh = null, edition = 0;
  const settings = (filter, wrap) => {
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, filter);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, wrap);
  };
  const breath = () => new Promise((done) => setTimeout(done, 0));

  const unpack = async (name, w, h, scale) => {
    const answer = await fetch(MEDIA[name + '-lines']);
    if (!answer.ok) throw new Error(name);
    const raw = new Uint8Array(await answer.arrayBuffer()), size = w * h, out = new Float32Array(size), sum = new Int32Array(size);
    for (let i = 0; i < size; i++) {
      const v = raw[i] | raw[i + size] << 8, x = i % w, up = i >= w ? sum[i - w] : 0;
      sum[i] = (v >> 1 ^ -(v & 1)) + (x ? sum[i - 1] : 0) + up - (x && i >= w ? sum[i - w - 1] : 0);
      out[i] = sum[i] / scale;
    }
    return out;
  };
  const field = async (name, w, h, scale, second) => {
    const [data, own] = await Promise.all([unpack(name, w, h, scale), second && unpack(second.name, second.w, second.h, scale)]), calm = average(data, w, h), pair = new Float32Array(w * h * 2);
    for (let i = 0; i < data.length; i++) { pair[i * 2] = data[i]; pair[i * 2 + 1] = calm[i]; }
    if (second) for (let j = 0; j < second.h; j++) for (let i = 0; i < second.w; i++) pair[((j + second.y) * w + i + second.x) * 2 + 1] = own[j * second.w + i];
    await breath();
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG32F, w, h, 0, gl.RG, gl.FLOAT, pair);
    settings(gl.NEAREST, gl.CLAMP_TO_EDGE);
    return () => { fields[name] = { texture }; };
  };
  const nothing = (() => { const c = document.createElement('canvas'); c.width = c.height = 1; return kit.texture(c, { mip: false }); })();
  const press = (parts, width, height, how = {}) => {
    const [r, g, b, a] = parts, t = kit.target(width, height);
    kit.set(merge, { r, g, b, a, whole: how.whole ? 1 : 0, cliff: how.cliff ? 1 : 0 });
    kit.fill(t);
    gl.bindTexture(gl.TEXTURE_2D, t.texture);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.deleteFramebuffer(t.frame);
    for (const p of new Set(parts)) if (p !== nothing) gl.deleteTexture(p.texture);
    return t;
  };
  const plate = async (key, names, width, height, how) => {
    const parts = await Promise.all(names.map(async (n) => (n ? kit.load(MEDIA[n], { flip: false, mip: false }) : nothing)));
    await breath();
    const t = press(parts, width, height, how);
    return () => { maps[key] = t; };
  };
  const picture = async (key, name) => {
    const t = await kit.load(MEDIA[name], { flip: false });
    return () => { maps[key] = t; };
  };

  const clouds = function* (L, ratio) {
    const k = Math.min(2.4, L.puff * ratio);
    if (maps.cloud && Math.abs(Math.log(maps.cloud.k / k)) < 0.25) return;
    const sheet = document.createElement('canvas');
    yield* billow(sheet, k);
    const old = maps.cloud;
    maps.cloud = kit.texture(sheet, { flip: false });
    maps.cloud.k = k;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    if (old) gl.deleteTexture(old.texture);
    else came.cloud = lid.state.t || 1e-6;
    lid.keep(0.9);
  };
  const compile = function* () {
    for (const n of [0, 1, 2, 3]) {
      const plate = cut(n);
      while (!plate.ready) yield 'later';
      plate.finish();
      lid.wake();
      yield;
    }
  };
  const chores = new Map();
  let shift = 0, full = false;
  const tell = () => { lid.ready = full && !chores.size; };
  const work = () => {
    shift = 0;
    if (signal.aborted) return;
    const calm = Math.abs(lid.motion.v) < 0.02 && lid.state.light === 1, end = performance.now() + 5;
    while (calm && chores.size && performance.now() < end) {
      const [name, job] = chores.entries().next().value, { done, value } = job.next();
      if (done) chores.delete(name);
      else if (value) break;
    }
    if (chores.size) shift = setTimeout(work, calm ? 12 : 90);
    else tell();
  };
  const chore = (name, job) => { chores.set(name, job); tell(); if (!shift) shift = setTimeout(work, 0); };

  const weave = (w, h) => {
    const step = w < h * 0.95 ? 5 : 7, cols = Math.ceil(w / step), rows = Math.ceil(h / step), key = cols + 'x' + rows;
    if (mesh && mesh.key === key) return mesh;
    if (mesh) { gl.deleteBuffer(mesh.points); gl.deleteBuffer(mesh.order); }
    const at = new Float32Array((cols + 1) * (rows + 1) * 2), order = new Uint32Array(cols * rows * 6);
    for (let j = 0, k = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) { at[k++] = i / cols; at[k++] = j / rows; }
    for (let j = 0, k = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const o = j * (cols + 1) + i, u = o + cols + 1, odd = (i + j) % 2;
      order[k++] = o; order[k++] = u; order[k++] = odd ? o + 1 : u + 1;
      order[k++] = odd ? o + 1 : o; order[k++] = odd ? u : u + 1; order[k++] = odd ? u + 1 : o + 1;
    }
    mesh = { key, points: gl.createBuffer(), order: gl.createBuffer(), count: order.length };
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.points); gl.bufferData(gl.ARRAY_BUFFER, at, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.order); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, order, gl.STATIC_DRAW);
    return mesh;
  };

  const book = { key: '', all: [[], [], [], []], near: [[], [], [], []], top: [], plan: null }, margin = JSON.parse(stage.dataset.margin || '[]').map(([a, b, c, d]) => [a, b, c, d]);
  const boxes = (el) => {
    const out = [], walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let n = walk.nextNode(); n; n = walk.nextNode()) { if (!n.data.trim()) continue; const r = document.createRange(); r.selectNodeContents(n); for (const b of r.getClientRects()) if (b.width > 1) out.push([b.left, b.top, b.right, b.bottom]); }
    for (const l of el.querySelectorAll('.logo,.solid')) { const b = l.getBoundingClientRect(); out.push([b.left, b.top, b.right, b.bottom]); }
    return out;
  };
  const measure = (W, V, face) => {
    scenes.forEach((scene, n) => {
      book.all[n] = boxes(scene.querySelector('.words'));
      book.near[n] = book.all[n].map((q) => (face < 0 ? mirrored(W, q) : q));
    });
    book.top = boxes(document.querySelector('.bar')).filter((q) => q[3] > 0 && q[1] < V * 0.3);
  };
  const hush = (W, H, V) => {
    const w = clamp(Math.round(W / 8), 48, 168), h = Math.max(48, Math.round(w * H / W)), edge = 0.045 * Math.min(W, V) + 14;
    const cast = (list, pad, wide, high, s) => {
      const out = new Uint8Array(w * h), most = (pad + s) ** 2;
      for (const [a, b, c, e] of list) {
        const x0 = Math.max(0, Math.floor((a - (pad + s) * wide) / W * w)), x1 = Math.min(w, Math.ceil((c + (pad + s) * wide) / W * w)), y0 = Math.max(0, Math.floor((b - (pad + s) * high) / H * h)), y1 = Math.min(h, Math.ceil((e + (pad + s) * high) / H * h));
        for (let j = y0; j < y1; j++) {
          const y = (j + 0.5) / h * H, q = Math.max(b - y, 0, y - e) / high;
          for (let i = x0; i < x1; i++) {
            const x = (i + 0.5) / w * W, p = Math.max(a - x, 0, x - c) / wide, d = p * p + q * q;
            if (d >= most) continue;
            const v = 255 * clamp(1 - (Math.sqrt(d) - pad) / s), o = i + j * w;
            if (v > out[o]) out[o] = v;
          }
        }
      }
      return out;
    };
    const none = new Uint8Array(w * h), own = book.all.map((l) => cast(l.concat(margin), 10, 2.2, 1, edge));
    let top = cast(book.top, 4, 3.2, 1, 22);
    if (isTall(W, V)) { for (let i = 0; i < top.length; i++) own[0][i] = Math.max(own[0][i], top[i]); top = none; }
    maps.quiet = [0, 1, 2, 3].map((n) => {
      const texture = maps.quiet ? maps.quiet[n].texture : gl.createTexture(), data = new Uint8Array(w * h * 4), parts = [own[n], n < 3 ? own[n + 1] : none, top];
      for (let i = 0; i < w * h; i++) for (let k = 0; k < 3; k++) data[i * 4 + k] = parts[k][i];
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
      settings(gl.LINEAR, gl.CLAMP_TO_EDGE);
      return { texture };
    });
  };
  const inscribe = (W, H, V, L, gap, face) => {
    const phase = (x, y) => {
      const q = L.R * L.R, sx = x - L.X, sy = y - L.sun[3][0], r = L.sun[3][1] ** 2, near = clamp((Math.sqrt(sx * sx + sy * sy) / L.sun[3][1] - 1.4) / 2);
      const at = (a, b) => (b - L.c[1]) * (1 - q / Math.max((a - L.c[0]) ** 2 + (b - L.c[1]) ** 2, q));
      return at(x, y) + L.sun[3][0] - at(L.X, L.sun[3][0]) - sy * r / Math.max(sx * sx + sy * sy, r) * 0.75 * (1 - 0.8 * near * near * (3 - 2 * near)) - L.zero;
    };
    const Q = gap * 6, low = L.c[1] + L.R, rest = phase(L.c[0], low), goal = (Math.ceil((rest + (L.tall ? 15 : 22)) / Q - 0.5) + 0.5) * Q, points = [];
    for (let x = L.tall ? W * 0.02 : L.c[0] - L.R * 1.02; x <= W + 20; x += 6) {
      const dx = x - L.c[0];
      let a = L.c[1] + Math.sqrt(Math.max(L.R * L.R - dx * dx, 0)), b = H * 1.6;
      for (let i = 0; i < 26; i++) { const m = (a + b) / 2; if (phase(x, m) < goal) a = m; else b = m; }
      points.push([face < 0 ? W - x : x, (a + b) / 2]);
    }
    if (face < 0) points.reverse();
    const zoom = 0.25, size = L.tall ? 5.2 : clamp(V / 150, 5.4, 11), said = [];
    for (const scene of scenes) { const walk = document.createTreeWalker(scene.querySelector('.words'), NodeFilter.SHOW_TEXT); for (let n = walk.nextNode(); n; n = walk.nextNode()) if (n.data.trim()) said.push(n.data.trim()); }
    const text = said.join(' '), back = /[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufefc]/.test(text), track = back ? 0 : 0.06 * size, pen = document.createElement('canvas').getContext('2d'), run = [0], words = document.createDocumentFragment();
    pen.font = `560 ${size / zoom}px ${getComputedStyle(under).fontFamily}`;
    for (let i = 1; i < points.length; i++) run.push(run[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
    const total = run[run.length - 1], space = pen.measureText(' ').width * zoom + track;
    let at = 0;
    for (const word of text.match(back ? /[A-Za-z0-9]\S*(?:\s+[A-Za-z0-9]\S*){0,2}|\S+/g : /\S+/g) || []) {
      const wide = pen.measureText(word).width * zoom + track * word.length, s = back ? total - at - wide / 2 : at + wide / 2;
      if (at + wide > total) break;
      let i = 1;
      while (i < run.length - 1 && run[i] < s) i++;
      const [p, q] = [points[i - 1], points[i]], u = (s - run[i - 1]) / (run[i] - run[i - 1]), x = mix(p[0], q[0], u) / zoom, y = mix(p[1], q[1], u) / zoom, el = document.createElementNS('http://www.w3.org/2000/svg', 'text');
      for (const [k, v] of Object.entries({ x: (x + track / zoom / 2).toFixed(1), y: y.toFixed(1), transform: `rotate(${(Math.atan2(q[1] - p[1], q[0] - p[0]) * 180 / Math.PI).toFixed(2)} ${x.toFixed(1)} ${y.toFixed(1)})`, 'text-anchor': 'middle', 'font-size': size / zoom, direction: back ? 'rtl' : 'ltr' })) el.setAttribute(k, v);
      if (back) el.style.letterSpacing = 0;
      el.style.direction = back ? 'rtl' : 'ltr';
      el.textContent = word;
      words.append(el);
      at += wide + space;
    }
    for (const svg of [lens, under]) {
      svg.setAttribute('viewBox', `0 0 ${W / zoom} ${H / zoom}`);
      svg.replaceChildren(svg === under ? words : words.cloneNode(true));
    }
  };

  const hand = { x: 0, y: 0, w: 0, goal: 0, tx: 0, ty: 0, up: 0, t: 0 };
  const share = (name, t, time = 0.6) => (came[name] ? smooth((t - came[name]) / time) : 0);
  function plan(s) {
    const { width: W, height: H, seen: V, base, face } = s, key = [W, H, V, base, face, s.ratio, s.text, root.lang, edition].join();
    if (key === book.key) return book.plan;
    book.key = key;
    measure(W, V, face);
    const L = book.plan = layout(W, V, base, book.near);
    L.pitch = L.tall ? [clamp(W / 95, 3.4, 4.8), clamp(W / 78, 4, 6.5), clamp(W / 106, 3.4, 4.6)] : [clamp(V / 205, 3.6, 4.8), clamp(V / 150, 4.6, 8.5), clamp(V / 214, 3.6, 4.8)];
    L.zero = L.mo[1] + CREST[1] * L.mk + L.mk * CREST_LINE;
    hush(W, H, V);
    inscribe(W, H, V, L, L.pitch[2], face);
    chore('clouds', clouds(L, s.ratio));
    return L;
  }
  function look(s, L) {
    const { width: W, height: H, seen: V, x, face, t } = s, i = Math.min(3, Math.floor(x)), f = x - i, u0 = clamp(x), u1 = clamp(x - 1), u2 = clamp(x - 2), u3 = clamp(x - 3), light = lit(s), { pitch } = L;
    const gap = mix(mix(pitch[0], pitch[2], smooth(u2, 0.1, 0.9)), 4.2, smooth(u3, 0.1, 0.8));
    const [a, b] = [L.sun[i], L.sun[Math.min(i + 1, 3)]], g = smooth(f), sun = [L.X, mix(a[0], b[0], g), mix(a[1], b[1], g), 0];
    const mid = [L.X, mix(L.sun[0][0], L.sun[1][0], 0.5)], m = smooth(u0, 0.46, 1), k = mix(L.sw / 0.77, L.k, m);
    const lip = mix2([mid[0] - 188 * L.sw, mid[1] - 125 * L.sw], [L.o[0] + 85 * L.k, L.o[1] + 365 * L.k], m);
    lip[0] += (1 - smooth(u0, 0, 0.44)) * W * 0.95;
    const rise = mix(0.36, 1, smooth(u0, 0.03, 0.46)), sx = k * 0.77, sy = sx * rise, floor = lip[1] + 580 * sx;
    const drawn = share('person', t), human = came.person ? smooth(u0, 0.58, 0.95) : 0, arrive = smooth(u0, 0, 0.05) * share('wave', t), waveOn = arrive * (1 - human), storm = smooth(u0, 0.04, 0.36) * (1 - smooth(u0, 0.6, 0.97));
    const person = [lip[0] - 85 * k, lip[1] - 365 * k, k, human];
    const hump = smooth(u1, 0, 0.4) * (1 - smooth(u1, 0.6, 1)) * (0.92 + 0.08 * Math.sin(Math.PI * u1) ** 2), Z = 2 ** (-Math.max(2.5, Math.log2(W / (250 * L.k))) * hump), wb = smooth(u1, 0.38, 0.62), half = [W / 2, V / 2];
    const pa = [L.o[0] + SEAM[0] * L.k, L.o[1] + SEAM[1] * L.k], ca = mix2(pa, half, smooth(u1, 0, 0.5)), pb = [L.mo[0] + CREST[0] * L.mk, L.mo[1] + CREST[1] * L.mk], cb = mix2(half, pb, smooth(u1, 0.5, 1));
    const lensA = [pa[0] - ca[0] * Z, pa[1] - ca[1] * Z, Z, x < 2 ? 1 - wb : 0], lensB = [pb[0] - cb[0] * Z, pb[1] - cb[1] * Z, Z, x < 2 ? wb : 1], zero = [pa[1] + L.k * SEAM_LINE, L.zero];
    sun[3] = 0.75 * (x < 1 || x > 2 ? 1 : 1 - smooth(u1, 0, 0.2) + smooth(u1, 0.8, 1));
    const R2 = L.R * 2 ** (3.4 * (1 - smooth(u2, 0.02, 1))), S = [mix(W * 0.6, L.X, smooth(u2, 0, 0.8)), mix(H * 1.12, L.Sy, smooth(u2, 0, 0.92))], th = L.th * smooth(u2, 0.15, 1), n = [Math.sin(th), Math.cos(th)];
    const c = [S[0] + R2 * n[0], S[1] + R2 * n[1]], ms = L.mk * 2 ** (-3.2 * smooth(u2, 0, 0.85)), foot = [mix((W * 0.6 - L.mo[0]) / L.mk, 872, smooth(u2, 0, 0.6)), mix(mix((H * 1.12 - L.mo[1]) / L.mk, 600, smooth(u2, 0, 0.26)), -70, smooth(u2, 0.45, 0.95))];
    const turn = [n[1] / ms, n[0] / ms, -n[0] / ms, n[1] / ms], shift = [foot[0] - turn[0] * S[0] - turn[2] * S[1], foot[1] - turn[1] * S[0] - turn[3] * S[1]];
    const kappa = mix(0.5, 1, smooth(u2, 0.1, 1)), dd = [sun[0] - c[0], sun[1] - c[1]], flow = dd[1] * (1 - R2 * R2 / Math.max(dd[0] ** 2 + dd[1] ** 2, R2 * R2)) * kappa, drift = [kappa, sun[1] - flow];
    const box = s.stamp || { x: W * 0.8 - 55, y: V * 0.24 - 65, w: 110, h: 130 }, goal = [face < 0 ? W - box.x - box.w / 2 : box.x + box.w / 2, box.y + box.h / 2], small = box.w * 0.4;
    const R = R2 * (small / R2) ** soft(u3, 0.02, 1), dip = smooth(u3, 0, 0.4), corona = (L.tall ? V * mix(0.075, 0.05, u2) : V * 0.12) * (1 - dip) * R / R2 + 1e-3;
    if (u3 > 0) {
      const from = [...c], reach = Math.hypot(goal[0] - c[0], goal[1] - c[1]), away = Math.hypot(...dd), q = R / R2;
      c[0] = mix(from[0], goal[0], soft(u3, 0.2, 1)); c[1] = mix(from[1], goal[1], soft(u3, 0.03, 0.88)) - 0.1 * reach * Math.sin(Math.PI * soft(u3, 0.1, 1)) ** 2;
      drift[1] += c[1] - from[1];
      const depth = mix(away, R2 - L.sun[3][1] - 6, dip) * q / away;
      sun[0] = c[0] + dd[0] * depth; sun[1] = c[1] + dd[1] * depth; sun[2] = L.sun[3][1] * q; sun[3] *= 1 - dip;
    }
    const axis = n, tilt = L.th - th - 0.41 * soft(u3, 0.06, 1), day = [-axis[0], -axis[1], mix(-0.04, 0.8, soft(u3, 0.05, 0.95))], scale = u3 ? mix(L.R, small * 2 ** Math.round(Math.log2(L.R / small)), smooth(u3)) : L.R;
    const talk = s.talk || [0, 1, 2, 3, 4].map((q) => 1 - smooth(Math.abs(x - q) / 0.38)), after = s.since < 2 ? (1 - Math.exp(-7 * s.since)) * Math.exp(-2.1 * s.since) * (1 - smooth(s.since / 2)) : 0, gust = still ? 0 : (6 * Math.min(1, Math.abs(s.v) * 0.7) + 9 * after) * V / 900 * (1 - smooth(u3, 0.3, 0.6));
    const deep = x > 1 && x < 2 ? smooth(u1, 0.01, 0.2) * (1 - smooth(u1, 0.72, 0.98)) : 0, shut = smooth(u1, 0.3, 0.52), size = k / (i ? Z : 1), bold = mix(2.9 * k, L.tall ? 5 : 7.5 * V / 900, hump);
    if (i === 1 && wb > 0) for (let q = 0; q < 192; q++) {
      const at = W * q / 190;
      lines[0][q] = (person[1] + k * seam((at * Z + lensA[0] - person[0]) / k) - lensA[1]) / Z;
      lines[1][q] = (L.mo[1] + L.mk * ridgeline((at * Z + lensB[0] - L.mo[0]) / L.mk) - lensB[1]) / Z;
    }
    const top = (L.mo[0] + 872 * L.mk - lensB[0]) / Z, climb = smooth(u1, 0.7, 0.97), thaw = clamp((u1 - 0.68) / 0.27), front = (at) => [W * at, 11 / W];
    const heap = share('cloud', t, 0.9), puffs = maps.cloud && x > 1.6 && x < 3 ? 1 : 0, sink = Math.max(1 - heap, i > 1 ? smooth(u2, 0, 0.5) : 1 - smooth(u1, 0.72, 1)), unit = i > 1 ? ms : L.mk / Z, sea = [L.hor + V * 0.6 * smooth(u1, 0.02, 0.27), V - L.hor, x * 2.6, 0.165 * (1 + 0.3 * storm) * (1 - 0.6 * u0)], dawn = sunrise(s, light);
    const up = quick(light / 0.78), high = [sun[0], sun[1]];
    if (light < 1) sun[1] += (1 - up) * sun[2] * 1.04;
    const colours = [blend(PAPER, i, i < 2 ? g : smooth(f, 0.25, 0.85)), blend(INK, i, i < 2 ? g : smooth(f, 0, 0.7)), blend(WARM, i, g)], fades = puffs && sink < 1 ? [1 / (BANK[0] * L.puff), 1 / (BANK[1] * L.puff)] : [0, 0];
    return {
      size: [W, H], keen: s.ratio, gap: gap * 2 ** (1.7 * hump), weave: pitch[1] / pitch[0], melt: [deep, mix(0.33, 0, shut), 1 / mix(0.2, 0.09, shut)], thin: L.tall ? 1.1 : 1.2 * clamp(V / 900, 0.85, 1.5), sky: [W * (L.tall ? 0.9 : mix(0.6, 0.46, u1)), V * mix(0.46, 0.34, u1), mix(1.25, 1.1, u1) * (1 - deep) * (1 - smooth(u2, 0.1, 0.4)), mix(1.22, -0.3, smooth(u0, 0.5, 1))],
      personField: fields.person, waveField: fields.wave, mountField: fields.mountain, personMap: maps.person, personInk: maps.pen, waveMap: maps.wave, mountMap: maps.mountain, earthMap: maps.earth, climber: maps.climber, cloudMap: maps.cloud || nothing, grain: maps.grain, quiet: maps.quiet[i],
      person, human, pen: [size * s.ratio, 1 / (size * 1080), bold / size - 2.9, detail(1, k * s.ratio) + (L.tall ? 3.35 : 3) * smooth(u1, 0.01, L.tall ? 0.14 : 0.16)], wave: [lip[0] - 575 * sx, floor - 960 * sy, sx, sy], waveOn, wake: [1 / (sx * 1500), 1 / (sy * 1000), arrive, detail(0.72, Math.sqrt(sx * sy) * s.ratio)], face,
      sweep: front(i ? mix(-0.2, 1.3, clamp((u1 - 0.36) / 0.28)) : mix(-0.2, 1.3, Math.min(clamp((u0 - 0.57) / 0.36), drawn))), hemline: lines[0], ridge: lines[1], thread: [mix(-W * 0.6, top, climb), mix(W * 1.5, top, smooth(u1, 0.5, 0.66)), mix(bold, L.tall ? 1.4 : 2.2 * V / 900, smooth(u1, 0.6, 0.8)), W * 0.03],
      mountTurn: turn, mountShift: shift, mountOn: x > 1 && came.mountain ? 1 - smooth(u2, 0.86, 0.96) : 0, mountScale: ms, cliff: smooth(u2, 0, 0.12), carve: [turn[0] / 1420, turn[1] / 737, turn[2] / 1420, turn[3] / 737].map((q) => q * (i > 1 ? 1 : Z)), crag: detail(1192 / 1420, unit * s.ratio),
      lensA, lensB, both: [lensA[3], lensB[3]], zero, sun, sea, shore: (sea[0] - (i ? lensA[1] : 0)) / (i ? Z : 1), swell: [0.558 / V * (i ? Z : 1), 0.558 / V * (i ? lensA[0] : 0)],
      water: [mix(0.5, 0.2, u0) + 0.16 * storm, mix(0.95, 0.75, u0), mix(0.06, 0.1, u0), mix(1.25, 0.9, u0)],
      corona: 1 / corona, crisp: Math.max(1, 1.8 * unit * s.ratio), folk: [0, 1 / L.stand], grit: [4 * unit * s.ratio * L.stand, detail(4, unit * s.ratio * L.stand), maps.cloud ? detail(maps.cloud.k, L.puff * s.ratio) : 0], cloud: [W * (L.tall ? 0.5 : 0.62) - 742 * L.puff + (x - 2) * W * 0.12, L.bank - 66 * L.puff + sink * H * (i > 1 ? 0.85 : 0.5), ...fades],
      thaw: front(mix(-0.25, 1.25, thaw)), night: [H * mix(-0.15, 1.2, clamp((u2 - 0.4) / 0.32)), 9 / H],
      globe: [c[0], c[1], R, x > 2 ? smooth(u2, 0, 0.22) : 0], ball: [c[0], c[1], 1 / R, x > 2 ? scale : 0], drift, crust: [scale / R, 1 / mix(0.13, 0.17, u3), detail(1024 / 2.04, R * s.ratio) + 1.6 * soft(u3, 0.3, 1), 1 - soft(u3, 0.2, 0.9)],
      axis, spin: [Math.cos(tilt), Math.sin(tilt)], tile: [face / 2.04, 1 / 2.04], day: day.map((q) => q / Math.hypot(...day)), bite: mix(0.28, 0.55, soft(u3, 0.3, 1)), streams: 1.15 * clamp(V / 900, 0.9, 1.4) * (1 - smooth(u3, 0.02, 0.45)), every: mix(4, 6, smooth(u2, 0.1, 0.4)), blank: smooth(x, 2.42, 2.49), slit: [mix(R * 0.9 - V * 0.07, 1.15 * Math.hypot(Math.max(c[0], W - c[0]), Math.max(c[1], H - c[1])), clamp((u3 - 0.1) / 0.5) ** 1.5), smooth(u3, 0.3, 0.6), 1 / (V * 0.14), 0], breath: [gust, t * 4.2],
      dawn: [L.X, L.hor, dawn.r, 1 / Math.min(V * (L.tall ? 0.055 : 0.08), dawn.r * 0.5 + 1)], push: [sun[0], sun[1], sun[2], sun[3] * up], high, deepInk: NIGHT, dusk: [PALE, [1, 0.8, 0.66], NIGHT].flatMap((q) => q.map((v, j) => v - NIGHT[j])), ember: [L.X, 1 / (W * (L.tall ? 0.34 : 0.2))],
      glass: [0, 0, 0, 0], lens: [0, 0], talk: [talk[i], talk[i + 1]], reach: L.sun[0][1], dry: x < 1 ? 1 : 1 - smooth(u1, 0, 0.2),
      paper: colours[0], tint: [colours[1], colours[2], WHITE].flatMap((q) => q.map((v, j) => v - colours[0][j])),
    };
  }
  const run = (program, values, count) => { kit.set(program, values); gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_INT, 0); };
  function reach(s, L) {
    const { width: W, x, face } = s, dt = clamp(s.t - hand.t, 0, 0.05), follow = 1 - Math.exp(-dt * 16), y = hand.ty - hand.up;
    hand.t = s.t;
    hand.x = mix(hand.x, hand.tx, follow); hand.y = mix(hand.y, hand.ty, follow);
    const busy = Math.abs(x - 3) > 0.02 || Math.hypot(hand.tx - (face < 0 ? W - L.c[0] : L.c[0]), y - L.c[1]) > L.R * 1.5 || far(hand.tx, y, book.all[3]) < (hand.up ? 50 : 26) || y < (L.tall ? 0 : 88);
    hand.w = mix(hand.w, hand.goal && !busy ? 1 : 0, 1 - Math.exp(-dt * 11));
    return (L.tall ? 58 : clamp(s.seen * 0.092, 64, 130)) * hand.w;
  }
  function draw(s) {
    const { width: W, height: H, x, face } = s, [w, h] = kit.size(s), L = plan(s), values = look(s, L), n = lit(s) < 1 ? 4 : Math.min(3, Math.floor(x)), plate = cut(n), q = weave(W, H);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, w, h);
    gl.bindBuffer(gl.ARRAY_BUFFER, q.points);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, q.order);
    warmed.add(n);
    const cold = s.light === 1 && !lid.motion.v ? plates.findIndex((p, i) => p && p.done && !warmed.has(i)) : -1;
    if (cold >= 0) {
      warmed.add(cold);
      gl.enable(gl.SCISSOR_TEST);
      gl.scissor(0, 0, 1, 1);
      run(plates[cold], values, 6);
      gl.disable(gl.SCISSOR_TEST);
    }
    if (x > 3.62) {
      const [cx, cy, R] = values.globe, e = R + 4;
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.SCISSOR_TEST);
      gl.scissor(Math.floor(((face < 0 ? W - cx : cx) - e) * s.ratio), Math.floor((H - cy - e) * s.ratio), Math.ceil(e * 2 * s.ratio), Math.ceil(e * 2 * s.ratio));
    }
    run(plate, values, q.count);
    gl.disable(gl.SCISSOR_TEST);
    const wide = reach(s, L), shown = wide > 2, hole = shown ? `radial-gradient(circle at ${hand.x}px ${hand.y - hand.up}px, transparent ${wide}px, #000 ${wide + 0.5}px)` : 'none';
    lens.style.display = shown ? '' : 'none';
    rim.style.display = shown ? 'block' : '';
    under.style.webkitMaskImage = under.style.maskImage = hole;
    under.style.opacity = 1 - smooth(Math.abs(x - 3) / 0.24);
    if (!shown) return;
    const [gx, gy, ly] = [hand.x, hand.y, hand.y - hand.up], zoom = mix(1.2, MAG, hand.w), at = face < 0 ? W - gx : gx;
    run(plate, { ...values, glass: [at, gy, wide, zoom], lens: [at, ly], keen: values.keen * zoom }, q.count);
    rim.style.width = rim.style.height = `${2 * wide + 1.6}px`;
    rim.style.transform = `translate(${gx - wide - 0.8}px,${ly - wide - 0.8}px)`;
    lens.style.transformOrigin = `${gx}px ${gy}px`;
    lens.style.transform = `translate(0,${ly - gy}px) scale(${zoom})`;
    lens.style.clipPath = `circle(${Math.max(0, wide - 4) / zoom}px at ${gx}px ${gy}px)`;
  }

  function land(s, flown = false) {
    const post = document.querySelector('.stamp');
    if (!post || !s.stamp) return;
    draw({ ...s, x: 4, v: 0 });
    const { x, y, w, h } = s.stamp, r = s.ratio, R = w * 0.4 + 3, corner = (middle) => 2 * Math.floor((middle - R) / 2), left = corner(x + w / 2), top = corner(y + h / 2), size = 2 * Math.ceil(R) + 4, copy = post.querySelector('canvas') || document.createElement('canvas');
    copy.width = copy.height = Math.round(size * r);
    copy.getContext('2d').drawImage(canvas, left * r, top * r, size * r, size * r, 0, 0, copy.width, copy.height);
    copy.style.cssText = `left:${left - x}px;top:${top - y}px;width:${size}px`;
    if (!copy.isConnected) post.prepend(copy);
    post.classList.add('landed');
    post.classList.toggle('posted', flown && !still);
  }

  const feel = (x, y, on, up = 0) => { hand.tx = x; hand.ty = y; if (on) hand.up = up; if (hand.w < 0.03) { hand.x = x; hand.y = y; } hand.goal = on ? 1 : 0; if (Math.abs(lid.state.x - 3) < 0.1) lid.keep(0.9); };
  const grip = { id: null, x: 0, y: 0, timer: 0, held: false };
  addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse') return;
    clearTimeout(grip.timer);
    Object.assign(grip, { id: e.pointerId, x: e.clientX, y: e.clientY, held: false });
    if (lid.state.x === 3 && !e.target.closest('a,button,summary')) grip.timer = setTimeout(() => { grip.held = true; feel(grip.x, grip.y, true, LIFT); }, 220);
  }, { capture: true, signal });
  addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse') { feel(e.clientX, e.clientY, !e.target.closest('a,button')); return; }
    if (e.pointerId !== grip.id) return;
    if (grip.held) { feel(e.clientX, e.clientY, true, LIFT); e.stopImmediatePropagation(); } else if (Math.hypot(e.clientX - grip.x, e.clientY - grip.y) > 7) clearTimeout(grip.timer);
  }, { capture: true, signal });
  for (const type of ['pointerup', 'pointercancel']) addEventListener(type, (e) => { if (e.pointerId !== grip.id) return; clearTimeout(grip.timer); if (grip.held) feel(hand.tx, hand.ty, false); grip.id = null; grip.held = false; }, { capture: true, signal });
  root.addEventListener('pointerleave', () => feel(hand.tx, hand.ty, false), { signal });
  document.fonts.addEventListener('loadingdone', () => { edition++; lid.fit(); }, { signal });

  const grain = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, grain);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 256, 256, 0, gl.RED, gl.UNSIGNED_BYTE, grains());
  settings(gl.LINEAR, gl.REPEAT);
  maps.grain = { texture: grain };
  for (const name of ['person', 'pen', 'wave', 'mountain', 'climber', 'earth']) maps[name] = nothing;
  for (const name of ['person', 'wave', 'mountain']) fields[name] = nothing;
  const jobs = {
    wave: () => [field('wave', 278, 210, 48), plate('wave', ['wave-tone', 'wave-clear', 'wave-warm', 'wave-white'], 1080, 720, { whole: true })],
    person: () => [field('person', 240, 240, 64, { name: 'face', w: 60, h: 92, x: 44, y: 40 }), plate('person', ['person-tone', 'person-skin', null, null], 1080, 1080), picture('pen', 'person-ink')],
    mountain: () => [field('mountain', 285, 210, 32), plate('mountain', ['mountain-tone', 'mountain-clear', 'mountain-warm', null], 1192, 619, { whole: true, cliff: true }), picture('climber', 'climber')],
    earth: () => [Promise.all(['earth-land', 'earth-light'].map((n) => kit.load(MEDIA[n], { flip: false, mip: false }))).then(async ([r, g]) => { await breath(); const t = press([r, g, g, g], 1024, 1024); return () => { maps.earth = t; }; })],
  };
  const fetched = (name) => Promise.all(jobs[name]()).then((ready) => { for (const put of ready) put(); came[name] = lid.state.t || 1e-6; lid.keep(0.7); });
  const patient = (name) => fetched(name).catch(() => new Promise((done) => setTimeout(done, 1200)).then(() => fetched(name)));
  const order = [['wave', 'person', 'mountain', 'earth'], ['person', 'mountain', 'wave', 'earth'], ['mountain', 'earth', 'person', 'wave'], ['earth', 'mountain', 'person', 'wave'], ['earth', 'mountain', 'person', 'wave']][Math.round(lid.motion.to)];
  chore('compile', compile());
  const loaded = order.reduce((before, name) => before.then(() => patient(name)), Promise.resolve()).then(() => { full = true; tell(); });
  return Promise.resolve({ gl, draw, land, loaded });
}
function playFilm(lid) {
  const canvas = document.querySelector('.picture');
  let tries = 0;
  const begin = (on) => engrave(on, lid).then((film) => {
    lid.play({ ...film, draw: createDawn(lid, film.draw) }, 2);
    on.classList.add('drawn');
    return film.loaded;
  }).catch(() => lid.end());
  const watch = (on) => on.addEventListener('webglcontextlost', () => {
    if (lid.signal.aborted) return;
    if (++tries > 3) return lid.end();
    const next = on.cloneNode();
    for (const old of document.querySelectorAll('.inscription,.rim')) old.remove();
    on.replaceWith(next);
    lid.play(null);
    watch(next);
    setTimeout(() => lid.awake().then(() => begin(next)), 400);
  }, { signal: lid.signal });
  watch(canvas);
  lid.awake().then(() => begin(canvas));
}

function createDawn(lid, draw) {
  const root = document.documentElement, hero = document.querySelector('.hero'), { state, signal } = lid;
  if (!root.classList.contains('night') || lid.motion.to || lid.motion.x) { root.classList.remove('night'); return draw; }
  const words = hero.querySelector('.words'), pale = words.cloneNode(true);
  let key = '', box = null, far = 0;
  pale.classList.add('pale');
  pale.setAttribute('aria-hidden', 'true');
  pale.inert = true;
  for (const el of pale.querySelectorAll('[id]')) el.removeAttribute('id');
  words.after(pale);
  root.classList.replace('night', 'dawn');
  state.light = 0;
  const tidy = () => {
    state.light = 1;
    words.style.clipPath = '';
    pale.remove();
    root.classList.remove('dawn');
  };
  signal.addEventListener('abort', tidy);
  return (s) => {
    if (s.light < 1) {
      s.light = clamp((s.t - 0.12) / 1.2);
      if (lit(s) === 1) tidy();
      else {
        const sun = sunrise(s, lit(s)), now = [s.width, s.seen].join();
        if (now !== key) {
          key = now;
          box = words.getBoundingClientRect();
          const b = document.querySelector('.brand').getBoundingClientRect();
          far = Math.hypot(b.left + b.width / 2 - sun.x, b.top + b.height / 2 - sun.y);
        }
        if (sun.r > far) root.classList.remove('dawn');
        const at = `at ${(sun.x - box.left).toFixed(1)}px ${(sun.y - box.top).toFixed(1)}px`, r = sun.r.toFixed(1);
        words.style.clipPath = `circle(${r}px ${at})`;
        pale.style.webkitMaskImage = pale.style.maskImage = `radial-gradient(circle ${at},transparent ${r}px,#000 ${r}px)`;
      }
    }
    draw(s);
  };
}
playFilm(window.altioraStage);
})();
