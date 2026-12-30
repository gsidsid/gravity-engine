import { film } from '../aloft/shader'
import { camera, opening, response, sampling } from './glsl'
import { viewTraversal } from './trace'
import { shelter } from './rain'
import { rainReceiver } from '../renderer/rainGround.ts'
import { snowNoise } from './snow'
import { sunLookup } from './sunmap'
import { hotSkin } from './shroud'
import { COARSE } from './haze'
import { creepGLSL } from './creep'
import { whirlCount } from './dust'
import { lampsGLSL } from './lamps'
import { leafGLSL } from './leaf'
import { bodyLimit, restless } from './motion'
import { cloudGround } from '../sky/shade'
import { returnLight, returnTap, returnReceiver } from '../citykit/roadlights/returnLight'
import { carVarnish } from '../citykit/roadlights/varnish'
import { streetFacing } from '../citykit/roadlights/streetscape'
import { lineShade } from '../citykit/merchants/lineShade'
import { streetMirror, streetRelief } from '../citykit/roadlights/streetReturn'
import { terms, skyglow, reflectionPath, moonPath } from '../citykit/roadlights/radiance'
import { inversion } from '../citykit/glazing/inversion'
import { iceLight } from '../sky/approach'
import { cloudFace, cloudOnto } from '../sky/cloudscape'

const head = `
precision highp float;
precision highp int;
in vec2 vUV;
`
export const buffers = String.raw`
uniform highp sampler2D depthMap,emission;
uniform sampler2D surfaceNormal,surfaceBase,surfaceMeta;
uniform vec2 full;       // main target in pixels
// The surface belongs to the ship. Higher numbers are other moving bodies.
bool aboard(int code){return code/8==1;}
`

// The emission target is RGBA16F. Tiled land reserves negative alpha
// for forward metres divided by 16 (see groundMark). Zero is an ordinary
// surface and positive alpha still belongs to pre-lit materials.
const surfaceDepth = `
float surfaceDepth(float z,float mark){return mark<0.?-16.*mark:metres(z);}
`

/** One stochastic path for a quarter of the pixels: sun, bounce, reflection. */
const reproject = String.raw`
uniform mat4 siteBefore,shipBefore;
vec4 before(vec3 p,bool ship){return (ship?shipBefore:siteBefore)*vec4(p,1.);}
`

// Current corner in full pixels, previous projection shift in guide pixels.
const pathPixel = String.raw`
uniform vec4 pathGrid;
`

const reflectedSky = String.raw`
// The drawn sky is paler than one that would light these surfaces.
// A bright, broken overcast: level ground gets about four times as much from
// the sun as from the sky.
const float skyGain=2.9;
vec3 skyward(vec3 d,float level){
  if(skyMips<=0.)return vec3(.13,.16,.2)*shown;
  vec3 seen=textureLod(sky,d*vec3(1.,-1.,-1.),max(0.,level)).rgb;
  if(any(isnan(seen))||any(isinf(seen)))return vec3(.13,.16,.2)*shown;
  // Undo the film for the brightest channel only. One curve for each would
  // turn clouds that are nearly white into yellow and green ones.
  float m=max(seen.r,max(seen.g,seen.b));
  return min(unpack(adopt(vec3(m))).r,12.)*unpack(seen/max(m,1e-3));
}
`

export const traceShader =
  head +
  `layout(location=0) out vec4 bounce;
layout(location=1) out vec4 mirror;
layout(location=2) out vec4 guide;` +
  buffers +
  camera +
  surfaceDepth +
  sampling +
  response +
  viewTraversal +
  shelter +
  sunLookup +
  reproject +
  pathPixel +
  String.raw`
${terms}
uniform sampler2D bouncePast,guidePast;
uniform float sparing,kindled,shown;
uniform vec3 sunward,sunLight,ambientGain;
uniform samplerCube sky;
uniform float skyMips,sunSpread;
${reflectedSky}
mat3 turn;
vec3 sample_(vec3 o,vec3 d,float reach,float level,float gain,bool near,out float travelled){
  Hit h=castRay(o,d*turn_(),reach);
  travelled=h.solid<0?reach:h.t;
  // A short ray that ends under a roof has not found the sky.
  if(h.solid<0)return skyward(d,level)*gain*(near?mix(.3,1.,open(o+(d*turn_())*reach)):1.);
  Matter m=matterAt(h,d*turn_());
  vec3 n=turn*m.normal;
  vec3 at=o+(d*turn_())*h.t+m.normal*(.01+.0004*h.t);
  float facing=max(0.,dot(n,sunward));
  float lit=0.;
  if(facing>0.&&any(greaterThan(sunLight,vec3(0.)))){
    lit=traceStatic?sunFromMap(at,m.normal,true):-1.;
    if(lit<0.)lit=blocked(at,sunward*turn_(),900.)?0.:1.;
  }
  vec3 around=skyGain*skyward(normalize(n+vec3(0.,.35,0.)),skyMips-1.)*(.42+.3*max(0.,n.y));
  vec3 body=m.albedo*(1.-.8*m.metal);
  vec3 outgoing=body*(sunLight*facing*lit*.3183+around);
  if(m.metal>.2||m.rough<.3){
    vec3 r=reflect(d,n);
    // Rounding can put a head-on hit above one, and a power of less than nothing
    // has no value. The smoothing would spread that into a dark square.
    float f=.04+.96*pow(1.-clamp(-dot(d,n),0.,1.),5.);
    outgoing+=skyward(r,mix(1.,skyMips-1.,m.rough))*mix(vec3(f),m.albedo,m.metal)*.6;
  }
  return outgoing+m.glow*kindled;
}
${streetMirror}
${streetFacing}
#define STILL 26
// Read from the bits, because a compiler may assume that every number is valid.
bool broken(vec4 v){return any(equal(floatBitsToUint(v)&0x7f800000u,uvec4(0x7f800000u)));}
uniform float grounded;
// Plants, stones and other small things are not in the ray geometry. A short
// walk through the drawn depth finds them, at the height they are drawn at.
bool nearby(vec3 P,vec3 d,float reach,float thick,int steps,float shift){
  mat3 back=transpose(mat3(observer));
  vec3 a=back*(P-observer[3].xyz),b=back*d*reach;
  for(int i=0;i<steps;i++){
    float t=(float(i)+shift)/float(steps);t*=t;
    vec3 v=a+b*max(t,.004);
    if(v.z>-clip.x*1.5)return false;
    vec2 at=(v.xy/(-v.z)/lens.xy-lens.zw)*.5+.5;
    if(any(lessThan(at,vec2(0.)))||any(greaterThanEqual(at,vec2(1.))))return false;
    ivec2 c=ivec2(at*full);
    float seen=metres(texelFetch(depthMap,c,0).r),gap=-v.z-seen;
    if(gap>.0025*seen+.015&&gap<thick+.3*t*reach){
      // The ship and the port have rays of their own.
      int found=int(texelFetch(surfaceMeta,c,0).a*255.+.5);
      if(found>0&&found<8)return true;
    }
  }
  return false;
}
// What still water mirrors: banks, trunks and crowns. The ray geometry has only
// land and buildings, so the drawn picture is asked as well, and what is found
// there is lit from its own colour, light and shade. Alpha is 0 where nothing is.
vec4 mirrored_(vec3 P,vec3 d,float reach,float shift,int taps,float lit){
  mat3 back=transpose(mat3(observer));
  vec3 a=back*(P-observer[3].xyz),b=back*d;
  float last=0.,t=0.;
  for(int i=0;i<taps;i++){
    last=t;
    float u=(float(i)+shift)/float(taps);
    t=reach*u*u*u+.05;
    vec3 v=a+b*t;
    if(v.z>-clip.x*1.5)return vec4(0.);
    vec2 at=(v.xy/(-v.z)/lens.xy-lens.zw)*.5+.5;
    if(any(lessThan(at,vec2(0.)))||any(greaterThanEqual(at,vec2(1.))))return vec4(0.);
    ivec2 c=ivec2(at*full);
    float seen=metres(texelFetch(depthMap,c,0).r),gap=-v.z-seen;
    if(gap>.003*seen+.02&&gap<.5+1.6*(t-last)){
      vec4 meta=texelFetch(surfaceMeta,c,0);
      int kind=int(meta.a*255.+.5)&7;
      vec4 emitted=texelFetch(emission,c,0);
      if(kind==0||kind==5||emitted.a>.5)continue;
      vec3 n=normalOf(texelFetch(surfaceNormal,c,0)),tone=texelFetch(surfaceBase,c,0).rgb;
      vec3 around=skyGain*skyward(normalize(n+vec3(0.,.35,0.)),skyMips-1.)*(.42+.3*max(0.,n.y))*meta.b;
      float facing=kind==3?.35+.35*max(0.,dot(n,sunward)):max(0.,dot(n,sunward));
      // It fades where the walk ends, by its length or by the edge of the picture.
      vec2 rim=min(at,1.-at);
      vec3 reflected=tone*tone*(sunLight*facing*meta.g*.3183+around);
      reflected+=lit*unpack(emitted.rgb)*(kind==4?.04:kindled);
      return vec4(reflected,(1.-smoothstep(.5,1.,t/reach))*smoothstep(0.,.08,min(rim.x,rim.y)));
    }
  }
  return vec4(0.);
}
void main(){
  ivec2 p=ivec2(gl_FragCoord.xy);
  ivec2 q=min(p*2+ivec2(pathGrid.xy),ivec2(full)-1);
  traceStatic=roots.x>=0.&&commissioned(vec2(q));
  roofPresent=traceStatic;
  float z=texelFetch(depthMap,q,0).r;
  vec4 meta=texelFetch(surfaceMeta,q,0);
  int code=int(meta.a*255.+.5),kind=code&7;
  bounce=vec4(0.);mirror=vec4(0.);guide=vec4(0.);
  // The backdrop leaves depth at the clear value. With a 35 mm near
  // plane the last eight floats below one still cover 30–50 km ridges.
  if(z>=1.||kind==0)return;
  float mark=texelFetch(emission,q,0).a;
  if(mark>.5)return;
  float depth=surfaceDepth(z,mark);
  vec2 uv=(vec2(q)+.5)/full;
  vec3 eye=observer[3].xyz,P=worldAt(uv,depth),V=normalize(eye-P);
  vec3 N=normalOf(texelFetch(surfaceNormal,q,0));
  vec4 base=texelFetch(surfaceBase,q,0);
  float rough=max(.03,base.a);
  seed(p);
  turn=transpose(mat3(toSite));
  float lift=.006+.0009*depth;
  // Street fleets follow the same survey curvature as their tyres'
  // contact patch. Their temporal frame is reserved for instancing,
  // so rayOrigin's ordinary static-ground test cannot restore it.
  vec3 from=rayOrigin(P,P+N*lift+V*lift*.5,code);
  if(traceStatic&&streetLens.x>.01&&code/8==${restless})from.y+=dot(P.xz,P.xz)*chartBend;
  float sun=0.;
  if((dot(N,sunward)>0.||kind==3)&&any(greaterThan(sunLight,vec3(0.)))){
    vec2 u=stratum(gl_FragCoord.xy,1.);
    float r=sqrt(u.x)*sunSpread,t=6.2831853*u.y;
    vec3 l=normalize(basis(sunward)*vec3(r*cos(t),r*sin(t),1.));
    // Small rails and bolts close to the camera cast precise shadows.
    sun=depth<85.||!traceStatic?-1.:sunFromMap(from,kind==3?sunToward:N*turn_(),false);
    bool shaded=grounded>.5&&!aboard(code)&&kind!=3&&nearby(P+N*lift,l,clamp(.12*depth,1.5,60.),clamp(.05*depth,.4,8.),14,stratum(gl_FragCoord.xy,5.).x);
    if(shaded)sun=0.;
    else if(sun<0.)sun=blocked(from,l*turn_(),6000.)?0.:1.;
    else if(sun>0.&&blockedByMovers(from,l*turn_(),1500.))sun=0.;
  }
  float far;
  // Where past frames already agree on the bounce light, every second pixel
  // rests for a frame. A negative length says so.
  bool rest=false;
  if(sparing>.5&&((p.x+p.y+int(mod(frame,4096.))/4)&1)==0){
    vec4 c=before(P,aboard(code));
    ivec2 size=textureSize(guidePast,0);
    vec2 past=c.w>0.?c.xy/c.w*.5+.5:vec2(0.);
    ivec2 t=ivec2(floor(clamp(past,0.,1.)*vec2(size)+pathGrid.zw));
    if(c.w>0.&&t.x>0&&t.y>0&&t.x<size.x-1&&t.y<size.y-1){
      vec4 old=texelFetch(guidePast,t,0);
      rest=old.z!=0.&&(old.z<0.)==aboard(code)&&abs(abs(old.z)-c.w)<.015*c.w+.03&&dot(octDecode(old.xy),N)>.93&&texelFetch(bouncePast,t,0).a>15.;
    }
  }
  vec3 light=vec3(0.);
  if(rest)bounce=vec4(0.,0.,0.,-1.);
  else{
  vec3 d=cosineLobe(N,stratum(gl_FragCoord.xy,2.));
  light=sample_(from,d,40.,skyMips*.62,skyGain,true,far);
  // What stands close by hides the sky and gives back a little of its own.
  if(grounded>.5&&!aboard(code)&&nearby(P+N*lift,d,clamp(.09*depth,1.5,14.),clamp(.05*depth,.4,7.),8,stratum(gl_FragCoord.xy,6.).x))light*=.12;
  ${moonPath}
  // Light that enters foam and water in the open spreads below the surface and
  // comes out again in the shade of a ship.
  if(kind==5||kind==6)light=mix(light,skyward(N,skyMips-1.)*skyGain,kind==6?.5:.35);
  // Below zero, the smoothing would divide by nothing.
  light=max(light,vec3(0.));light*=min(1.,6./max(.001,luminance(light)));
  bounce=vec4(light,far);
  }
  if(rough<.45||kind==2||kind==5){
    vec3 r=glossLobe(V,N,rough,stratum(gl_FragCoord.xy,3.));
    if(dot(r,N)<=0.)r=reflect(-V,N);
    // The sea mirrors hills from far away however rough it is. A shorter ray
    // would end in the sky and draw a line on the water where it does.
    vec3 seen=sample_(from,r,rough<.2||kind==5?1600.:160.,rough*skyMips*.8,1.25,false,far);
    if(kind==5&&grounded>.5){
      vec4 near_=mirrored_(P+N*lift,r,min(140.,20.+4.*depth),stratum(gl_FragCoord.xy,7.).x,STILL,urbanNight.x);
      // Where the walk leaves the picture, what hides the sky over the water still hides it.
      seen=mix(seen*smoothstep(.2,.8,meta.b),near_.rgb,near_.a);
    }
    ${reflectionPath}
    seen=max(seen,vec3(0.));seen*=min(1.,14./max(.001,luminance(seen)));
    mirror=vec4(seen,min(far,3000.));
  }else mirror=rest?vec4(0.,0.,0.,-1.):vec4(light,60.);
  // One path without a value would blot out a whole square once it is smoothed.
  // It counts as resting instead, and the past or the neighbours stand in.
  if(broken(bounce))bounce=vec4(0.,0.,0.,-1.);
  if(broken(mirror))mirror=vec4(0.,0.,0.,-1.);
  guide=vec4(octEncode(N),(aboard(code)?-1.:1.)*min(depth,65000.),sun);
}`.replaceAll('turn_()', 'turn')

