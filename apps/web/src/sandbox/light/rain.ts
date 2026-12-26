import { camera } from './glsl'
import { traversal } from './trace'

/** What the weather does to surfaces and to the air in front of the lens.
 * All values come from the simulation, so a seek shows the same state. */
export type Weather = {
  /** Water held by the ground, 0 dry to 1 soaked. It outlasts the rain. */
  wet: number
  /** Rate of the falling rain, mm per hour. */
  rain: number
  /** Settled snow, metres, and falling snow, mm per hour of water. */
  snowDepth: number
  snowfall: number
  /** Wind over the site, metres per second, in site axes. */
  wind: [number, number, number]
  time: number
  /** Height of the sea and how far its wash reaches above that, metres in the
   * scene. Land in between stays wet. A reach of 0 means no shore. */
  tide: [number, number]
}
export const calmWeather = (): Weather => ({ wet: 0, rain: 0, snowDepth: 0, snowfall: 0, wind: [0, 0, 0], time: 0, tide: [0, 0] })

const head = `
precision highp float;
precision highp int;
in vec2 vUV;
`
/** Height of the first roof under the sky, traced once from above. */
export const roofShader =
  head +
  'layout(location=0) out vec4 outColor;' +
  traversal +
  String.raw`
uniform vec4 plan;
void main(){
  vec3 o=vec3(plan.x+vUV.x*plan.z,900.,plan.y+vUV.y*plan.w);
  Hit h=castRay(o,vec3(.0003,-1.,.0002),1000.);
  outColor=vec4(h.solid<0?-50.:900.-h.t,0.,0.,1.);
}`

export const shelter = String.raw`
uniform sampler2D roof;
uniform vec4 plan;
float open(vec3 site){
  vec2 uv=(site.xz-plan.xy)/plan.zw,t=1./vec2(textureSize(roof,0));
  if(any(lessThan(uv,vec2(0.)))||any(greaterThan(uv,vec2(1.))))return 1.;
  float s=0.;
  for(int i=0;i<4;i++){
    float h=textureLod(roof,uv+(vec2(i&1,i>>1)-.5)*t*1.2,0.).r;
    s+=1.-smoothstep(.25,.9,h-site.y);
  }
  return s*.25;
}
`
const noise = String.raw`
float hash(vec2 p){vec3 a=fract(p.xyx*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
float value(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
`

/** Rewrites normal, colour and roughness of every surface the rain reached,
 * whatever material drew it. Later stages read the result. */
