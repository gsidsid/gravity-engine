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
// A half-size pass lands exactly between source texels. Slight raster
// interpolation errors used to choose opposite sides in alternating rows.
// Reconstruct the ray through the centre of the texel we actually read.
vec2 depthCenter(vec2 uv){
  vec2 size=vec2(textureSize(sceneDepth,0));
  return (clamp(floor(uv*size+.001),vec2(0.),size-1.)+.5)/size;
}
float linearDepth(vec2 uv){
  float z=textureLod(sceneDepth,uv,0.).r;
  return clipRange.x/(1.-z+z*(clipRange.x/clipRange.y));
}
float sat(float v){return clamp(v,0.,1.);}
`

export const transport = depth + `
uniform highp sampler3D bank,portFlux;
uniform highp sampler2D bottom,unlit;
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
float horizon(vec3 p,vec3 toward,vec2 center,vec2 dir,float radius,inout vec3 bounce){
  vec2 d=projection.xy*dir*radius/max(.01,-p.z);
  vec2 uv=depthCenter(center+d*.26);
  float z=linearDepth(uv);
  vec3 a=vec3((uv-projection.zw)/projection.xy,-1.)*z-p;
  float a2=max(.000001,dot(a,a));
  float rise=dot(a,toward)*inversesqrt(a2);
  float close=1.-smoothstep(.12,1.,a2/(radius*radius));
  float nearAngle=rise*close;
  vec3 flux=min(textureLod(unlit,uv,0.).rgb,vec3(2.4));
  bounce+=flux*flux*(max(.0,nearAngle-.14)*close);
  uv=depthCenter(center+d*.79);
  z=linearDepth(uv);
  vec3 b=vec3((uv-projection.zw)/projection.xy,-1.)*z-p;
  float b2=max(.000001,dot(b,b));
  float farAngle=dot(b,toward)*inversesqrt(b2);
  return mix(nearAngle,max(nearAngle,farAngle),1.-smoothstep(.65,2.5,b2/(radius*radius)));
}
float ambient(vec3 p,vec3 ray,vec2 center,float range,float jitter,out vec3 bounce){
  bounce=vec3(0.);
  if(range<.55||range>2400.)return 1.;
  float meter=-p.z*pitch.y/projection.y;
  float radius=clamp(13.*meter,.066,19.);
  float angle=1.571*jitter;
  vec2 dir=vec2(cos(angle),sin(angle));
  float occ=0.;
  for(int j=0;j<2;j++){
    float left=horizon(p,-ray,center,dir,radius,bounce);
    float right=horizon(p,-ray,center,-dir,radius,bounce);
    occ+=max(0.,left+right-.115);
    dir=vec2(-dir.y,dir.x);
  }
  float strength=smoothstep(.55,3.,range)*(1.-smoothstep(960.,2400.,range))*border(vUV);
  bounce*=.038*strength;
  return 1.-min(.61,occ*.325)*strength;
}

