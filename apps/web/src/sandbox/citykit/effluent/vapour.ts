// Adjacent vertical slices of two uncorrelated scalar fields occupy
// RG and BA. One filtered lookup reconstructs both values in a cell.
export function rollingField(){
  let seed=0x2f68b1c7
  const cells=new Uint8Array(64*64*4)
  for(let j=0;j<cells.length;j+=2){
    seed^=seed<<13
    seed^=seed>>>17
    seed^=seed<<5
    cells[j]=seed>>>24
  }
  for(let z=0;z<64;z++)for(let x=0;x<64;x++){
    const j=4*(x+z*64),i=4*(((x+29)&63)+((z+17)&63)*64)
    cells[j+1]=cells[i]
    cells[j+3]=cells[i+2]
  }
  return cells
}

const common=`
precision highp float;
uniform mat4 viewProjection,projection;
uniform vec4 draft,airDose;
uniform float clock,share;
varying vec3 eyeLocal,pointLocal;
varying vec2 drift;
varying vec4 bore,pulse;
`
export const vertexSource=common+`
attribute vec3 position;
attribute vec4 duty;
uniform vec3 cameraPosition;
#include<instancesDeclaration>
void main(){
  #include<instancesVertex>
  vec3 lip=finalWorld[3].xyz;
  // Same planet and same origin as the port material. Bending here
  // preserves live registration as the ship or chart parent moves.
  lip.y-=draft.w*dot(lip.xz,lip.xz);
  eyeLocal=cameraPosition-lip;
  float speed=length(draft.xy);
  float q=duty.x,r=duty.y;
  float ash=step(draft.z,-.5);
  float rise=duty.z*mix(.718+.282*airDose.y,1.,ash)/(1.+.014*min(speed,36.));
  float spread=rise*.337+r*1.15;
  drift=draft.xy*(1.16/(3.24+speed));
  pointLocal=position*vec3(spread,rise,spread);
  pointLocal.xz+=drift*pointLocal.y;
  float distanceToTap=length(eyeLocal-vec3(0.,2.4,0.));
  float visible=1.-smoothstep(.564,1.,distanceToTap/max(.01,duty.w));
  // Integer windings keep the valve and field continuous over the
  // 2048 second clock, including after long or accelerated journeys.
  float rate=floor(mix(94.,217.,q))*(1./2048.);
  float phase=fract(q*17.41+clock*rate);
  float velocity=floor(20.+21.*q)*(1./16.);
  bore=vec4(r,rise,spread,q);
  pulse=vec4(phase,rate/(1.12+.49*r+1.385*q),velocity*clock,visible*share);
  gl_Position=viewProjection*vec4(pointLocal-eyeLocal,0.)+projection[3];
  if(pulse.w<.001||abs(projection[2].w)<.0001)gl_Position=vec4(2.,2.,2.,1.);
}
`

export const fragmentSource=common+`
uniform sampler2D field;
uniform vec3 sun,mist;
vec2 turbulent(vec3 p){
  vec3 i=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  vec2 xy=i.xz+vec2(29.,17.)*i.y+f.xz+.5;
  vec4 u=texture2D(field,xy*(1./64.));
  return mix(u.rb,u.ga,f.y);
}
vec3 straighten(vec3 p){
  return vec3(p.xz-drift*p.y,p.y).xzy;
}
void main(){
  vec3 ray=normalize(pointLocal-eyeLocal);
  vec3 origin=straighten(eyeLocal),dir=straighten(ray);
  vec3 lower=vec3(-bore.z,0.,-bore.z);
  vec3 upper=vec3(bore.z,bore.y,bore.z);
  vec3 inv=(step(vec3(0.),dir)*2.-1.)/max(abs(dir),vec3(.000001));
  vec3 a=(lower-origin)*inv,b=(upper-origin)*inv;
  vec3 lo=min(a,b),hi=max(a,b);
  float entry=max(max(lo.x,lo.y),lo.z);
  float exitAt=min(min(hi.x,hi.y),hi.z);
  if((entry<=0.)==gl_FrontFacing)discard;
  entry=max(.033,entry);
  if(exitAt<=entry)discard;
  bool frost=draft.z>.5,ash=draft.z<-.5;
  float travel=length(eyeLocal);
  float steps=travel<54.?16.:travel<175.?11.:7.;
  float dt=(exitAt-entry)/steps;
  float trans=1.,centre=0.,scatter=0.;
  float r=bore.x;
  // Sample a physical line segment through the plume. Deflections start
  // clear of the lip, then grow as turbulent air entrains the discharge.
  for(int i=0;i<16;i++){
    if(float(i)>=steps)break;
    float t=entry+(float(i)+.5)*dt;
    vec3 p=origin+dir*t;
    float f=clamp(p.y/bore.y,0.,1.);
    float cycle=cos(6.2831853*(pulse.x-p.y*pulse.y));
    float rate=frost?.67+.33*cycle:
      ash?smoothstep(.598,.936,cycle):smoothstep(.29-.88*airDose.y,.767,cycle);
    if(rate<.001)continue;
    p.xz+=drift*p.y*exp(-p.y/(r*.83+.109));
    float width=r*(.63+.24*smoothstep(0.,.15,f))+p.y*(.084+.117*f);
    float invW=1./width;
    if(dot(p.xz,p.xz)*invW*invW>3.33)continue;
    vec3 q=p/(r*.853+.33);
    q.y-=pulse.z;
    q.xz+=bore.w*vec2(69.,43.);
    vec2 roll=turbulent(.5*q+7.923)-.5;
    p.xz+=width*roll*smoothstep(0.,.28,f)*1.22;
    float d2=dot(p.xz,p.xz)*invW*invW;
    if(d2>1.617)continue;
    vec2 eddy=turbulent(q+vec3(roll,0.)*.934);
    float puff=.524*eddy.x+.271*eddy.y+.205*turbulent(2.*q).x;
    float profile=1.-smoothstep(.06,1.+.578*(puff-.5),d2);
    float cooling=smoothstep(.003,.068,f)*(1.-smoothstep(.216,1.,f));
    float edge=smoothstep(.198,.803,puff+.33*(.43-f));
    float tau=rate*profile*cooling*airDose.x*dt*(.099+1.089*edge)*invW;
    float extinction=trans*(1.-exp(-tau));
    centre+=extinction*t;
    scatter+=extinction*clamp(.444+.435*puff+.171*f+.188*dot(p.xz*invW,sun.xz),.23,1.);
    trans-=extinction;
  }
  float alpha=1.-trans;
  if(alpha*pulse.w<.0028)discard;
  float mean=centre/alpha;
#ifdef WEBGL2
  vec4 anchor=viewProjection*vec4(ray*mean,0.)+projection[3];
#ifdef IS_NDC_HALF_ZRANGE
  gl_FragDepth=anchor.z/anchor.w;
#else
  gl_FragDepth=.5+.5*anchor.z/anchor.w;
#endif
#endif
  float day=smoothstep(-.148,.232,sun.y);
  float forward=pow(clamp(dot(ray,sun),0.,1.),9.)*(1.-.76*airDose.z);
  vec3 colour=ash?mix(vec3(.079,.073,.069),vec3(.313,.276,.252),day):
    mix(vec3(.162,.198,.219),vec3(.787,.825,.865)+vec3(.225,.216,.131)*forward,day);
  colour*=(.434+.771*scatter/alpha)*(1.-.163*airDose.z);
  float air=exp(-mean*airDose.w);
  gl_FragColor=vec4(mix(mist,colour,air),pulse.w*alpha*(.544+.281*air));
}
`