/** Blend this frame's paths into those of the same surface last frame. */
export const gatherShader =
  head +
  `layout(location=0) out vec4 bounce;
layout(location=1) out vec4 mirror;
layout(location=2) out vec4 guide;` +
  camera +
  reproject +
  pathPixel +
  String.raw`
uniform sampler2D bounceNow,mirrorNow,guideNow,bouncePast,mirrorPast,guidePast,surfaceBase;
uniform vec2 full;
uniform float reset,moving;
void main(){
  ivec2 p=ivec2(gl_FragCoord.xy);
  vec4 g=texelFetch(guideNow,p,0),b=texelFetch(bounceNow,p,0),m=texelFetch(mirrorNow,p,0);
  bool rest=b.a<0.,dull=m.a<0.;
  guide=g;bounce=vec4(b.rgb,1.);mirror=m;
  if(g.z==0.)return;
  vec4 lentB=vec4(0.),lentM=vec4(0.);
  ivec2 q=min(p*2+ivec2(pathGrid.xy),ivec2(full)-1);
  float rough=texelFetch(surfaceBase,q,0).a;
  vec3 P=worldAt((vec2(q)+.5)/full,abs(g.z)),N=octDecode(g.xy);
  vec4 c=before(P,g.z<0.);
  vec2 size=vec2(textureSize(guidePast,0));
  vec2 uv=c.w>0.?c.xy/c.w*.5+.5:vec2(0.);
  // Range of the current neighbourhood, for reflections and the sun.
  vec3 lo=m.rgb,hi=m.rgb;float sLo=g.w,sHi=g.w,sMean=0.,total=0.;
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
    ivec2 t=clamp(p+ivec2(x,y),ivec2(0),ivec2(size)-1);
    vec4 gg=texelFetch(guideNow,t,0);
    if(gg.z==0.||abs(gg.z-g.z)>.04*abs(g.z))continue;
    vec4 v=texelFetch(mirrorNow,t,0),e=texelFetch(bounceNow,t,0);
    if(e.a>=0.)lentB+=vec4(e.rgb,1.);
    if(v.a>=0.){
      lentM+=vec4(v.rgb,1.);
      if(dull&&lentM.a<1.5){lo=v.rgb;hi=v.rgb;}
      lo=min(lo,v.rgb);hi=max(hi,v.rgb);
    }
    sLo=min(sLo,gg.w);sHi=max(sHi,gg.w);
    sMean+=gg.w;total+=1.;
  }
  vec4 sumB=vec4(0.),sumM=vec4(0.);float sumS=0.,w=0.;
  if(reset<.5&&c.w>0.&&all(greaterThan(uv,vec2(0.)))&&all(lessThan(uv,vec2(1.)))){
    vec2 at=uv*size+pathGrid.zw-.5,f=fract(at);
    ivec2 i=ivec2(floor(at));
    for(int j=0;j<4;j++){
      ivec2 s=ivec2(j&1,j>>1),t=clamp(i+s,ivec2(0),ivec2(size)-1);
      vec4 old=texelFetch(guidePast,t,0);
      if(old.z==0.||(old.z<0.)!=(g.z<0.))continue;
      float gap=abs(abs(old.z)-c.w);
      if(gap>.03*c.w+.05||dot(octDecode(old.xy),N)<.86)continue;
      float a=(s.x==1?f.x:1.-f.x)*(s.y==1?f.y:1.-f.y)+.001;
      vec4 prevB=texelFetch(bouncePast,t,0),prevM=texelFetch(mirrorPast,t,0);
      if(any(isnan(prevB))||any(isinf(prevB))||any(isnan(prevM))||any(isinf(prevM)))continue;
      sumB+=a*prevB;
      sumM+=a*prevM;
      sumS+=a*old.w;w+=a;
    }
  }
  // A resting pixel without a usable past borrows from its neighbours.
  if(rest&&w<=.01)bounce=vec4(lentB.rgb/max(1.,lentB.a),1.);
  if(dull){m=vec4(lentM.rgb/max(1.,lentM.a),60.);mirror=m;}
  if(w>.01){
    sumB/=w;sumM/=w;sumS/=w;
    float n=min(sumB.a+1.,moving>.5?28.:256.);
    if(rest){n=sumB.a;bounce=sumB;}
    else bounce=vec4(mix(sumB.rgb,b.rgb,1./n),n);
    float gloss=moving>.5?mix(.34,.09,smoothstep(.02,.4,rough)):0.;
    vec3 pastM=moving>.5?clamp(sumM.rgb,lo-(hi-lo)*.25,hi+(hi-lo)*.25):sumM.rgb;
    mirror=vec4(mix(pastM,m.rgb,dull&&lentM.a<.5?0.:max(1./n,gloss)),mix(sumM.a,m.a,.2));
    float pastS=moving>.5?clamp(sumS,sLo,sHi):sumS;
    guide.w=mix(pastS,g.w,max(1./n,moving>.5?.12:0.));
  }
}`

/** Edge-stopping wavelet. Bounce light spreads widely, the sun's penumbra and
 * reflections only as far as their own blur allows. */