export const soakShader =
  head +
  `layout(location=0) out vec4 outNormal;
layout(location=1) out vec4 outBase;` +
  camera +
  shelter +
  noise +
  String.raw`
uniform highp sampler2D depthMap;
uniform sampler2D surfaceNormal,surfaceBase,surfaceMeta;
uniform vec2 full;
uniform mat4 toSite;
uniform vec4 fall;       // wet, rain mm/h, snow depth m, seconds
uniform vec2 tide;       // sea level, reach of the wash above it
uniform mat4 toShip;
uniform vec4 stream;
uniform float ice;
float drift(vec2 w){
  return value(w*vec2(.033,.106))*.5+value(w*vec2(.19,.63))*.32+value(w*vec2(1.1,3.3))*.18;
}
float top(vec2 at){
  vec2 uv=(at-plan.xy)/plan.zw;
  if(any(lessThan(uv,vec2(0.)))||any(greaterThan(uv,vec2(1.))))return -99.;
  vec2 q=uv*vec2(textureSize(roof,0))-.5,f=fract(q);ivec2 i=ivec2(floor(q)),m=textureSize(roof,0)-1;
  f=f*f*(3.-2.*f);
  return mix(mix(texelFetch(roof,clamp(i,ivec2(0),m),0).r,texelFetch(roof,clamp(i+ivec2(1,0),ivec2(0),m),0).r,f.x),
    mix(texelFetch(roof,clamp(i+ivec2(0,1),ivec2(0),m),0).r,texelFetch(roof,clamp(i+ivec2(1),ivec2(0),m),0).r,f.x),f.y);
}
// Ploughed: runway, taxiways, service roads and pads (as port/weathering).
float swept(vec2 p){
  vec2 a=abs(p);
  float cross_=abs(a.y-927.),side=abs(a.x-95.);
  float spine=(1.-smoothstep(38.6,44.1,a.x))*(1.-smoothstep(771.,801.,a.y));
  float taxi=min(min(abs(a.y-218.),abs(a.y-105.)),a.y);
  float links=(1.-smoothstep(9.,13.,taxi))*(1.-smoothstep(121.,157.,a.x));
  float bridge=1.-smoothstep(13.,17.3,cross_);
  float loop=(1.-smoothstep(9.5,12.6,side))*(1.-smoothstep(1047.,1050.,a.y));
  return max(max(spine,1.-smoothstep(40.,47.,length(p))),max(links,max(bridge,loop)));
}
// Rings from drops that landed in a cell at different times.
vec2 rings(vec2 p,float t,float amount){
  vec2 sum=vec2(0.);
  for(int k=0;k<3;k++){
    vec2 q=p*(2.6+float(k)*1.1)+float(k)*7.7,c=floor(q);
    float h=hash(c+.5),beat=t*(1.1+.5*h)+h*9.;
    vec2 centre=.25+.5*vec2(hash(c+floor(beat)*1.7),hash(c+floor(beat)*2.3+4.));
    if(hash(c+floor(beat)*3.1)>amount)continue;
    vec2 d=fract(q)-centre;float r=length(d),age=fract(beat);
    float edge=min(1.,4.*(.5-max(abs(fract(q.x)-.5),abs(fract(q.y)-.5))));
    float w=sin(clamp((r-age*.52)*46.,-6.283,3.1416))*(1.-age)*(1.-age)*edge;
    sum+=d/max(r,.02)*w;
  }
  return sum;
}
void main(){
  ivec2 p=ivec2(gl_FragCoord.xy);
  outNormal=texelFetch(surfaceNormal,p,0);
  outBase=texelFetch(surfaceBase,p,0);
  vec4 meta=texelFetch(surfaceMeta,p,0);
  int code=int(meta.a*255.+.5),kind=code&7;
  if(kind==0)return;
  float depth=metres(texelFetch(depthMap,p,0).r);
  vec3 P=worldAt((vec2(p)+.5)/full,depth),N=normalOf(outNormal);
  vec3 site=(toSite*vec4(P,1.)).xyz;
  mat3 turn=mat3(toSite);
  vec3 n=turn*N;
  bool ship=code/8==1;
  float reach=ship?smoothstep(-.35,.25,n.y):open(site+n*.35)*smoothstep(-.3,.1,n.y);
  if(reach<=0.&&!(ship&&ice>0.))return;
  float level=smoothstep(.9,.985,n.y);
  float broad=value(site.xz*.071)*.6+value(site.xz*.23)*.28+value(site.xz*.9)*.12;
  float fine=value(site.xz*3.1+site.y*2.)*.6+value(site.xz*11.)*.4;
  // Open, porous places dry first. Hollows keep their water longest.
  float dry=.55*broad+.45*fine;
  float damp=clamp(fall.x*1.75-dry*.75,0.,1.)*reach;
  // The wash keeps a ragged band above the water wet, whatever the weather.
  if(!ship&&kind!=5&&tide.y>0.)damp=max(damp,1.-smoothstep(.45,1.,(P.y-tide.x)/tide.y+.5*(broad-.5)+.25*(fine-.5)));
  float porous=smoothstep(.4,.82,outBase.a)*(1.-meta.r);
  vec3 albedo=outBase.rgb*outBase.rgb;
  float grey=dot(albedo,vec3(.3,.6,.1));
  // Water in the pores traps light: darker and a little more saturated.
  vec3 soaked=mix(vec3(grey),albedo,1.18)*mix(.86,.42,porous);
  albedo=mix(albedo,max(soaked,vec3(0.)),damp);
  float rough=mix(outBase.a,mix(min(outBase.a,.13),.3,porous),damp);
  // Water runs down walls in threads.
  if(level<.5&&fall.y>0.){
    float across=dot(site.xz,normalize(vec2(-n.z,n.x)+1e-4));
    float thread=smoothstep(.62,.8,value(vec2(across*9.,site.y*.35+fall.w*1.3)));
    rough=mix(rough,.05,thread*damp*.7);
  }
  float pool=0.;
  if(!ship&&kind==1){
    float fill=mix(1.02,.44,smoothstep(.12,.95,fall.x));
    pool=smoothstep(fill,fill+.05,1.-broad*.82-.1*fine)*level*reach*step(.05,fall.x);
  }
  if(pool>0.){
    vec3 flat_=vec3(0.,1.,0.);
    if(depth<70.&&fall.y>0.){
      vec2 r=rings(site.xz,fall.w,clamp(fall.y/14.,.08,1.))*(1.-smoothstep(25.,70.,depth));
      flat_=normalize(vec3(-r.x*.16,1.,-r.y*.16));
    }
    n=normalize(mix(n,flat_,pool));
    N=normalize(n*turn);
    rough=mix(rough,.025,pool);
    albedo*=mix(1.,.62,pool);
  }
  // Snow lies on what faces up, in drifts along the wind.
  if(fall.z>0.&&!ship){
    vec2 w=vec2(.917*site.x+.399*site.z,.917*site.z-.399*site.x);
    float here=drift(w),hold=smoothstep(.55,.86,n.y+.12*(fine-.5));
    // Banks build behind whatever stands upwind.
    vec2 up=vec2(-.917,-.399);
    float lee=clamp((top(site.xz+up*3.)-site.y)*.2,0.,.6)+clamp((top(site.xz+up*9.)-site.y)*.06,0.,.4);
    // The roof map is coarse. Ragged noise hides its cells at the edge.
    float sky=smoothstep(.15,.85,reach+.5*(here-.5)+.35*(fine-.5));
    float kept=1.-swept(site.xz)*(1.-smoothstep(3.,9.,site.y));
    float lying=fall.z*(here*2.2-.55+lee)*kept*sky-.016*dry;
    float cover=smoothstep(-.004,.02,lying)*hold;
    if(cover>0.){
      float near=1.-smoothstep(60.,240.,depth);
      vec2 g=vec2(drift(w+vec2(.12,0.))-here,drift(w+vec2(0.,.12))-here)/.12*fall.z*4.;
      vec2 grain=vec2(value(site.xz*23.),value(site.xz*23.+7.))-.5;
      vec2 t=vec2(.917*g.x-.399*g.y,.399*g.x+.917*g.y)*near+grain*.12*(1.-smoothstep(6.,30.,depth));
      N=normalize(mix(n,normalize(vec3(-t.x,1.,-t.y)),cover*.8)*turn);
      // Thin snow is trodden and grey, deep snow clean.
      vec3 snow=mix(vec3(.52,.55,.58),vec3(.82,.85,.89),smoothstep(.0,.05,lying))*(.95+.08*fine);
      albedo=mix(albedo,snow,cover);
      rough=mix(rough,.8,cover);
    }
  }
  if(ship&&ice>0.&&meta.g>0.){
    // Rime builds against the airflow and creeps out of seams and wells.
    vec3 lp=(toShip*vec4(P,1.)).xyz,ln=normalize(mat3(toShip)*N);
    vec3 w=abs(ln);
    vec2 q=w.x>w.y&&w.x>w.z?lp.zy:w.y>w.z?lp.xz:lp.xy;
    float catch_=pow(max(0.,dot(ln,stream.xyz)),1.3);
    float crease=smoothstep(.02,.55,1.-meta.b);
    vec2 bend=vec2(value(q*2.3),value(q*2.3+9.))*.8;
    float patchy=value(q*.55+bend)*.5+value(q*2.1+bend*2.)*.3+value(q*7.7)*.2;
    // Feathers grow along the flow, so stretch the fine structure with it.
    vec2 blown=mix(vec2(dot(lp,stream.xyz)*7.,(w.y>w.z?lp.z:lp.y)*31.),q*17.,smoothstep(.55,.9,catch_));
    float feather=value(blown+bend*5.)*.55+value(blown*2.7)*.3+value(q*90.)*.15;
    float grown=ice*120.*(.09+1.3*catch_+.7*crease+.14*max(0.,ln.y));
    float edge=grown-1.25*patchy-.55*feather+.1;
    float film=smoothstep(-.25,.55,edge),crust=smoothstep(.35,1.,edge);
    float show=1.-smoothstep(.004,.05,depth*lens.y*2./full.y);
    // Thin ice is clear and glossy, thick rime white, rough and grainy.
    albedo=mix(albedo,albedo*.75+vec3(.13,.15,.17),film);
    albedo=mix(albedo,vec3(.77,.82,.86)*(.62+.3*patchy+.26*feather*show),crust);
    rough=mix(rough,mix(.16+.22*feather,.62,crust),film);
    vec2 g=vec2(value(blown+vec2(.6,0.))-value(blown-vec2(.6,0.)),value(blown+vec2(0.,.6))-value(blown-vec2(0.,.6)));
    vec3 a=normalize(stream.xyz+1e-4),b=normalize(cross(ln,a)+1e-4);
    vec3 ln2=normalize(ln+(a*g.x+b*g.y)*.5*film*show);
    N=normalize(ln2*mat3(toShip));
  }
  outBase=vec4(sqrt(clamp(albedo,0.,1.)),clamp(rough,.02,1.));
  vec2 o=clamp(octEncode(N)*.5+.5,0.,1.)*65535.;
  vec2 hi=floor(o/256.),lo=o-hi*256.;
  outNormal=vec4(hi,floor(lo))/255.;
}`

