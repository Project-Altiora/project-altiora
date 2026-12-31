/* The live mountain. A real 3D model of the north face of Everest, drawn with WebGL 2 and no library.
   Terrain: Copernicus DEM GLO-30. Surface: Sentinel-2, April 2025. Light and rock detail are baked in by terrain/. */
window.ClimbMountain = (() => {
  const V = { sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], mul: (a, k) => [a[0] * k, a[1] * k, a[2] * k], dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
    cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len: a => Math.hypot(...a), unit: a => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, mix: (a, b, t) => a.map((x, i) => x + (b[i] - x) * t) };
  const rad = Math.PI / 180, ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

  const GRADE = `uniform float uStorm;uniform vec3 uTint;
    vec3 grade(vec3 c){float g=dot(c,vec3(.3,.55,.15));vec3 s=mix(vec3(g),c,.30);s=pow(s,vec3(1.2))*vec3(.50,.51,.62)+vec3(.02,.021,.036);return mix(c,s,uStorm)*uTint;}`;
  const NOISE = `float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
    float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
    float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n2(p);p=p*2.03+17.;a*=.5;}return s;}`;
  /* The sun that lit the baked mountain, lifted a little so shadows stay beside what casts them, and a shadow map made from it. Four layers: the two nearest camps, whoever is climbing, and one wide one for the rocks all round.
     uSpot is each layer's middle and reach; uSunny is how much direct sun gets there. x: sharp shadow from the sun, y: soft shadow from the bright side of the sky. */
  const SUN = [-0.886503,-0.188432,0.422618], LOW = [-.95307774, -.20258293, .22495105], DEEP = 320;
  /* How many metres nearer the camera each kind of ground is drawn, so the finer one wins where two lie together. Whatever stands on a piece of ground must be drawn
     exactly as near as that ground, or the part of it that is buried shows through and it seems to float. */
  const PULL = { main: 0, leg: 3, ledge: 9 }, RIM = .12; /* RIM: how far a ledge fades before it ends */
  const LIGHT = `uniform highp sampler2DArrayShadow uShadow;uniform vec4 uSpot[4];uniform float uSunny[4];uniform vec3 uLR,uLU;uniform float uSoft;const vec3 SUN=vec3(-0.886503,-0.188432,0.422618);
    vec3 shadowed(vec3 w){vec3 r=vec3(1.,1.,0.);float fine=0.;for(int i=0;i<4;i++){if(i==3&&fine>.99)break;float R=uSpot[i].w;if(R<=0.)continue;vec3 d=w-uSpot[i].xyz;vec2 q=vec2(dot(d,uLR),dot(d,uLU))/R;float e=max(abs(q.x),abs(q.y));if(e>.98)continue;
      float far=max(${DEEP}.,R*2.2),z=-dot(d,SUN)/far*.5+.5-.2/far;vec2 t=q*.5+.5;float a=0.,b=0.;const vec2 P[8]=vec2[8](vec2(-.33,.41),vec2(.77,.21),vec2(-.71,-.35),vec2(.19,-.83),vec2(.38,.86),vec2(-.92,.24),vec2(.05,-.18),vec2(.62,-.55));
      for(int k=0;k<TAPS;k++){a+=texture(uShadow,vec4(t+P[k]*uSoft*1.1,float(i),z));b+=texture(uShadow,vec4(t+P[k]*3.6/R,float(i),z-1./far));}
      float f=smoothstep(.98,.80,e);if(i<2)fine=max(fine,f);if(i==3)f*=1.-fine;r.x=min(r.x,mix(1.,a/float(TAPS),f));r.y=min(r.y,mix(1.,b/float(TAPS),f));if(i<2)r.z=max(r.z,f*uSunny[i]);else r.z=max(r.z,f*uSunny[i]);}return r;}
    vec3 film(vec3 x){x=max(x,0.)*.605;float g=dot(x,vec3(.2126,.7152,.0722));x=max(vec3(g)+(x-g)*1.12,0.);x=clamp(x*(2.51*x+.03)/(x*(2.43*x+.59)+.14),0.,1.);x=pow(x,vec3(.4545));return x+(x*x*(3.-2.*x)-x)*.45;}`;
  const FOG = `vec3 weather(vec3 c,vec3 w,float d){if(uStorm>.01){vec2 a=vec2(dot(w.xy,vec2(.588,.809)),w.z);float m=fbm(a*vec2(.0020,.0034)+vec2(-uTime*.22,uTime*.05));float g=fbm(a*vec2(.0065,.013)+vec2(-uTime*.65,uTime*.16));float f=1.-exp(-(d*.00085+smoothstep(.30,.70,m)*1.55+smoothstep(.40,.72,g)*.75)*uStorm);c=mix(c,mix(vec3(.25,.25,.315),vec3(.46,.45,.53),m),f*.93);}return c;}
    vec3 lamps(vec3 c,vec3 w){vec3 s=c;for(int i=0;i<4;i++){float q=distance(w,uLamp[i].xyz)/max(uLamp[i].w,1.);s+=c*vec3(1.9,.95,.35)*exp(-q*q*2.2)*step(1.,uLamp[i].w)*(.055+uStorm*1.545);}return s;}`;
  const GRAIN = `vec3 rough(vec3 c,vec3 w,float near){near*=mix(.42,1.,smoothstep(.0,.55,1.-smoothstep(.80,1.,near)));vec2 q=vec2(dot(w,uRight),dot(w,uUp));vec3 a=texture(uGrain,q/23.).rgb-.5,b=texture(uGrain,q/79.+.31).rgb-.5,f=texture(uGrain,q/7.3+.7).rgb-.5;float l=dot(c,vec3(.3,.55,.15));
         float s=smoothstep(.33,.47,l+(a.g*.9+b.r*1.1+f.r*.4)*.42);float warm=smoothstep(-.09,.03,c.r-c.b);float mid=(1.-smoothstep(.0,.30,abs(l-.40)))*warm;c=mix(c,c*mix(.50,1.28,s),near*mid);
         float rock=(1.-smoothstep(.30,.50,l));rock=mix(rock*max(warm,1.-smoothstep(.12,.26,l)),1.-s,mid*.8);float k=mix(a.b*.20+b.b*.15+f.b*.09,a.r*1.35+b.g*1.25+f.r*.75,rock);return c*(1.+k*near);}`;
  const SH = {
    land: [`in vec3 p;in vec2 uv;in float edge;uniform mat4 M;uniform float uPull;out vec2 v;out float e;out vec3 w;void main(){v=uv;e=edge;w=p;gl_Position=M*vec4(p,1.);gl_Position.z-=12.*uPull/max(gl_Position.w,8.);}`,
      `in vec2 v;in float e;in vec3 w;uniform sampler2D T,uGrain;uniform vec3 uEye,uRight,uUp;uniform vec4 uLamp[4];uniform float uTime,uHasGrain;${GRADE}${NOISE}${LIGHT}${FOG}${GRAIN}out vec4 o;
       void main(){vec3 c=texture(T,v).rgb;float d=distance(w,uEye);float near=smoothstep(2300.,300.,d)*uHasGrain;if(near>.004)c=rough(c,w,near);
       vec3 s=shadowed(w);float lum=dot(c,vec3(.3,.55,.15));float day=1.-uStorm*.92;c*=mix(vec3(1.),vec3(.47,.48,.75),(1.-s.x)*s.z*smoothstep(.30,.62,lum)*day);c*=mix(vec3(1.),vec3(.80,.82,.92),(1.-s.y)*day*.7);
       o=vec4(lamps(weather(grade(c),w,d),w),e);}`],
    /* the ledge dug for each camp: the mountain's own photo where it meets the slope, fresh snow where it was cut */
    shelf: [`in vec3 p,n;in vec2 uv,k;uniform mat4 M;out vec2 v,q;out vec3 w,m;void main(){v=uv;q=k;w=p;m=n;gl_Position=M*vec4(p,1.);gl_Position.z-=12.*${PULL.ledge}./max(gl_Position.w,8.);}`,
      `in vec2 v,q;in vec3 w,m;uniform sampler2D T,uGrain;uniform vec3 uEye,uRight,uUp,uFlat;uniform vec4 uLamp[4];uniform float uTime,uHasGrain,uVis;${GRADE}${NOISE}${LIGHT}${FOG}${GRAIN}out vec4 o;
       void main(){if(q.y<${RIM})discard;vec3 n=normalize(m);float d=distance(w,uEye);vec3 c=texture(T,v).rgb;float near=smoothstep(2300.,300.,d)*uHasGrain;c=rough(c,w,near);vec3 s=shadowed(w);float day=1.-uStorm*.92;
       vec2 pq=vec2(dot(w,uRight),dot(w,uUp));vec3 g=texture(uGrain,mix(pq,w.xy,smoothstep(.70,.92,n.z))/15.).rgb-.5,g2=texture(uGrain,pq/47.+.3).rgb-.5;n=normalize(n+vec3(g2.b*.30+g.b*.12,g2.r*.10+g.b*.10,0.));
       vec3 sun=vec3(3.5,1.86,1.12)*uVis,sky=vec3(.15,.22,.46);sky=mix(vec3(.205,.225,.43),sky,uVis*.6);vec3 L=sun*max(dot(n,SUN),0.)*mix(1.,s.x,day),A=sky*(.62+.38*n.z)*(1.-(1.-s.y)*.60)+vec3(.2,.14,.2)*(.30+.35*max(dot(n,vec3(-.75,.35,.2)),0.));
       vec3 snow=film((L*.86+A*1.5)*vec3(.88,.90,.95)*(1.+g.b*.08+g2.b*.06));
       float r=(2.0*uVis*max(dot(n,SUN),0.)*s.x+.36)/(2.0*uVis*max(dot(uFlat,SUN),.05)+.36);c*=mix(vec3(1.),mix(vec3(.50,.60,.82),vec3(1.10,1.05,1.0),smoothstep(.25,1.3,r)),.85);
       float k=smoothstep(.30,.86,q.x+(g2.b*.55+g.b*.40));c=mix(c,snow,k);o=vec4(lamps(weather(grade(c),w,d),w),q.y);}`],
    /* tents, bags, ropes */
    tent: [`in vec3 p,n,c;in vec2 k;uniform mat4 M;out vec3 w,m,a;out vec2 q;void main(){w=p;m=n;a=c;q=k;gl_Position=M*vec4(p,1.);gl_Position.z-=12.*9.3/max(gl_Position.w,8.);}`,
      `in vec3 w,m,a;in vec2 q;uniform sampler2D uGrain;uniform vec3 uEye;uniform vec4 uLamp[4];uniform float uTime,uVis,uLit;uniform vec3 uHeart;${GRADE}${NOISE}${LIGHT}${FOG}out vec4 o;
       void main(){vec3 n=normalize(m),V=normalize(uEye-w);float d=distance(w,uEye),kind=q.x;bool cloth=abs(kind-1.)<.3,metal=abs(kind-2.)<.3,lamp=kind>4.7;if(dot(n,V)<0.)n=-n;
       vec3 al=pow(a,vec3(2.2));al=mix(vec3(dot(al,vec3(.3,.55,.15))),al,.90);vec3 g=texture(uGrain,vec2(dot(w,vec3(.6,.3,.7)),dot(w,vec3(-.4,.8,.45)))/17.).rgb-.5;if(cloth)n=normalize(n+vec3(g.b,g.r*.5,g.b*.6)*.34);
       vec3 g3=texture(uGrain,vec2(dot(w,vec3(.8,.2,.1)),dot(w,vec3(-.1,.8,.6)))/61.).rgb-.5;if(cloth||abs(kind)<.3){al*=1.+g3.b*.35+g.r*.16;float cap=smoothstep(.66,.97,normalize(m).z*sign(dot(normalize(m),V))+g3.b*.55+g.b*.22);al=mix(al,vec3(.80,.83,.90),cap*.72);}
       vec3 s=shadowed(w+m*1.2);float day=1.-uStorm*.92,sun=dot(n,SUN);vec3 S=vec3(3.5,1.86,1.12)*uVis*mix(1.,s.x,day);
       vec3 E=S*max(sun,0.)+(vec3(.15,.22,.46)*(.60+.40*n.z)*1.55+vec3(.34,.24,.30)*(.42-.30*n.z)+vec3(.30,.16,.17)*max(dot(n,vec3(-.8,.3,.1)),0.))*q.y*q.y*(1.-(1.-s.y)*.35);
       if(cloth)E+=S*max(-sun,0.)*.26;vec3 c=al*E;float f=pow(1.-max(dot(n,V),0.),4.);
       if(metal)c+=S*pow(max(dot(reflect(-SUN,n),V),0.),28.)*1.6+vec3(.15,.22,.46)*f;else if(cloth)c+=S*pow(max(dot(reflect(-SUN,n),V),0.),9.)*.10+vec3(.20,.24,.42)*f*.35;
       float night=mix(.045,1.,uStorm),h=exp(-dot(w-uHeart,w-uHeart)/5200.);vec3 warm=vec3(0.);if(cloth)warm=al*vec3(3.4,1.7,.62)*(.35+h)*uLit*night;if(lamp)warm=vec3(5.,2.7,1.)*mix(.12,1.,uLit)*mix(.20,1.,uStorm);if(kind>3.7&&kind<4.3)warm=vec3(1.5,.62,.18)*uLit*night;
       vec3 t=film(c*.98);t=weather(grade(t),w,d);t+=film(warm)*(1.-smoothstep(300.,5000.,d)*.4)*(1.-uStorm*.35*smoothstep(200.,900.,d));o=vec4(lamps(t,w),1.);}`],
    deep: [`in vec3 p;uniform vec4 uAt3;uniform vec3 uLR,uLU;void main(){vec3 d=p-uAt3.xyz;gl_Position=vec4(dot(d,uLR)/uAt3.w,dot(d,uLU)/uAt3.w,-dot(d,vec3(-0.886503,-0.188432,0.422618))/max(${DEEP}.,uAt3.w*2.2),1.);}`, `void main(){}`],
    deepCard: [`in vec2 p;uniform vec4 uAt3;uniform vec3 uLR,uLU,uAt;uniform vec2 uSize;out vec2 v;void main(){v=vec2(p.x*.5+.5,.5-p.y*.5);vec3 d=uAt+uLR*p.x*uSize.x*.5+vec3(0.,0.,1.)*(p.y*.5+.5)*uSize.y-uAt3.xyz;gl_Position=vec4(dot(d,uLR)/uAt3.w,dot(d,uLU)/uAt3.w,-dot(d,vec3(-0.886503,-0.188432,0.422618))/max(${DEEP}.,uAt3.w*2.2),1.);}`, `in vec2 v;uniform sampler2D T;void main(){if(texture(T,v).a<.5)discard;}`],
    /* generated stones, every copy drawn in one go. p,n,k: the stone. i0: where and how big, i1: which way round, i2: snow on it, sun on it, ice or rock (plus twice the PULL of the ground it lies on), its own number */
    rock: [`in vec3 p,n;in float k;in vec4 i0,i1,i2;uniform mat4 M;uniform vec3 uEye;uniform float uGrow;out vec3 w,m;out vec4 q;flat out vec4 t;vec3 turn(vec4 a,vec3 v){return v+2.*cross(a.xyz,cross(a.xyz,v)+a.w*v);}
       void main(){float d=distance(i0.xyz,uEye),s=i0.w*uGrow*smoothstep(i0.w*1.2+40.,i0.w*2.+85.,d);w=i0.xyz+turn(i1,p)*s;m=turn(i1,n);q=vec4(p,k);float pull=floor(i2.z*.5);t=vec4(i2.xy,i2.z-2.*pull,i2.w);gl_Position=M*vec4(w,1.);gl_Position.z-=12.*pull/max(gl_Position.w,8.);}`,
      `in vec3 w,m;in vec4 q;flat in vec4 t;uniform sampler2D T,uGrain;uniform vec3 uEye,uRight,uUp,uUv;uniform vec4 uLamp[4];uniform float uTime,uHasGrain;${GRADE}${NOISE}${LIGHT}${FOG}out vec4 o;
       void main(){vec3 V=normalize(uEye-w),n=normalize(m),f=normalize(cross(dFdx(w),dFdy(w)));if(dot(f,V)<0.)f=-f;if(dot(f,n)>.0)n=normalize(mix(n,f,.72));float d=distance(w,uEye),near=smoothstep(2600.,300.,d)*uHasGrain;
       vec2 g2=vec2(dot(w,uRight),dot(w,uUp));vec3 a=texture(uGrain,g2/19.+t.w).rgb-.5,b=texture(uGrain,g2/67.+t.w*3.).rgb-.5,c0=texture(uGrain,g2/6.1).rgb-.5;float crag=(a.r*1.15+b.g*1.25+c0.r*.7)*near,fluff=(a.b*.30+b.b*.35+c0.b*.12)*near;n=normalize(n+vec3(a.g,-a.r,a.b)*.34*near);
       vec3 al=mix(vec3(.060,.050,.048),vec3(.138,.106,.086),t.w*t.w)*max(.25,1.+crag*1.5);al=mix(al,al*vec3(.80,.90,1.10),step(.66,fract(t.w*7.3))*.8);if(t.z>.5)al=mix(vec3(.50,.62,.74),vec3(.78,.84,.90),clamp(n.z*.5+.5+fluff,0.,1.));
       vec3 s=shadowed(w+n*1.4);float day=1.-uStorm*.92,vis=t.y,hi=q.z+.44,ao=q.w*mix(.42,1.,smoothstep(.02,.55,hi));
       vec3 S=vec3(3.5,1.86,1.12)*vis*mix(1.,s.x,day),A=(mix(vec3(.205,.225,.43),vec3(.15,.22,.46),vis*.6)*(.62+.38*n.z)*1.5+vec3(.30,.20,.24)*(.40-.30*n.z)+vec3(.30,.16,.17)*max(dot(n,vec3(-.8,.3,.1)),0.))*ao*(1.-(1.-s.y)*.45);
       float sun=max(dot(n,SUN),0.);vec3 c=al*(S*sun+A*1.25);if(t.z>.5)c+=S*vec3(.10,.17,.22)*pow(max(dot(-SUN,V)*.5+.5,0.),2.)+vec3(.10,.16,.24)*pow(1.-max(dot(n,V),0.),3.);c=film(c);
       vec3 snow=film((S*sun*.86+A)*vec3(.88,.90,.95)*(1.+fluff*.4));float cap=smoothstep(.0,.14,normalize(m).z*.45+n.z*.55-mix(.92,.40,t.x)+fluff*1.1+crag*.16);c=mix(c,snow,cap);
       vec2 uv=vec2((g2.x+uUv.x)/(2.*uUv.x),(uUv.z-g2.y)/(uUv.z-uUv.y));c=mix(texture(T,uv).rgb*mix(.80,1.,smoothstep(-.05,.05,hi)),c,smoothstep(.02,.27,hi+(a.b+b.r)*.36));
       o=vec4(lamps(weather(grade(c),w,d),w),1.);}`],
    deepRock: [`in vec3 p;in vec4 i0,i1;uniform vec4 uAt3;uniform vec3 uLR,uLU;void main(){vec3 v=p+2.*cross(i1.xyz,cross(i1.xyz,p)+i1.w*p),d=i0.xyz+v*i0.w-uAt3.xyz;gl_Position=vec4(dot(d,uLR)/uAt3.w,dot(d,uLU)/uAt3.w,-dot(d,vec3(-0.886503,-0.188432,0.422618))/max(${DEEP}.,uAt3.w*2.2),1.);}`, `void main(){}`],
    sky: [`in vec2 p;out vec2 q;void main(){q=p;gl_Position=vec4(p,.99999,1.);}`,
      `in vec2 q;uniform sampler2D T;uniform vec3 uR,uU,uF,uFwd,uRight;uniform vec4 uK;uniform float uTime;${GRADE}${NOISE}out vec4 o;
       void main(){vec3 d=normalize(uF+(q.x*uK.x+uK.z)*uR+(q.y*uK.y+uK.w)*uU);float a=atan(dot(d,uRight),dot(d,uFwd))/.0174533,e=asin(clamp(d.z,-1.,1.))/.0174533;
       vec3 c=grade(texture(T,vec2(clamp((a+68.)/136.,.001,.999),clamp((52.-e)/68.,.001,.999))).rgb);
       if(uStorm>.01){float m=fbm(vec2(a*.045+uTime*.05,e*.09-uTime*.01))*.65+fbm(vec2(a*.13+uTime*.11,e*.22))*.35;c=mix(c,mix(vec3(.11,.11,.16),vec3(.48,.46,.54),m*m*1.7),uStorm*.95);}
       o=vec4(c,1.);}`],
    line: [`in vec3 p,n;in vec2 k;uniform mat4 M;uniform vec2 uRes;uniform float uW;out float s;out float side;void main(){vec4 a=M*vec4(p,1.),b=M*vec4(n,1.);vec2 d=normalize((b.xy/b.w-a.xy/a.w)*uRes+1e-6);a.xy+=vec2(-d.y,d.x)*k.x*uW/uRes*a.w;a.z-=12.*(14.+.004*a.w)/max(a.w,8.);s=k.y;side=k.x;gl_Position=a;}`,
      `in float s;in float side;uniform float uDone,uDash,uTime;out vec4 o;void main(){float edge=smoothstep(1.,.45,abs(side));if(s<=uDone)o=vec4(1.,.82,.45,.96*edge);else{float d=step(fract(s*uDash),.45);o=vec4(1.,.97,.93,.72*d*edge);}if(o.a<.02)discard;}`],
    card: [`in vec2 p;uniform mat4 M;uniform vec3 uAt,uR,uU;uniform vec2 uSize;uniform float uPull;uniform vec4 uCrop;out vec2 v;void main(){vec3 w=uAt+uR*p.x*uSize.x*.5+uU*(p.y*.5+.5)*uSize.y;v=vec2(mix(uCrop.x,uCrop.z,p.x*.5+.5),mix(uCrop.w,uCrop.y,p.y*.5+.5));gl_Position=M*vec4(w,1.);gl_Position.z-=min(uPull*gl_Position.w,1800./max(gl_Position.w,8.));}`,
      `in vec2 v;uniform sampler2D T;uniform float uAlpha,uGlow;${GRADE}out vec4 o;void main(){vec4 t=texture(T,v);vec3 c=t.rgb/max(t.a,.004);float warm=smoothstep(.12,.5,c.r-c.b);vec3 g=mix(grade(c),c*1.05,uGlow*warm);o=vec4(g*t.a,t.a)*uAlpha;}`],
    glow: [`in vec2 p;uniform mat4 M;uniform vec3 uAt,uR,uU;uniform float uSize;out vec2 v;void main(){v=p;gl_Position=M*vec4(uAt+(uR*p.x+uU*p.y)*uSize,1.);gl_Position.z-=min(.004*gl_Position.w,1800./max(gl_Position.w,8.));}`, `in vec2 v;uniform float uAlpha;out vec4 o;void main(){float r=length(v);float a=exp(-r*r*5.)*uAlpha*step(r,1.);o=vec4(vec3(1.,.62,.24)*a,0.);}`],
    snow: [`in vec4 p;uniform mat4 M;uniform vec3 uEye;uniform float uTime,uStorm,uPx;out float a;void main(){vec3 b=vec3(260.,260.,200.);vec3 wind=mix(vec3(6.,-4.,-5.),vec3(105.,-70.,-30.),uStorm);vec3 w=mod(p.xyz*b+wind*uTime*(.7+p.w*.6)-uEye,b)-b*.5+uEye;gl_Position=M*vec4(w,1.);float d=distance(w,uEye);gl_PointSize=clamp(uPx*(26.+44.*p.w)*(1.+uStorm*2.4)/d,1.2,uPx*(5.+uStorm*7.));a=smoothstep(130.,60.,d)*smoothstep(3.,14.,d)*mix(.40,.85,uStorm);}`,
      `in float a;out vec4 o;void main(){float r=length(gl_PointCoord-.5)*2.;o=vec4(vec3(1.),1.)*a*smoothstep(1.,.2,r);}`],
  };

  /* The low-poly look: flat colours on flat triangles, no photo and no grain. Everything not named here is drawn as in the realistic one. */
  const AIR = `vec3 weather(vec3 c,vec3 w,float d){c=mix(c,vec3(.80,.66,.74),smoothstep(3500.,17000.,d)*.42*(1.-uStorm));return mix(c,vec3(.355,.35,.42),(1.-exp(-(d*.00085+.62)*uStorm))*.93);}` + FOG.slice(FOG.indexOf('vec3 lamps'));
  const GRAINY = `o.rgb+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/170.;`; /* breaks up the bands in a smooth dark sky */
  const FACET = `vec3 V=normalize(uEye-w),n=normalize(cross(dFdx(w),dFdy(w)));if(dot(n,V)<0.)n=-n;float d=distance(w,uEye),sun=max(dot(n,SUN),0.),day=1.-uStorm*.92;vec3 s=shadowed(w+n*1.4);`;
  const LOW_SH = {
    land: [`in vec3 p,c,n;in float edge;uniform mat4 M;out vec3 w;out float e;flat out vec3 a,m;void main(){w=p;a=c;m=n;e=edge;gl_Position=M*vec4(p,1.);}`,
      `in vec3 w;in float e;flat in vec3 a,m;uniform vec3 uEye;uniform vec4 uLamp[4];${GRADE}${LIGHT}${AIR}out vec4 o;
       void main(){float d=distance(w,uEye);vec3 s=shadowed(w+m*1.4),c=a;c*=mix(vec3(1.),vec3(.60,.62,.86),(1.-s.x)*s.z*smoothstep(-.05,.15,dot(m,SUN))*(1.-uStorm*.92));o=vec4(lamps(weather(grade(c),w,d),w),e);${GRAINY}}`],
    tent: [SH.tent[0].replace('9.3', '.5'),
      `in vec3 w,m,a;in vec2 q;uniform vec3 uEye,uHeart;uniform vec4 uLamp[4];uniform float uVis,uLit;${GRADE}${LIGHT}${AIR}out vec4 o;
       void main(){${FACET}float kind=q.x;bool cloth=abs(kind-1.)<.3,lamp=kind>4.7;vec3 al=mix(vec3(dot(a,vec3(.3,.55,.15))),a,1.12);float lit=sun*uVis*mix(1.,s.x,day);if(cloth)lit=max(lit,max(-dot(n,SUN),0.)*uVis*.3);
       vec3 c=al*(vec3(.46,.44,.62)*(.78+.22*n.z)+vec3(.86,.62,.46)*lit)*mix(.80,1.,q.y);float night=mix(.045,1.,uStorm),h=exp(-dot(w-uHeart,w-uHeart)/5200.);vec3 warm=vec3(0.);if(cloth)warm=al*vec3(.95,.55,.22)*(.35+h)*uLit*night;if(lamp)warm=vec3(1.,.74,.36)*mix(.30,1.,max(uLit,uStorm));
       o=vec4(lamps(weather(grade(c),w,d)+warm,w),1.);}`],
    rock: [SH.rock[0],
      `in vec3 w,m;in vec4 q;flat in vec4 t;uniform vec3 uEye;uniform vec4 uLamp[4];${GRADE}${LIGHT}${AIR}out vec4 o;
       void main(){${FACET}float lit=sun*t.y*mix(1.,s.x,day);vec3 al=mix(vec3(.40,.30,.32),vec3(.62,.46,.42),t.w);if(t.z>.5)al=vec3(.66,.80,.92);al=mix(al,vec3(.96,.93,.97),step(mix(.93,.62,t.x),n.z));o=vec4(lamps(weather(grade(al*(vec3(.50,.47,.64)*(.8+.2*n.z)+vec3(.72,.52,.40)*lit)),w,d),w),1.);}`],
    sky: [SH.sky[0], `in vec2 q;uniform sampler2D T;uniform vec3 uR,uU,uF,uFwd,uRight;uniform vec4 uK;${GRADE}out vec4 o;
       void main(){vec3 d=normalize(uF+(q.x*uK.x+uK.z)*uR+(q.y*uK.y+uK.w)*uU);float a=atan(dot(d,uRight),dot(d,uFwd))/.0174533,e=asin(clamp(d.z,-1.,1.))/.0174533;
       vec3 c=grade(texture(T,vec2(clamp((a+68.)/136.,.004,.996),clamp((52.-e)/68.,.008,.992))).rgb);o=vec4(mix(c,vec3(.30,.29,.37),uStorm*.95),1.);${GRAINY}}`],
  };

  const unpack = (b64, n) => { const s = atob(b64), f = new Float32Array(n); for (let i = 0; i < n; i++) f[i] = 4500 + ((s.charCodeAt(i) << 8) + s.charCodeAt(i + n)) * .1; return f; };
  const picture = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });

  function create(canvas, { small = false, low: flat = false, onFrame = () => {}, onLost = () => {} } = {}) {
    const D = window.MOUNTAIN, gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
    if (!gl || gl.getParameter(gl.MAX_TEXTURE_SIZE) < 2048) return null;
    const right = [...D.right, 0], fwd = [...D.fwd, 0], upv = [Math.sin(D.el) * fwd[0], Math.sin(D.el) * fwd[1], Math.cos(D.el)];
    const prog = {}, T = {}; let legs = [];
    for (const [name, src] of Object.entries(flat ? { ...SH, ...LOW_SH, shelf: null } : SH)) {
      if (!src) continue;
      const p = gl.createProgram();
      src.forEach((code, i) => { const s = gl.createShader(i ? gl.FRAGMENT_SHADER : gl.VERTEX_SHADER); gl.shaderSource(s, `#version 300 es\nprecision highp float;precision highp sampler2DArrayShadow;\n#define TAPS ${small ? 4 : 8}\n${code}`); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(name + (i ? ' f ' : ' v ') + gl.getShaderInfoLog(s)); gl.attachShader(p, s); });
      gl.linkProgram(p); const u = {}, a = {};
      for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; u[n.replace('[0]', '')] = gl.getUniformLocation(p, n); }
      for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_ATTRIBUTES); i++) { const n = gl.getActiveAttrib(p, i).name; a[n] = gl.getAttribLocation(p, n); }
      prog[name] = { p, u, a };
    }
    const buffers = (pr, parts, index) => {
      const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
      for (const [name, data, size] of parts) { const l = pr.a[name]; if (l === undefined) continue; gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, size, gl.FLOAT, false, 0, 0); }
      if (index) { gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW); }
      gl.bindVertexArray(null); return vao;
    };
    const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
    const texture = (img, alpha) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !!alpha); gl.texImage2D(gl.TEXTURE_2D, 0, alpha ? gl.RGBA : gl.RGB, alpha ? gl.RGBA : gl.RGB, gl.UNSIGNED_BYTE, img); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4); return t; };

    /* the route, measured in camps: 3.5 is halfway between Camp 3 and Camp 4 */
    const R = D.route, along = [0]; for (let i = 1; i < R.length; i++) along.push(along[i - 1] + V.len(V.sub(R[i], R[i - 1])));
    const nearest = c => { let b = 0, m = 1e9; R.forEach((p, i) => { const d = V.len(V.sub(p, c)); if (d < m) { m = d; b = i; } }); return along[b]; };
    const marks = D.camps.map(nearest); marks[0] = 0; marks[marks.length - 1] = along.at(-1);
    const metres = k => { const i = Math.max(0, Math.min(marks.length - 2, Math.floor(k))); return marks[i] + (marks[i + 1] - marks[i]) * (k - i); };
    const walk = k => { const m = metres(k); let i = 0; while (i < along.length - 2 && along[i + 1] < m) i++; return V.mix(R[i], R[i + 1], (m - along[i]) / (along[i + 1] - along[i] || 1)); };

    /* Camps need somewhere flat enough to stand. Fit a plane to the slope at each one, then dig a ledge into it that leans about half as much.
       a runs along the ledge, b uphill, both in metres from the middle. */
    const step = (x, a, b) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    const bilinear = H => (x, y) => { const l = x * right[0] + y * right[1], t = x * fwd[0] + y * fwd[1], i = (l + D.lx) / (2 * D.lx) * (D.nl - 1), j = (t - D.t0) / (D.t1 - D.t0) * (D.nt - 1), a = Math.max(0, Math.min(D.nl - 2, i | 0)), b = Math.max(0, Math.min(D.nt - 2, j | 0)), u = i - a, v = j - b, k = b * D.nl + a; return (H[k] * (1 - u) + H[k + 1] * u) * (1 - v) + (H[k + D.nl] * (1 - u) + H[k + D.nl + 1] * u) * v; };
    const wild = bilinear(unpack(D.heights, D.nl * D.nt)), SIZE = 20, HA = 74, HB = 42;
    const pads = D.camps.slice(1, -1).map((_, i) => i + 1).map(n => {
      const p = walk(n); let sx = 0, sy = 0, sxx = 0, syy = 0, sz = 0, N = 0; for (let i = -6; i <= 6; i++) for (let j = -6; j <= 6; j++) { const x = i * 18, y = j * 18, z = wild(p[0] + x, p[1] + y); sx += x * z; sy += y * z; sxx += x * x; syy += y * y; sz += z; N++; }
      const gx = sx / sxx, gy = sy / syy, G = Math.hypot(gx, gy), up = [gx / G, gy / G], X = [up[1], -up[0]], lean = Math.min(G, Math.tan(Math.max(Math.min(Math.atan(G), .20), Math.min(.40, Math.atan(G) * .55)))), z0 = sz / N * .5 + wild(p[0], p[1]) * .5;
      const Y = V.unit([up[0], up[1], lean]), E = [X[0], X[1], 0], Z = V.cross(E, Y), c = [p[0], p[1], z0]; let sunny = 1; for (let q = 60; q < 7000; q += 40) sunny = Math.min(sunny, step((c[2] + 18 + LOW[2] * q - wild(c[0] + LOW[0] * q, c[1] + LOW[1] * q)) / q, -.01, .035)); sunny = .34 + .66 * sunny;
      /* turn the tents a little towards where the camera comes in from */
      const face = Math.atan2(-up[0], -up[1]) / rad, off = (face - 302 + 540) % 360 - 180, look = 302 + off * .45, turn = Math.max(-18, Math.min(18, off * .40)) * rad, cs = Math.cos(turn), sn = Math.sin(turn);
      return { n, c, G, lean, up, X, E: V.add(V.mul(E, cs), V.mul(Y, sn)), Y: V.add(V.mul(E, -sn), V.mul(Y, cs)), Z, turn, look, sunny, sink: (G - lean) * HB * 1.5 + 9, slope: V.unit([-gx, -gy, 1]) };
    });
    const local = (o, x, y) => { const dx = x - o.c[0], dy = y - o.c[1]; return [dx * o.X[0] + dy * o.X[1], dx * o.up[0] + dy * o.up[1]]; };
    const cut = (a, b) => { const r = Math.pow(Math.pow(Math.abs(a) / HA, 3) + Math.pow(Math.abs(b) / HB, 3), 1 / 3) + .05 * Math.sin(a / 41 + 1.3) * Math.cos(b / 33); return 1 - step(r, .96, 1.78); };
    const fades = (a, b) => (1 - step(Math.abs(a), 122, 148)) * (1 - step(Math.abs(b), 78, 100));
    const rag = (a, b) => (soft(a / 23 + 5, b / 23 + 9) - .5) * 26 + (soft(a / 9, b / 9 + 31) - .5) * 9;
    const shelfZ = (o, a, b) => { const k = cut(a, b); return o.c[2] + (o.G * (1 - k) + o.lean * k) * b; };
    /* the big ground meshes are smoothed to that plane around each camp and tucked just under its ledge */
    const settle = (x, y, h) => { for (const o of pads) { if (Math.abs(x - o.c[0]) + Math.abs(y - o.c[1]) > 420) continue; const [a, b] = local(o, x, y), A = Math.abs(a), B = Math.abs(b), k = (1 - step(A, 165, 250)) * (1 - step(B, 122, 205)); if (k > 0) h += (o.c[2] + o.G * b - h) * k - o.sink * (1 - step(A, 118, 138)) * (1 - step(B, 74, 92)); } return h; };

    const fade = (x, a, b) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    /* one sheet of ground: heights on a grid across (l) and into (t) the picture; uv is where each point falls in the baked photo */
    function ground(g, uvOf, edgeOf) {
      const n = g.nl * g.nt, H = unpack(g.heights, n), P = new Float32Array(n * 3), U = new Float32Array(n * 2), E = new Float32Array(n), I = new Uint32Array((g.nl - 1) * (g.nt - 1) * 6);
      const l0 = g.lx ? -g.lx : g.l0 - g.half, l1 = g.lx || g.l0 + g.half;
      for (let j = 0, k = 0; j < g.nt; j++) for (let i = 0; i < g.nl; i++, k++) {
        const l = l0 + (l1 - l0) * i / (g.nl - 1), t = g.t0 + (g.t1 - g.t0) * j / (g.nt - 1), p = [l * right[0] + t * fwd[0], l * right[1] + t * fwd[1], H[k]]; p[2] = H[k] = settle(p[0], p[1], H[k]);
        P.set(p, k * 3); const [u, v] = uvOf(l, V.dot(p, upv)); U[k * 2] = u; U[k * 2 + 1] = v; E[k] = edgeOf(i / (g.nl - 1), j / (g.nt - 1), u, v);
      }
      for (let j = 0, q = 0; j < g.nt - 1; j++) for (let i = 0; i < g.nl - 1; i++) { const a = j * g.nl + i; I[q++] = a; I[q++] = a + 1; I[q++] = a + g.nl; I[q++] = a + 1; I[q++] = a + g.nl + 1; I[q++] = a + g.nl; }
      const spot = gl.createBuffer(), vao = buffers(prog.land, [['uv', U, 2], ['edge', E, 1]], I); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, spot); gl.bufferData(gl.ARRAY_BUFFER, P, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(prog.land.a.p); gl.vertexAttribPointer(prog.land.a.p, 3, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null);
      return { vao, n: I.length, H, l0, l1, g, P, spot };
    }
    /* the low-poly mountain: every triangle has its own corners, one colour and one direction. Its ledges are part of it, so nothing has to lie on top of it */
    function facets(g) {
      const raw = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)), q = new Uint16Array(raw(g.p).buffer), t = new Uint16Array(raw(g.t).buffer), c = raw(g.c), n = g.f * 3, P = new Float32Array(n * 3), C = new Float32Array(n * 3), N = new Float32Array(n * 3), E = new Float32Array(n), W3 = [];
      for (let i = 0; i < g.n; i++) { const l = q[i * 3] / 65535 * 2 * D.lx - D.lx, u = D.t0 + q[i * 3 + 1] / 65535 * (D.t1 - D.t0); W3.push([l * right[0] + u * fwd[0], l * right[1] + u * fwd[1], 4500 + q[i * 3 + 2] / 10, fade(D.lx - Math.abs(l), 0, 1500) * fade(D.t1 - u, 0, 300)]); }
      const cells = Array.from({ length: D.nl * D.nt }, () => []), spot = (x, y) => [((x * right[0] + y * right[1]) + D.lx) / (2 * D.lx) * (D.nl - 1), ((x * fwd[0] + y * fwd[1]) - D.t0) / (D.t1 - D.t0) * (D.nt - 1)];
      for (let f = 0; f < g.f; f++) {
        const k = [0, 1, 2].map(e => W3[t[f * 3 + e]]), m = V.unit(V.cross(V.sub(k[1], k[0]), V.sub(k[2], k[0]))), s = k.map(p => spot(p[0], p[1]));
        k.forEach((p, e) => { const i = f * 3 + e; P.set(p.slice(0, 3), i * 3); N.set(m, i * 3); C.set([c[f * 4] / 255, c[f * 4 + 1] / 255, c[f * 4 + 2] / 255], i * 3); E[i] = p[3]; });
        const lo = e => Math.max(0, Math.floor(Math.min(...s.map(p => p[e])))), hi = (e, x) => Math.min(x - 1, Math.floor(Math.max(...s.map(p => p[e])))); for (let j = lo(1); j <= hi(1, D.nt); j++) for (let i = lo(0); i <= hi(0, D.nl); i++) cells[j * D.nl + i].push(f);
      }
      /* which triangle is under a point */
      const under = (x, y) => { const [i, j] = spot(x, y), list = cells[Math.max(0, Math.min(D.nt - 1, j | 0)) * D.nl + Math.max(0, Math.min(D.nl - 1, i | 0))]; let best = null, most = -1e9; for (const f of list) { const a = f * 9, bx = P[a + 3] - P[a], by = P[a + 4] - P[a + 1], cx = P[a + 6] - P[a], cy = P[a + 7] - P[a + 1], w = bx * cy - by * cx || 1e-9, u = ((x - P[a]) * cy - (y - P[a + 1]) * cx) / w, v = (bx * (y - P[a + 1]) - by * (x - P[a])) / w, in3 = Math.min(u, v, 1 - u - v); if (in3 > most) { most = in3; best = [f, P[a + 2] + u * (P[a + 5] - P[a + 2]) + v * (P[a + 8] - P[a + 2])]; } } return best || [0, 4500]; };
      return { vao: buffers(prog.land, [['p', P, 3], ['c', C, 3], ['n', N, 3], ['edge', E, 1]], Uint32Array.from({ length: n }, (_, i) => i)), n, height: (x, y) => under(x, y)[1], rock: (x, y) => c[under(x, y)[0] * 4 + 3] / 255 };
    }
    const main = flat ? facets(window.MOUNTAIN_LOW) : ground(D, (l, v) => [(l + D.lx) / (2 * D.lx), (D.v1 - v) / (D.v1 - D.v0)], (x, y) => fade(x, 0, .05) * fade(1 - x, 0, .05) * fade(1 - y, 0, .05));
    const low = flat ? main.height : bilinear(main.H), shelfAt = (x, y) => { if (flat) return null; for (const o of pads) { if (Math.abs(x - o.c[0]) + Math.abs(y - o.c[1]) > 300) continue; const [a, b] = local(o, x, y); if (Math.abs(a) < 138 && Math.abs(b) < 92) return shelfZ(o, a, b); } return null; };
    const heightAt = (x, y) => shelfAt(x, y) ?? low(x, y);
    /* the finer ground at a point, or null where there is none. `whole`: the coarse mountain has been lowered out of the way here (see tuck), so this is all there is to see */
    const over = (m, x, y, z) => { const g = m.g, l = x * right[0] + y * right[1], t = x * fwd[0] + y * fwd[1], i = (l - m.l0) / (m.l1 - m.l0) * (g.nl - 1), j = (t - g.t0) / (g.t1 - g.t0) * (g.nt - 1), f = .5 - (V.dot([x, y, z], upv) - g.v0) / (2 * g.half); if (i < g.nl * .1 || j < g.nt * .05 || i > g.nl * .9 || j > g.nt * .95) return null; return { i, j, whole: i >= g.nl * .13 && i <= g.nl * .87 && j >= g.nt * .08 && j <= g.nt * .92 && f >= .14 && f <= .86 }; };
    const legAt = (x, y) => { for (const m of legs) { const o = over(m, x, y, low(x, y)); if (!o) continue; const a = o.i | 0, b = o.j | 0, u = o.i - a, v = o.j - b, n = m.g.nl, k = b * n + a, H = m.H; return { h: (H[k] * (1 - u) + H[k + 1] * u) * (1 - v) + (H[k + n] * (1 - u) + H[k + n + 1] * u) * v, whole: o.whole }; } return null; };
    /* the ground as it is drawn right now, for standing on, and how near the camera that piece is drawn */
    const ledgeAt = (x, y) => { if (flat) return null; for (const o of pads) { if (Math.abs(x - o.c[0]) + Math.abs(y - o.c[1]) > 300) continue; const [a, b] = local(o, x, y); if (fades(a, b) >= RIM) return shelfZ(o, a, b); } return null; };
    const footing = (x, y) => { const p = ledgeAt(x, y); if (p !== null) return p; const h = low(x, y), q = legAt(x, y); return !q ? h : q.whole ? q.h : Math.max(h, q.h); };
    const pullAt = (x, y) => { if (ledgeAt(x, y) !== null) return PULL.ledge; const q = legAt(x, y); return q && (q.whole || q.h >= low(x, y)) ? PULL.leg : PULL.main; };
    /* where the finer ground covers the coarse mountain, lower the coarse one out of its way, so neither has to be pulled in front of the other */
    function tuck(m) {
      const g = m.g, P = main.P, Q = new Float32Array(P); for (let k = 0; k < Q.length; k += 3) { const o = over(m, P[k], P[k + 1], P[k + 2]); if (!o || !o.whole) continue; const i = Math.round(o.i), j = Math.round(o.j); let h = 1e9; for (let b = -3; b <= 3; b += 3) for (let a = -3; a <= 3; a += 3) h = Math.min(h, m.H[Math.max(0, Math.min(g.nt - 1, j + b)) * g.nl + Math.max(0, Math.min(g.nl - 1, i + a))]); Q[k + 2] = Math.min(P[k + 2], h - 6); }
      gl.bindBuffer(gl.ARRAY_BUFFER, main.spot); gl.bufferSubData(gl.ARRAY_BUFFER, 0, Q);
    }
    const quad = {}; for (const k of ['sky', 'card', 'glow', 'deepCard']) quad[k] = buffers(prog[k], [['p', new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), 2]]);
    const FLAKES = flat ? 500 : small ? 900 : 2200, flakes = buffers(prog.snow, [['p', Float32Array.from({ length: FLAKES * 4 }, Math.random), 4]]);

    const at = k => { const p = walk(k), q = shelfAt(p[0], p[1]); return [p[0], p[1], flat ? low(p[0], p[1]) : q ?? Math.max(p[2], low(p[0], p[1]))]; };
    const L = { p: [], n: [], k: [], i: [] };
    { const pts = []; for (let i = 0; i < R.length - 1; i++) for (let q = 0; q < 3; q++) pts.push([V.mix(R[i], R[i + 1], q / 3), along[i] + (along[i + 1] - along[i]) * q / 3]); pts.push([R.at(-1), along.at(-1)]);
      const lift = p => { if (flat) return [p[0], p[1], low(p[0], p[1]) + 5]; const q = shelfAt(p[0], p[1]); return q === null ? [p[0] - fwd[0] * 7, p[1] - fwd[1] * 7, Math.max(p[2], low(p[0], p[1])) + 5] : [p[0], p[1], q + 5]; }, inside = p => pads.some(o => { const [a, b] = local(o, p[0], p[1]); return Math.abs(a) < 70 && Math.abs(b) < 52; });
      pts.forEach(([p, m], i) => { const a = lift(p), nx = i < pts.length - 1 ? lift(pts[i + 1][0]) : V.add(a, V.sub(a, lift(pts[i - 1][0]))); for (const s of [-1, 1]) { L.p.push(...a); L.n.push(...nx); L.k.push(s, m); } if (i && !inside(p) && !inside(pts[i - 1][0])) { const b = i * 2; L.i.push(b - 2, b - 1, b, b - 1, b + 1, b); } }); }
    const line = { vao: buffers(prog.line, [['p', new Float32Array(L.p), 3], ['n', new Float32Array(L.n), 3], ['k', new Float32Array(L.k), 2]], new Uint32Array(L.i)), n: L.i.length };

    /* ---------- camps ---------- */
    const camps = []; let dirty = true;
    const uvMain = p => [((p[0] * right[0] + p[1] * right[1]) + D.lx) / (2 * D.lx), (D.v1 - V.dot(p, upv)) / (D.v1 - D.v0)];
    const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); }, soft = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = step(x - i, 0, 1), v = step(y - j, 0, 1); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v; };
    function camp(n, g) {
      if (camps[n]) return; const o = pads[n - 1], raw = Uint8Array.from(atob(g.data), c => c.charCodeAt(0)), v = g.v, dv = new DataView(raw.buffer);
      /* the ledge: snow heaped against every tent, trodden flat between them */
      const NX = flat ? 2 : 96, NY = flat ? 2 : 68, P = new Float32Array(NX * NY * 3), U = new Float32Array(NX * NY * 2), K = new Float32Array(NX * NY * 2), I = [], A = 150, B = 102;
      const relief = (a, b) => { const cs = Math.cos(o.turn), sn = Math.sin(o.turn), x = (a * cs + b * sn) / SIZE, y = (-a * sn + b * cs) / SIZE, flat = cut(a * 1.12, b * 1.12); let h = ((soft(a / 7 + n * 9, b / 7) - .5) * 1.5 + (soft(a / 19, b / 19 + n * 5) - .5) * 2.6) * (1 - .72 * flat) + .55 * flat; for (const [tx, ty, rx, ry, turn] of g.feet) { const c = Math.cos(turn), s = Math.sin(turn), dx = x - tx, dy = y - ty, e = Math.hypot((dx * c + dy * s) / rx, (-dx * s + dy * c) / ry); if (e < 1) h *= .15 + .85 * step(e, .6, 1); h += 3.0 * Math.exp(-Math.pow((e - 1.03) / .13, 2)) * (.55 + .9 * soft(x * 5, y * 5)) * (dy < 0 && Math.abs(dx) < rx * .34 ? .15 : 1); } return h * cut(a, b) - 1.6 * Math.exp(-Math.pow((a + 8 + 6 * Math.sin(b / 16)) / 7, 2)) * step(-b, 24, 34) * (1 - step(-b, 60, 88)); };
      for (let j = 0, k = 0; j < NY; j++) for (let i = 0; i < NX; i++, k++) { const a = (i / (NX - 1) * 2 - 1) * A, b = (j / (NY - 1) * 2 - 1) * B, x = o.c[0] + o.X[0] * a + o.up[0] * b, y = o.c[1] + o.X[1] * a + o.up[1] * b, q = [x, y, shelfZ(o, a, b) + relief(a, b)]; P.set(q, k * 3); U.set(uvMain(q), k * 2); const wa = a + rag(a, b), wb = b + rag(b + 70, a); K[k * 2] = .22 * cut(wa * .7, wb * .7) + .82 * cut(wa * .93, wb * .86); K[k * 2 + 1] = fades(a, b); if (i < NX - 1 && j < NY - 1) I.push(k, k + 1, k + NX, k + 1, k + NX + 1, k + NX); }
      const N = new Float32Array(P.length), sub = (i, j) => [P[i * 3] - P[j * 3], P[i * 3 + 1] - P[j * 3 + 1], P[i * 3 + 2] - P[j * 3 + 2]]; for (let j = 0, k = 0; j < NY; j++) for (let i = 0; i < NX; i++, k++) N.set(V.unit(V.cross(sub(k + (i < NX - 1), k - (i > 0)), sub(k + (j < NY - 1 ? NX : 0), k - (j ? NX : 0)))), k * 3);
      /* the tents: placed once, square to the ledge, and never moved */
      const p = new Float32Array(v * 3), nn = new Float32Array(v * 3), c = new Float32Array(v * 3), k = new Float32Array(v * 2), q = g.q / 32767 * SIZE;
      for (let i = 0; i < v; i++) {
        const l = [0, 1, 2].map(e => dv.getInt16((i * 3 + e) * 2, true) * q), m = [0, 1, 2].map(e => dv.getInt8(v * 6 + i * 3 + e) / 127), to = r => [0, 1, 2].map(e => o.E[e] * r[0] + o.Y[e] * r[1] + o.Z[e] * r[2]), w = V.add(o.c, to(l)), [a, b] = local(o, w[0], w[1]);
        if (l[2] < 4) w[2] += (shelfZ(o, a, b) - (o.c[2] + o.lean * b)) * (1 - step(l[2], 1, 4)); p.set(w, i * 3); nn.set(to(m), i * 3); for (let e = 0; e < 3; e++) c[i * 3 + e] = raw[v * 9 + i * 3 + e] / 255; k[i * 2] = raw[v * 12 + i]; k[i * 2 + 1] = raw[v * 13 + i] / 255;
      }
      const T3 = new Uint32Array(g.f * 3); for (let i = 0; i < T3.length; i++) T3[i] = dv.getUint16(v * 14 + i * 2, true); const h = g.feet[0];
      /* from far off, a camp a few pixels tall: the same points, joined up far more loosely */
      const cell = new Map(), rep = new Uint32Array(v), few = [], wide = [], S3 = 3; for (let i = 0; i < v; i++) { const id = [0, 1, 2].map(e => Math.round((p[i * 3 + e] - o.c[e]) / 4.5)).join() + (k[i * 2] === 1 ? 'c' : ''); if (!cell.has(id)) cell.set(id, i); rep[i] = cell.get(id); }
      for (let i = 0; i < T3.length; i += 3) { const a = rep[T3[i]], b = rep[T3[i + 1]], d = rep[T3[i + 2]]; if (a !== b && b !== d && a !== d) few.push(a, b, d); }
      const gi = [], gj = []; for (let i = 0; i < NX - 1; i += S3) gi.push(i); gi.push(NX - 1); for (let j = 0; j < NY - 1; j += S3) gj.push(j); gj.push(NY - 1);
      for (let j = 0; j < gj.length - 1; j++) for (let i = 0; i < gi.length - 1; i++) { const a = gj[j] * NX + gi[i], b = gj[j] * NX + gi[i + 1], d = gj[j + 1] * NX + gi[i], e = gj[j + 1] * NX + gi[i + 1]; wide.push(a, b, d, b, e, d); }
      const both = (A, B) => { const r = new Uint32Array(A.length + B.length); r.set(A); r.set(B, A.length); return r; };
      camps[n] = { o, n, heart: V.add(o.c, V.add(V.mul(o.E, h[0] * SIZE), V.add(V.mul(o.Y, h[1] * SIZE), V.mul(o.Z, 9)))), mid: V.add(o.c, V.mul(o.Z, 8)), shelf: flat ? null : buffers(prog.shelf, [['p', P, 3], ['n', N, 3], ['uv', U, 2], ['k', K, 2]], both(I, wide)), ns: I.length, fs: wide.length, tent: buffers(prog.tent, [['p', p, 3], ['n', nn, 3], ['c', c, 3], ['k', k, 2]], both(T3, few)), ft: few.length, deep: buffers(prog.deep, [['p', p, 3]], T3), nt: T3.length, lit: 0 };
      dirty = true; queue();
    }
    /* ---------- rocks: about a dozen generated stones and thousands of places to put them ---------- */
    let stones = null, grow = 1, thin = 1; const LODS = flat ? 1 : small ? 3 : 4;
    /* how rocky the photo is at a point, from a small copy of it */
    let photo = null; const look = img => { try { const c = document.createElement('canvas'), w = c.width = 768, h = c.height = Math.round(768 * img.naturalHeight / img.naturalWidth), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, w, h); photo = { w, h, d: g.getImageData(0, 0, w, h).data }; } catch { photo = null; } };
    const rockAt = (x, y) => { const [u, v] = uvMain([x, y, wild(x, y)]), i = Math.round(u * photo.w), j = Math.round(v * photo.h); if (i < 2 || j < 2 || i > photo.w - 3 || j > photo.h - 3) return 0; let sum = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const q = ((j + b) * photo.w + i + a) * 4, R0 = photo.d[q] / 255, G0 = photo.d[q + 1] / 255, B0 = photo.d[q + 2] / 255, l = .3 * R0 + .55 * G0 + .15 * B0; sum += (1 - step(l, .28, .48)) * Math.max(step(R0 - B0, -.09, .03), 1 - step(l, .12, .26)); } return sum / 9; };
    const sunAt = (x, y, z) => { let v = 1; for (let q = 70; q < 5200 && v > 0; q *= 1.16) v = Math.min(v, step((z + LOW[2] * q - wild(x + LOW[0] * q, y + LOW[1] * q)) / q, -.01, .035)); return .34 + .66 * v; };
    const breath = () => new Promise(ok => setTimeout(ok, 30));
    async function rocks() {
      const K = window.ClimbRocks; if (stones || !(photo || flat) || !K) return; const s = K.shapes(LODS); await breath(); if (!alive) return; const pts = R.filter((_, i) => i % 3 === 0 || i === R.length - 1), xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), far = 760;
      /* flat triangles meet in sharp ridges, and a stone on one would show its underside: sink it by how far the ground drops away on either side */
      const under = !flat ? footing : (x, y) => { const h = low(x, y); return Math.min(h, (low(x + 9, y) + low(x - 9, y)) / 2, (low(x, y + 9) + low(x, y - 9)) / 2); };
      const list = K.scatter({ ground: under, rock: flat ? main.rock : rockAt, sun: sunAt, route: pts, camps: pads, box: [Math.min(...xs) - far, Math.min(...ys) - far, Math.max(...xs) + far, Math.max(...ys) + far], ice: (x, y) => wild(x, y) < pads[2].c[2] + 60, gap: flat ? 58 : small ? 40 : 31, far, most: flat ? 1200 : small ? 3600 : 8000 }).filter(o => { if (flat) o[2] -= o[3] * .2; return !flat || K.shows(o.slice(0, 8), o[12], footing) > .16; }), n = list.length, all = new Float32Array(n * 12), kind = new Uint8Array(n); list.forEach((o, i) => { all.set(o.slice(0, 12), i * 12); all[i * 12 + 10] += pullAt(o[0], o[1]) * 2; kind[i] = o[12]; });
      const rise = Float32Array.from(list, o => o[2] - footing(o[0], o[1])); await breath(); if (!alive || stones) return;
      gl.bindVertexArray(null); const buf = (kind, data, use) => { const b = gl.createBuffer(); gl.bindBuffer(kind, b); gl.bufferData(kind, data, use || gl.STATIC_DRAW); return b; }, index = buf(gl.ELEMENT_ARRAY_BUFFER, s.I), geo = { p: [buf(gl.ARRAY_BUFFER, s.P), 3], n: [buf(gl.ARRAY_BUFFER, s.N), 3], k: [buf(gl.ARRAY_BUFFER, s.K), 1] };
      const set = name => { const a = prog[name].a, vao = gl.createVertexArray(), copies = gl.createBuffer(); gl.bindVertexArray(vao); for (const [k, [b, size]] of Object.entries(geo)) if (a[k] !== undefined) { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(a[k]); gl.vertexAttribPointer(a[k], size, gl.FLOAT, false, 0, 0); } for (const k of ['i0', 'i1', 'i2']) if (a[k] !== undefined) { gl.enableVertexAttribArray(a[k]); gl.vertexAttribDivisor(a[k], 1); } gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, index); gl.bindVertexArray(null); return { vao, copies, a, pick: new Float32Array(n * 12), runs: [] }; };
      stones = { all, kind, n, rise, gone: new Uint8Array(n), parts: s.parts, seen: set('rock'), dark: set('deepRock'), was: null }; grow = sway.on ? 0 : 1; dirty = true; queue();
    }
    /* a finer piece of ground has arrived: set every stone down on it again */
    const resettle = () => { if (!stones) return; const { all, rise, kind, gone, n } = stones, K = window.ClimbRocks; for (let i = 0; i < n; i++) { const o = i * 12, x = all[o], y = all[o + 1], pull = pullAt(x, y), was = Math.floor(all[o + 10] / 2); if (pull !== PULL.leg && pull === was) continue; all[o + 10] += (pull - was) * 2; all[o + 2] = Math.min(footing(x, y) + rise[i], K.settle(all.subarray(o, o + 8), kind[i], footing)); /* one that is nearly all under now would only leave a smudge */ gone[i] = K.shows(all.subarray(o, o + 8), kind[i], footing) < .14 ? 1 : 0; } stones.was = null; };
    /* sort the copies that are wanted by stone and by level of detail, and send them over in one buffer. level(i) says which detail, or -1 for none */
    const COUNT = new Uint32Array(11 * 5), FROM = new Uint32Array(11 * 5);
    function choose(set, level) {
      const { all, kind, gone, n, parts } = stones, L = new Int8Array(n); COUNT.fill(0); for (let i = 0; i < n; i++) if ((L[i] = gone[i] ? -1 : level(i)) >= 0) COUNT[kind[i] * 5 + L[i]]++;
      let at = 0; set.runs = []; for (let b = 0; b < COUNT.length; b++) if (COUNT[b]) { FROM[b] = at; const part = parts[b / 5 | 0][b % 5]; set.runs.push({ from: at, count: COUNT[b], tri: part }); at += COUNT[b]; }
      for (let i = 0; i < n; i++) if (L[i] >= 0) set.pick.set(all.subarray(i * 12, i * 12 + 12), FROM[kind[i] * 5 + L[i]]++ * 12);
      gl.bindBuffer(gl.ARRAY_BUFFER, set.copies); gl.bufferData(gl.ARRAY_BUFFER, set.pick.subarray(0, at * 12), gl.DYNAMIC_DRAW); set.total = at;
    }
    function heap(set) { gl.bindVertexArray(set.vao); gl.bindBuffer(gl.ARRAY_BUFFER, set.copies); for (const r of set.runs) { ['i0', 'i1', 'i2'].forEach((k, e) => { if (set.a[k] !== undefined) gl.vertexAttribPointer(set.a[k], 4, gl.FLOAT, false, 48, r.from * 48 + e * 16); }); gl.drawElementsInstanced(gl.TRIANGLES, r.tri.n, gl.UNSIGNED_INT, r.tri.from * 4, r.count); } gl.bindVertexArray(null); }
    /* what this camera can see, and how finely. Only worked out again when the camera has really moved */
    function sight() {
      const { eye, r, u, f, kx, ky, sx, sy } = basis, w = stones.was; if (w && w.thin === thin && w.H === Hh && Math.abs(w.ky - ky) < 1e-4 && Math.hypot(w.eye[0] - eye[0], w.eye[1] - eye[1], w.eye[2] - eye[2]) < 3 && V.dot(w.f, f) > .99998) return; stones.was = { eye, f, ky, H: Hh, thin };
      const { all } = stones, fine = flat ? [] : small ? [22, 90] : [18, 62, 190];
      choose(stones.seen, i => { const o = i * 12, s = all[o + 3], x = all[o] - eye[0], y = all[o + 1] - eye[1], z = all[o + 2] - eye[2], d = x * f[0] + y * f[1] + z * f[2]; if (d < -s) return -1; const m = s * 1.6 + Math.abs(d) * .03, a = x * r[0] + y * r[1] + z * r[2] + sx * kx * d, b = x * u[0] + y * u[1] + z * u[2] + sy * ky * d; if (Math.abs(a) > d * kx + m || Math.abs(b) > d * ky + m) return -1; const px = s / (Math.max(d, 1) * ky) * Hh * .5; if (px < 1.1 / thin) return -1; let l = 0; while (l < fine.length && px * thin > fine[l]) l++; return l; });
    }

    const LR = V.unit(V.cross(SUN, [0, 0, 1])), LU = V.cross(LR, SUN), RES = small ? 1024 : 2048, REACH = 150, WIDE = 620, spots = new Float32Array(16), sunny = new Float32Array(4); let shown = '';
    const map = gl.createTexture(), fbo = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, map); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, gl.DEPTH_COMPONENT24, RES, RES, 4);
    for (const [k, w] of [['MIN_FILTER', gl.LINEAR], ['MAG_FILTER', gl.LINEAR], ['WRAP_S', gl.CLAMP_TO_EDGE], ['WRAP_T', gl.CLAMP_TO_EDGE], ['COMPARE_MODE', gl.COMPARE_REF_TO_TEXTURE], ['COMPARE_FUNC', gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl['TEXTURE_' + k], w);
    /* Nothing in a camp moves, so its shadows are only drawn again when a different camp comes close or somebody takes a step. */
    function shadows() {
      const near = camps.filter(Boolean).map(c => [V.len(V.sub(c.mid, basis.eye)), c]).filter(c => c[0] < 5200).sort((a, b) => a[0] - b[0]).slice(0, 2).map(c => c[1]), people = S.cards.filter(c => T[c.tex]), hub = people.length ? people[0].at : near.length && V.len(V.sub(near[0].mid, basis.eye)) < 1200 ? near[0].mid : null, key = near.map(c => c.n).join() + (hub ? '+' : '') + '|' + people.map(c => c.tex + c.at.map(Math.round)).join();
      if (key === shown && !dirty) return; shown = key; dirty = false; spots.fill(0); sunny.fill(0);
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D_ARRAY, null); gl.activeTexture(gl.TEXTURE0); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.viewport(0, 0, RES, RES); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL);
      const layer = (i, at, reach, vis, paint) => { gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, map, 0, i); gl.drawBuffers([gl.NONE]); gl.clear(gl.DEPTH_BUFFER_BIT); spots.set([...at, reach], i * 4); sunny[i] = vis; paint([...at, reach]); }, begin = (n, spot) => { gl.useProgram(prog[n].p); const u = prog[n].u; gl.uniform4fv(u.uAt3, spot); gl.uniform3fv(u.uLR, LR); gl.uniform3fv(u.uLU, LU); return u; };
      const piles = (spot, l) => { if (!stones) return; const [x, y, z, R0] = spot, a = stones.all; choose(stones.dark, i => { const o = i * 12, d = [a[o] - x, a[o + 1] - y, a[o + 2] - z], s = a[o + 3] * 1.4; return Math.abs(V.dot(d, LR)) < R0 + s && Math.abs(V.dot(d, LU)) < R0 + s ? flat ? 0 : a[o + 3] > 14 ? l : Math.min(l, 1) : -1; }); begin('deepRock', spot); heap(stones.dark); }, tents = (c, spot) => { begin('deep', spot); gl.bindVertexArray(c.deep); gl.drawElements(gl.TRIANGLES, c.nt, gl.UNSIGNED_INT, 0); };
      near.forEach((c, i) => layer(i, c.mid, REACH, c.o.sunny, spot => { tents(c, spot); piles(spot, 2); }));
      if (hub && stones) layer(3, hub, WIDE, .9, spot => { near.forEach(c => tents(c, spot)); piles(spot, 1); });
      if (people.length) { const a = people[0].at, h = people[0].size[1]; let vis = 1; for (let q = 60; q < 7000; q += 60) vis = Math.min(vis, step((a[2] + h * .4 + LOW[2] * q - wild(a[0] + LOW[0] * q, a[1] + LOW[1] * q)) / q, -.01, .035)); vis = .34 + .66 * vis; layer(2, [a[0], a[1], a[2] + h * .3], h * 2.6, vis, spot => { const u = begin('deepCard', spot); gl.bindVertexArray(quad.deepCard); for (const c of people) { gl.bindTexture(gl.TEXTURE_2D, T[c.tex]); gl.uniform3fv(u.uAt, c.at); gl.uniform2fv(u.uSize, c.size); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); } }); }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }
    const lightUp = u => { gl.uniform1i(u.uShadow, 2); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D_ARRAY, map); gl.activeTexture(gl.TEXTURE0); gl.uniform4fv(u.uSpot, spots); gl.uniform1fv(u.uSunny, sunny); gl.uniform3fv(u.uLR, LR); gl.uniform3fv(u.uLU, LU); gl.uniform1f(u.uSoft, 1 / RES); const l = new Float32Array(16); S.lamps.slice(0, 4).forEach((x, i) => l.set(x, i * 4)); gl.uniform4fv(u.uLamp, l); if (u.uGrain) { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, T.grain || T.land); gl.uniform1i(u.uGrain, 1); gl.activeTexture(gl.TEXTURE0); } if (u.uHasGrain) gl.uniform1f(u.uHasGrain, T.grain ? 1 : 0); if (u.uRight) gl.uniform3fv(u.uRight, right); if (u.uUp) gl.uniform3fv(u.uUp, upv); };

    /* ---------- camera ---------- */
    const cam = { eye: [...D.eye], look: [-300, 300, 7180], fov: 33, shift: [0, 0] }; let from = null, to = null, t0 = 0, span = 0, settled = null;
    /* how far a view may be turned: left, right, down, up. Further, and you would look past the end of the terrain */
    const FAR = [-.30, .26, -.05, .12]; let limits = FAR;
    const sway = { on: true, x: 0, y: 0, tx: 0, ty: 0 }, S = { storm: 0, stormTo: 0, done: 3, doneTo: 3, tint: [1, 1, 1], lamps: [], cards: [], lit: [] }; let M, basis, W = 1, Hh = 1, raf = 0, alive = true, ready = false, time = 0, last = 0;
    function matrices() {
      const w = Math.sin(time * .11) * .0035 * (sway.on ? 1 : 0), yaw = sway.x + w, pit = sway.y + Math.sin(time * .083 + 1) * .002 * (sway.on ? 1 : 0);
      let d = V.sub(cam.eye, cam.look); const c = Math.cos(yaw), s = Math.sin(yaw), flat = Math.hypot(d[0], d[1]); d = [d[0] * c - d[1] * s, d[0] * s + d[1] * c, d[2] + flat * pit]; const eye = V.add(cam.look, d);
      const floor = heightAt(eye[0], eye[1]) + 60; if (eye[2] < floor) eye[2] = floor;
      const f = V.unit(V.sub(cam.look, eye)), r = V.unit(V.cross(f, [0, 0, 1])), u = V.cross(r, f), ky = Math.tan(cam.fov * rad / 2), kx = ky * W / Hh, n = 6, z = 60000, A = -(z + n) / (z - n), B = -2 * z * n / (z - n), sx = cam.shift[0], sy = cam.shift[1];
      const e = [-V.dot(r, eye), -V.dot(u, eye), V.dot(f, eye)], P = [1 / kx, 1 / ky];
      M = new Float32Array(16); for (let i = 0; i < 3; i++) { M[i * 4] = P[0] * r[i] + sx * f[i]; M[i * 4 + 1] = P[1] * u[i] + sy * f[i]; M[i * 4 + 2] = -A * f[i]; M[i * 4 + 3] = f[i]; }
      M[12] = P[0] * e[0] - sx * e[2]; M[13] = P[1] * e[1] - sy * e[2]; M[14] = A * e[2] + B; M[15] = -e[2]; basis = { eye, r, u, f, kx, ky, sx, sy };
    }
    const project = p => { const w = M[3] * p[0] + M[7] * p[1] + M[11] * p[2] + M[15]; return { x: ((M[0] * p[0] + M[4] * p[1] + M[8] * p[2] + M[12]) / w * .5 + .5) * canvas.clientWidth, y: (.5 - (M[1] * p[0] + M[5] * p[1] + M[9] * p[2] + M[13]) / w * .5) * canvas.clientHeight, front: w > 0, far: w }; };

    /* ---------- drawing ---------- */
    const use = n => { const p = prog[n]; gl.useProgram(p.p); const u = p.u; if (u.M) gl.uniformMatrix4fv(u.M, false, M); if (u.uStorm) gl.uniform1f(u.uStorm, S.storm); if (u.uTint) gl.uniform3fv(u.uTint, S.tint); if (u.uTime) gl.uniform1f(u.uTime, time); if (u.uEye) gl.uniform3fv(u.uEye, basis.eye); return u; };
    function draw() {
      for (const c of S.cards) if (c.stand) c.at[2] = footing(c.at[0], c.at[1]) - c.stand; shadows();
      gl.viewport(0, 0, canvas.width, canvas.height); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE);
      let u = use('sky'); gl.disable(gl.DEPTH_TEST); gl.bindTexture(gl.TEXTURE_2D, T.sky); gl.uniform3fv(u.uR, basis.r); gl.uniform3fv(u.uU, basis.u); gl.uniform3fv(u.uF, basis.f); gl.uniform3fv(u.uFwd, fwd); gl.uniform3fv(u.uRight, right); gl.uniform4f(u.uK, basis.kx, basis.ky, -basis.sx * basis.kx, -basis.sy * basis.ky); gl.bindVertexArray(quad.sky); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      u = use('land'); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); lightUp(u); gl.uniform1i(u.T, 0);
      for (const g of [main, ...legs]) { gl.bindTexture(gl.TEXTURE_2D, g.tex || T.land); gl.uniform1f(u.uPull, g === main ? PULL.main : PULL.leg); gl.bindVertexArray(g.vao); gl.drawElements(gl.TRIANGLES, g.n, gl.UNSIGNED_INT, 0); }
      const seen = camps.filter(c => { if (!c) return false; const d = V.sub(c.mid, basis.eye), z = V.dot(d, basis.f); c.far = z * basis.ky > 900; return z > -150 && Math.abs(V.dot(d, basis.r) + basis.sx * basis.kx * z) < z * basis.kx + 220 && Math.abs(V.dot(d, basis.u) + basis.sy * basis.ky * z) < z * basis.ky + 220; }), piece = (c, n, f) => gl.drawElements(gl.TRIANGLES, c.far ? f : n, gl.UNSIGNED_INT, c.far ? n * 4 : 0);
      if (seen.length && !flat) {
        u = use('shelf'); lightUp(u); gl.uniform1i(u.T, 0); gl.bindTexture(gl.TEXTURE_2D, T.land); for (const c of seen) { gl.uniform1f(u.uVis, c.o.sunny); gl.uniform3fv(u.uFlat, c.o.slope); gl.bindVertexArray(c.shelf); piece(c, c.ns, c.fs); }
      }
      /* stones after every kind of ground, so nothing half see-through is ever painted over the part of a stone that is buried */
      if (stones) { sight(); if (grow < 1) { grow = Math.min(1, grow + .045); } u = use('rock'); lightUp(u); gl.uniform1i(u.T, 0); gl.bindTexture(gl.TEXTURE_2D, T.land); gl.uniform3f(u.uUv, D.lx, D.v0, D.v1); gl.uniform1f(u.uGrow, grow * (2 - grow)); gl.disable(gl.BLEND); heap(stones.seen); gl.enable(gl.BLEND); }
      if (seen.length) {
        u = use('tent'); lightUp(u); gl.disable(gl.BLEND); for (const c of seen) { c.lit += ((S.lit.includes(c.n) ? 1 : 0) - c.lit) * (sway.on ? .06 : 1); gl.uniform1f(u.uVis, c.o.sunny); gl.uniform1f(u.uLit, c.lit); gl.uniform3fv(u.uHeart, c.heart); gl.bindVertexArray(c.tent); piece(c, c.nt, c.ft); } gl.enable(gl.BLEND);
      }
      u = use('line'); gl.depthMask(false); gl.uniform2f(u.uRes, canvas.width, canvas.height); gl.uniform1f(u.uW, Math.max(2.2, canvas.height / 330)); gl.uniform1f(u.uDone, metres(S.done)); gl.uniform1f(u.uDash, 1 / Math.max(26, V.len(V.sub(basis.eye, at(4))) / 95)); gl.bindVertexArray(line.vao); gl.drawElements(gl.TRIANGLES, line.n, gl.UNSIGNED_INT, 0);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); const flatR = V.unit([basis.r[0], basis.r[1], 0]);
      if (S.cards.length) { u = use('card'); gl.bindVertexArray(quad.card); for (const c of [...S.cards].sort((a, b) => V.dot(V.sub(b.at, a.at), basis.f))) { const t = T[c.tex]; if (!t || c.alpha === 0) continue; gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform3fv(u.uAt, c.at); gl.uniform3fv(u.uR, flatR); gl.uniform3fv(u.uU, [0, 0, 1]); gl.uniform2fv(u.uSize, c.size); gl.uniform4fv(u.uCrop, c.crop || [0, 0, 1, 1]); gl.uniform1f(u.uPull, c.pull ?? .003); gl.uniform1f(u.uAlpha, c.alpha ?? 1); gl.uniform1f(u.uGlow, c.glow ?? 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); } }
      if (S.lamps.length) { u = use('glow'); gl.bindVertexArray(quad.glow); gl.uniform3fv(u.uR, basis.r); gl.uniform3fv(u.uU, basis.u); for (const l of S.lamps) { gl.uniform3fv(u.uAt, [l[0], l[1], l[2] + l[3] * .06]); gl.uniform1f(u.uSize, l[3] * .75); gl.uniform1f(u.uAlpha, .10 + S.storm * .30); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); } }
      if (sway.on || S.storm > .3) { u = use('snow'); gl.uniform1f(u.uPx, canvas.height / 900 * 3.2); gl.bindVertexArray(flakes); gl.drawArrays(gl.POINTS, 0, Math.round(FLAKES * (.22 + .78 * S.storm))); }
      gl.depthMask(true); gl.bindVertexArray(null); /* or the next thing to load would write over the shape drawn last */
    }
    /* Slow device: draw fewer pixels, and with no graphics chip at all, stop the drift too. pacer() in logic.js decides, from what most frames take, and gives the
       sharpness back once the device keeps up. Nothing moving but the drift: draw every other frame. */
    const chip = gl.getExtension('WEBGL_debug_renderer_info'), none = /swiftshader|llvmpipe|softpipe|software|basic render/i.test(gl.getParameter(chip ? chip.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || ''), pacer = window.ClimbLogic.pacer(none ? .5 : 1); let scale = none ? .5 : 1, skip = false, resting = false;
    function pace(ms) { const was = scale; scale = pacer.frame(ms); if (pacer.still) sway.on = false; if (scale === was) return; thin = scale >= .7 ? 1 : scale >= .5 ? .6 : .3; if (stones) stones.was = null; size(); }
    function frame(now) {
      raf = 0; if (!alive || !ready || resting) return; const busy = to || S.storm > .02 || Math.abs(sway.tx - sway.x) > .001;
      if (!busy && sway.on && (skip = !skip)) { queue(); return; } pace((now - last) / (busy ? 1 : 2)); const dt = Math.min(.1, (now - last) / 1000 || .016); last = now; if (sway.on) time += dt;
      if (to) { const k = span ? Math.min(1, (now - t0) / span) : 1, e = ease(k), hop = Math.sin(Math.PI * e) * (to.hop || 0); cam.eye = V.mix(from.eye, to.eye, e); cam.eye[2] += hop; cam.look = V.mix(from.look, to.look, e); cam.fov = from.fov + (to.fov - from.fov) * e; cam.shift = V.mix(from.shift, to.shift, e); if (k >= 1) { to = null; const f = settled; settled = null; f && f(); } }
      const g = sway.on ? 1 - Math.exp(-dt * 1.6) : 1; S.storm += (S.stormTo - S.storm) * g; S.done += (S.doneTo - S.done) * g; sway.x += (sway.tx - sway.x) * (sway.on ? 1 - Math.exp(-dt * 7) : 1); sway.y += (sway.ty - sway.y) * (sway.on ? 1 - Math.exp(-dt * 7) : 1);
      matrices(); draw(); onFrame(project);
      if (sway.on || to || Math.abs(S.stormTo - S.storm) > .002) queue();
    }
    const queue = () => { if (!raf && alive && ready && !resting && !document.hidden) raf = requestAnimationFrame(frame); };
    const size = () => { const r = Math.min(devicePixelRatio || 1, small ? 2.25 : 2) * scale, w = Math.max(1, Math.round(canvas.clientWidth * r)), h = Math.max(1, Math.round(canvas.clientHeight * r)); if (w !== canvas.width || h !== canvas.height) { canvas.width = w; canvas.height = h; } W = w; Hh = h; queue(); };
    const ro = new ResizeObserver(size); ro.observe(canvas); const back = () => { last = performance.now(); queue(); }; document.addEventListener('visibilitychange', back);
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); if (alive) { alive = false; onLost(); } });

    const api = {
      at, heightAt, project: p => project(p), camps: D.camps, right, fwd, state: S, cam,
      async load(files) { const [land, sky] = await Promise.all([flat ? null : picture(files.land), picture(files.sky)]); if (land) { look(land); T.land = texture(land); } T.sky = texture(sky); size(); matrices(); ready = true; last = performance.now(); draw(); queue(); },
      async grain(src) { const t = texture(await picture(src)); gl.bindTexture(gl.TEXTURE_2D, t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT); T.grain = t; queue(); },
      async art(name, src) { T[name] = texture(await picture(src), true); queue(); },
      async leg(g, src) { const img = await picture(src), m = ground(g, (l, v) => [(l - g.l0) / (2 * g.half) + .5, .5 - (v - g.v0) / (2 * g.half)], (x, y, u, v) => fade(x, 0, .10) * fade(1 - x, 0, .10) * fade(v, 0, .10) * fade(1 - v, 0, .10) * fade(y, 0, .05) * fade(1 - y, 0, .05)); m.tex = texture(img); legs = [m]; tuck(m); resettle(); dirty = true; queue(); },
      camp, pads, rocks, get rocky() { return stones && { all: stones.n, drawn: stones.seen.total, calls: stones.seen.runs.length }; },
      go(view, ms = 0, then) { limits = view.limits || FAR; from = { eye: [...cam.eye], look: [...cam.look], fov: cam.fov, shift: [...cam.shift] }; to = { shift: [0, 0], fov: 33, ...view }; sway.tx = sway.ty = 0; span = sway.on ? ms : 0; t0 = performance.now(); settled = then || null; queue(); },
      turn(dx, dy) { sway.tx = Math.max(limits[0], Math.min(limits[1], sway.tx + dx)); sway.ty = Math.max(limits[2], Math.min(limits[3], sway.ty + dy)); queue(); },
      storm(k) { S.stormTo = k; queue(); }, reach(k, now) { S.doneTo = k; if (now) S.done = k; queue(); }, motion(on) { sway.on = on; queue(); }, rest(on) { resting = on; if (!on) { last = performance.now(); queue(); } }, redraw: queue,
      snap() { matrices(); draw(); return canvas; },
      /* for good: another look is about to take over */
      stop() { alive = false; cancelAnimationFrame(raf); ro.disconnect(); document.removeEventListener('visibilitychange', back); const x = gl.getExtension('WEBGL_lose_context'); x && x.loseContext(); },
    };
    return api;
  }
  return { create };
})();