export const smoothShader =
  head +
  `layout(location=0) out vec4 bounce;
layout(location=1) out vec4 mirror;` +
  camera +
  String.raw`
uniform sampler2D bounceMap,mirrorMap,guideMap,countMap,surfaceBase,surfaceMeta;
uniform vec2 full,streetLens,pathCorner;
uniform float stride,level;
float lum(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
void main(){
  ivec2 p=ivec2(gl_FragCoord.xy),size=textureSize(guideMap,0);
  vec4 g=texelFetch(guideMap,p,0),b=texelFetch(bounceMap,p,0),m=texelFetch(mirrorMap,p,0);
  // The first level moves the sun's visibility into the bounce alpha.
  if(level<.5)b.a=g.w;
  bounce=b;mirror=m;
  if(g.z==0.)return;
  float count=texelFetch(countMap,p,0).a;
  vec3 N=octDecode(g.xy);
  ivec2 o=ivec2(pathCorner);
  ivec2 q=min(p*2+o,ivec2(full)-1);
  float depth=abs(g.z),rough=texelFetch(surfaceBase,q,0).a;
  // At grazing incidence a street light is a very narrow target. Samples
  // next to one another can differ by orders of magnitude on the *same*
  // pool. A luminance rejection test mistakes every such return for an
  // edge. Reconstruct that energy in the receiving plane instead.
  float road=0.,lacquer=0.,enamel=0.;
  int receiver=0;
  if(streetLens.x>.01&&depth<91.&&rough<.44){
    vec4 material=texelFetch(surfaceMeta,q,0);
    receiver=int(material.a*255.+.5);
    if(receiver==1||receiver==7)road=streetLens.x*smoothstep(.10,.68,streetLens.y)
      *smoothstep(.83,.985,N.y)*(1.-smoothstep(.223,.365,rough))*(1.-smoothstep(55.,91.,depth));
    if(receiver>=249)lacquer=streetLens.x*(1.-smoothstep(22.,39.,depth))
      *(1.-smoothstep(.31,.44,rough));
    // Unheated moving bodywork. Preserve the much narrower response of
    // clear glass, lenses, cut metal and the heated showroom batches.
    if(receiver==249)enamel=lacquer*smoothstep(.043,.102,material.r)
      *(1.-smoothstep(.27,.47,material.r))*smoothstep(.094,.136,rough);
  }
  vec2 up=vec2(observer[0].y,observer[1].y);
  up*=inversesqrt(max(dot(up,up),.00001));
  float pixel=depth*lens.y*4./full.y;
  float l=lum(b.rgb),loose=mix(4.,1.1,min(1.,count/24.));
  vec4 sb=b*.14,sm=m*.14;float wb=.14,ws=.14,wm=.14,sun=b.a*.14;
  vec3 P=vec3(viewRay((vec2(p)+.5)/vec2(size)).xy*depth,-depth);
  float glossy=smoothstep(.03,.45,rough)*min(1.,.25+m.a*.08);
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
    if(x==0&&y==0)continue;
    ivec2 t=p+ivec2(x,y)*int(stride);
    if(any(lessThan(t,ivec2(0)))||any(greaterThanEqual(t,size)))continue;
    vec4 h=texelFetch(guideMap,t,0);
    if(h.z==0.||(h.z<0.)!=(g.z<0.))continue;
    vec3 M=octDecode(h.xy);
    float near=clamp(dot(N,M),0.,1.);
    float plane=abs(h.z)-depth;
    // Depth slope expected from the surface's own tilt.
    vec3 ray=viewRay((vec2(t)+.5)/vec2(size));
    vec3 Q=ray*abs(h.z);
    float offPlane=abs(dot(Q-P,N*mat3(observer)));
    float e=pow(near,24.)*exp(-offPlane/(pixel*1.5+.0025*depth));
    float k=(x==0||y==0)?.12:.075;
    vec4 c=texelFetch(bounceMap,t,0);
    float s=level<.5?h.w:c.a;
    float w=k*e*exp(-abs(lum(c.rgb)-l)/(loose*(.06+l)));
    int target=0;
    if(road+lacquer>.01&&near>.82)
      target=int(texelFetch(surfaceMeta,min(t*2+o,ivec2(full)-1),0).a*255.+.5);
    if(enamel>.01){
      // At a pressed shoulder the shading normal turns faster than the
      // steel. Rejecting the next row there leaves a strip of isolated
      // samples from the cosine lobe. Integrate that broad return over
      // the plate; keep the sun, clear coat and pigment at full contrast.
      float share=0.;
      if(target==receiver){
        // Bias the footprint towards the centre at each octave. A
        // lightly tapered tent suppresses the previous alternating
        // rows before the next stride skips every other sample.
        float kernel=(x==0||y==0)?.078:.036;
        float spread=1.-.79*smoothstep(.012,.024,pixel);
        float range=abs(lum(c.rgb)-l)/(loose*(.06+l));
        float fall=exp(-offPlane/(pixel*2.33+.0035*depth)-range*.22);
        share=mix(w,kernel*fall*pow(near,13.),spread);
      }
      w=mix(w,share,enamel);
    }
    sb+=vec4(c.rgb,0.)*w;wb+=w;
    if(level<2.5){float u=k*e*exp(-abs(s-b.a)*(level<.5?1.:3.));sun+=s*u;ws+=u;}
    vec4 r=texelFetch(mirrorMap,t,0);
    float v=k*pow(near,mix(400.,24.,glossy))*e*glossy*exp(-abs(lum(r.rgb)-lum(m.rgb))/(2.5*(.1+lum(m.rgb))));
    if(road+lacquer>.01&&near>.82){
      if(target==receiver){
        // Each level doubles the stride. Reconstruct the footprint first,
        // then taper across it, retaining a longer tail along projected up.
        float along=dot(up,normalize(vec2(float(x),float(y))));
        float tail=along*along;
        float axis=level<.5?1.:level<1.5?.55+.45*tail:level<2.5?.105+.69*tail*tail:.285*tail*tail;
        float film=pow(near,18.)*exp(-offPlane/(.009+2.18*pixel+.0018*depth));
        float coat=pow(near,52.)*e*(level<.5?.92:level<1.5?.46:.041);
        v=mix(v,k*(road*film*axis+lacquer*coat)/max(.01,road+lacquer),max(road,lacquer));
      }else v*=1.-max(road,lacquer);
    }
    // What a dull surface beside smooth water or metal sends back is not what
    // the smooth one mirrors. It would shine as a pale rim around it.
    if(rough<.3&&v>0.){
      float other=texelFetch(surfaceBase,min(t*2+o,ivec2(full)-1),0).a;
      v*=1.-smoothstep(.1,.3,other-rough);
    }
    sm+=r*v;wm+=v;
  }
  bounce=vec4(sb.rgb/wb,sun/ws);
  mirror=sm/wm;
}`

// Share of light lost per km near the ground. In rain, snow and fog a dark
// object is gone at the distance of sight, which takes 3.9 (Koschmieder). Clear
// air keeps the thinner haze that the views were drawn with.
const haze = String.raw`
uniform vec4 airMass;    // haze per km at the ground, wetness, sight in km, ground height
float murk(){return mix(3.9,1.35,smoothstep(4.,20.,airMass.z))/airMass.z;}
float skyPath(float up){return 1.35*exp(-max(0.,(observer[3].y-airMass.w)*.00074))/max(.03,up);}
`

export const streetReturnShader = (head + buffers + camera + response + returnLight)
  .replaceAll('COARSE', String(COARSE))

