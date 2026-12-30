(()=>{'use strict';
const MEDIA=((m,at)=>{for(const n in m)if(!m[n].startsWith('data:'))m[n]=at+m[n];return m})({"wave-lines":"assets/wave-lines.1641ab86f9.bin","wave-tone":"assets/wave-tone.a67b11eef2.webp","wave-clear":"assets/wave-clear.3b6ab5cbce.webp","wave-warm":"assets/wave-warm.28e633b265.webp","wave-white":"assets/wave-white.fc818d9c1f.webp","person-lines":"assets/person-lines.43c272f259.bin","person-tone":"assets/person-tone.81954a7623.webp","person-clear":"assets/person-clear.c6f1ea264e.webp","person-warm":"assets/person-warm.bb525221d1.webp","mountain-lines":"assets/mountain-lines.41ba74910e.bin","mountain-tone":"assets/mountain-tone.edf010dc82.webp","mountain-clear":"assets/mountain-clear.683ee275a1.webp","mountain-warm":"assets/mountain-warm.f92c30b694.webp","earth-land":"assets/earth-land.1e3159024c.webp","earth-light":"assets/earth-light.eff31f24e8.webp"},((document.currentScript||{}).src||'').replace(/assets\/[^/]*$/,''));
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
  const make = (type, source) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, source.trim());
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) + '\n' + source.trim().split('\n').map((l, i) => `${i + 1}: ${l}`).join('\n'));
    return s;
  };
  const api = {
    gl,
    program(fragment, vertex = QUAD) {
      const p = gl.createProgram();
      gl.attachShader(p, make(gl.VERTEX_SHADER, vertex));
      gl.attachShader(p, make(gl.FRAGMENT_SHADER, fragment));
      gl.bindAttribLocation(p, 0, 'p');
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
      const at = {}, count = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
      for (let i = 0; i < count; i++) { const u = gl.getActiveUniform(p, i); at[u.name.replace('[0]', '')] = { where: gl.getUniformLocation(p, u.name), type: u.type, many: u.size > 1 }; }
      return { p, at };
    },
    set(program, values) {
      gl.useProgram(program.p);
      let unit = 0;
      for (const [name, u] of Object.entries(program.at)) {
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

const VERTEX = `#version 300 es
precision highp float;
precision highp sampler2D;
in vec2 p;
uniform vec2 size, zero, mountShift, drift, breath, lens;
uniform sampler2D personField, waveField, mountField, personMap, waveMap, mountMap;
uniform vec4 person, wave, mountTurn, lensA, lensB, sun, sea, glass, globe;
uniform float waveOn, mountOn, mountScale, dry, face, cliff, silk;
out float phase, swell;
out vec2 slope, pos;
vec4 spline(float t){ float s=1.-t; return vec4(s*s*s, 4.+3.*t*t*(t-2.), 4.+3.*s*s*(s-2.), t*t*t)/6.; }
vec4 slant(float t){ float s=1.-t; return vec4(-.5*s*s, 1.5*t*t-2.*t, -1.5*t*t+t+.5, .5*t*t); }
vec3 field(sampler2D m, vec2 q, vec3 box, float soft){
  ivec2 n=textureSize(m,0);
  vec2 u=clamp((q-box.xy)/box.z-.5, vec2(0.), vec2(n-1)), i=floor(u);
  vec4 x=spline(u.x-i.x), y=spline(u.y-i.y), dx=slant(u.x-i.x), dy=slant(u.y-i.y);
  vec3 s=vec3(0.);
  for(int r=0;r<4;r++) for(int c=0;c<4;c++){
    vec2 a=texelFetch(m, clamp(ivec2(i)+ivec2(c-1,r-1), ivec2(0), n-1), 0).rg;
    float v=mix(a.x,a.y,soft);
    s+=v*vec3(x[c]*y[r], dx[c]*y[r], x[c]*dy[r]);
  }
  return vec3(s.x, s.yz/box.z);
}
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
float stone(vec2 q, vec4 s){ vec2 d=q-s.xy; float r=s.z*s.z, l=dot(d,d); return -d.y*r/max(l,r)*s.w*(1.-.8*smoothstep(1.4,3.4,sqrt(l)/s.z)); }
float open(vec2 q){
  float m=0.;
  vec2 w=q*lensA.z+lensA.xy;
  if(lensA.w>0.&&person.w>0.) m+=person.w*lensA.w*textureLod(personMap,((w-person.xy)/person.z+vec2(40.,60.))/1080.,7.).g;
  if(lensA.w>0.&&waveOn>0.) m+=waveOn*lensA.w*textureLod(waveMap,(w-wave.xy)/wave.zw/vec2(1500.,1000.),7.).g;
  if(lensB.w>0.&&mountOn>0.) m+=mountOn*lensB.w*textureLod(mountMap,(mat2(mountTurn)*(q*lensB.z+lensB.xy)+mountShift)/vec2(1420.,737.),6.).g;
  return 1.-smoothstep(.0,.85,m);
}
float stones(vec2 q){ return stone(q,sun)*(1.-dry*smoothstep(-26.,20.,q.y-sea.x))*open(q); }
float stream(vec2 q){ vec2 d=q-globe.xy; float r=globe.z*globe.z; return d.y*(1.-r/max(dot(d,d),r))*drift.x+drift.y; }
vec3 before(vec2 w){
  vec3 r=vec3(w.y,0.,1.);
  if(person.w>0.){ vec3 f=field(personField,(w-person.xy)/person.z,vec3(-290.,-190.,6.),silk); r+=person.w*vec3(person.z*f.x,f.yz); }
  if(waveOn>0.){ vec3 f=field(waveField,(w-wave.xy)/wave.zw,vec3(-360.,-360.,8.),0.); r+=waveOn*vec3(wave.w*f.x,wave.w/wave.z*f.y,f.z); }
  vec2 o=ocean(w);
  swell=o.y;
  r+=vec3(o.x,(ocean(w+vec2(1.5,0.)).x-o.x)/1.5,(ocean(w+vec2(0.,1.5)).x-o.x)/1.5);
  return r;
}
vec3 after(vec2 w){
  vec3 r=vec3(w.y,0.,1.);
  if(globe.w>0.){ float a=stream(w); r=mix(r,vec3(a,(stream(w+vec2(1.,0.))-a),(stream(w+vec2(0.,1.))-a)),globe.w); }
  if(mountOn>0.){ mat2 m=mat2(mountTurn); vec2 q=m*w+mountShift; vec3 f=field(mountField,q,vec3(-440.,-420.,8.),max(cliff,1.-smoothstep(-70.,30.,q.y))); r+=mountOn*mountScale*vec3(f.x,transpose(m)*f.yz); }
  return r;
}
void main(){
  pos=vec2(face<0.?1.-p.x:p.x,p.y)*size;
  if(glass.w>0.) pos=glass.xy+(pos-lens)/glass.w;
  swell=0.;
  phase=0.; slope=vec2(0.);
  if(lensA.w>0.){ vec3 a=before(pos*lensA.z+lensA.xy); phase+=lensA.w*(a.x-zero.x); slope+=lensA.w*lensA.z*a.yz; }
  if(lensB.w>0.){ vec3 b=after(pos*lensB.z+lensB.xy); phase+=lensB.w*(b.x-zero.y); slope+=lensB.w*lensB.z*b.yz; }
  float near=lensA.w*lensA.z+lensB.w*lensB.z, s=stones(pos);
  if(breath.x>0.){
    vec3 o=vec3(5.8,2.1,0.)/size.y;
    float r=dot(pos,o.xy)-breath.y;
    phase+=near*breath.x*sin(r);
    slope+=near*breath.x*cos(r)*o.xy;
  }
  phase+=near*s;
  slope+=near*vec2(stones(pos+vec2(1.,0.))-s, stones(pos+vec2(0.,1.))-s);
  gl_Position=vec4(p.x*2.-1., 1.-p.y*2., 0., 1.);
}`;
const FRAGMENT = `#version 300 es
precision highp float;
precision highp sampler2D;
in float phase, swell;
in vec2 slope, pos;
out vec4 color;
uniform vec2 size, mountShift, axis, spin;
uniform vec2 sweep;
uniform float bank, waveInk, dawn, face, cloud, gust, deep, reach, bar, fine, gap, waveOn, mountOn, fall, streams, blank, cliff;
uniform sampler2D personMap, waveMap, mountMap, earthMap, grain, quiet;
uniform vec4 person, wave, mountTurn, lensA, lensB, sun, sea, glass, ball, skyA, skyB, talk, water;
uniform vec3 paper, white, ink, warm, day;
float comb(float a, float id, float amp){
  float h=fract(sin(id*12.9898)*43758.5453)-.5;
  return smoothstep(.485,.515,a+amp*((mod(id,2.)-.5)*.7+h*.5));
}
float flank(float x){ return 150.+(x-1090.)*.92+26.*sin(x*.031)+12.*sin(x*.083+1.)+5.*sin(x*.21); }
float gone(float x, float front, float id){ return smoothstep(0.,1.,(front-x+(fract(sin(id*41.7)*9173.7)-.5)*size.x*.34)/(size.x*.10)); }
float rag(float ramp, float id){ float j=.12+.58*fract(sin(id*78.233)*43758.5453); return smoothstep(j,j+.30,ramp); }
vec4 sky(vec2 q, vec4 s){
  float r=length(q-sun.xy)-sun.z;
  return vec4(mix(s.x,s.y,smoothstep(0.,s.w,r)),1.-r/s.z,0.,0.);
}
vec4 before(vec2 q, vec2 w, float id, inout vec2 top, inout float rim){
  vec4 a=sky(q,skyA);
  if(w.y<=sea.x&&cloud>0.){
    vec2 e=q/size.y;
    float n=texture(grain,vec2(e.x*.135+gust,e.y*1.15+.37)).r, s=smoothstep(.55,.72,n)*cloud*smoothstep(.02,.12,sea.x/size.y-e.y);
    a.x+=s*(.62-a.x);
    a.y=max(a.y,1.25-abs(n-.575)/.05-(1.-cloud));
  }
  if(w.y>sea.x){
    float t=(w.y-sea.x)/sea.y, x=abs(w.x-sun.x)/reach;
    float s=water.x+water.y*swell+water.z*t, d=.34+water.w*t;
    float n=texture(grain,vec2(w.x*.00062/(t+.10)*(900./size.y),id*.0713)).r;
    float g=1.-smoothstep(0.,d,x), hit=smoothstep(.46,.54,g*.78+(n-.5)*1.7*smoothstep(0.,.35,g)+.02);
    s=clamp(s,.07,.94);
    s=mix(s,1.,.7*(1.-smoothstep(0.,.018,t)));
    a=vec4(s*(1.-hit),1.22-x/(d*1.45+.12),0.,0.);
    top.y=max(top.y,hit);
  }
  float be=person.w>=1.?1.:gone(q.x,sweep.x,id), was=waveInk*(1.-be);
  if(was>0.){
    vec2 k=vec2(1500.,1000.), u=(w-wave.xy)/wave.zw/k, v=(pos*lensA.z+lensA.xy-wave.xy)/wave.zw/k;
    if(u.x>0.&&u.y>0.){
      vec4 m=texture(waveMap,u);
      a.x=a.x*(1.-m.g*was)+m.r*was;
      a.y=mix(a.y,m.b*1.4,m.g*was);
    }
    if(v.x>0.&&v.y>0.){ vec4 m=texture(waveMap,v); float r=smoothstep(.10,.28,m.g)*(1.-smoothstep(.52,.72,m.g))*smoothstep(.04,.2,m.a)*was; top=mix(top,vec2(1.,smoothstep(.35,.6,m.a)),smoothstep(.4,.6,m.g*was)); rim=max(rim,r); }
  }
  if(be>0.){
    vec2 o=vec2(40.,60.), u=((w-person.xy)/person.z+o)/1080., v=((pos*lensA.z+lensA.xy-person.xy)/person.z+o)/1080.;
    if(all(greaterThan(u,vec2(0.)))&&u.x<1.){
      vec4 m=texture(personMap,u);
      a.x=a.x*(1.-m.g*be)+m.r*be;
      a.y=mix(a.y,m.b*1.15*(1.-smoothstep(.54,.66,m.r)),max(m.g,smoothstep(.02,.1,m.r))*be);
    }
    if(all(greaterThan(v,vec2(0.)))&&v.x<1.){ float g=smoothstep(.45,.55,texture(personMap,v).g*be); top=mix(top,vec2(1.,0.),g); }
  }
  return a;
}
vec4 after(vec2 q, vec2 w, inout vec2 top){
  vec4 a=sky(q,skyB);
  if(bank>0.){
    vec2 e=q/size.y;
    float n=texture(grain,vec2(e.x*.105+.52+gust,e.y*1.02+.11)).r;
    float s=smoothstep(.565,.585,n)*bank;
    top=vec2(0.,s);
    a.x=mix(a.x,.05+.26*smoothstep(.60,.72,n),s);
    a.y=mix(a.y,min(a.y,.15),s);
  }
  a.x=mix(a.x,1.,fall);
  if(mountOn>0.){
    vec2 k=vec2(1420.,737.), u=mat2(mountTurn)*w+mountShift, v=mat2(mountTurn)*(pos*lensB.z+lensB.xy)+mountShift;
    if(u.x>0.&&u.y>0.&&u.x<1420.&&u.y<742.){
      vec4 m=texture(mountMap,min(u/k,.999));
      m.g*=mix(1.,smoothstep(0.,16.,u.y-flank(u.x)),cliff);
      a.x=mix(a.x,m.r/max(m.g,.2),smoothstep(.1,.8,m.g)*mountOn);
      a.y=mix(a.y,m.b*1.3,m.g);
    }
    if(v.x>0.&&v.y>0.&&v.x<1420.&&v.y<742.){ vec4 m=texture(mountMap,min(v/k,.999)); m.g*=mix(1.,smoothstep(0.,16.,v.y-flank(v.x)),cliff); top=mix(top,vec2(1.,1.-smoothstep(.10,.16,m.r)),smoothstep(.4,.6,m.g*mountOn)); }
  }
  return a;
}
void main(){
  if(glass.w>0.&&distance(pos,glass.xy)*glass.w>glass.z+2.) discard;
  float ph=phase;
  vec2 g=slope, v=(pos-ball.xy)/ball.z;
  float rr=dot(v,v);
  bool on=ball.w>0.&&rr<1.;
  if(on){
    vec2 q=vec2(dot(v,axis),dot(v,vec2(-axis.y,axis.x)));
    float z=sqrt(max(1.-rr,1e-5)), s=max(1.-q.x*q.x,1e-5);
    ph=asin(clamp(q.y/sqrt(s),-1.,1.))*ball.w;
    g=(q.x*q.y/s*axis+vec2(-axis.y,axis.x))/z*ball.w/ball.z;
  }
  float G=max(length(g),1e-5), q=log2(G), n=floor(q), f=smoothstep(.15,.85,q-n);
  float P=gap*exp2(n), u=mod(ph,2.*P), k=floor(u/P+.5), off=u-k*P, id=floor(ph/P+.5);
  vec2 c=pos-g*off/(G*G), top=vec2(0.);
  float T=0., C=0., W=0., B=0., rim=0.;
  id+=step(.5,mod(-n,2.))*.5;
  if(on){
    vec2 e=(c-ball.xy)/ball.z;
    float l=dot(e,e);
    if(l>1.) e/=sqrt(l)*1.0001;
    float z=sqrt(max(1.-dot(e,e),0.));
    vec2 m=vec2(dot(e,spin),dot(e,vec2(-spin.y,spin.x)));
    vec4 t=texture(earthMap,m*vec2(face,1.)/2.04+.5);
    t.rg*=1.-smoothstep(.88,.93,m.y);
    float L=smoothstep(-.6,.6,(t.r-.5)*40.), D=dot(vec3(e,z),day), lit=smoothstep(-.10,.50,D);
    float dark=mix(.965-.09*t.g,.80-.36*t.g,L), light=mix(.60-.42*t.g,.13,L);
    T=mix(dark,light,lit);
    B=comb(1.-abs(D-.15)/.13,id,.95);
    T=mix(T,T*.72,B);
    T=mix(T,1.-smoothstep(-.1,.3,D),smoothstep(-2.6,-1.2,(sqrt(rr)-1.)*ball.z));
    top.x=1.;
  } else {
    vec4 a=vec4(0.), b=vec4(0.);
    vec2 h=vec2(0.), j=vec2(0.);
    float turn=lensA.w<=0.?1.:gone(c.x,sweep.y,id);
    if(turn<1.) a=before(c,c*lensA.z+lensA.xy,id,h,rim);
    if(turn>0.) b=after(c,c*lensB.z+lensB.xy,j);
    T=mix(a.x,b.x,turn);
    T=mix(T,smoothstep(.36,.62,T),deep);
    C=comb(mix(a.y,b.y,turn),id,.42);
    if(deep>0.){ float y=step(abs(id),1.2)*step(abs(pos.x-size.x*.5),size.x*(1.1*deep*deep-.13*abs(id)-.05)); C=max(C,y); T=max(T,y*min(.62,deep)); }
    top=mix(h,j,turn);
  }
  bool head=pos.y<bar;
  vec2 y=vec2(face<0.?1.-pos.x/size.x:pos.x/size.x,pos.y/size.y);
  float row=.5/float(textureSize(quiet,0).y);
  y.y=head?min(y.y,bar/size.y-row):max(y.y,bar/size.y+row);
  vec4 z=texture(quiet,y);
  float still=head?max(z.r,z.g*max(talk.r,max(talk.g,talk.b))):dot(z.rgb,talk.rgb), rest=(head?z.b:z.a)*talk.a, hush=rag(still,id), dusk=rag(rest,id);
  if(dawn<9e5) T*=gone(c.x,dawn,id);
  if(!on||head) T=mix(T,blank,hush);
  if(!on) T=mix(T,1.,dusk);
  W=on?0.:top.y*(1.-max(hush,dusk));
  float h=G*fine*1.1;
  vec3 w=vec3(1.+f,1.-f,1.+f)*P*T, at=u-vec3(0.,P,2.*P)+w*.5;
  vec3 o=clamp(at+h*.5,vec3(0.),w)-clamp(at-h*.5,vec3(0.),w);
  float cov=min((o.x+o.y+o.z)/h,1.);
  if(streams>0.&&!on){
    float Q=gap*4., no=floor(ph/Q+.5), s=abs(ph/Q-no)*Q/G;
    float edge=streams*(1.-rag(max(still,rest),no+.37))*(ball.w>0.?smoothstep(5.,13.,(sqrt(rr)-1.)*ball.z):1.);
    cov*=1.-clamp((edge*.5-s)/fine+.5,0.,1.)*min(edge*1.4,1.);
  }
  vec3 bright=mix(mix(paper,white,W),warm,B), dark=mix(ink,warm,C);
  vec3 col=mix(bright,dark,cov);
  float d=length(pos-sun.xy)-sun.z, disc=clamp(.5-d/fine,0.,1.);
  if(disc>0.){
    float hide=top.x;
    if(lensA.w>0.) disc*=1.-lensA.w*clamp((pos.y*lensA.z+lensA.y-sea.x)/lensA.z/fine+.5,0.,1.);
    col=mix(col,white,disc*(1.-hide));
  }
  col=mix(col,ink,rim);
  if(ball.w>0.){
    float r=(sqrt(rr)-1.)*ball.z, lit=smoothstep(-.25,.45,dot(normalize(v),day.xy));
    float line=clamp((.45+.9*lit-abs(r))/fine+.5,0.,1.);
    col=mix(col,mix(paper,white,lit),line*(.35+.65*lit));
  }
  float seen=1.;
  if(glass.w>0.){
    float e=length(pos-glass.xy)*glass.w-glass.z, px=fine*glass.w;
    seen=clamp(.5-e/px,0.,1.);
    col=mix(col,mix(ink,paper,blank),clamp((1.3-abs(e+1.6))/px+.5,0.,1.));
  }
  color=vec4(col,seen);
}`;
const MERGE = `#version 300 es
precision highp float;
in vec2 uv;
out vec4 c;
uniform sampler2D r, g, b, a;
void main(){ c=vec4(texture(r,uv).r,texture(g,uv).r,texture(b,uv).r,texture(a,uv).r); }`;

const INSCRIPTION = '<svg class="inscription" aria-hidden="true"><path id="limb" fill="none"/><text><textPath href="#limb"></textPath></text></svg><svg class="inscription" aria-hidden="true" style="display:none"></svg>';
function engrave(canvas, lid) {
  const stage = document.querySelector('.stage'), scenes = [...stage.querySelectorAll('.scene')], kit = createGL(canvas, { alpha: true });
  if (!kit) return Promise.reject(new Error('no WebGL 2'));
  const gl = kit.gl;
  stage.insertAdjacentHTML('beforeend', INSCRIPTION);
  const [under, lens] = stage.querySelectorAll('.inscription');
  const cut = kit.program(FRAGMENT, VERTEX), merge = kit.program(MERGE);
  const maps = {}, fields = {}, came = { wave: 0, person: 0, mountain: 0, earth: 0 }, root = document.documentElement;
  let mesh = null, edition = 0;
  const settings = (filter, wrap) => {
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, filter);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, wrap);
  };
  const blur = (data, n, rows, step, jump) => {
    const out = new Float32Array(data.length), bell = Array.from({ length: 25 }, (_, i) => Math.exp(-((i - 12) ** 2) / 45)), sum = bell.reduce((a, b) => a + b);
    for (let r = 0; r < rows; r++) for (let i = 0; i < n; i++) { let a = 0; for (let k = -12; k <= 12; k++) a += bell[k + 12] * data[r * jump + clamp(i + k, 0, n - 1) * step]; out[r * jump + i * step] = a / sum; }
    return out;
  };
  const field = async (name, w, h, scale, x0, y0, cell) => {
    const answer = await fetch(MEDIA[name + '-lines']);
    if (!answer.ok) throw new Error(name);
    const raw = new Uint8Array(await answer.arrayBuffer()), size = w * h, data = new Float32Array(size), sum = new Int32Array(size);
    for (let i = 0; i < size; i++) {
      const v = raw[i] | raw[i + size] << 8, x = i % w, up = i >= w ? sum[i - w] : 0;
      sum[i] = (v >> 1 ^ -(v & 1)) + (x ? sum[i - 1] : 0) + up - (x && i >= w ? sum[i - w - 1] : 0);
      data[i] = sum[i] / scale;
    }
    const calm = blur(blur(data, w, h, 1, w), h, w, w, 1), pair = new Float32Array(size * 2);
    for (let i = 0; i < size; i++) { pair[i * 2] = data[i]; pair[i * 2 + 1] = calm[i]; }
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG32F, w, h, 0, gl.RG, gl.FLOAT, pair);
    settings(gl.NEAREST, gl.CLAMP_TO_EDGE);
    fields[name] = { texture };
  };
  const dot = (() => { const c = document.createElement('canvas'); c.width = c.height = 1; return c; })();
  const plate = async (name, parts, width, height) => {
    const empty = kit.texture(dot, { mip: false }), get = async (part) => (parts.includes(part) ? kit.load(MEDIA[name + '-' + part], { flip: false, mip: false }) : empty);
    const [r, g, b, a] = await Promise.all(['tone', 'clear', 'warm', 'white'].map(get));
    press(name, r, g, b, a, width, height);
  };
  const press = (name, r, g, b, a, width, height) => {
    const t = kit.target(width, height);
    kit.set(merge, { r, g, b, a });
    kit.fill(t);
    gl.bindTexture(gl.TEXTURE_2D, t.texture);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    maps[name] = t;
  };
  const speck = () => {
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, n = 256, data = new Uint8Array(n * n * 4);
    const layer = (s) => { const a = Array.from({ length: s * s }, rnd); return (x, y) => { x *= s / n; y *= s / n; const i = Math.floor(x), j = Math.floor(y), u = smooth(x - i), v = smooth(y - j), at = (p, q) => a[(p % s) + (q % s) * s]; return mix(mix(at(i, j), at(i + 1, j), u), mix(at(i, j + 1), at(i + 1, j + 1), u), v); }; };
    const A = layer(16), B = layer(32), D = layer(64);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) data.fill((A(x, y) * 0.45 + B(x, y) * 0.35 + D(x, y) * 0.2) * 255, (x + y * n) * 4, (x + y * n) * 4 + 4);
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, n, n, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
    settings(gl.LINEAR, gl.REPEAT);
    maps.grain = { texture };
  };
  const weave = (w, h) => {
    const step = 8, cols = Math.ceil(w / step), rows = Math.ceil(h / step), key = cols + 'x' + rows;
    if (mesh && mesh.key === key) return mesh;
    if (mesh) { gl.deleteBuffer(mesh.points); gl.deleteBuffer(mesh.order); }
    const at = new Float32Array((cols + 1) * (rows + 1) * 2), order = new Uint32Array(cols * rows * 6);
    for (let j = 0, k = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) { at[k++] = i / cols; at[k++] = j / rows; }
    for (let j = 0, k = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const o = j * (cols + 1) + i, u = o + cols + 1; order.set((i + j) % 2 ? [o, u, o + 1, o + 1, u, u + 1] : [o, u, u + 1, o, u + 1, o + 1], k); k += 6; }
    mesh = { key, points: gl.createBuffer(), order: gl.createBuffer(), count: order.length };
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.points); gl.bufferData(gl.ARRAY_BUFFER, at, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.order); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, order, gl.STATIC_DRAW);
    return mesh;
  };
  const book = { key: '', all: [[], [], [], []], near: [[], [], [], []], top: [] }, margin = JSON.parse(stage.dataset.margin || '[]');
  const boxes = (el) => {
    const out = [], walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let n = walk.nextNode(); n; n = walk.nextNode()) { if (!n.data.trim()) continue; const r = document.createRange(); r.selectNodeContents(n); for (const b of r.getClientRects()) if (b.width > 1) out.push([b.left, b.top, b.right, b.bottom]); }
    for (const l of el.querySelectorAll('.logo,.solid')) { const b = l.getBoundingClientRect(); out.push([b.left, b.top, b.right, b.bottom]); }
    return out;
  };
  const measure = (W, H, key, face) => {
    book.key = key;
    scenes.forEach((scene, n) => {
      book.all[n] = boxes(scene.querySelector('.words'));
      book.near[n] = book.all[n].map((q) => (face < 0 ? [W - q[2], q[1], W - q[0], q[3]] : q));
    });
    book.top = boxes(document.querySelector('.bar'));
  };
  const hush = (W, H) => {
    const w = 128, h = Math.max(48, Math.round(128 * H / W)), data = new Uint8Array(w * h * 4), soft = 0.045 * Math.min(W, H) + 14, line = Math.round((W < H * 0.95 ? 80 : 98) / H * h);
    book.bar = line / h * H;
    const near = (list, x, y, pad, wide, high, s) => { let d = 1e9; for (const [a, b, c, e] of list) d = Math.min(d, Math.hypot(Math.max(a - x, 0, x - c) / wide, Math.max(b - y, 0, y - e) / high)); return Math.round(255 * clamp(1 - (d - pad) / s)); };
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const x = (i + 0.5) / w * W, y = (j + 0.5) / h * H, o = (i + j * w) * 4;
      const own = book.all.map((l) => near(l.concat(margin), x, y, 10, 2.2, 1, soft));
      data.set(j < line ? [near(book.top, x, y, 4, 3.2, 1, 22), Math.max(own[0], own[1], own[2]), own[3], 255] : own, o);
    }
    if (!maps.quiet) maps.quiet = { texture: gl.createTexture() };
    gl.bindTexture(gl.TEXTURE_2D, maps.quiet.texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
    settings(gl.LINEAR, gl.CLAMP_TO_EDGE);
  };
  const hex = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16) / 255);
  const PAPER = ['#ffc49c', '#ffd9c6', '#cfd9fb', '#f6ecdc'].map(hex), INK = ['#251a6b', '#2a1660', '#1f1a66', '#0b0a2a'].map(hex), WARM = ['#e8452f', '#e9432c', '#f0512f', '#ff7446'].map(hex), WHITE = hex('#fffaf0');
  const blend = (list, i, f) => list[i].map((c, k) => mix(c, list[i + 1][k], f));
  const step3 = (q) => { const t = clamp((q - 1.4) / 2); return t * t * (3 - 2 * t); };
  const inscribe = (W, H, L, gap, face) => {
    const svg = under, phase = (x, y) => {
      const dx = x - L.c[0], dy = y - L.c[1], q = L.R * L.R, sx = x - L.X, sy = y - L.sun[3][0], r = L.sun[3][1] ** 2;
      const at = (a, b) => (b - L.c[1]) * (1 - q / Math.max((a - L.c[0]) ** 2 + (b - L.c[1]) ** 2, q));
      return at(x, y) + L.sun[3][0] - at(L.X, L.sun[3][0]) - sy * r / Math.max(sx * sx + sy * sy, r) * 0.75 * (1 - 0.8 * step3(Math.sqrt(sx * sx + sy * sy) / L.sun[3][1])) - L.zero;
    };
    const Q = gap * 4, low = L.c[1] + L.R, still = phase(L.c[0], low), goal = (Math.ceil((still + (L.tall ? 15 : 22)) / Q - 0.5) + 0.5) * Q, points = [];
    for (let x = L.tall ? W * 0.02 : L.c[0] - L.R * 1.02; x <= W + 20; x += 6) {
      const dx = x - L.c[0];
      let a = L.c[1] + Math.sqrt(Math.max(L.R * L.R - dx * dx, 0)), b = H * 1.6;
      for (let i = 0; i < 26; i++) { const m = (a + b) / 2; if (phase(x, m) < goal) a = m; else b = m; }
      points.push([face < 0 ? W - x : x, (a + b) / 2]);
    }
    if (face < 0) points.reverse();
    const zoom = 0.25, size = L.tall ? 5.2 : clamp(H / 150, 5.4, 11);
    svg.setAttribute('viewBox', `0 0 ${W / zoom} ${H / zoom}`);
    svg.querySelector('path').setAttribute('d', 'M' + points.map((p) => `${(p[0] / zoom).toFixed(1)} ${(p[1] / zoom).toFixed(1)}`).join('L'));
    svg.querySelector('text').setAttribute('font-size', size / zoom);
    svg.querySelector('textPath').textContent = (() => { const out = [], walk = document.createTreeWalker(stage, NodeFilter.SHOW_TEXT); for (let n = walk.nextNode(); n; n = walk.nextNode()) if (n.data.trim() && n.parentElement.closest('.words')) out.push(n.data.trim()); return out.join(' '); })();
    lens.setAttribute('viewBox', svg.getAttribute('viewBox'));
    lens.innerHTML = svg.innerHTML.replace('id="limb"', 'id="limb2"').replace('#limb"', '#limb2"');
  };
  const mix2 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t)];
  const far = (x, y, list) => list.reduce((d, [a, b, c, e]) => Math.min(d, Math.hypot(Math.max(a - x, 0, x - c), Math.max(b - y, 0, y - e))), 1e9);
  const layout = (W, H) => {
    const tall = W < H * 0.95, X = W * (tall ? 0.36 : 0.5), words = book.near, low = words.map((l) => Math.max(0, ...l.map((b) => b[3])));
    const hor = H * (tall ? 0.765 : 0.69), r0 = Math.max(Math.min(tall ? W * 0.27 : H * 0.205, far(X, hor, words[0]) - 18), H * 0.1);
    const crown = Math.max(H * 0.455, low[1] + 12), k = tall ? Math.min(0.56 * W / 390, 0.5 * H / 640, (H - crown) / 590) : 0.88 * H / 900;
    const o = [X - 112 * k, tall ? crown - 45 * k : H * 0.105], y1 = o[1] + 395 * k, r1 = Math.max(Math.min(185 * k, far(X, y1, words[1]) - 14), 120 * k);
    const sw = tall ? Math.min(0.62 * W / 390, 0.95 * H / 900) : H / 900;
    const mk = tall ? (H - Math.max(H * 0.462, low[2] + 4)) / 729 : Math.max(W / 1420, H / 900) * 1.02, mo = [W * (tall ? 0.64 : 0.715) - 872 * mk, H - 737 * mk];
    const ry = mo[1] + mk * ridgeline((X - mo[0]) / mk), r2 = Math.max(Math.min(tall ? W * 0.13 : H * 0.115, far(X, ry, words[2]) - 14), H * 0.045);
    const r3 = tall ? Math.min(W * 0.085, H * 0.045) : H * 0.066;
    let R = tall ? Math.min(W * 0.425, H * 0.2, (H - low[3] - r3 - H * 0.045) / 2) : Math.min(H * 0.385, W * 0.27), c = tall ? [W * 0.53, H - R - H * 0.036] : [Math.min(W * 0.685, W - R * 1.12), H * 0.545];
    if (!tall) { R = Math.max(Math.min(R, far(c[0], c[1], words[3]) - 30), H * 0.26); c[0] = Math.min(c[0], X + R * 0.8); }
    const dx = c[0] - X, Sy = c[1] - Math.sqrt(Math.max(R * R - dx * dx, 0));
    return { tall, X, k, o, sw, sun: [[hor, r0], [y1, r1], [ry - r2 * 0.12, r2], [Sy - (tall ? W * 0.02 : H * 0.012), r3]], mk, mo, R, c, Sy, th: Math.atan2(dx, c[1] - Sy), hor };
  };
  const RIDGE = [[0, 740], [75, 620], [118, 545], [158, 468], [220, 402], [280, 358], [350, 322], [435, 288], [515, 232], [580, 188], [640, 162], [710, 113], [765, 82], [820, 42], [872, 6], [920, 48], [965, 88], [1025, 122], [1090, 155], [1165, 188], [1420, 292]];
  const ridgeline = (x) => { let i = RIDGE.findIndex((p) => p[0] > x); if (i < 1) i = i < 0 ? RIDGE.length - 1 : 1; const a = RIDGE[i - 1], b = RIDGE[i]; return mix(a[1], b[1], (x - a[0]) / (b[0] - a[0])); };
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hand = { x: 0, y: 0, w: 0, goal: 0, tx: 0, ty: 0, up: 0, t: 0 }, MAG = 2.6;
  const draw = (s) => {
    const { width: W, height: H } = s, x = Math.min(s.x, 3), [w, h] = kit.size(s), face = getComputedStyle(root).direction === 'rtl' ? -1 : 1, key = [W, H, face, root.lang, edition].join(), fresh = key !== book.key;
    if (fresh) measure(W, H, key, face);
    const L = layout(W, H), gap = L.tall ? clamp(W / 118, 3.3, 5.2) : clamp(H / 225, 3.4, 7), i = Math.min(2, Math.floor(x)), f = x - i, u0 = clamp(x), u1 = clamp(x - 1), u2 = clamp(x - 2);
    const dt = clamp(s.t - hand.t, 0, 0.05), follow = 1 - Math.exp(-dt * 16);
    hand.t = s.t;
    hand.x = mix(hand.x, hand.tx, follow); hand.y = mix(hand.y, hand.ty, follow);
    const near = Math.round(x), busy = x < 2.98 || Math.hypot(hand.tx - (face < 0 ? W - L.c[0] : L.c[0]), hand.ty - hand.up - L.c[1]) > L.R * 1.5 || far(hand.tx, hand.ty - hand.up, book.all[near]) < (hand.up ? 50 : 26) || hand.ty - hand.up < (L.tall ? 76 : 88);
    hand.w = mix(hand.w, hand.goal && !busy ? 1 : 0, 1 - Math.exp(-dt * 11));
    const [a, b] = [L.sun[i], L.sun[i + 1]], g = smooth(f), sun = [L.X, mix(a[0], b[0], g), mix(a[1], b[1], g), 0];
    const mid = [L.X, mix(L.sun[0][0], L.sun[1][0], 0.5)], m = smooth(u0, 0.46, 1), k = mix(L.sw / 0.77, L.k, m);
    const lip = mix2([mid[0] - 188 * L.sw, mid[1] - 125 * L.sw], [L.o[0] + 85 * L.k, L.o[1] + 365 * L.k], m);
    lip[0] += (1 - smooth(u0, 0, 0.44)) * W * 0.95;
    const rise = mix(0.36, 1, smooth(u0, 0.03, 0.46)), sx = k * 0.77, sy = sx * rise, floor = lip[1] + 580 * sx;
    const share = (name) => (came[name] ? smooth((s.t - came[name]) / 0.6) : 0), human = smooth(u0, 0.58, 0.95) * share('person'), arrive = smooth(u0, 0, 0.05), waveOn = arrive * (1 - human) * share('wave'), storm = smooth(u0, 0.04, 0.36) * (1 - smooth(u0, 0.6, 0.97));
    const person = [lip[0] - 85 * k, lip[1] - 365 * k, k, human];
    const hump = smooth(u1, 0, 0.4) * (1 - smooth(u1, 0.6, 1)) * (0.92 + 0.08 * Math.sin(Math.PI * u1) ** 2), Z = 2 ** (-2.5 * hump), wb = smooth(u1, 0.38, 0.62), half = [W / 2, H / 2];
    const ua = L.tall ? [500, 262, 77.33941] : [600, 325, 2.33507], pa = [L.o[0] + ua[0] * L.k, L.o[1] + ua[1] * L.k], ca = mix2(pa, half, smooth(u1, 0, 0.5));
    const ub = [1000, 300, 286.34375], pb = [L.mo[0] + ub[0] * L.mk, L.mo[1] + ub[1] * L.mk], cb = mix2(half, pb, smooth(u1, 0.5, 1));
    const lensA = [pa[0] - ca[0] * Z, pa[1] - ca[1] * Z, Z, x < 2 ? 1 - wb : 0], lensB = [pb[0] - cb[0] * Z, pb[1] - cb[1] * Z, Z, x < 2 ? wb : 1];
    const zero = [pa[1] + L.k * ua[2], pb[1] + L.mk * ub[2]];
    L.zero = zero[1];
    if (fresh) { hush(W, H); inscribe(W, H, L, gap, face); }
    sun[3] = 0.75 * (x < 1 || x > 2 ? 1 : 1 - smooth(u1, 0, 0.2) + smooth(u1, 0.8, 1));
    const R = L.R * 2 ** (3.4 * (1 - smooth(u2, 0.02, 1))), S = [mix(W * 0.6, L.X, smooth(u2, 0, 0.8)), mix(H * 1.12, L.Sy, smooth(u2, 0, 0.92))], th = L.th * smooth(u2, 0.15, 1), n = [Math.sin(th), Math.cos(th)];
    const c = [S[0] + R * n[0], S[1] + R * n[1]], ms = L.mk * 2 ** (-3.2 * smooth(u2, 0, 0.85)), base = [mix((W * 0.6 - L.mo[0]) / L.mk, 872, smooth(u2, 0, 0.6)), mix(mix((H * 1.12 - L.mo[1]) / L.mk, 600, smooth(u2, 0, 0.26)), -70, smooth(u2, 0.45, 0.95))];
    const turn = [n[1] / ms, n[0] / ms, -n[0] / ms, n[1] / ms], shift = [base[0] - turn[0] * S[0] - turn[2] * S[1], base[1] - turn[1] * S[0] - turn[3] * S[1]];
    const kappa = mix(0.5, 1, smooth(u2, 0.1, 1)), dd = [sun[0] - c[0], sun[1] - c[1]], flow = dd[1] * (1 - R * R / Math.max(dd[0] ** 2 + dd[1] ** 2, R * R)) * kappa;
    const fallen = smooth(u2, 0.06, 0.72), day = [-n[0], -n[1], -0.04], tilt = L.th - th;
    const talk = s.talk || [0, 1, 2, 3].map((q) => 1 - smooth(Math.abs(x - q) / 0.38)), calm = 1 - storm;
    const after = s.since < 2 ? (1 - Math.exp(-7 * s.since)) * Math.exp(-2.1 * s.since) * (1 - smooth(s.since / 2)) : 0, gust = still ? 0 : (6 * Math.min(1, Math.abs(s.v) * 0.7) + 9 * after) * H / 900;
    const look = {
      size: [W, H], fine: 1 / s.ratio, gap: gap * 2 ** (1.7 * hump), deep: x > 1 && x < 2 ? smooth(u1, 0.02, 0.2) * (1 - smooth(u1, 0.74, 0.97)) : 0,
      personField: fields.person, waveField: fields.wave, mountField: fields.mountain, personMap: maps.person, waveMap: maps.wave, mountMap: maps.mountain, earthMap: maps.earth, grain: maps.grain, quiet: maps.quiet,
      person, wave: [lip[0] - 575 * sx, floor - 960 * sy, sx, sy], waveOn: x < 1 ? waveOn : 0, waveInk: x < 1 ? arrive * share('wave') : 0, dawn: s.t < 2 && x < 1 && !still ? W * mix(-0.2, 1.3, smooth(s.t / 2)) : 1e6, silk: 0.4, face, sweep: [W * mix(-0.2, 1.3, clamp((u0 - 0.57) / 0.36)), W * mix(-0.2, 1.3, clamp((u1 - 0.36) / 0.28))],
      mountTurn: turn, mountShift: shift, mountOn: x > 1 ? (1 - smooth(u2, 0.86, 0.96)) * share('mountain') : 0, mountScale: ms, cliff: smooth(u2, 0, 0.12),
      lensA, lensB, zero, sun, sea: [L.hor, H - L.hor, x * 2.6, 0.165 * (1 + 0.3 * storm) * (1 - 0.6 * u0)],
      water: [mix(0.46, 0.2, u0) + 0.1 * storm, mix(0.34, 0.24, u0), mix(0.2, 0.16, u0), mix(1.25, 0.9, u0)],
      cloud: 1 - smooth(u0, 0.45, 0.9), gust: x * 0.05, skyA: [mix(0.10, 0.04, u0), mix(mix(0.46, 0.10, smooth(u0, 0.5, 1)), 0.5, storm), H * mix(0.5, 0.7, u0), H * mix(1.05, 0.9, u0)], skyB: [0.05, 0.17, L.tall ? H * mix(0.075, 0.05, u2) : H * 0.12, H * 0.8],
      globe: [c[0], c[1], R, x > 2 ? smooth(u2, 0, 0.22) : 0], ball: [c[0], c[1], R, x > 2 ? L.R : 0], drift: [kappa, sun[1] - flow],
      axis: n, spin: [Math.cos(tilt), Math.sin(tilt)], day: day.map((q) => q / Math.hypot(...day)), fall: fallen, streams: smooth(u2, 0.6, 1) * 1.05, blank: smooth(x, 2.42, 2.49), bank: x > 1.5 ? 1 - smooth(u2, 0.05, 0.45) : 0, breath: [gust, s.t * 4.2],
      glass: [0, 0, 0, 0], lens: [0, 0], talk, bar: book.bar, reach: L.sun[0][1], dry: x < 1 ? 1 : 1 - smooth(u1, 0, 0.2),
      paper: blend(PAPER, i, i < 2 ? g : smooth(f, 0.25, 0.85)), ink: blend(INK, i, i < 2 ? g : smooth(f, 0, 0.7)), warm: blend(WARM, i, g), white: WHITE,
    };
    kit.set(cut, look);
    const q = weave(W, H);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, w, h);
    gl.bindBuffer(gl.ARRAY_BUFFER, q.points);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, q.order);
    gl.drawElements(gl.TRIANGLES, q.count, gl.UNSIGNED_INT, 0);
    const wide = (L.tall ? 58 : clamp(H * 0.092, 64, 130)) * hand.w, shown = wide > 2;
    const hole = shown ? `radial-gradient(circle at ${hand.x}px ${hand.y - hand.up}px, transparent ${wide}px, #000 ${wide + 0.5}px)` : 'none';
    lens.style.display = shown ? '' : 'none';
    under.style.webkitMaskImage = hole; under.style.maskImage = hole;
    if (wide > 2) {
      const [gx, gy, ly] = [hand.x, hand.y, hand.y - hand.up], zoom = mix(1.2, MAG, hand.w), e = wide + 3, r = s.ratio;
      gl.enable(gl.SCISSOR_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.scissor(Math.floor((gx - e) * r), Math.floor((H - ly - e) * r), Math.ceil(e * 2 * r), Math.ceil(e * 2 * r));
      kit.set(cut, { ...look, glass: [face < 0 ? W - gx : gx, gy, wide, zoom], lens: [face < 0 ? W - gx : gx, ly], fine: look.fine / zoom });
      gl.drawElements(gl.TRIANGLES, q.count, gl.UNSIGNED_INT, 0);
      gl.disable(gl.SCISSOR_TEST); gl.disable(gl.BLEND);
      lens.style.transformOrigin = `${gx}px ${gy}px`; lens.style.transform = `translate(0,${ly - gy}px) scale(${zoom})`; lens.style.clipPath = `circle(${Math.max(0, wide - 4) / zoom}px at ${gx}px ${gy}px)`;
    }
    under.style.opacity = 1 - smooth(Math.abs(s.x - 3) / 0.24);
    canvas.style.opacity = 1 - smooth(s.x, 3.1, 3.9);
  };
  const feel = (x, y, on, up = 0) => { hand.tx = x; hand.ty = y; if (on) hand.up = up; if (hand.w < 0.03) { hand.x = x; hand.y = y; } hand.goal = on ? 1 : 0; if (lid.state.x > 2.9 && lid.state.x < 3.1) lid.keep(0.9); };
  const grip = { id: null, x: 0, y: 0, timer: 0, held: false };
  const lift = 92;
  addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse') return;
    clearTimeout(grip.timer);
    Object.assign(grip, { id: e.pointerId, x: e.clientX, y: e.clientY, held: false });
    if (!e.target.closest('a,button')) grip.timer = setTimeout(() => { grip.held = true; feel(grip.x, grip.y, true, lift); }, 220);
  }, { capture: true, signal: lid.signal });
  addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse') { feel(e.clientX, e.clientY, !e.target.closest('a,button')); return; }
    if (e.pointerId !== grip.id) return;
    if (grip.held) { feel(e.clientX, e.clientY, true, lift); e.stopImmediatePropagation(); } else if (Math.hypot(e.clientX - grip.x, e.clientY - grip.y) > 7) clearTimeout(grip.timer);
  }, { capture: true, signal: lid.signal });
  for (const type of ['pointerup', 'pointercancel']) addEventListener(type, (e) => { if (e.pointerId !== grip.id) return; clearTimeout(grip.timer); if (grip.held) feel(hand.tx, hand.ty, false); grip.id = null; grip.held = false; }, { capture: true, signal: lid.signal });
  root.addEventListener('pointerleave', () => feel(hand.tx, hand.ty, false), { signal: lid.signal });
  document.fonts.addEventListener('loadingdone', () => { edition++; lid.wake(); }, { signal: lid.signal });
  const flat = { flip: false, mip: false };
  speck();
  for (const name of Object.keys(came)) {
    maps[name] = kit.texture(dot, { mip: false });
    fields[name] = { texture: maps[name].texture };
  }
  const arrive = (name, parts) => () => Promise.all(parts()).then(() => { came[name] = lid.state.t || 1e-6; lid.keep(0.7); });
  const again = (load) => load().catch(() => new Promise((done) => setTimeout(done, 1200)).then(load));
  const loaded = again(arrive('wave', () => [field('wave', 278, 210, 48, -360, -360, 8), plate('wave', ['tone', 'clear', 'warm', 'white'], 1080, 720)]))
    .then(() => again(arrive('person', () => [field('person', 240, 240, 64, -290, -190, 6), plate('person', ['tone', 'clear', 'warm'], 1080, 1080)])))
    .then(() => again(arrive('mountain', () => [field('mountain', 285, 210, 32, -440, -420, 8), plate('mountain', ['tone', 'clear', 'warm'], 1192, 619)])))
    .then(() => again(arrive('earth', () => [Promise.all(['earth-land', 'earth-light'].map((n) => kit.load(MEDIA[n], flat))).then(([r, g]) => press('earth', r, g, g, g, 1024, 1024))])));
  return Promise.resolve({ gl, draw, loaded });
}
function playFilm(lid) {
  const canvas = document.querySelector('.picture');
  let tries = 0;
  const begin = (on) => engrave(on, lid).then((film) => {
    lid.play(film, 2);
    return film.loaded;
  }).then(() => { lid.ready = true; }, () => { if (on.isConnected) lid.end(); });
  const watch = (on) => on.addEventListener('webglcontextlost', () => {
    if (lid.signal.aborted) return;
    if (++tries > 3) return lid.end();
    const next = on.cloneNode();
    for (const old of document.querySelectorAll('.inscription')) old.remove();
    on.replaceWith(next);
    lid.play(null);
    watch(next);
    setTimeout(() => begin(next), 400);
  }, { signal: lid.signal });
  watch(canvas);
  begin(canvas);
}
playFilm(window.altioraStage);
})();
