import { lampsGLSL } from '../light/lamps'
import { refraction } from './refraction'
import { dustShader } from '../entrainment/index.ts'

// Integrate transmittance and in-scattered light at low resolution. Store
// the additive term in linear RGB and *remaining* radiance in A. Keeping
// the original full scene separate avoids blurring silhouettes or labels.
const depth = `
precision highp float;
varying vec2 vUV;
uniform highp sampler2D textureSampler,sceneDepth;
uniform vec2 clipRange;
float linearDepth(vec2 uv){
  float z=textureLod(sceneDepth,uv,0.).r;
  return clipRange.x/(1.-z+z*(clipRange.x/clipRange.y));
}
float sat(float v){return clamp(v,0.,1.);}
`

export const transport = depth + `
uniform highp sampler3D bank,portFlux;
uniform highp sampler2D bottom,unlit;
uniform vec2 surveyed;
uniform float withLift;
uniform mat4 cameraWorld;
uniform vec4 weather,projection,grid;
uniform vec3 positionLocal,sun,drift,tint;
uniform vec2 pitch;
uniform float altitudeMix,sequence;
#ifdef PORT_SHADOW
uniform highp sampler2DShadow portSun;
uniform mat4 solar;
#endif
${dustShader}
${lampsGLSL}
${refraction}
float noise(vec2 p){
  // Scramble the two pixel axes before phasing local contact samples.
  // A linear screen ramp makes regular diagonal beats after upsampling.
  vec3 h=fract(p.xyx*vec3(.1031,.1030,.0973));
  h+=dot(h,h.yzx+33.33);
  return fract((h.x+h.y)*h.z+sequence);
}
vec2 screen(vec3 p){return projection.xy*p.xy/max(.001,-p.z)+projection.zw;}
float border(vec2 uv){
  vec2 b=min(uv,1.-uv);
  return smoothstep(.0,.027,min(b.x,b.y));
}

// Opposite horizons cancel the inclination of a plane. Take two steps
// along each half-slice. A bounded view-space thickness and a quadratic
// falloff keep foreground antennas from darkening a distant building.
float horizon(vec3 p,vec3 toward,vec2 dir,float radius,inout vec3 bounce){
  vec2 d=projection.xy*dir*radius/max(.01,-p.z);
  vec2 uv=vUV+d*.26;
  float z=linearDepth(uv);
  vec3 a=vec3((uv-projection.zw)/projection.xy,-1.)*z-p;
  float a2=max(.000001,dot(a,a));
  float rise=dot(a,toward)*inversesqrt(a2);
  float close=1.-smoothstep(.12,1.,a2/(radius*radius));
  float nearAngle=rise*close;
  vec3 flux=min(textureLod(unlit,uv,0.).rgb,vec3(2.4));
  bounce+=flux*flux*(max(.0,nearAngle-.14)*close);
  uv=vUV+d*.79;
  z=linearDepth(uv);
  vec3 b=vec3((uv-projection.zw)/projection.xy,-1.)*z-p;
  float b2=max(.000001,dot(b,b));
  float farAngle=dot(b,toward)*inversesqrt(b2);
  return mix(nearAngle,max(nearAngle,farAngle),1.-smoothstep(.65,2.5,b2/(radius*radius)));
}
float ambient(vec3 p,vec3 ray,float range,float jitter,out vec3 bounce){
  bounce=vec3(0.);
  if(range<.55||range>2400.)return 1.;
  float meter=-p.z*pitch.y/projection.y;
  float radius=clamp(13.*meter,.066,19.);
  float angle=1.571*jitter;
  vec2 dir=vec2(cos(angle),sin(angle));
  float occ=0.;
  for(int j=0;j<2;j++){
    float left=horizon(p,-ray,dir,radius,bounce);
    float right=horizon(p,-ray,-dir,radius,bounce);
    occ+=max(0.,left+right-.115);
    dir=vec2(-dir.y,dir.x);
  }
  float strength=smoothstep(.55,3.,range)*(1.-smoothstep(960.,2400.,range))*border(vUV);
  bounce*=.038*strength;
  return 1.-min(.61,occ*.325)*strength;
}

// Trace toward the sun in view-space metres, from small joints out to the
// scale at which the port shadow map takes over. Reject distant occluders.
float contact(vec3 p,vec3 toward,float range,float jitter){
  if(sun.y<=.0||range<1.6||range>415.)return 1.;
  float bias=clamp(.00127*range,.009,.45);
  float reach=clamp(.064*range,.21,6.);
  float response=0.;
  for(int j=0;j<6;j++){
    float t=(float(j)+.64+.34*jitter)/6.;
    float lengthM=bias+reach*t*t;
    vec3 q=p+lengthM*toward;
    vec2 uv=screen(q);
    float gap=-q.z-linearDepth(uv);
    float hit=smoothstep(bias,2.2*bias,gap)*(1.-smoothstep(.45*lengthM+bias,lengthM+2.*bias,gap));
    response=max(response,hit*(1.-t*t*.77)*border(uv));
  }
  return 1.-.58*response*(1.-.72*weather.w)*smoothstep(1.6,3.5,range)*(1.-smoothstep(120.,415.,range));
}

// Faint wet reflection. Only accept a depth intersection reached from the
// front of a surface. Off-screen or occluded rays leave the material's
// environment and reflection probe untouched.
vec3 reflection(vec3 start,vec3 ray,float range,float jitter){
  vec3 up=vec3(cameraWorld[0].y,cameraWorld[1].y,cameraWorld[2].y);
  float cosView=-dot(ray,up);
  float film=smoothstep(.0,.32,weather.z)+.075*grid.z;
  if(film<.01||range<2.||range>380.||cosView<.028||cosView>.9)return vec3(0.);
  vec3 dir=reflect(ray,up);
  float t=max(.08,.014*range);
  float last=0.;
  for(int i=0;i<9;i++){
    vec3 p=start+dir*t*(1.+.08*jitter);
    vec2 uv=screen(p);
    if(p.z>-.1||border(uv)<=0.)break;
    float gap=-p.z-linearDepth(uv);
    if(gap>0.&&last<0.&&gap<.075*t+.38){
      vec3 r=min(vec3(2.8),textureLod(unlit,uv,0.).rgb);
      return r*r*film*border(uv)*(.052+.34*pow(1.-cosView,4.))*(1.-smoothstep(21.,64.,t));
    }
    last=gap;
    t*=1.65;
  }
  return vec3(0.);
}

void main(){
  float z=linearDepth(vUV);
  vec3 viewPoint=vec3((vUV-projection.zw)/projection.xy,-1.)*z;
  vec3 normal=cross(dFdx(viewPoint),dFdy(viewPoint));
  float range=length(viewPoint);
  vec3 viewRay=viewPoint/max(.001,range);
  vec3 ray=mat3(cameraWorld)*viewRay;
  float jitter=noise(gl_FragCoord.xy);
  vec3 indirect;
  float occlusion=ambient(viewPoint,viewRay,range,jitter,indirect);
  float shade=altitudeMix>0.?contact(viewPoint,sun*mat3(cameraWorld),range,jitter):1.;
  float visible=occlusion*shade;
  vec3 n=mat3(cameraWorld)*normal;
  if(n.y>.965*length(n))indirect+=reflection(viewPoint,viewRay,range,jitter);
  if(jetInfo.x>.5){
    vec2 bend=exhaustBend(ray,range);
    vec3 P=cameraWorld[3].xyz+range*ray;
    if(dot(P,P)<62.*62. || dot(bend,bend)>0.){
      vec3 base=textureLod(unlit,vUV,0.).rgb;
      if(dot(bend,bend)>0.){
        vec3 bent=textureLod(unlit,vUV+bend,0.).rgb;
        indirect+=visible*(bent*bent-base*base);
      }
      if(dot(P,P)<62.*62. && dot(n,n)>1.e-14){
        vec3 N=normalize(n);
        if(dot(N,ray)>0.)N=-N;
        float wet=max(weather.z,smoothstep(.87,.995,N.y)*.43);
        vec3 body=clamp(base*base*.53+.037,vec3(.037),vec3(.36));
        vec3 spill=lampsAt(P,N,-ray,body,vec3(.042),mix(.52,.174,wet),false);
        indirect+=spill*.28/(1.+spill*.21);
      }
    }
  }
  if(withLift>.5){
    // Lift lighting is defined in the materials' display space. Expand
    // (T*C+L)^2 into a multiplier for C^2 and a local additive term so
    // the original fine detail survives both low-resolution integrals.
    vec4 flow=textureLod(textureSampler,vUV,0.);
    vec3 base=max(vec3(0.),textureLod(unlit,vUV,0.).rgb);
    vec3 flux=flow.rgb*(flow.rgb+2.*flow.a*base);
    indirect=indirect*flow.a*flow.a+visible*flux;
    visible*=flow.a*flow.a;
  }
  // Downwash lies in front of the deck and its lighting, including
  // under a sealed roof where no atmospheric column is visible.
  vec4 dust=liftDust(ray,range,jitter);
  indirect=dust.rgb+indirect*dust.a;
  visible*=dust.a;
  if(altitudeMix<=0.){gl_FragColor=vec4(indirect,visible);return;}
  float lengthM=min(6150.,range);
  float day=smoothstep(-.175,.11,sun.y);
  float mu=clamp(dot(ray,sun),-1.,1.);
  // Henyey-Greenstein with a bounded forward lobe. The ground and the
  // sky already carry the molecular column; integrate local aerosols only.
  float g=.69;
  float mie=(1.-g*g)*pow(1.+g*g-2.*g*mu,-1.5);
  float wet=weather.z;
  vec3 indirectAir=mix(vec3(.006,.012,.023),tint*tint*vec3(.27,.369,.471),day);
  vec3 directAir=tint*tint*vec3(1.15,1.047,.91)+vec3(.108,.071,.037)*mie;
  directAir*=day*(1.-.64*weather.w);
  float trans=1.;
  vec3 scatter=vec3(0.);
  // Integrate the same depth intervals on adjacent rays. Only the last
  // interval shortens as a surface crosses it. Shifting a whole column
  // by one per-pixel random offset aliases distant banks into a screen grid.
  float start=0.,span=13.;
  float density=weather.y*altitudeMix*.001;
  vec3 localOrigin=positionLocal-drift*vec3(1.,.043,1.);
  vec3 lookup=localOrigin*vec3(.00057,.00143,.00061)+vec3(.255,.433,.208);
  vec3 delta=ray*vec3(.00057,.00143,.00061);
  for(int i=0;i<16;i++){
    if(start>=lengthM||trans<.018)break;
    float segment=min(span,lengthM-start);
    float mid=start+.5*segment;
    start+=segment;
    span=min(725.,1.46*span+7.);
    vec3 pos=positionLocal+ray*mid;
    vec2 from=pos.xz-surveyed;
    vec3 map=textureLod(bottom,from/12288.+.5,0.).rgb;
    // Blend out before clamped UVs would extrude the last row of
    // mountains and their shadows indefinitely beyond the survey.
    float rim=smoothstep(5140.,6144.,max(abs(from.x),abs(from.y)));
    float base=mix(dot(map.rg,vec2(4080.,15.9375)),grid.w,rim);
    float above=max(0.,pos.y-base);
    if(above>weather.x*7.)continue;
    float height=above/weather.x;
    vec3 uv=lookup+delta*mid;
    float rolls=textureLod(bank,uv,0.).r;
    float tufts=textureLod(bank,uv.zxy*vec3(3.2,2.1,3.7)+.26*rolls,0.).r;
    float eddy=smoothstep(.13,.94,rolls*.73+tufts*.49);
    float bankNear=exp(-above*.064)*(.17+.45*wet)*smoothstep(.38,.72,tufts);
    float aerosol=exp(-height*(1.31-.75*wet))*(.142+.93*eddy)+bankNear;
    float block=smoothstep(-20.,53.,above-map.b*728.*(1.-rim));
    vec3 lamps=vec3(0.);
#ifdef PORT_SHADOW
    if(day>0.){
      vec3 shadow=(solar*vec4(mid*ray,1.)).xyz*.5+.5;
      float edge=max(abs(shadow.x-.5),abs(shadow.y-.5));
      if(edge<.497&&shadow.z>0.&&shadow.z<1.){
        float cover=textureLod(portSun,shadow,0.);
        block*=mix(cover,1.,smoothstep(.45,.497,edge));
      }
    }
#endif
    if(grid.z>.5){
      vec3 cell=vec3(pos.x,pos.y-grid.y,pos.z)/grid.x;
      vec3 size=vec3(textureSize(portFlux,0));
      vec3 coord=(cell+.5)/size+vec3(.5,0.,.5);
      if(coord.y>.0&&coord.y<1.&&max(abs(coord.x-.5),abs(coord.z-.5))<.495){
        vec4 field=textureLod(portFlux,coord,0.);
        lamps=vec3(1.68,.62,.16)*field.r+vec3(.254,.741,1.88)*field.g;
        lamps*=1.1+2.9*(1.-day);
        aerosol*=1.-.61*field.b;
      }
    }
    vec3 illum=indirectAir+directAir*block*(.81-.38*tufts)+lamps;
    float absorb=1.-exp(-segment*density*aerosol);
    scatter+=illum*(trans*absorb);
    trans*=1.-absorb;
  }
  gl_FragColor=vec4(scatter+indirect*trans,trans*visible);
}
`