/** Shade the frame. Older materials pass through with their drawn colour. */
export const shadeShader = (
  head +
  `layout(location=0) out vec4 outColor;` +
  buffers +
  camera +
  surfaceDepth +
  response +
  hotSkin +
  lampsGLSL +
  leafGLSL +
  snowNoise +
  cloudGround +
  haze +
  String.raw`
${terms}
${skyglow}
uniform sampler2D bounceMap,mirrorMap,guideMap;
uniform vec3 sunward,sunLight,fogTint;
uniform samplerCube sky;
uniform sampler2D pools,poolWays,nearLight;
uniform float pooled;           // whether lamps light the surfaces around them
uniform float kindled;          // brightness of windows and lamp light
uniform float skyMips,shown;    // brightness of things painted for daylight
uniform float fogDensity,view;
uniform vec3 cloudLens;  // the eye in the chart of the clouds, km
// Light lost and gained between the lens and a surface. Haze thins with
// height, so a summit stays clearer than the valley floor below it. Blue is
// scattered out first, and haze near the sun glows.
// Clear haze has the colour it was painted with. Thick fog is lit from all
// sides and takes the mean of the sky, so it follows the hour and the clouds.
vec3 fogLight(vec3 ray){
  vec3 painted=unpack(adopt(fogTint))*.82*shown;
  if(skyMips<=0.||airMass.z>20.)return painted;
  vec3 d=normalize(vec3(ray.x,.45*length(ray.xz)+1e-3,ray.z));
  vec3 open=min(unpack(adopt(textureLod(sky,d*vec3(1.,-1.,-1.),skyMips-1.).rgb)),vec3(4.));
  return mix(open,painted,smoothstep(4.,20.,airMass.z));
}
float brightness(vec3 d){
  return luminance(unpack(adopt(textureLod(sky,d*vec3(1.,-1.,-1.),skyMips-1.5).rgb)));
}
// Kilometres of ground air on the way.
float airPath(vec3 P,vec3 eye){
  float km=length(P-eye)*.001;
  float top=max(0.,(eye.y-airMass.w)*.00074),foot=max(0.,(P.y-airMass.w)*.00074);
  float dh=foot-top;
  float thin=abs(dh)<.01?exp(-.5*(top+foot)):(exp(-top)-exp(-foot))/dh;
  return km*thin;
}
vec3 throughAir(vec3 light,vec3 P,vec3 eye){
  vec3 ray=P-eye;
  float km=length(ray)*.001;
  float low=airPath(P,eye),fair=smoothstep(4.,20.,airMass.z);
  // Drops and flakes are far larger than a wavelength and take all colours alike.
  vec3 depth=(km*.022+(.05+murk()+.09*airMass.y)*low)*mix(vec3(1.),vec3(.72,.96,1.38),fair);
  // Fair weather leaves a thin grey haze near the ground. The air itself, eight
  // kilometres deep, scatters by the fourth power of the wavelength, so ranges
  // turn blue with distance and pale only at the horizon. Dusty air stays as it is.
  float up=max(0.,.5*(P.y+eye.y)-airMass.w);
  vec3 clean=(.012+.35*murk()+.09*airMass.y)*low+km*exp(-up*.000125)*vec3(.0073,.0169,.0414);
  depth=mix(depth,clean,fair*(1.-smoothstep(.05,.2,fogTint.r-fogTint.b)))*airMass.x;
  vec3 left=exp(-depth);
  float toward=max(0.,dot(ray/max(.001,km*1000.),sunward));
  // Clouds that rain or snow hide the sun and with it the bright air around it.
  vec3 glow=fogLight(ray)+sunLight*(.012+(1.-.95*min(1.,2.*airMass.y))*(.05*pow(toward,6.)+.07*pow(toward,40.)));
  // Someone high up looks through the air against dark ground and dark sky, not
  // against the bright horizon: it glows about half as much.
  float over=smoothstep(1200.,7000.,eye.y-airMass.w)*smoothstep(.02,.4,-ray.y/max(.001,km*1000.));
  glow*=1.-.55*over;
  return light*left+glow*(1.-left);
}
uniform mat4 toSite;
uniform vec4 dust;       // fine dust: loss per km at the ground, one over its depth in m, how far the wind has blown it
uniform vec4 dustTone;   // colour, and the height of the ground near the ship
uniform vec2 fogBank;    // fog: loss per km at the ground, one over the height over which it thins
uniform vec4 whirls[WHIRLS];   // dust devils: foot, height
uniform vec4 whirlTurn[WHIRLS];// lean, strength, turn
${inversion}
// Light that dust sends to the lens. Its grains are larger than the waves of
// light: they throw most of it ahead, so the air blazes around the sun and is
// dull with the sun behind the lens.
vec3 dustGlow(vec3 ray){
  float toward=max(0.,dot(ray,sunward));
  vec3 around=min(unpack(adopt(textureLod(sky,vec3(ray.x,-.6,-ray.z),skyMips-1.).rgb)),vec3(4.));
  return dustTone.rgb*((skyMips>0.?around:unpack(adopt(fogTint)))*1.15+sunLight*(.1+.1*toward*toward+.32*pow(toward,9.)));
}
// Kilometres of ground air on the way through a layer that thins with height.
float layerPath(vec3 P,vec3 eye,vec3 ray,float km,float thins,bool open){
  float top=max(0.,eye.y-dustTone.w)*thins;
  if(open)return .001/thins*exp(-top)/max(.035,ray.y);
  float foot=max(0.,P.y-dustTone.w)*thins,dh=foot-top;
  return km*(abs(dh)<.01?exp(-.5*(top+foot)):(exp(-top)-exp(-foot))/dh);
}
// Fog lies in banks over the lowest ground, bright where the sun comes through.
vec3 throughFog(vec3 light,vec3 P,vec3 eye,bool open){
  if(fogBank.x<=0.)return light;
  vec3 ray=P-eye;float km=length(ray)*.001;ray/=max(1e-4,km*1000.);
  vec2 at=(eye+ray*min(km*1000.,900.)*.6).xz-dust.zw;
  float banks=.45+1.1*(.6*smoothed(at*.0021+3.)+.4*smoothed(at*.0072));
  float left=exp(-fogBank.x*banks*layerPath(P,eye,ray,km,fogBank.y,open));
  float toward=max(0.,dot(ray,sunward));
  return light*left+(fogLight(ray)+sunLight*(.03+.05*toward*toward+.2*pow(toward,12.)))*(1.-left);
}
vec3 throughDust(vec3 light,vec3 P,vec3 eye,bool open){
  light=throughFog(light,P,eye,open);
  if(dust.x<=0.)return light;
  vec3 ray=P-eye;float km=length(ray)*.001;ray/=max(1e-4,km*1000.);
  float path=layerPath(P,eye,ray,km,dust.y,open);
  // Wind lifts it in patches, a few hundred metres to kilometres wide.
  vec2 at=(eye+ray*min(km*1000.,2600.)*.6).xz-dust.zw;
  float patchy=.62+.76*(.6*smoothed(at*.0007)+.4*smoothed(at*.0023+7.));
  vec3 left=exp(-dust.x*path*patchy*vec3(.92,1.,1.12));
  return light*left+dustGlow(ray)*(1.-left);
}
// A whirl of hot air over bare ground, drawn as a leaning column of dust. The
// ray crosses it once, so its middle stands for the whole crossing.
vec3 throughWhirls(vec3 light,vec3 P,vec3 eye){
  vec3 d=P-eye;
  float far=length(d);d/=max(.01,far);
  for(int i=0;i<WHIRLS;i++){
    vec4 t=whirlTurn[i];
    if(t.z<=.003)continue;
    // Heights count from the foot, and the radius goes with the height.
    vec3 e=eye-vec3(0.,whirls[i].y,0.);
    vec4 w=vec4(whirls[i].xz,.05*whirls[i].w,whirls[i].w);
    vec3 to=vec3(w.x,0.,w.y)-e;
    float flat_=max(1e-3,dot(d.xz,d.xz)),k=dot(to.xz,d.xz)/flat_;
    // Its axis leans with the wind, so find the height first and then the axis there.
    vec3 q=e+d*k;
    float up=clamp(q.y/w.w,0.,1.);
    vec2 axis=w.xy+t.xy*q.y+w.z*.55*up*vec2(sin(up*7.+t.w*.31),cos(up*6.+t.w*.27));
    k=dot(axis-e.xz,d.xz)/flat_;
    float wide=w.z*(.45+.35*up+1.9*up*up+1.9*exp(-up*13.));
    if(k<0.||k-wide>far)continue;
    q=e+d*k;up=q.y/w.w;
    if(up<-.02||up>1.)continue;
    float side=(q.x-axis.x)*d.z-(q.z-axis.y)*d.x;side/=sqrt(flat_)*wide;
    if(abs(side)>=1.)continue;
    float around=asin(side);
    // Threads wind upward and the near wall runs across the far one.
    float near_=smoothed(vec2(around*2.2+t.w*2.1,q.y/w.z*.5-around*1.1-t.w*.7)+float(i)*17.);
    float back=smoothed(vec2(-around*2.6+t.w*2.1,q.y/w.z*.7+around*1.3-t.w*.7)+float(i)*29.);
    float rim=1.-side*side,hollow=mix(1.,.62,smoothstep(.0,1.,rim)*(1.-up));
    float thick=(.25+1.1*near_*near_+.6*back)*rim*sqrt(rim)*hollow*(1.-smoothstep(.45,1.,up))*(1.+.9*exp(-up*7.))*smoothstep(-.02,.05,up+.05*near_);
    float lost=(1.-exp(-3.2*t.z*thick))*clamp((far-k+wide)/(2.*wide),0.,1.);
    // The sun lights one side of the column, and dust in front of dust is brighter.
    vec2 ahead=d.xz/sqrt(flat_),wall=vec2(ahead.y,-ahead.x)*side-ahead*sqrt(max(0.,rim));
    float lit=.5+.5*dot(wall,sunward.xz);
    light=mix(light,dustGlow(d)*(.62+.35*near_)+dustTone.rgb*sunLight*.34*lit*lit*(.6+.8*near_),lost);
  }
  return light;
}
` +
  creepGLSL +
  String.raw`
vec3 lobe(vec3 f0,float rough,float nv){
  // Split-sum approximation (Karis).
  vec4 r=rough*vec4(-1.,-.0275,-.572,.022)+vec4(1.,.0425,1.04,-.04);
  float a=min(r.x*r.x,exp2(-9.28*nv))*r.x+r.y;
  vec2 k=vec2(-1.04,1.04)*a+r.zw;
  return f0*k.x+k.y;
}
${reflectedSky}
${streetFacing}
${carVarnish}
${streetRelief}
${lineShade}
int kindAt(ivec2 t){return int(texelFetch(surfaceMeta,min(t,ivec2(full)-1),0).a*255.+.5)&7;}
void main(){
  ivec2 q=ivec2(gl_FragCoord.xy);
  vec4 drawn=texelFetch(emission,q,0);
  vec4 meta=texelFetch(surfaceMeta,q,0);
  int code=int(meta.a*255.+.5),kind=code&7;
  // Materials from before this pipeline draw finished light over the target
  // and leave the surface behind them in the other three.
  float far=texelFetch(depthMap,q,0).r,depth=surfaceDepth(far,drawn.a);
  vec3 P=worldAt((vec2(q)+.5)/full,depth),eye=observer[3].xyz,V=normalize(eye-P);
  vec3 plain=normalize(cross(dFdx(P),dFdy(P))+1e-9);
  // The vehicle may be centimetres from the lens but kilometres from
  // chart zero. Differencing world XYZ then stair-steps its diffuse sky
  // return. Device depth is affine on a projected triangle. In camera
  // rays (u,v,-1), reciprocal distance is proportional to
  //   1 - far + near/(horizon-near).
  // Its two derivatives give the plane normal directly. Differentiate
  // on a full quad, before rejecting the other receivers in that quad.
  if(streetLens.x>.01&&skyMips>0.){
    vec2 change=vec2(dFdx(far),dFdy(far));
    if(code==249&&depth<39.&&drawn.a==0.){
      vec2 slope=change*(.5*full/lens.xy);
      float axis=1.-far+clip.x/(clip.y-clip.x);
      vec2 projected=viewRay((vec2(q)+.5)/full).xy;
      vec3 panel=normalize(mat3(observer)*vec3(slope,axis+dot(slope,projected)));
      if(dot(panel,plain)<0.)panel=-panel;
      float settle=smoothstep(.01,.35,streetLens.x)*(1.-smoothstep(19.,39.,depth));
      plain=normalize(mix(plain,panel,settle));
    }
  }
  if(kind==0||drawn.a>.5){
    vec3 light=adopt(drawn.rgb);
    // Heavy snow, rain or dust also hides the sky. In clear air it has its haze.
    float thick=murk()-.25;
    bool open=kind==0&&far>=.999999;
    // The sky knows the hour. Everything else here is painted for daylight and
    // has the haze of a clear day.
    if(!open)light=pack(unpack(light)*shown);
    if(airMass.x>0.&&thick>0.){
      float lost=thick*(open?skyPath(-V.y):airPath(P,eye));
      light=pack(mix(fogLight(P-eye)+sunLight*.012,unpack(light),exp(-lost)));
    }
    if(airMass.x>0.&&dust.x+fogBank.x>0.)light=pack(throughWhirls(throughDust(unpack(light),P,eye,open),P,eye));
    if(cityLayer.x>0.)light=pack(throughCity(unpack(light),P,eye,open));
    if(cityLayer.y>0.&&open){
      float y=(mat3(toSite)*(-V)).y;
      light=pack(snowReturn(unpack(light),1.-smoothstep(.12,.55,y)));
    }
    if(urbanNight.x>0.)light=pack(unpack(light)+cityVeil(P,eye,open));
    outColor=vec4(light,1.);return;
  }
  vec3 N=normalOf(texelFetch(surfaceNormal,q,0));
  vec4 base=texelFetch(surfaceBase,q,0);
  vec3 albedo=base.rgb*base.rgb;
  float rough=max(.03,base.a),metal=meta.r,ao=meta.b;
  // Joint upsampling from the quarter-resolution paths.
  ivec2 size=textureSize(guideMap,0);
  vec2 at=(vec2(q)+.5)*.5-.5,f=fract(at);
  ivec2 i=ivec2(floor(at));
  vec4 b=vec4(0.),m=vec4(0.);float w=0.;
  vec4 nb=vec4(0.),nm=vec4(0.);float least=1e9;
  for(int j=0;j<4;j++){
    ivec2 s=ivec2(j&1,j>>1),t=clamp(i+s,ivec2(0),size-1);
    vec4 g=texelFetch(guideMap,t,0);
    if(g.z==0.||(g.z<0.)!=aboard(code))continue;
    float gap=abs(abs(g.z)-depth)/depth+.4*(1.-clamp(dot(octDecode(g.xy),N),0.,1.));
    vec4 bb=texelFetch(bounceMap,t,0),mm=texelFetch(mirrorMap,t,0);
    float k=((s.x==1?f.x:1.-f.x)*(s.y==1?f.y:1.-f.y)+.02)*exp(-gap*60.);
    // What the mud beside water mirrors would shine as a pale rim around it.
    if(kind==5&&(kindAt(t*2)!=5||kindAt(t*2+1)!=5)){k*=.01;gap+=1.;}
    b+=bb*k;m+=mm*k;w+=k;
    if(gap<least){least=gap;nb=bb;nm=mm;}
  }
  if(w>1e-4){b/=w;m/=w;}
  else if(least<.3){b=nb;m=nm;}
  else{
    // Thin silhouettes have no matching sample in some 2x2 phases.
    // Give them their own probe light until one is available.
    vec3 ambient=vec3(.13,.16,.20)*shown;
    if(skyMips>0.)ambient=unpack(adopt(textureLod(sky,N*vec3(1.,-1.,-1.),max(0.,skyMips-1.)).rgb));
    b=vec4(2.9*ambient,1.);m=vec4(ambient,1.);
  }
  // The paths are few and shared between neighbours, which wears the relief of
  // the ground away. What the sky and the land send to this very slope, against
  // the plain one below it, brings part of it back. Far away the steps of the
  // depth are larger than a pixel, so there the plain slope is the mean of the
  // slopes around.
  if(kind==1&&!aboard(code)&&skyMips>0.){
    if(dot(plain,V)<0.)plain=-plain;
    if(depth>600.){
      vec3 mean=N;
      for(int j=0;j<10;j++){
        // Two rings of five, 6 and 15 pixels wide at 900 lines.
        float turn=float(j)*1.2566+(j<5?0.:.628),reach=(j<5?6.:15.)*full.y/900.;
        ivec2 t=clamp(q+ivec2(round(reach*vec2(cos(turn),sin(turn)))),ivec2(0),ivec2(full)-1);
        int c=int(texelFetch(surfaceMeta,t,0).a*255.+.5);
        if((c&7)==1&&!aboard(c)&&abs(metres(texelFetch(depthMap,t,0).r)-depth)<.1*depth)
          mean+=normalOf(texelFetch(surfaceNormal,t,0));
      }
      plain=normalize(mix(plain,normalize(mean),smoothstep(600.,1200.,depth)));
    }
    float gain=(brightness(N)+.02)/(brightness(plain)+.02);
    if(dot(plain,N)>.3)b.rgb*=clamp(pow(gain,.9),.42,1.9);
  }
  // Leaves of a crown, a fern or a tuft point every way, so no view of them
  // is a glancing one.
  float nv=clamp(dot(N,V),kind==3?.5:.02,1.),nl=clamp(dot(N,sunward),0.,1.);
  vec3 f0=kind==5?vec3(metal):mix(vec3(.04),albedo,metal),body=albedo*(1.-metal);
  float contact=1.;
  if(streetLens.x>.01&&depth<59.&&!aboard(code)&&kind!=3&&kind!=5&&kind!=6){
    contact=mix(1.,streetContact(q,N,depth,code,surfaceMeta),streetLens.x*(1.-smoothstep(33.,59.,depth)));
    ao*=contact;
    // References from the diffuse hemisphere replace unresolved sharp
    // return paths on rubber, seals and textured carbon. Keep the sharp
    // lobe on glass, lacquer, metal edges and standing water.
    if(code>=249){
      float coarse=smoothstep(.215,.497,rough);
      vec3 broad=max(vec3(0.),b.rgb*.92);
      m.rgb=mix(m.rgb,broad,coarse*(1.-.48*metal));
    }
  }
  float open_=b.a;
  if(open_>0.)open_*=cloudShade(cloudLens+(P-eye)*.001,sunward);
  float sun=open_*meta.g;
  vec3 H=(V+sunward)/max(1e-5,length(V+sunward));
  float nh=clamp(dot(N,H),0.,1.),vh=clamp(dot(V,H),0.,1.),a=rough*rough,a2=max(1e-5,a*a);
  // Specular antialiasing by the normal's screen-space spread is done by the
  // surface; here the lobe only has the sun's own width added.
  a2=max(a2,2.2e-5);
  float dd=nh*nh*(a2-1.)+1.;
  float D=a2/(3.14159*dd*dd);
  float G=.5/max(1e-4,nl*sqrt(nv*nv*(1.-a2)+a2)+nv*sqrt(nl*nl*(1.-a2)+a2));
  // Stones and pores shade each other at a glancing view.
  float edge=mix(1.,.2,smoothstep(.35,.85,rough)*(1.-metal));
  vec3 F=f0+max(vec3(0.),vec3(edge)-f0)*pow(max(0.,1.-vh),5.);
  // Hardly anything shines through what lies on a lamp or a window.
  vec3 light=unpack(drawn.rgb)*(kind==4?.04:kindled);
  if(drawn.a<=-1.&&drawn.a> -8.&&(code==1||code==7)&&depth<18.&&streetLens.x>.01)
    light*=mix(1.,lineVisibility(q,N,depth,-drawn.a),streetLens.x);
  // Fixed room lights are folded into the G-buffer with luminous trim.
  // The light striking a shelf still has to reach the space under it.
  // Only attenuate the reflected part on static opaque stock. Retain
  // the full output of diodes, text, vehicle optics and window sources.
  if((code==1||code==7)&&contact<.999){
    float returned=1.-smoothstep(.64,2.2,luminance(light)/(.014+luminance(albedo)));
    light*=mix(1.,contact,.93*returned);
  }
  // The leaves of one spray share a normal here but point every way in truth:
  // leafSun spreads their shine, so a crown never flashes as one mirror.
  vec3 sourceSun=sunLight;
  if(cityLayer.y>0.){
    b.rgb=snowReturn(b.rgb,.84);
    sourceSun=snowReturn(sourceSun,.48);
  }
  vec3 solar=sourceSun*sun*(kind==3?leafSun(N,V,sunward,body,rough):nl*(body*(1.-F)*.3183+min(D*G,60.)*F));
  light+=solar;
  if(kind==3){
    // Other leaves pass on some of the sun and the sky that they keep from this one.
    light+=leafDeep(body)*(sunLight*open_*(1.-meta.g)*max(.15,sunward.y+.2)+3.1416*b.rgb*(1.-ao));
    // The sky shines through as well. Seen from below, a leaf is lit by what
    // falls on its other face.
    if(skyMips>0.)light+=body*b.rgb*ao*ao*leafThin(body)*.5*clamp((brightness(-N)+.02)/(brightness(N)+.02),0.,6.);
  }
  if(pooled>.5){
    // Buildings have the light of their own lamps baked in, natural ground and
    // snow do not. The brighter of the two is the whole of it.
    ivec2 size=textureSize(pools,0);
    vec2 at=(vec2(q)+.5)/float(COARSE)-.5,f=fract(at);
    vec3 sum=vec3(0.);vec4 ways=vec4(0.);float w=1e-5;
    bool litStreet=urbanNight.x>0.&&depth<108.&&!aboard(code)&&kind!=3&&kind!=5&&kind!=6;
    vec3 spill=vec3(0.);float agree=0.;
    for(int j=0;j<4;j++){
      ivec2 s=ivec2(j&1,j>>1),t=clamp(ivec2(floor(at))+s,ivec2(0),size-1);
      float there=metres(texelFetch(depthMap,min(t*COARSE+COARSE/2,ivec2(full)-1),0).r);
      float k=((s.x==1?f.x:1.-f.x)*(s.y==1?f.y:1.-f.y)+.01)*exp(-24.*abs(there-depth)/depth);
      sum+=texelFetch(pools,t,0).rgb*k;ways+=texelFetch(poolWays,t,0)*k;w+=k;
      ${returnTap}
    }
    // The mean of all directions gives the mean slope towards the lamps. Where
    // they stand on several sides, those behind take nothing away from it.
    vec3 way=ways.xyz/max(ways.w,1e-6);
    float facing=max(0.,(dot(N,way)+.1)/1.1)+.12*max(0.,1.-length(way));
    // Opposed sources can cancel the mean direction even with a bright
    // emitter on each side. Recover the projected diffuse share only
    // from the unresolved part of the local incident hemisphere.
    if(litStreet){
      float spread=max(0.,1.-length(way));
      facing+=.212*spread*urbanNight.x*(1.-facing)*(1.-smoothstep(42.,108.,depth));
    }
    // The eye gets used to the colour of lamps, so snow under them still looks white.
    float chroma=mix(.3+.46*urbanNight.x,.96,urbanNight.x*streetLens.x*(kind==4?.14:1.));
    sum=mix(vec3(dot(sum,vec3(.2126,.7152,.0722))),sum,chroma);
    vec3 pool=sum/w*facing*body*.3183*mix(1.,ao,.5);
    pool*=mix(1.,contact,.76);
    // Preserve baked apron fronts. A pool on lit paving still adds
    // its own spectrum, with a soft limit in a crowded loading bay.
    vec3 floorLight=max(light,pool);
    float share=.74*urbanNight.x/(1.+.21*luminance(pool));
    // The only covered moving stock with this finish is the display
    // lacquer. Its resolved fixture return belongs on top of the room
    // irradiance. Taking a maximum loses it on the illuminated side
    // of a door. Exclude laminate, optics, seals, alloy and tyres.
    if(code==255&&rough<.31&&(abs(metal-.058)<.003||abs(metal-.124)<.003)){
      vec3 fixture=unpack(drawn.rgb)*kindled;
      vec3 direct=max(vec3(0.),light-fixture);
      light=fixture+max(direct,pool)+share*min(direct,pool);
    }else light=floorLight+share*min(light,pool);
    ${returnReceiver}
  }
  if(lamps>.5)light+=lampsAt(P,N,V,body,f0,rough,kind==3)*mix(1.,ao,.5)
      *mix(1.,contact,code==1||code==7?.54:0.);
  // What lamps send here, as a white surface would show it.
  vec3 lamplit=min(max(vec3(0.),light-solar)/max(body,vec3(.12)),vec3(30.));
  light+=body*b.rgb*ao;
  if(aboard(code)&&max(max(skinK.x,skinK.y),max(skinK.z,skinK.w))>620.){
    vec3 lp=(toShip*vec4(P,1.)).xyz,ln=normalize(mat3(toShip)*N);
    float grain=fract(sin(dot(floor(lp*vec3(2.6,3.1,3.1)),vec3(12.99,78.23,37.72)))*43758.5);
    // Seams and wells shed heat slowly and see hot neighbours.
    light+=embers(skinHeat(lp,ln,grain)*(1.+.05*(1.-ao)))*(kind==2?.35:1.-.3*metal);
  }
  float occluded=clamp(pow(nv+ao,exp2(-16.*rough-1.))-1.+ao,0.,1.);
  vec3 mirrored=min(lobe(f0,rough,nv),max(f0,vec3(edge)));
  // AR-coated glass. Preserve the very oblique return at the edge.
  // The fine light from a ceiling strip is carried by the glass itself.
  if((code==250||code==255)&&metal<.002&&abs(rough-.069)<.004)
    mirrored*=mix(1.,code==255?.31:.59,smoothstep(.09,.52,nv));
  if(kind==5){
    // Waves show the eye the faces that lean towards it, so a rough sea stays a
    // better mirror at a glancing view than a rough plate (Bruneton 2010).
    float slope=.7071*rough*rough;
    mirrored=f0+(1.-f0)*pow(1.-nv,5.*exp(-2.69*slope))/(1.+22.7*pow(slope,1.5));
  }
  if(streetLens.x>.01&&streetLens.y>.11&&(code==7||code==1)&&N.y>.924&&rough<.362&&depth<68.){
    float pitch=2.*lens.y*depth/full.y*inversesqrt(max(.09,nv));
    float bank=streetLens.x*smoothstep(.19,.73,streetLens.y)*smoothstep(.924,.998,N.y)
      *(1.-smoothstep(.289,.362,rough))*(1.-smoothstep(31.,68.,depth));
    vec2 site=(toSite*vec4(P,1.)).xz;
    mirrored*=mix(1.,roadLustre(site,N,rough,nv,pitch),bank);
  }
  if(code==249&&streetLens.x>.01&&depth<29.)
    airFilm(P,N,V,nv,rough,metal,depth,m.a,streetLens.x,albedo,light,m.rgb,mirrored);
  light+=m.rgb*mirrored*mix(1.,occluded,kind==5?.2:.8)*(kind==3?.45*ao:1.);
  vec3 seen=pack(light);
  if(view>.5){
    vec3 v=view<1.5?albedo:view<2.5?N*.5+.5:view<3.5?b.rgb:view<4.5?m.rgb:view<5.5?vec3(b.a):view<6.5?vec3(rough,metal,ao):unpack(drawn.rgb);
    outColor=vec4(view>1.5&&view<2.5||view>4.5&&view<6.5?v:pack(v),1.);return;
  }
  vec4 low=creepOver(P,N,eye,code<8&&(kind==1||kind==4),mix(1.,b.a,.7),lamplit);
  if(low.a<1.){light=light*low.a+low.rgb;seen=pack(light);}
  if(airMass.x>0.&&dust.x+fogBank.x>0.)light=throughWhirls(throughDust(light,P,eye,false),P,eye);
  if(cityLayer.x>0.)light=throughCity(light,P,eye,false);
  if(airMass.x>0.){
    vec3 air=throughAir(light,P,eye);
    if(cityLayer.y>0.){
      // Only change the scattered contribution. Keep red beacons, warm
      // shop windows and painted safety equipment visible through snow.
      vec3 scatter=max(air-light,vec3(0.));
      air+=snowReturn(scatter,smoothstep(700.,6700.,distance(P,eye)))-scatter;
    }
    seen=pack(air);
  }else seen=mix(adopt(fogTint),seen,exp(-pow(fogDensity*distance(eye,P),2.)));
  if(urbanNight.x>0.)seen=pack(unpack(seen)+cityVeil(P,eye,false));
  outColor=vec4(seen,low.a);
}`
).replaceAll('COARSE', String(COARSE)).replaceAll('WHIRLS', String(whirlCount))

