// The detail pass lives in metres at the manufactured part. Subtracting
// camera and instance translations first preserves the thin gaskets at a
// station kilometres from the ship. A paused clock freezes all the light.
const header = `
precision highp float;
varying vec3 eye,at;
varying float phase;
varying float role;
uniform vec3 sun,mist;
uniform float seconds,density;
`

const vertexInputs = `
attribute vec3 position;
attribute vec4 duty;
uniform mat4 projection,viewProjection;
uniform vec3 cameraPosition;
#include<instancesDeclaration>
`

const surface = `
varying vec3 n,shadeLocal,localEye,localSun;
varying vec4 coat;
varying vec2 uvLayer,optical;
`

const turn = `
mat3 yaw(float t){
 float c=cos(t),s=sin(t);
 return mat3(c,0.,-s,0.,1.,0.,s,0.,c);
}
mat3 stance(float job){
 float angle=job>3.5?3.323:job>2.5?-2.86:job>1.5?.773:0.;
 return yaw(angle);
}
vec3 stepUp(vec4 mark){return vec3(mark.z,mark.y>2.5&&mark.y<3.5?.22:.171,mark.w);}
`

export const vertex =
  header +
  vertexInputs +
  surface +
  turn +
  `
attribute vec3 normal;
attribute vec4 color;
attribute vec2 uv,uv2;
void main(){
  #include<instancesVertex>
  phase=duty.x;
  role=duty.y;
  at=position;
  vec3 normalPart=normal;
  if(role>.5){
    float t=seconds+phase*71.;
    bool reading=role<1.5;
    vec3 pivot=reading?vec3(0.,1.312,-.236):vec3(0.,1.674,-.051);
    float above=smoothstep(pivot.y-.163,pivot.y-.111,at.y);
    float sway=.011*sin(t*.84)+.006*sin(t*1.171);
    float glance=reading?.074*sin(t*.81):.287*sin(t*.64)+.139*sin(t*.383);
    mat3 look=yaw(above*glance);
    at=pivot+look*(at-pivot);
    normalPart=look*normal;
    float breath=smoothstep(reading?.7:1.,pivot.y-.21,at.y);
    at+=breath*vec3(sway,.0031*sin(2.12*t),.006*cos(.72*t));
    mat3 turn=stance(role);
    normalPart=turn*normalPart;
    at=stepUp(duty)+turn*at;
  }
  mat3 f=mat3(finalWorld);
  eye=(cameraPosition-finalWorld[3].xyz)-f*at;
  gl_Position=viewProjection*vec4(-eye,0.)+projection[3];
  localEye=eye*f;
  localSun=sun*f;
  n=f*normalPart;
  shadeLocal=normalPart;
  coat=color;
  uvLayer=uv;
  optical=uv2;
}`

const finish = `
float sat(float a){return clamp(a,0.,1.);}
float grain(vec2 a){
  vec3 p=fract(a.xyx*vec3(.1031,.11369,.13787));
  p+=dot(p,p.yzx+17.21);
  return fract((p.x+p.z)*p.y);
}
float speckle(vec2 a){
  vec2 i=floor(a),q=fract(a); q=q*q*(3.-2.*q);
  return mix(mix(grain(i),grain(i+vec2(1,0)),q.x),
             mix(grain(i+vec2(0,1)),grain(i+vec2(1,1)),q.x),q.y);
}
float sunup(){return smoothstep(-.13,.29,sun.y);}
float airpath(float d){return exp(-d*min(.0012,density+.000065));}
`