/** Drops between the lens and the scene, as short streaks of refracted sky.
 * Added after anti-aliasing, which would otherwise smear them. */
export const dropsGLSL =
  shelter +
  String.raw`
uniform highp sampler2D depthMap;
uniform mat4 toSite;
uniform vec4 fall;
uniform vec3 blow;       // wind in site axes
uniform float snowfall;
float hash1(vec2 p){vec3 a=fract(p.xyx*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
float drops(vec2 uv,out float veil){
  float depth=metres(texelFetch(depthMap,ivec2(uv*vec2(textureSize(depthMap,0))),0).r);
  vec3 eye=(toSite*vec4(observer[3].xyz,1.)).xyz;
  vec3 ray=mat3(toSite)*(mat3(observer)*viewRay(uv));
  float sum=0.;veil=0.;
  bool snow=snowfall>fall.y;
  float rate=clamp((snow?snowfall*3.:fall.y)/22.,0.,1.);
  for(int k=0;k<5;k++){
    // Upright cylinders of falling drops around the lens.
    float r=1.6*pow(2.05,float(k));
    float t=r/max(.05,length(ray.xz));
    if(t>depth)break;
    vec3 at=eye+ray*t;
    if(open(at)<.5)continue;
    float speed=snow?1.5:8.6;
    vec2 lean=blow.xz/speed;
    float round=atan(ray.z,ray.x);
    float across=round*r*(snow?9.:34.)/sqrt(r)+dot(lean,vec2(-ray.z,ray.x)/max(.05,length(ray.xz)))*at.y*(snow?9.:34.)/sqrt(r);
    if(snow)across+=sin(at.y*1.7+fall.w*.9+float(k))*.7;
    float column=floor(across);
    float len=snow?.16*sqrt(r):.42*sqrt(r);
    float y=(at.y+fall.w*speed*(.85+.3*hash1(vec2(column,float(k)))))/len+hash1(vec2(column,float(k)+3.))*17.;
    float row=floor(y),live=step(1.-rate*(snow?.42:.62),hash1(vec2(column+row*31.7,float(k)+9.)));
    vec2 f=vec2(fract(across)-.5,fract(y)-.5);
    float shape=snow?smoothstep(.3,.05,length(f)):smoothstep(.09,.0,abs(f.x))*smoothstep(.5,.1,abs(f.y));
    sum+=live*shape*(snow?.55:.1)*(1.-.12*float(k));
  }
  // Beyond the separate drops the rain is a grey depth of air.
  veil=1.-exp(-min(depth,6000.)*(snow?rate*.0022:rate*.0007));
  return sum;
}
`