/** A single overlay over lit geometry. Nearby clouds stop at the surface.
 * Where the planet takes over, match the sky's full column, including high ice.
 * Keep the same light when the last local geometry retires. */
export const cloudsOverShader =
  head +
  response +
  camera +
  haze +
  String.raw`
layout(location=0) out vec4 outColor;
uniform highp sampler2D depthMap;
uniform sampler2D surfaceMeta,landLight,cloudLight,cloudAway;
uniform mat4 landView,cloudView;
uniform vec3 landReach,sunward;
uniform float cloudy,aloft,planetKm;
uniform vec2 aboveCity;
${film}
${iceLight}
${cloudOnto}
void main(){
  ivec2 q=ivec2(gl_FragCoord.xy);
  float z=texelFetch(depthMap,q,0).r;
  bool open=z>=1.;
  if(open){
    if(cloudy<.5||airMass.x<=0.||murk()<=.25)discard;
    // The last row of distant sea can round to far depth. Its material
    // is still present and must see the same clouds as the next row.
    open=texelFetch(surfaceMeta,q,0).a==0.;
  }
  vec3 ray=worldAt(vUV,metres(z))-observer[3].xyz;
  float km=length(ray)*.001;
  if(km<=.08)discard;
  // Ships and other moving objects never become part of the planet.
  float share=0.;
  vec3 planet=vec3(0.);
  float land=0.;
  if(!open&&landReach.z>0.&&km>landReach.x&&int(texelFetch(surfaceMeta,q,0).a*255.+.5)<8){
    vec4 there=landView*vec4(ray,0.);
    if(there.w>0.&&all(lessThanEqual(abs(there.xy),vec2(there.w)))){
      share=landReach.z*smoothstep(landReach.x,landReach.y,km);
      vec4 lit=textureLod(landLight,there.xy/there.w*.5+.5,0.);
      planet=adopt(film(lit.rgb));
      land=planetKm/max(1e-5,lit.a);
    }
  }
  vec3 colour=vec3(0.);
  float alpha=0.;
  if(cloudy>.5){
    vec4 there=cloudView*vec4(ray,0.);
    if(there.w>0.){
      // Four soft looks, as the sky takes them.
      vec2 spot=there.xy/there.w*.5+.5,rim=.5/vec2(textureSize(cloudLight,0)),side=rim*vec2(1.,-1.);
      vec4 bank=.25*(textureLod(cloudLight,spot+rim,0.)+textureLod(cloudLight,spot-rim,0.)
        +textureLod(cloudLight,spot+side,0.)+textureLod(cloudLight,spot-side,0.));
      if(bank.a<.996){
        if(open){
          // Over geometry, local clouds are lit after the haze. Open sky
          // already had those clouds when the haze dimmed the whole sky.
          // Restore only the missing share, retaining the clear gaps.
          float lost=1.-exp(-skyPath(normalize(ray).y)*(murk()-.25));
          float body=min(1.,1.-bank.a),missing=body*lost;
          // Ordinary alpha blending also dims the surviving part.
          float add=missing/max(.0001,1.-body+missing);
          outColor=vec4(adopt(sqrt(max(bank.rgb,vec3(0.))/body)),add);
          return;
        }
        vec3 far=.25*(textureLod(cloudAway,spot+rim,0.).rgb+textureLod(cloudAway,spot-rim,0.).rgb
          +textureLod(cloudAway,spot+side,0.).rgb+textureLod(cloudAway,spot-side,0.).rgb);
        // Both depths see the same cloud and high ice as the sky. Blend
        // in the light units of the target before the final film response.
        vec3 ice=iceLight(sunward.y);
        float up=ray.y*.001/km;
        if(share>0.){
          vec4 seen=cloudOnto(bank,far,ice,up,aloft,land);
          float body=1.-seen.a;
          if(body>=.004)planet=mix(planet,adopt(sqrt(max(seen.rgb,vec3(0.))/body)),body);
        }
        if(share<1.){
          vec4 seen=cloudOnto(bank,far,ice,up,aloft,km);
          float body=1.-seen.a;
          if(body>=.004){
            // Tint only the local cloud bank. The distant planet retains
            // its own lighting and still agrees with the orbital sky.
            float frost=aboveCity.y*(1.-smoothstep(41.,92.,km));
            float low=frost*(1.-smoothstep(2.,14.,km));
            float veil=(1.-.177*aboveCity.x*(1.-smoothstep(.65,3.8,km)))*(1.-.73*low);
            vec3 cloud=max(seen.rgb,vec3(0.))/body;
            float value=dot(cloud,vec3(.2126,.7152,.0722));
            cloud=mix(cloud,value*vec3(.78,.96,1.15),.9*frost);
            alpha=(1.-share)*body*veil;
            colour=alpha*adopt(sqrt(cloud));
          }
        }
      }
    }
  }
  colour+=share*planet;
  alpha+=share;
  if(alpha<=0.)discard;
  // ALPHA_COMBINE applies alpha once, to the sum of both contributions.
  outColor=vec4(colour/alpha,alpha);
}`