// Joint bilateral upsampling on the real opaque depth. A 40 m mast and a
// 4 km cloud can occupy the same low-resolution footprint. Do not let them
// share a foreground shadow, or put a bright veil around the ship.
export const gather = depth + `
uniform highp sampler2D plate;
uniform vec2 fieldSize;
void accumulate(vec2 uv,float z,float w,inout vec4 sum,inout float amount){
  float delta=(linearDepth(uv)-z)/(.069+.028*z);
  float k=w/(1.+delta*delta);
  sum+=textureLod(textureSampler,uv,0.)*k;
  amount+=k;
}
void main(){
  float z=linearDepth(vUV);
  vec3 base=max(vec3(0.),texture2D(plate,vUV).rgb);
  vec2 f=fract(vUV*fieldSize-.5);
  vec2 start=vUV-f/fieldSize;
  vec2 halfPixel=1./fieldSize;
  float w=0.;
  vec4 color=vec4(0.);
  accumulate(start,z,(1.-f.x)*(1.-f.y),color,w);
  accumulate(start+vec2(halfPixel.x,0.),z,f.x*(1.-f.y),color,w);
  accumulate(start+vec2(0.,halfPixel.y),z,(1.-f.x)*f.y,color,w);
  accumulate(start+halfPixel,z,f.x*f.y,color,w);
  vec4 light=mix(vec4(0.,0.,0.,1.),color/max(w,.00001),smoothstep(.00001,.017,w));
  // Local emitters supply their own energy. Do not multiply their cores
  // by the hemisphere visibility of the housing around them.
  float hot=smoothstep(.77,2.,max(base.r,max(base.g,base.b)));
  float transmission=mix(light.a,sqrt(max(0.,light.a)),.63*hot);
  vec3 incident=base*base*transmission+light.rgb;
  gl_FragColor=vec4(sqrt(max(vec3(0.),incident)),log2(1.+z)*.0625);
}
`
