/* How the market looks. Plain GLSL for WebGL 2, no library. REAL is the realistic look, LOW the low-poly one, MIRROR the copy of the scene seen in the wet ground. */
window.MARKET_GLSL = (() => {
  const H = (d) => '#version 300 es\n' + d.map((x) => `#define ${x}\n`).join('') + 'precision highp float; precision highp int; precision highp sampler2D;\n';
  const NOISE = `
float h1(float n){return fract(sin(n*127.1)*43758.5453);} float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n2(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec2 p){return n2(p)*.55+n2(p*2.1+7.)*.28+n2(p*4.3+3.)*.17;}`;
  const FILM = `vec3 film(vec3 c){float x=min(c.r,min(c.g,c.b)),f=x<.08?x-6.25*x*x:.04;c-=f;float p=max(c.r,max(c.g,c.b));if(p<.72)return max(c,0.);float d=1.-.72,q=1.-d*d/(p+d-.72);c*=q/p;float g=1.-1./(.11*(p-q)+1.);return mix(c,vec3(q),g);}`;
  // the evening sky, lit from below by the town
  const SKY = `
vec3 sky(vec3 d){float y=max(d.y,0.);vec3 c=mix(vec3(.40,.140,.095),vec3(.175,.050,.056),smoothstep(0.,.20,y));c=mix(c,vec3(.046,.015,.026),smoothstep(.12,.62,y));
  vec2 q=d.xz/(y+.22);float n=fbm(q*1.15+vec2(uTime*.006,0.)),m=smoothstep(.42,.86,n);c=mix(c,c*1.55+vec3(.05,.014,.012),m*smoothstep(.02,.3,y)*.75);return c*(d.y<0.?.5:1.);}`;
  const FOG = `vec3 fog(vec3 c,vec3 p){float d=distance(p,uEye);float f=1.-exp(-max(0.,d-9.)*.017);return mix(c,vec3(.118,.043,.060)*(.7+.5*uWarm),f*.8);}`;

  const VERT = `
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aC; layout(location=3) in uvec4 aM; layout(location=4) in vec4 aB;
layout(location=5) in vec4 iP; layout(location=6) in vec4 iS; layout(location=7) in vec4 iA; layout(location=8) in vec4 iB;
uniform mat4 uVP; uniform vec3 uEye; uniform float uTime,uMove,uWarm,uOn[10]; uniform vec2 uShow; uniform vec4 uL[21];
out vec3 vP,vL,vN,vC,vE; out vec2 vU; flat out int vM,vG; flat out vec4 vS;
float dec(float b){return b*b*8.;}
void main(){
  int m=int(aM.x),g=int(aM.y); vec3 p=aP,n=aN; vec2 u=vec2(aM.zw); float seed=iS.z,kind=iS.w,t=uTime*uMove;
  if(m==2&&kind<2.) p.z+=sin(t*1.25+p.x*2.6+seed*3.)*.014*u.y/255.*(1.+.6*sin(t*.37+p.x));
  if(m==11) p.xz+=sin(t*1.1+vec2(p.y*5.+seed,p.x*6.))*.008;
  if(kind==2.){vec2 s=sin(vec2(t*.83+seed,t*.71+seed*1.7))*.045;p.xz+=p.y*s;p.y*=1.;}
  if(kind==3.) p.xz+=sin(vec2(t*.45+seed*4.,t*.38+seed*2.))*.012*p.y;
  p*=iS.x; float c=cos(iP.w),s=sin(iP.w); p=vec3(p.x*c+p.z*s,p.y,p.z*c-p.x*s); n=vec3(n.x*c+n.z*s,n.y,n.z*c-n.x*s); p+=iP.xyz; p.y+=uShow.x;
  vL=kind>0.?aP:p; vP=p; vN=n; vU=u; vM=m; vG=g; vS=vec4(iS.y,seed,kind,0.); vC=aC.rgb; if(g==250)vC*=iA.rgb; if(g==251)vC*=iB.rgb; vC=pow(vC,vec3(2.2));
  float ao=aB.r*aB.r; vec3 E=mix(vec3(.105,.046,.056),vec3(.092,.052,.092),n.y*.5+.5)*ao*mix(2.5,1.3,uWarm);
  if(kind>0.) E+=vec3(1.,.56,.25)*2.5*dec(aB.g)*iS.y; else E+=vec3(1.,.57,.26)*2.25*dec(aB.g)*uOn[1]+vec3(1.,.66,.36)*1.0*dec(aB.b)*uOn[2]+vec3(1.,.44,.27)*1.15*min(dec(aB.a),1.6)*uOn[6];
  float open=mix(.25,1.,ao); bool thin=m==2||m==11;
  if(kind!=2.)for(int i=0;i<21;i++){vec3 d=uL[i].xyz-p;float q=dot(d,d);if(kind==1.&&i<9&&q<5.)continue;float k=dot(n,d)/sqrt(q);k=thin?.35+.45*abs(k):max(0.,k*.8+.2);k*=uL[i].w*open/(q+.35);if(i<9)k*=mix(.07,1.,smoothstep(2.75,1.9,p.y));E+=(i<9?vec3(1.,.55,.25)*2.1:vec3(1.,.48,.30)*2.3)*k;}
  if(kind>0.){vec3 d=vec3(0.,1.9,1.)-p;float q=dot(d,d);E+=vec3(1.,.52,.27)*(uOn[1]*1.4+uOn[6]*1.5)*max(0.,dot(n,d)/sqrt(q)*.7+.3)/(q+.5);}
  vE=E; gl_Position=uVP*vec4(p,1.);
}`;

  const FRAG = NOISE + FILM + `
in vec3 vP,vL,vN,vC,vE; in vec2 vU; flat in int vM,vG; flat in vec4 vS; out vec4 o;
uniform vec3 uEye; uniform float uTime,uWarm,uOn[10],uFlip,uNear,uDim; uniform sampler2D uName,uChalk;
` + SKY + FOG + `
vec3 env(vec3 d,float dots){float h=abs(d.y)*.8+.02;vec3 c=mix(mix(vec3(.40,.140,.095),vec3(.175,.050,.056),smoothstep(0.,.20,h)),vec3(.046,.015,.026),smoothstep(.12,.62,h))*.9;if(d.y<0.)c=vec3(.10,.045,.04);vec2 q=vec2(atan(d.x,d.z)*3.82,d.y*5.);vec2 f=fract(q)-.5;c+=step(.1,d.y)*smoothstep(.24,.04,length(f))*vec3(3.4,1.5,.75)*dots*(.35+.65*uWarm)*step(.35,h2(floor(q)));c+=smoothstep(.16,.0,abs(d.y-.02))*vec3(.9,.42,.18)*(.3+.7*uWarm)*(.5+.5*sin(q.x*9.));return c;}
#ifdef LOW
vec3 tone(vec3 c){return pow(clamp(film(c*1.7),0.,1.),vec3(1./2.2));}
#endif
void main(){
  vec3 V=uEye-vP; float dist=length(V); V/=dist;
#ifndef MIRROR
  if(dist<uNear&&h2(gl_FragCoord.xy)>smoothstep(uNear*.45,uNear,dist))discard;
#endif
  vec3 N=dot(vN,vN)>1e-6?normalize(vN):V; if(!gl_FrontFacing==(uFlip>0.))N=-N; float nv=clamp(dot(N,V),0.,1.); /* on slivers thinner than a pixel the light can come out below zero */ vec3 a=clamp(vC,0.,1.),e=vec3(0.),E=max(vE,0.),sp=vec3(0.); float F=pow(1.-nv,5.);
#ifdef LOW
  vec3 Nf=normalize(cross(dFdx(vP),dFdy(vP)))*uFlip; E*=.84+.30*(Nf.y*.45+Nf.x*.35+Nf.z*.2);
#endif
  if(vM==4){float on=vG==5?vS.x:uOn[vG]; e=a*vec3(1.,.74,.46)*on*9.;a*=.25;}
  else if(vM==8){ // a paper lantern: light inside, ribs outside, brighter low down where the bulb sits
    float on=vG==250?vS.x:uOn[vG]*.5,v=vU.y/255.; vec3 k=a; float rib=1.;
#ifdef REAL
    rib=.80+.20*smoothstep(.0,.42,abs(fract(v*9.)-.5)); rib*=.92+.16*n3(vL*vec3(9.,26.,9.));
#endif
    float core=pow(nv,1.35)*exp(-pow((v-.42)*2.1,2.)); k=pow(k,vec3(1.,1.16,1.1)); e=(k*(.34+.60*nv)+k*vec3(1.,.80,.60)*core*1.1)*rib*on*1.25; a*=.34; E*=.55; if(on<.02){e+=a*.02;}
  }
  else if(vM==5){ float lit=smoothstep(0.,.06,uWarm*.62+.20-float(vG)/255.),r=h1(float(vG)+.37); vec2 w=vU/255.; 
    vec3 k=mix(vec3(1.,.38,.11),vec3(1.,.52,.22),r)*(.55+.6*h1(float(vG)*1.7)); float c=smoothstep(.30,.16,min(w.x,1.-w.x))*(.55+.25*sin(w.x*70.)); float room=.55+.75*(1.-w.y)*(1.-abs(w.x-.5)); k*=room*(1.-c*.55); if(r>.62)k*=.45+.55*step(.35,w.y);
    e=k*lit*.62; a=vec3(.02,.014,.02); sp=env(reflect(-V,N),.5)*(.05+.6*F)*(1.-.6*lit); }
  else if(vM==9){ vec2 w=vU/255.; float t=texture(uName,vec2(w.x,1.-w.y)).r; a=mix(a*1.1,vec3(.96,.74,.46),t); e=vec3(1.,.72,.42)*t*.13*uOn[2]; }
  else if(vM==10){ vec2 w=vU/255.; float t=texture(uChalk,vec2(w.x*.5+(vG==1?.5:0.),1.-w.y)).r; a=mix(vec3(.022,.018,.022),vec3(.80,.72,.64),t); e=vec3(1.,.80,.62)*t*.085; }
#ifdef REAL
  else if(vM==1){ float ax=vU.x; vec3 q=ax<50.?vL.yzx:ax<150.?vL.xzy:vL.xyz; q=vec3(q.xy*34.,q.z*2.2)+vU.y*.13; float g=n3(q)*.6+n3(q*vec3(2.7,2.7,1.6)+5.)*.4; a*=mix(.48,1.36,g)*(.82+.36*vU.y/255.); a*=1.-.35*smoothstep(.62,.9,n3(q*vec3(.5,.5,.35)+9.));
    float wet=smoothstep(.55,.95,N.y)*.5+.22; sp=env(reflect(-V,normalize(N+(g-.5)*.16)),.12)*(.018+.34*F)*wet; }
  else if(vM==2){ float q=n3(vL*vec3(13.,13.,13.)); a*=.90+.18*q; sp=E*a*F*.35; }
  else if(vM==3||vM==14){ vec3 R=reflect(-V,N); vec3 r=min(env(R,vM==14?.7:.18),vec3(.95)); if(vM==14){e=a*E*.45+a*a*.05;a*=.8;} sp=r*(.05+.85*F)+pow(max(0.,dot(R,normalize(vec3(-vP.x*.6,1.5,.5-vP.z*.4)))),60.)*E*1.6; }
  else if(vM==6){ vec3 R=reflect(-V,normalize(N+(n3(vL*40.)-.5)*.03)); sp=min(env(R,.16),vec3(1.3))*a*1.7+E*a*.45; a*=.35; }
  else if(vM==7){ vec3 T=normalize(cross(vec3(0.,1.,0.),N)+1e-4); vec2 w=vec2(dot(vP,T),vP.y); float big=fbm(w*.7+float(vG)*3.),fine=n2(w*13.); a*=.66+.5*big; a*=.9+.2*fine;
    if(vG==3||vG==0||vG==9||big+.25*n2(w*2.)>.78+.02*float(vG)){ vec2 b=w*vec2(4.4,12.);b.x+=.5*mod(floor(b.y),2.); float aa=max(fwidth(b.y),fwidth(b.x)); vec2 f=abs(fract(b)-.5); float gap=smoothstep(.5,.5-.07-aa,f.x)*smoothstep(.5,.5-.12-aa,f.y); float k=mix(.72+.45*h2(floor(b)),.84,smoothstep(.25,.9,aa)); a=mix(a*.55,mix(a,vec3(.25,.095,.075),.5)*k,gap); }
    a*=.55+.45*smoothstep(0.,1.6,vP.y); sp=env(reflect(-V,N),.5)*F*.10; }
  else if(vM==12){ vec3 T=normalize(cross(vec3(0.,1.,0.),N)+1e-4); vec2 w=vec2(dot(vP,T)*4.6,vP.y/max(.35,length(N.xz))*4.2); w.x+=.5*mod(floor(w.y),2.); vec2 f=fract(w); float aa=fwidth(w.y),k=1.-smoothstep(.3,1.1,aa); a*=mix(1.,(.62+.5*f.y)*(.72+.5*h2(floor(w)))*(.55+.45*smoothstep(.0,.16,min(f.x,1.-f.x))),k); sp=env(reflect(-V,normalize(N+vec3(0.,(f.y-.5)*.3*k,0.))),.5)*(.05+.5*F)*(.6+.4*f.y); }
  else if(vM==11){ float q=float(vG)/255.; a*=.6+.8*q; e=a*E*.30*pow(1.-nv,1.5); sp=env(reflect(-V,N),.5)*F*.22+.012; }
  else if(vM==13){ e=a*E*.12*vec3(1.,.4,.3); }
  else { float q=n3(vL*17.); a*=.92+.14*q; sp=env(reflect(-V,N),.5)*F*.12; }
#else
  else if(vM==1){ a*=.78+.5*vU.y/255.; } else if(vM==7){ a*=.62+.38*smoothstep(0.,2.,vP.y); } else if(vM==6||vM==3||vM==14){ sp=a*(.16+.6*F)*vec3(1.,.6,.4)*(.4+.6*uWarm); } else if(vM==11){ a*=.6+.8*float(vG)/255.; }
#endif
  vec3 c=max(a*E+sp+e,0.); c=fog(c,vP);
#ifdef LOW
  o=vec4(tone(c*uDim),1.);
#elif defined(MIRROR)
  o=vec4(min(c,vec3(14.)),1.);
#else
  c=min(c,vec3(24.)); o=vec4(c/(1.+max(c.r,max(c.g,c.b))),1.);
#endif
}`;

  const GROUND = NOISE + FILM + `
in vec3 vP,vL,vN,vC,vE; in vec2 vU; flat in int vM,vG; flat in vec4 vS; out vec4 o;
uniform vec3 uEye; uniform float uTime,uWarm,uRain,uOn[10]; uniform vec2 uRes; uniform vec4 uBlob[28]; uniform sampler2D uRef;
` + FOG + `
vec2 rings(vec2 p){vec2 s=vec2(0.);for(int i=0;i<3;i++){vec2 q=p*(1.9+float(i)*.75)+float(i)*vec2(7.3,3.1),c=floor(q);float h=h2(c+float(i)*11.),t=uTime*(.55+.25*h)+h*9.;float k=floor(t);t=fract(t);vec2 m=vec2(.5)+(vec2(h2(c+k),h2(c+k+5.))-.5)*.34,d=fract(q)-m;float r=length(d),e=r-t*.30;s+=d/(r+.002)*sin(e*85.)*smoothstep(.06,.0,abs(e))*(1.-t)*step(h2(c+k+2.),uRain*.8);}return s;}
void main(){
  vec3 V=uEye-vP; float dist=length(V); V/=dist; vec2 w=vP.xz; vec3 E=max(vE,0.); for(int i=0;i<28;i++){vec2 d=w-uBlob[i].xy;E*=1.-uBlob[i].w*exp(-dot(d,d)/(uBlob[i].z*uBlob[i].z));}
  float pud=smoothstep(.47,.60,fbm(w*.52+3.7)+.10*n2(w*2.3)-.05);
#ifdef REAL
  // granite setts, laid in rows, with water in the joints
  vec2 g=w*vec2(4.5,7.2); float row=floor(g.y); g.x+=.5*mod(row,2.)+.35*h1(row); vec2 id=floor(g),f=fract(g)-.5; f+=(vec2(h2(id),h2(id+9.))-.5)*.05; float aa=max(fwidth(g.x),fwidth(g.y)),fine=1.-smoothstep(.22,.85,aa); vec2 b=abs(f); float gap=smoothstep(.5,.5-.085-aa*.6,b.x)*smoothstep(.5,.5-.12-aa*.6,b.y);
  float tone=.72+.55*h2(id+3.); vec3 a=mix(vec3(.088,.064,.066),vec3(.120,.082,.076),h2(id+17.))*mix(1.,tone,fine); a*=mix(.42,1.,mix(1.,gap,fine)); a*=.84+.3*n2(w*23.);
  vec2 dome=f*vec2(.55,.75)*pow(max(b.x,b.y)*2.,2.)*fine*(1.-pud*.93); dome+=(vec2(n2(w*34.),n2(w*34.+9.))-.5)*.16*fine*(1.-pud); vec2 rp=rings(w)*exp(-dist*.085)*(.25+.75*pud);
  vec2 n=dome+rp*.16+(vec2(n2(w*3.+uTime*.25),n2(w*3.+5.-uTime*.2))-.5)*.018*pud; float rough=mix(mix(.62,.34,1.-gap*fine),.045,pud);
  vec2 uv=gl_FragCoord.xy/uRes; float far=clamp(4./dist,.12,1.); uv+=vec2(n.x*.085,n.y*.15)*far; float lod=rough*5.4; vec3 r=vec3(0.); float W=0.; for(int i=-3;i<=3;i++){float k=float(i)/3.,q=exp(-k*k*1.6);r+=textureLod(uRef,uv+vec2(0.,k*rough*.17*far),lod).rgb*q;W+=q;} r/=W;
  float F=.025+.975*pow(1.-max(V.y+n.y*.3,0.),4.6); float k=mix(F*.62+.085,F*.90+.17,pud); a*=mix(1.,.38,pud);
  vec3 c=a*E*1.15+r*k; c=fog(c,vP); c=clamp(c,0.,24.); o=vec4(c/(1.+max(c.r,max(c.g,c.b))),1.);
#else
  vec3 Nf=normalize(cross(dFdx(vP),dFdy(vP))); vec2 q=floor(w*1.15); float t=.86+.28*h2(q+floor((fract(w.x*1.15)+fract(w.y*1.15))));
  vec3 c=vec3(.135,.092,.094)*t*E*1.2; c=fog(c,vP); c=film(c*1.7); o=vec4(pow(clamp(c,0.,1.),vec3(1./2.2)),mix(.88,.64,pud));
#endif
}`;

  const QUAD = `out vec2 v; void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);v=p*.5+.5;gl_Position=vec4(p,.99999,1.);}`;
  const SKYF = NOISE + FILM + `in vec2 v; out vec4 o; uniform mat4 uInv; uniform float uTime,uWarm,uDim; uniform vec3 uEye;` + SKY + `
void main(){vec4 a=uInv*vec4(v*2.-1.,1.,1.);vec3 d=normalize(a.xyz/a.w-uEye);vec3 c=sky(d);
#ifdef LOW
  c=mix(vec3(.50,.175,.135),vec3(.10,.03,.055),smoothstep(-.02,.5,floor(d.y*14.)/14.)); c=film(c*1.7);o=vec4(pow(c,vec3(1./2.2))*uDim,1.);
#elif defined(MIRROR)
  o=vec4(c,1.);
#else
  o=vec4(c/(1.+max(c.r,max(c.g,c.b))),1.);
#endif
}`;

  // drizzle: thin streaks that only show where there is light to catch. The first ones drip from your awning.
  const RAINV = NOISE + `uniform mat4 uVP; uniform vec3 uEye,uAt; uniform float uTime,uRain,uPix,uOn[10]; uniform vec4 uL[21]; out vec3 vC; out vec2 vU;
void main(){ int id=gl_InstanceID; float f=float(id); vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1); vec3 r=vec3(h1(f*1.17+.3),h1(f*2.31+.7),h1(f*3.73+.1)),p,dir=normalize(vec3(.07,-1.,.04)); float len=.13,w=1.; bool show=f<uRain*DROPS;
  if(id<44){ bool back=id>=22; float t=uTime*(.55+.4*r.y)+r.x*7.,c=fract(t); float x=-1.45+2.9*(floor(r.z*11.)+.5)/11.; p=vec3(x,(back?2.50:1.955)-c*c*4.6*.55,back?-.69:.965); dir=vec3(0.,-1.,0.); len=.018+.10*c; show=uOn[4]>.9&&uRain>0.&&p.y>0.; w=1.5; }
  else { vec3 B=vec3(15.,7.,15.); p=r*B; p.y-=uTime*(4.3+1.4*r.x); p.xz+=vec2(.07,.04)*(-uTime*4.6); p=mod(p-uAt+B*.5,B)+uAt-B*.5; p.y+=3.3-uAt.y; if(p.y<0.)show=false; if(abs(p.x)<1.5&&p.z>-.7&&p.z<.97&&p.y<2.66-.32*(p.z+.64)&&uOn[4]>.5)show=false; if(length(p.xz)>8.7&&p.y<2.6)show=false; }
  vec3 V=uEye-p; float d=length(V); vec3 s=normalize(cross(dir,V)); float wid=max(.0011*w,uPix*d*.55); vec3 c=vec3(.10,.05,.05); for(int i=0;i<21;i++){vec3 e=uL[i].xyz-p;c+=(i<9?vec3(1.,.55,.28):vec3(1.,.52,.34))*uL[i].w*.55/(dot(e,e)+.45);} vec3 e=vec3(0.,1.9,1.)-p; c+=vec3(1.,.58,.32)*(uOn[1]*.8+uOn[6]*.9+uOn[2]*.3)/(dot(e,e)+.35);
  vC=c*(.0011*w/wid)*smoothstep(.5,1.6,d)*smoothstep(13.,7.,d)*(id<44?.16:.85); vU=q; p+=dir*len*(q.y-.5)+s*wid*(q.x-.5)*2.; gl_Position=show?uVP*vec4(p,1.):vec4(2.,2.,2.,1.); }`;
  const RAINF = `in vec3 vC; in vec2 vU; out vec4 o; void main(){float a=(1.-abs(vU.x*2.-1.))*smoothstep(0.,.35,vU.y)*smoothstep(1.,.75,vU.y);o=vec4(min(vC*a,vec3(.9)),0.);}`;
  // steam from the soup, and glows for the low-poly look
  const PUFFV = `uniform mat4 uVP; uniform vec3 uRight,uUp; uniform float uTime,uOn[10]; out vec2 vU; out float vA; void main(){float f=float(gl_InstanceID),t=fract(uTime*.16+f/12.);vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;float s=.05+.21*t;vec3 p=vec3(.56,1.12,.17)+vec3(sin(f*2.+uTime*.4+t*4.)*.11*t+.06*t*t,t*.66,cos(f*3.+t*2.)*.08*t);vU=q;vA=uOn[7]*smoothstep(0.,.14,t)*(1.-t)*(1.-t);gl_Position=uVP*vec4(p+(uRight*q.x+uUp*q.y)*s,1.);}`;
  const PUFFF = NOISE + `in vec2 vU; in float vA; out vec4 o; uniform float uTime,uOn[10]; void main(){float r=length(vU);float a=smoothstep(1.,.1,r)*vA*smoothstep(.25,.85,n2(vU*1.9+vec2(vA*3.,-uTime*.5)))*.36;vec3 c=vec3(.95,.62,.42)*(.10+.42*uOn[1]+.25*uOn[6]);o=vec4(c*a,a*.42);}`;
  const HALOV = `layout(location=5) in vec4 iP; layout(location=6) in vec4 iS; layout(location=7) in vec4 iA; uniform mat4 uVP; uniform vec3 uRight,uUp; out vec2 vU; out vec3 vC; void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;vU=q;vC=iA.rgb*iA.rgb*iS.y;vec3 p=iP.xyz-vec3(0.,iS.x*1.1,0.);gl_Position=uVP*vec4(p+(uRight*q.x+uUp*q.y)*iS.x*3.6,1.);}`;
  const HALOF = `in vec2 vU; in vec3 vC; out vec4 o; uniform float uDim; void main(){float r=length(vU);o=vec4(vC*pow(max(0.,1.-r),2.4)*.42*uDim,0.);}`;

  // ---- after the picture is drawn: soft focus, glow and film
  const DEC = `vec3 dec(vec3 c){return c/max(1.-max(c.r,max(c.g,c.b)),.02);}`, LIN = `float lin(float d){return uNF.x*uNF.y/(uNF.y-d*(uNF.y-uNF.x));}`;
  const HALF = `in vec2 v; out vec4 o; uniform sampler2D uC,uD; uniform vec2 uPx,uNF; uniform vec2 uFoc;` + DEC + LIN + `void main(){vec3 c=vec3(0.);float k=9.;for(int i=0;i<4;i++){vec2 q=v+uPx*(vec2(i&1,i>>1)-.5);c+=dec(texture(uC,q).rgb);float z=lin(texture(uD,q).r);float q2=(z-uFoc.x)/z*uFoc.y;k=min(k,clamp(q2<0.?q2*.5:q2,-1.,1.));}o=vec4(c*.25,k);}`;
  const DOF = `in vec2 v; out vec4 o; uniform sampler2D uC; uniform vec2 uPx; uniform float uR; void main(){vec4 c=texture(uC,v);vec3 a=c.rgb;float n=1.,mine=abs(c.a);float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.283;for(int i=0;i<TAPS;i++){float r=sqrt((float(i)+.5)/float(TAPS)),t=float(i)*2.39996+j*.12;vec4 s=texture(uC,v+vec2(cos(t),sin(t))*r*uR*uPx);float z=s.a>c.a?min(abs(s.a),mine*2.):abs(s.a);float m=smoothstep(r*uR-1.,r*uR+1.,z*uR);a+=mix(a/n,s.rgb,m);n+=1.;}o=vec4(a/n,mine);}`;
  const DOWN = `in vec2 v; out vec4 o; uniform sampler2D uC; uniform vec2 uPx; uniform float uT; void main(){vec3 c=vec3(0.);c+=texture(uC,v).rgb*.25;for(int i=0;i<4;i++){vec2 q=vec2(i&1,i>>1)*2.-1.;c+=texture(uC,v+q*uPx).rgb*.125;c+=texture(uC,v+q.yx*vec2(1.,-1.)*uPx*vec2(1.9,.0)+vec2(0.,q.x*.6)*uPx).rgb*.0625;}if(uT>0.){float l=max(c.r,max(c.g,c.b));c*=smoothstep(uT,uT*3.2,l);c=min(c,vec3(9.));}o=vec4(c,1.);}`;
  const UP = `in vec2 v; out vec4 o; uniform sampler2D uC; uniform vec2 uPx; uniform float uT; void main(){vec3 c=texture(uC,v).rgb*.25;for(int i=0;i<4;i++){vec2 q=vec2(i&1,i>>1)*2.-1.;c+=texture(uC,v+q*uPx).rgb*.0625;c+=texture(uC,v+(i<2?vec2(q.x,0.):vec2(0.,q.x))*uPx).rgb*.125;}o=vec4(c*uT,1.);}`;
  const LAST = NOISE + FILM + `in vec2 v; out vec4 o; uniform sampler2D uC,uS,uB,uD; uniform vec2 uNF,uFoc,uRes; uniform float uTime,uMove,uGlow,uVig; ` + DEC + LIN + `
void main(){vec3 c=dec(texture(uC,v).rgb);vec4 s=texture(uS,v);float z=lin(texture(uD,v).r),k=(z-uFoc.x)/z*uFoc.y;k=min(1.,k<0.?-k*.5:k);c=mix(c,s.rgb,smoothstep(.05,.22,max(k,s.a*.9)));c+=texture(uB,v).rgb*uGlow;
  vec3 f=pow(clamp(film(c*1.95),0.,1.),vec3(1./2.2));f=mix(f,f*f*(3.-2.*f),.22);
  vec2 q=(v-.5);f*=1.-uVig*dot(q,q)*.95;f+=(h2(gl_FragCoord.xy+fract(uTime*uMove)*91.)-.5)*.018;o=vec4(f,1.);}`;
  return { H, VERT, FRAG, GROUND, QUAD, SKYF, RAINV, RAINF, PUFFV, PUFFF, HALOV, HALOF, HALF, DOF, DOWN, UP, LAST };
})();