// The input is the finished inner frame, including the veil, lamp haze and
// shock layer. Compress highlights before spatial filtering. Valid luma is
// nonnegative, so a negative value can exclude a bad tap from *both* colour
// and depth votes without borrowing alpha from the blowing snow signal.
const temporalColour = String.raw`
vec3 toY(vec3 c){return vec3(dot(c,vec3(.25,.5,.25)),dot(c,vec3(.5,0.,-.5)),dot(c,vec3(-.25,.5,-.25)));}
vec3 calm(vec3 c){return c/(1.+max(c.r,max(c.g,c.b)));}
vec4 bounded(vec4 c){
  if(!all(lessThanEqual(abs(c),vec4(65504.))))return vec4(-1.,0.,0.,1.);
  return vec4(toY(calm(clamp(c.rgb,vec3(0.),vec3(64.)))),c.a);
}
`

export const colourShader = head + temporalColour + String.raw`
layout(location=0) out vec4 outColor;
uniform highp sampler2D lit;
void main(){
  outColor=bounded(texelFetch(lit,ivec2(gl_FragCoord.xy),0));
}`

const preparedTap = 'texelFetch(lit,t,0)'
const directTap = `bounded(${preparedTap})`

// Emit constant indices once, at shader construction. Variable indexing of
// the three axis weights can serialize the nine taps on mobile GPUs. Keep
// row order for the tie-break between surfaces at exactly equal depth.
const resolveTaps = Array.from({ length: 9 }, (_, i) => `
  {
    const int x=${i % 3 - 1},y=${Math.floor(i / 3) - 1};
    ivec2 t=clamp(centre+ivec2(x,y),ivec2(0),top);
    vec4 there=${directTap};
    float z=texelFetch(depthMap,t,0).r;
    if(there.r>=0.){
      float tap=wx[x+1]*wy[y+1];
      samples+=tap;
      vec3 c=there.rgb;
      blown=max(blown,1.-there.a);
      float k=bx[x+1]*by[y+1];
      sum+=c*k;w+=k;close=max(close,k);
      focus+=c*(k*k);support+=k*k;
      mean+=tap*c;square+=tap*c*c;
      front=z<nearest?t:front;
      nearest=min(nearest,z);farthest=max(farthest,z);
    }
  }`).join('')