export const fragment =
  header +
  surface +
  finish +
  `
#if defined(PROBE) && defined(WEBGL2)
uniform samplerCube probe;
uniform float probeMip;
#endif
#ifdef POSTER
uniform sampler2D art;
#endif
uniform vec3 campaignTint;
#ifdef POSTER
vec3 brochure(vec2 p){return texture2D(art,p).rgb;}
#endif
vec3 returnLight(vec3 r,float rough,float noon){
  vec3 sky=mix(vec3(.084,.126,.171),mist,1.-smoothstep(-.24,.83,r.y));
  vec3 field=mix(vec3(.058,.062,.059),sky,smoothstep(-.32,.12,r.y));
  // The station canopy blocks the highest part of the sky and the
  // return of each strip light breaks up in brushed or oxidised metal.
  vec2 q=at.xz+r.xz*(4.107-at.y)/max(.001,r.y);
  float shade=step(0.,r.y)*(1.-smoothstep(3.86,4.33,abs(q.y)))*(1.-smoothstep(6.81,7.26,abs(q.x)));
  vec2 delta=vec2(max(0.,min(abs(q.x),abs(abs(q.x)-4.53))-1.46), q.y+1.231);
  vec3 lamp=vec3(1.71,1.547,1.223)*(1.-smoothstep(.104,.177+rough*1.4,length(delta)));
  return field*field*(.12+.76*noon)*(1.-.871*shade)+lamp*shade;
}
void main(){
  float d=length(eye);
  vec3 V=eye/max(.001,d),N=normalize(n),F=normalize(shadeLocal);
  vec3 r=reflect(-normalize(localEye),F);
  int tag=int(optical.y+.5);
  float metal=tag==1?1.:0.;
  
  float day=sunup(),nf=sat(dot(N,V)),nl=sat(dot(sun,N));
  float fres=pow(1.-nf,5.);
  vec3 axis=abs(F);
  vec2 p=axis.y>max(axis.x,axis.z)?at.xz:vec2(axis.z>axis.x?at.x:at.z,at.y);
  float footprint=max(.0001,max(length(dFdx(p)),length(dFdy(p))));
  float stain=speckle(p*vec2(159.,21.))-.5;
  float fine=(speckle(p*613.)-.5)*(1.-smoothstep(.001,.0045,footprint));
  float rough=clamp(optical.x+.061*stain+.041*fine,.06,.95);
  float occlusion=.19+.81*coat.a;
  // A covered platform receives low sun through its open entrance and
  // warm local strips from above. The counter and media wall light
  // neighbouring suits even after the sun falls below the horizon.
  float direct=smoothstep(-.18,.68,-localSun.z)*smoothstep(-.04,.158,sun.y);
  float shelter=smoothstep(-4.6,-3.92,at.z+(4.14-at.y)*localSun.z/max(.04,sun.y));
  direct*=1.-shelter;
  vec3 ambient=vec3(.217,.276,.358)*(.68+.31*N.y)*(.105+.885*day);
  vec3 strip=vec3(1.,.834,.61)*(.243+.174*F.y)*exp(-.058*(at.z+1.23)*(at.z+1.23));
  if(phase>=1.){
    direct=smoothstep(-.03,.149,sun.y);
    strip=vec3(.017,.01,.004);
    ambient*=1.573;
  }
  vec3 sunPower=vec3(1.34,1.125,.82)*direct;
  if(role>.5){
    vec3 delta=vec3(4.53*floor(at.x/4.53+.5),4.108,-1.231)-at;
    if(role>2.5&&role<3.5)delta=vec3(at.x,4.58,-1.97)-at;
    delta.x-=clamp(delta.x,-1.457,1.457);
    float reach=1./(.63+dot(delta,delta));
    float gain=max(0.,dot(F,normalize(delta)));
    strip=vec3(1.,.834,.61)*reach*(.39+2.763*gain);
    if(role<1.5){
      vec3 panel=vec3(-4.621,2.651,1.507)-at;
      strip+=campaignTint*.56*(.061+max(.0,dot(F,normalize(panel))))/(.24+dot(panel,panel));
      vec3 pad=vec3(-4.621,1.074,-.157)-at;
      strip+=vec3(.103,.19,.23)/(.81+25.*dot(pad,pad));
    }else if(role<2.5){
      vec3 ticket=vec3(4.5195,2.368,-.796)-at;
      strip+=vec3(.078,.421,.493)*(.07+max(.0,dot(F,normalize(ticket))))/(.64+dot(ticket,ticket));
    }
  }
  vec3 base=max(vec3(.0),coat.rgb*(1.+.125*stain+.231*fine));
  if(tag==2)base*=1.+.102*(1.-smoothstep(.0008,.003,footprint))*sin(dot(p,vec2(2480.,886.)));
  vec3 lit=base*base*((ambient+strip)*occlusion+sunPower*nl);

  float nh=max(0.,dot(normalize(V+sun),N));
  float spec=rough*rough;
  float ggx=spec*spec/max(.00001,3.14159*pow(1.+nh*nh*(spec*spec-1.),2.));
  vec3 env=returnLight(r,rough,day);
#if defined(PROBE) && defined(WEBGL2)
  if(rough<.61){
    vec3 ray=reflect(-V,N)*vec3(1.,-1.,-1.);
    vec3 colour=textureLod(probe,ray,probeMip*(.018+.71*rough*rough)).rgb;
    float horizon=1.-smoothstep(.082,.693,r.y);
    env=mix(env,colour*colour*1.462,horizon*(1.-rough));
  }
#endif
  vec3 f0=mix(vec3(.033),mix(vec3(.37),base*base,.67),metal);
  vec3 fraction=f0+(max(f0,vec3(1.-rough))-f0)*fres;
  vec3 highlight=sunPower*min(3.5,ggx*.21)*nl;
  lit=lit*(1.-fraction)+fraction*(env*occlusion+highlight);
  if(tag==3){
    lit=3.45*coat.rgb*coat.rgb;
    if(phase>=1.){
      float f=fract(.794*seconds+phase);
      float flash=1.-smoothstep(.048,.119,abs(f-.268));
      lit*=.096+1.415*flash;
    }
  }else if(tag==5){
    float plane=(4.098-at.y)/max(.001,r.y);
    vec2 canopy=at.xz+r.xz*plane;
    vec2 delta=vec2(max(0.,min(abs(canopy.x),abs(abs(canopy.x)-4.53))-1.46),canopy.y+1.231);
    float lamp=(1.-smoothstep(.108,.196,length(delta)))*step(.001,r.y);
    float arch=step(.0,r.z)*smoothstep(.15,.9,r.z);
    float horizon=smoothstep(-.213,-.081,r.y)*(1.-smoothstep(-.059,.153,r.y));
    // The sill, sky and aperture resolve at different distances in
    // a curved visor. Anisotropic coating leaves a subtle violet rim.
    float bevel=smoothstep(.521,.802,abs(r.x))*step(r.z,0.);
    float cut=abs(r.y+.197)-.005;
    float shadow=smoothstep(.034,.17,r.y)*(1.-smoothstep(.16,.46,r.y));
    float skyBand=1.-smoothstep(.018,.109,abs(r.y-.118));
    vec3 trim=vec3(.066,.109,.144)*skyBand+vec3(.011,.022,.035)*shadow;
    trim+=vec3(.231,.172,.129)*(1.-smoothstep(0.,.018,cut))*(.31+.69*bevel);
    trim*=.19+.81*day;
    vec3 buildings=mix(vec3(.193,.15,.129),vec3(.079,.112,.134),abs(sin(3.86*r.x)));
    vec3 reflected=env*vec3(.64,.849,1.18)+highlight;
    reflected+=horizon*buildings*(.48+.52*day);
    reflected+=vec3(.096,.29,.34)*arch+vec3(.97,.732,.425)*lamp;
    vec3 pad=vec3(4.519,2.34,-.796)-at;
    vec3 halo=vec3(.292,.712,.893)*exp(-139.*(1.-sat(dot(normalize(pad),r))))*step(1.5,role);
    lit=(trim+halo+reflected)*(.39+.563*fres)*(.62+.38*occlusion)+.32*lit;
    lit+=vec3(.048,.033,.061)*fres;
#ifdef POSTER
  }else if(tag==4){
    // Emissive image behind polarized cover glass. At millimetre range
    // a very fine dot matrix resolves, below Nyquist it converges away.
    vec2 q=(uvLayer*vec2(1.,8.)-vec2(.005,.01))/vec2(.99,.98);
    vec3 radiance=brochure(q);
    float pixels=1.-smoothstep(.00058,.0016,footprint);
    vec2 lens=fract(q*vec2(1920.,800.))-.5;
    float diode=1.+pixels*(.108-.711*dot(lens,lens));
    vec3 light=radiance*radiance*diode*(1.414+.104*day);
    lit=mix(light,env+highlight,.025+.522*fres)+.011*day;
#endif
  }
  vec3 value=sqrt(max(lit,vec3(.0)));
  if(tag!=3&&tag!=4) {
    vec3 high=max(vec3(0.),value-.731);
    value+=high/(1.+high*3.16)-high;
  }
  gl_FragColor=vec4(mix(mist,value,airpath(d)),1.);
}`