// Trace toward the sun in view-space metres, from small joints out to the
// scale at which the port shadow map takes over. Reject distant occluders.
float contact(vec3 p,vec3 toward,vec3 normal,float range,float jitter){
  if(sun.y<=.0||range<1.6||range>415.)return 1.;
  // A ray aimed into the receiver intersects its own triangle. That
  // used to imprint the contact mesh's diagonals on smooth rock, even
  // on the shaded side of a ridge where there is no beam to occlude.
  float facing=dot(toward,normal);
  if(facing<=0.)return 1.;
  float bias=clamp(.00127*range,.009,.45);
  float reach=clamp(.064*range,.21,6.);
  float response=0.;
  for(int j=0;j<6;j++){
    float t=(float(j)+.64+.34*jitter)/6.;
    float lengthM=bias+reach*t*t;
    vec3 q=p+lengthM*toward;
    vec2 uv=depthCenter(screen(q));
    float z=linearDepth(uv),gap=-q.z-z;
    // Test the point above the local tangent plane as well as the
    // depth gap. At grazing angles even a half-pixel step along a flat
    // surface can change the depth much more than the contact bias.
    vec3 samplePoint=vec3((uv-projection.zw)/projection.xy,-1.)*z;
    float above=dot(samplePoint-p,normal);
    float hit=smoothstep(bias,2.2*bias,min(gap,above))*(1.-smoothstep(.45*lengthM+bias,lengthM+2.*bias,gap));
    response=max(response,hit*(1.-t*t*.77)*border(uv));
  }
  return 1.-.58*response*smoothstep(0.,.17,facing)*(1.-.72*weather.w)*smoothstep(1.6,3.5,range)*(1.-smoothstep(120.,415.,range));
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
  vec2 center=depthCenter(vUV);
  float z=linearDepth(center);
  vec3 viewPoint=vec3((center-projection.zw)/projection.xy,-1.)*z;
  vec3 normal=cross(dFdx(viewPoint),dFdy(viewPoint));
  normal*=inversesqrt(max(1.e-24,dot(normal,normal)));
  if(dot(normal,viewPoint)>0.)normal=-normal;
  float range=length(viewPoint);
  vec3 viewRay=viewPoint/max(.001,range);
  vec3 ray=mat3(cameraWorld)*viewRay;
  float jitter=noise(gl_FragCoord.xy);
  vec3 indirect;
  float occlusion=ambient(viewPoint,viewRay,center,range,jitter,indirect);
  float shade=altitudeMix>0.?contact(viewPoint,sun*mat3(cameraWorld),normal,range,jitter):1.;
  float visible=occlusion*shade;
  vec3 n=mat3(cameraWorld)*normal;
  if(n.y>.965*length(n))indirect+=reflection(viewPoint,viewRay,range,jitter);
  if(jetInfo.x>.5){
    vec2 bend=exhaustBend(ray,range);
    vec3 P=cameraWorld[3].xyz+range*ray;
    if(dot(P,P)<62.*62. || dot(bend,bend)>0.){
      vec3 base=textureLod(unlit,center,0.).rgb;
      if(dot(bend,bend)>0.){
        vec3 bent=textureLod(unlit,center+bend,0.).rgb;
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
    vec3 base=max(vec3(0.),textureLod(unlit,center,0.).rgb);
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
  // Stable horizontal strata. Advect the continuous humidity field in
  // site metres. A cloud puff is a poor displacement map for valley air:
  // its steep boundaries fold a second sample back over itself.
  mat3 strata=mat3(.000148,0.,-.000091, 0.,.00046,0., .000086,0.,.000157);
  vec3 lookup=strata*(positionLocal-drift*vec3(1.,.043,1.))+vec3(.255,.433,.208);
  vec3 delta=strata*ray;
  float voxelsPerMetre=length(delta)*float(textureSize(bank,0).x);
  float horizontal=length(ray.xz);
  for(int i=0;i<16;i++){
    if(start>=lengthM||trans<.018)break;
    float segment=min(span,lengthM-start);
    float mid=start+.5*segment;
    start+=segment;
    span=min(725.,1.46*span+7.);
    vec3 pos=positionLocal+ray*mid;
    // Filter by the length of the interval, not by a single screen
    // pixel. A far step can pass through hundreds of metres of forest.
    float footprint=segment*horizontal;
    float terrainLod=log2(max(1.,footprint/83.));
    vec3 map=textureLod(bottom,pos.xz/12288.+.5,terrainLod).rgb;
    // Blend out before clamped UVs would extrude the last row of
    // mountains and their shadows indefinitely beyond the survey.
    float rim=smoothstep(5140.,6144.,max(abs(pos.x),abs(pos.z)));
    float base=mix(dot(map.rg,vec2(4080.,15.9375)),grid.w,rim);
    float clearance=pos.y-base;
    float above=max(0.,clearance);
    if(above>weather.x*7.)continue;
    float height=above/weather.x;
    vec3 uv=lookup+delta*mid;
    float fogLod=log2(max(1.,.48*segment*voxelsPerMetre));
    float humidity=textureLod(bank,uv,fogLod).g;
    float bankNear=exp(-above*.037)*(.19+.30*wet)*smoothstep(.27,.74,humidity);
    // A cool pool collects in the lee of a ridge. It stays in place when
    // the camera turns. Wind moves the suspended moisture through it.
    float shelter=smoothstep(.02,.38,map.b)*(1.-rim);
    float extinction=.16+(.96+.41*shelter)*humidity*humidity;
    float aerosol=exp(-height*(1.18-.62*wet))*extinction+bankNear;
    // Avoid a saturated cut-out when an averaged ridge crosses the ray.
    aerosol*=smoothstep(-52.-.24*footprint,-1.,clearance);
    float penumbra=33.+.085*footprint;
    float block=smoothstep(-penumbra,1.7*penumbra,above-map.b*728.*(1.-rim));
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
    vec3 illum=indirectAir+directAir*block*(.87-.29*humidity)+lamps;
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
  float delta=(linearDepth(depthCenter(uv))-z)/(.069+.028*z);
  float k=w/(1.+delta*delta);
  sum+=textureLod(textureSampler,uv,0.)*k;
  amount+=k;
}
void main(){
  float z=linearDepth(vUV);
  vec3 base=max(vec3(0.),texture2D(plate,vUV).rgb);
  vec2 size=vec2(textureSize(sceneDepth,0));
  // At exactly 2:1 the higher of the two pixels is our representative.
  // Account for that half-pixel when gathering the four light samples.
  vec2 aligned=vUV-.5*step(abs(2.*fieldSize-size),vec2(.25))/size;
  vec2 f=fract(aligned*fieldSize-.5);
  vec2 start=aligned-f/fieldSize;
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