/** Temporal supersampling from the render size to the canvas size. */
export const resolveShader =
  head +
  `layout(location=0) out vec4 outColor;` +
  camera +
  surfaceDepth +
  reproject +
  temporalColour +
  rainReceiver +
  String.raw`
uniform highp sampler2D lit;
uniform sampler2D surfaceMeta;
uniform highp sampler2D depthMap,past,emission;
uniform vec2 full,target,jitter;
uniform float age,moving,shipDepth,gale,bodies,cloudy;
uniform sampler2D cloudLight,cloudAway;
uniform mat4 cloudView;
uniform vec4 planet;
uniform mat4 bodyBefore[${bodyLimit}];
vec3 fromY(vec3 c){float t=c.x-c.z;return vec3(t+c.y,c.x+c.z,t-c.y);}
vec3 wake(vec3 c){return c/max(.001,1.-max(c.r,max(c.g,c.b)));}
${cloudFace}
// What the sky shows is not all infinitely far away: the ground of the planet from
// high above, and clouds. In metres.
float veil=0.; // share that clouds cover
float skyDepth(vec3 ray){
  float away=1e9;
  if(planet.w>0.){
    float b=dot(ray,planet.xyz),r=length(planet.xyz)-planet.w,c=planet.w*(2.*r+planet.w),disc=b*b-c;
    if(b>0.&&disc>0.)away=c/(b+sqrt(disc));
  }
  vec4 there=cloudView*vec4(ray,0.);
  vec2 spot=there.xy/max(1e-6,there.w)*.5+.5;
  if(cloudy>.5&&there.w>0.&&all(lessThan(abs(spot-.5),vec2(.5)))){
    vec3 far=textureLod(cloudAway,spot,0.).rgb;
    float body=1.-textureLod(cloudLight,spot,0.).a-far.g;
    if(body>.12){away=min(away,1000.*cloudFace(far,body));veil=body;}
  }
  return away;
}
// How far two things on one ray moved apart since the last frame, in points.
float drift(vec3 p,vec3 q){
  vec4 a=before(p,false),b=before(q,false);
  if(a.w<=1e-5||b.w<=1e-5)return 8.;
  return length((a.xy/a.w-b.xy/b.w)*.5*target);
}
vec3 pastAt(vec2 uv,vec4 prior){
  // Catmull-Rom through bilinear fetches.
  vec2 p=uv*target,c=floor(p-.5)+.5,f=p-c;
  vec2 w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f);
  vec2 w12=w1+w2,o=w2/w12,a=(c-1.)/target,b=(c+o)/target,d=(c+2.)/target;
  vec4 mid=textureLod(past,b,0.);
  vec4 left=textureLod(past,vec2(a.x,b.y),0.),right=textureLod(past,vec2(d.x,b.y),0.);
  vec4 low=textureLod(past,vec2(b.x,a.y),0.),high=textureLod(past,vec2(b.x,d.y),0.);
  // Signed depths can change quickly on water at a grazing angle. The
  // opposite taps sit three pixels apart. Predict the middle and nearest
  // depths from their slope so smooth banks keep the whole filter.
  vec2 slope=vec2(right.a-left.a,high.a-low.a)/3.;
  vec2 bend=abs(vec2(left.a,low.a)+(1.+o)*slope-mid.a);
  float residual=abs(mid.a-prior.a-dot(o-step(vec2(.5),f),slope));
  float error=max(residual,max(bend.x,bend.y));
  float scale=.025+.018*abs(prior.a);
  if(error>scale){
    // A bilinear tap can cross a silhouette even though the nearest
    // sample passed reprojection. Fade mixed taps back to that sample,
    // keeping motion along the edge within a half-float depth step.
    float edge=smoothstep(scale,2.*scale,error);
    float units=2048./max(1.,abs(prior.a));
    vec4 gap=abs(vec4(left.a,right.a,low.a,high.a)-prior.a);
    vec4 replace=edge*clamp(gap*units-1.,0.,1.);
    mid.rgb=mix(mid.rgb,prior.rgb,edge*clamp(abs(mid.a-prior.a)*units-1.,0.,1.));
    left.rgb=mix(left.rgb,prior.rgb,replace.x);
    right.rgb=mix(right.rgb,prior.rgb,replace.y);
    low.rgb=mix(low.rgb,prior.rgb,replace.z);
    high.rgb=mix(high.rgb,prior.rgb,replace.w);
  }
  vec3 s=mid.rgb*w12.x*w12.y;
  float k=w12.x*w12.y;
  s+=low.rgb*w12.x*w0.y;k+=w12.x*w0.y;
  s+=left.rgb*w0.x*w12.y;k+=w0.x*w12.y;
  s+=right.rgb*w3.x*w12.y;k+=w3.x*w12.y;
  s+=high.rgb*w12.x*w3.y;k+=w12.x*w3.y;
  return max(s/k,vec3(0.));
}
void main(){
  vec2 at=vUV*full;                 // unjittered position in render pixels
  ivec2 centre=ivec2(floor(at)),top=ivec2(full)-1;
  vec3 sum=vec3(0.),mean=vec3(0.),square=vec3(0.);
  float w=0.,nearest=1.,farthest=0.,close=0.,blown=0.,samples=0.;
  // One box statistic per source pixel let a lone blade validate stale
  // colour across a 3 by 3 rectangle. Quadratic B-spline weights make
  // both moments continuous as the output crosses a texel boundary.
  // The same nine colours still reconstruct the current frame below.
  vec2 f=fract(at),left=.5*(1.-f)*(1.-f),right=.5*f*f,mid=1.-left-right;
  vec3 wx=vec3(left.x,mid.x,right.x),wy=vec3(left.y,mid.y,right.y);
  // The spatial Gaussian separates into two axes. Accumulate its square
  // as a narrower second estimate without fetching another neighbourhood.
  vec3 ox=vec3(-.5,.5,1.5)-jitter.x-f.x,oy=vec3(-.5,.5,1.5)-jitter.y-f.y;
  vec3 bx=exp(-2.4*ox*ox),by=exp(-2.4*oy*oy);
  vec3 focus=vec3(0.);
  float support=0.;
  ivec2 front=clamp(centre,ivec2(0),top);
  ${resolveTaps}
  if(w<=0.){outColor=vec4(0.);return;}
  vec3 now=sum/w;
  // At a corner four taps can carry all the weight. Invalid colour
  // samples there must not contaminate the next frame. The narrower
  // support underestimates variance. Compensate for about three effective
  // samples instead of nine, preserving the envelope on fine branches.
  if(samples<.0001){mean=now;square=now*now;samples=1.;}
  mean/=samples;square=1.15*sqrt(max(vec3(0.),square/samples-mean*mean));
  float mark=nearest>.999996&&nearest<1.?texelFetch(emission,front,0).a:0.;
  float depth=surfaceDepth(nearest,mark);
  // This guide deliberately reads the raw surface, before snow. Recover
  // the soil code so it never borrows the longer history of grass.
  vec4 material=texelFetch(surfaceMeta,front,0);
  rainReceiver(material);
  int code=int(material.a*255.+.5);
  // Follow the nearest written tap through the same range as the rays.
  // At clear depth an old material tag can survive behind the backdrop.
  bool sky=nearest>=1.,ship=!sky&&(code/8==1||depth<shipDepth);
  int body=code/8-2;
  // Resolve ground through thin clouds and follow the nearer bank only
  // when it contributes most. Empty sky only rotates.
  vec2 centreUV=(vec2(front)+.5)/full;
  vec3 P=worldAt(centreUV,depth);
  bool distant=sky;
  float apart=0.;
  if(sky||(!ship&&cloudy>.5&&depth>600.)){
    vec3 ray=normalize(mat3(observer)*viewRay(centreUV));
    float away=skyDepth(ray);
    if(away>0.&&away<1e8){
      vec3 there=observer[3].xyz+ray*away;
      if(sky){P=there;distant=false;}
      else if(veil>0.&&away<distance(P,observer[3].xyz)){
        apart=drift(P,there);
        if(veil>.5){P=there;sky=true;}
      }
    }
  }
  float tag=sky?0.:(ship?-1.:1.)*min(depth,65000.);
  outColor=vec4(max(wake(fromY(now)),vec3(0.)),tag);
  if(age<.5)return;
  vec4 c=distant?siteBefore*vec4(mat3(observer)*viewRay(centreUV),0.):
          body>=0&&body<int(bodies)&&!ship&&!sky?bodyBefore[body]*vec4(P,1.):before(P,ship);
  if(!(c.w>0.)||any(isnan(c))||any(isinf(c)))return;
  vec2 shift=c.xy/c.w*.5+.5-(centreUV-jitter/full);
  vec2 uv=vUV+shift;
  if(any(lessThan(uv,vec2(0.)))||any(greaterThanEqual(uv,vec2(1.))))return;
  vec4 prior=texelFetch(past,ivec2(uv*target),0);
  if(isnan(prior.a)||isinf(prior.a)||sign(prior.a)!=sign(tag))return;
  // Reject newly visible surfaces before reading the colour footprint.
  float error=sky?0.:abs(abs(prior.a)-min(c.w,65000.))/(.025+.018*c.w);
  // The nearest of nine depths jumps between blades even for a fixed
  // camera. At subpixel motion they still cover the same output pixel.
  // Require foliage in the site frame, similar range and negligible
  // forward motion. The latter matters at the focus of an approach.
  float speed=length(shift*target),foliage=0.;
  if(code==3&&!ship&&!sky&&speed<.7&&abs(c.w-depth)<.005+.001*depth){
    // A still eye sees subpixel blades trade places even if the old
    // nearest sample lies far behind today's front blade. Extend the
    // test only towards a depth that this footprint still contains.
    // At the centre of a zoom even a large translation can project to
    // zero pixels, so test the axial displacement independently.
    float range=max(.5,depth),rear=metres(farthest);
    float still=(1.-smoothstep(.008,.055,speed))*
                (1.-smoothstep(.00008,.0004,abs(c.w-depth)/range));
    float gap=abs(c.w-prior.a)/max(.5,c.w);
    float overlap=(1.-smoothstep(.02,.12,(prior.a-rear)/range))*
                  (1.-smoothstep(.5,.85,gap))*step(c.w,prior.a);
    float trust=max(1.-smoothstep(.16,.4,gap),still*overlap);
    foliage=(1.-smoothstep(.1,.7,speed))*trust;
    // A flat surface revealing a new depth must reject its history.
    float span=(rear-depth)/range;
    float layers=mix(smoothstep(.005,.035,span),smoothstep(.0006,.007,span),still);
    error*=1.-foliage*layers;
  }
  if(error>=2.)return;
  // Within a thousandth of a display pixel the nearest tap already is
  // the reprojected sample. This also avoids five filtered history reads.
  vec3 old=(speed<.001||foliage>0.&&speed<.01)?prior.rgb:pastAt(uv,prior);
  if(any(isnan(old))||any(isinf(old)))return;
  vec3 history=toY(calm(min(old,vec3(64.))));
  float hold=min(age,24.)*(1.-smoothstep(.65,2.,error));
  // Leaves and blades sway without telling how far, so in wind they keep only
  // what the present picture still agrees with.
  float swaying=code/8==${restless}?1.:(code&7)==3?smoothstep(1.,14.,gale):0.;
  // So does ground under blowing snow or sand.
  swaying=max(swaying,smoothstep(.02,.3,blown));
  if(moving>.5||sky||apart>0.||swaying>0.){
    float reach=mix(1.6,1.,clamp(speed*.2+.5*swaying,0.,1.));
    // A sparse blade need not hit every jitter phase. Keep a short
    // local average, still bounded by this frame's colour and depth.
    float tuft=foliage*(1.-smoothstep(.02,.3,blown))*(1.-smoothstep(0.,1.,apart));
    reach=mix(reach,2.4,tuft);
    vec3 v=history-mean,u=abs(v/max(square*reach,vec3(.0018)));
    float m=max(u.x,max(u.y,u.z));
    if(m>1.)history=mean+v/m;
    float limit=mix(mix(9.,3.,clamp(speed*.075+.75*swaying,0.,1.)),1.5,smoothstep(1.,8.,apart));
    hold=min(hold,mix(limit,6.,tuft));
    hold*=1.-.8*smoothstep(1.5,5.,m);
  }else{
    // A still picture gathers many frames. Where finer ground, a texture or
    // light has arrived since, those frames show something that is gone.
    // Drop them at once, as beside leaves, or an outline of the new shows there.
    vec3 v=history-mean,u=abs(v)/(3.*square+.002+.03*mean.x);
    float m=max(u.x,max(u.y,u.z));
    if(m>1.){history=mean+v/m;hold=min(hold,3./m);}
  }
  // Newly lit plumes and lockout beacons must survive their first frame.
  hold*=1.-.92*smoothstep(.08,.27,abs(now.x-history.x)-square.x);
  // At rest the accepted samples supply the missing subpixel phases.
  // Spend that history on sharper ridges, snow, markings and instruments.
  // A turn, a lighting change or a moving leaf still needs wider support.
  float stable=smoothstep(1.5,5.,hold)*(1.-smoothstep(1.,8.,speed));
  stable*=1.-swaying;
  if(sky||(code&7)==5)stable=0.;
  vec3 focused=support>1.e-6?focus/support:now;
  now=mix(now,focused,.87*stable);
  close*=mix(1.,close,stable);
  float weight=close/(close+hold);
  vec3 result=wake(fromY(mix(history,now,weight)));
  outColor=vec4(clamp(result,vec3(0.),vec3(64.)),tag);
}`