export const spreadVertex =
  header +
  vertexInputs +
  `
varying vec3 local;
void main(){
  #include<instancesVertex>
  at=position;
  phase=duty.x;
  role=duty.y;
  vec3 offset=mat3(finalWorld)*at;
  eye=(cameraPosition-finalWorld[3].xyz)-offset;
  local=eye*mat3(finalWorld);
  gl_Position=viewProjection*vec4(-eye,0.)+projection[3];
}`

export const spreadFragment =
  header +
  finish +
  `
varying vec3 local;
#ifdef POSTER
uniform sampler2D art;
#endif
uniform vec3 campaignTint;
void main(){
  vec2 p=at.xz-vec2(-4.621,1.498);
  vec3 v=normalize(local);
  float abrasion=speckle(p*vec2(9.,381.));
  vec2 q=vec2(abs(p.x),abs(p.y));
  float pool=smoothstep(0.,1.,q.y)*exp(-.327*q.y-.636*q.x*q.x);
  vec3 light=campaignTint*pool*(.32-.171*sunup());
  vec3 surface=reflect(-v,vec3(0.,1.,0.));
  float target=(-p.y)/max(.001,surface.z);
  float bias=.031*(.42+target)*(abrasion-.5);
  vec2 ray=at.xy+target*surface.xy+vec2(0.,bias);
  vec2 uv=.5-(ray-vec2(-4.621,2.651))/vec2(3.84,1.6);
  float edge=max(abs(uv.x-.5),abs(uv.y-.5));
  float footprint=1.-smoothstep(.391,.611,edge);
  float fresnel=.041+.61*pow(max(0.,1.-v.y),5.);
#ifdef WEBGL2
  vec3 tint=textureLod(art,uv,5.66+abrasion).rgb;
#else
  vec3 tint=texture2D(art,uv).rgb;
#endif
  light+=tint*footprint*(fresnel+.032);
  float cover=1.-smoothstep(1.813,2.29,q.x);
  cover*=smoothstep(-3.328,-2.971,at.z)*(1.-smoothstep(.213,.727,at.z));
  gl_FragColor=vec4(light*(.714+.375*abrasion)*cover,1.);
}`

export const contactVertex =
  header +
  vertexInputs +
  turn +
  `
void main(){
 #include<instancesVertex>
 at=position;
 phase=duty.x;
 role=duty.y;
 vec3 offset=mat3(finalWorld)*(stepUp(duty)+stance(role)*at);
 eye=(cameraPosition-finalWorld[3].xyz)-offset;
 gl_Position=viewProjection*vec4(-eye,0.)+projection[3];
}`

export const contactFragment =
  header +
  `
void main(){
  float shade=0.;
  for(int j=-1;j<=1;j+=2){
    float s=float(j);
    vec2 boot=role<1.5?vec2(s*.125,-.473+.026*s):vec2(s*.159,.093*s);
    vec2 delta=at.xz-boot+vec2(0.,.054);
    vec2 q=max(abs(delta)-vec2(.047,.111),vec2(0.));
    shade+=.746*exp(-39.*length(q))+.316*exp(-8.*length(delta));
  }
  vec2 body=at.xz+vec2(.024,role<1.5?.298:.042);
  shade+=.316*exp(-4.3*length(body));
  gl_FragColor=vec4(0.,0.,0.,min(.81,shade));
}`