// Standalone reconstruction accepts the raw lit image. In the pipeline all
// nine taps can share the conversion already done once per source pixel.
export const preparedResolveShader = resolveShader.replaceAll(directTap, preparedTap)

// A partial four-pixel block at the right or top edge is padded by the
// texture clamp. The film and exposure meter crop that padding on the way out.
export function glareSizes(width: number, height: number) {
  let w = Math.max(2, Math.ceil(width / 4)), h = Math.max(2, Math.ceil(height / 4))
  return Array.from({ length: 5 }, () => {
    const size = { width: w, height: h }
    w = Math.max(2, w >> 1)
    h = Math.max(2, h >> 1)
    return size
  })
}

export const shrinkShader =
  head +
  `layout(location=0) out vec4 outColor;` +
  response +
  String.raw`
uniform sampler2D source,lamps;
uniform vec2 pitch;
uniform float first;
uniform float streetScatter;
vec3 glare(vec2 d){
  // Each bilinear fetch sits over four source pixels. Using normalized
  // destination UVs here would drift across texel centres at odd sizes,
  // making a narrow moving light pulse or disappear every other pixel.
  vec2 p=(gl_FragCoord.xy*4.+d)*pitch;
  vec3 c=textureLod(source,p,0.).rgb;
  // Glints are held back so that they do not sparkle. A lamp keeps all of
  // its light, or a floodlight would glare no more than a white wall.
  c=unpack(c);c/=1.+.12*luminance(c);
  if(first>1.5){
    vec3 l=textureLod(lamps,p,0.).rgb;
    if(!any(isnan(l))&&!any(isinf(l))){float k=.12*luminance(l);c+=l*k/(1.+k);}
  }
  if(streetScatter>.001){
    // A saturated tube can be bright in one channel and nearly
    // black in the others. Use the same knee for all three channels
    // to keep the hue of the tube in the shoulder of its halo.
    float crest=max(c.r,max(c.g,c.b));
    float spill=smoothstep(.31,1.46,crest)*streetScatter;
    c+=c*(spill*2.58/(1.+.18*crest));
  }
  return c;
}
vec3 band(float y){
  return glare(vec2(-3.,y))+glare(vec2(3.,y))+3.*(glare(vec2(-1.,y))+glare(vec2(1.,y)));
}
vec3 at(vec2 d){return textureLod(source,vUV+d*pitch,0.).rgb;}
void main(){
  if(first>.5){
    // Separable 1:3:3:1, normalized across both axes, straight to quarter size.
    outColor=vec4((band(-3.)+band(3.)+3.*(band(-1.)+band(1.)))/64.,1.);
    return;
  }
  vec3 e=at(vec2(0.));
  vec3 inner=at(vec2(-1.,-1.))+at(vec2(1.,-1.))+at(vec2(-1.,1.))+at(vec2(1.,1.));
  vec3 cross_=at(vec2(-2.,0.))+at(vec2(2.,0.))+at(vec2(0.,-2.))+at(vec2(0.,2.));
  vec3 outer=at(vec2(-2.,-2.))+at(vec2(2.,-2.))+at(vec2(-2.,2.))+at(vec2(2.,2.));
  outColor=vec4(e*.125+inner*.125+cross_*.0625+outer*.03125,1.);
}`
export const growShader =
  head +
  `layout(location=0) out vec4 outColor;` +
  String.raw`
uniform sampler2D source,below;
uniform vec2 pitch;
uniform float spread;
vec3 at(vec2 d){return textureLod(below,vUV+d*pitch,0.).rgb;}
void main(){
  // Bilinear tents approximate the 3x3 binomial footprint in four reads.
  vec3 s=at(vec2(-.5,-.5))+at(vec2(.5,-.5))+at(vec2(-.5,.5))+at(vec2(.5,.5));
  outColor=vec4(mix(textureLod(source,vUV,0.).rgb,s*.25,spread),1.);
}`

// The 16 metering samples are identical for every display pixel, flake
// and raindrop. Keep the result on the GPU and evaluate it once per frame.
export const meterShader = head + String.raw`
layout(location=0) out vec4 outColor;
uniform sampler2D glare;
uniform vec2 glareScale;
uniform float open;
void main(){
  float sum=0.;
  if(open>.001){
    for(int y=0;y<4;y++)for(int x=0;x<4;x++){
      vec3 c=textureLod(glare,(vec2(x,y)+.5)*.25*glareScale,0.).rgb;
      sum+=log(max(.004,dot(c,vec3(.2126,.7152,.0722))+.004));
    }
  }
  float gain=mix(1.,clamp(pow(.14/exp(sum*.0625),.65),1.,2.9),open);
  outColor=vec4(isnan(gain)||isinf(gain)?1.:gain,0.,0.,1.);
}`

export const filmShader =
  head +
  `layout(location=0) out vec4 outColor;` +
  response +
  opening +
  String.raw`
uniform sampler2D source,glow;
uniform vec2 pitch,glareScale;
uniform float bloom,frame,exposure,raw;
float grain(vec2 p){vec3 a=fract(p.xyx*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
void main(){
  vec3 e=textureLod(source,vUV,0.).rgb;
  if(raw>.5){outColor=vec4(e,1.);return;}
  vec3 n=textureLod(source,vUV+vec2(0.,pitch.y),0.).rgb,s=textureLod(source,vUV-vec2(0.,pitch.y),0.).rgb;
  vec3 a=textureLod(source,vUV+vec2(pitch.x,0.),0.).rgb,b=textureLod(source,vUV-vec2(pitch.x,0.),0.).rgb;
  // Restore the edge contrast a temporal filter takes away, inside the local range.
  vec3 lo=min(e,min(min(n,s),min(a,b))),hi=max(e,max(max(n,s),max(a,b)));
  e=clamp(e+(e*4.-n-s-a-b)*.13,lo,hi);
  vec3 light=unpack(e);
  light=mix(light,textureLod(glow,vUV*glareScale,0.).rgb,bloom);
  vec2 c=vUV-.5;
  light*=exposure*opened()*(1.-.34*dot(c,c));
  // Film holds more detail in shade than this curve does. Pure black stays.
  light*=1.+.4*exp(-luminance(light)*24.);
  vec3 shown=pack(toneCurve(light));
  float g=grain(gl_FragCoord.xy+mod(frame,61.)*17.13)-.5;
  shown+=g*(.006+.012*(1.-luminance(shown))*sqrt(max(0.,luminance(shown))));
  outColor=vec4(shown,1.);
}`
