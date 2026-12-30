import { camera, response, sampling } from './glsl'
import { viewTraversal } from './trace'
import { shelter } from './rain'
import { rainReceiver } from '../renderer/rainGround.ts'
import { sunLookup } from './sunmap'
import { bodyLimit, restless } from './motion'

const arithmetic = `
precision highp float;
precision highp int;
// A non-finite half-float tap can poison every subsequent history frame.
// Test exponent bits before arithmetic, including on devices using fast math.
bool broken(float v){return (floatBitsToUint(v)&0x7f800000u)==0x7f800000u;}
bool broken(vec3 v){return any(equal(floatBitsToUint(v)&0x7f800000u,uvec3(0x7f800000u)));}
bool broken(vec4 v){return any(equal(floatBitsToUint(v)&0x7f800000u,uvec4(0x7f800000u)));}
`
const head = arithmetic + `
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
const before = String.raw`
vec4 before(vec3 p,bool ship){return (ship?shipBefore:siteBefore)*vec4(p,1.);}
`
const reproject = 'uniform mat4 siteBefore,shipBefore;\n' + before

// Current corner in full pixels, previous projection shift in guide pixels.
const pathPixel = String.raw`
uniform vec4 pathGrid;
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
uniform sampler2D bouncePast,guidePast;
uniform float sparing,kindled,shown;
uniform vec3 sunward,sunLight,ambientGain;
uniform samplerCube sky;
uniform float skyMips,sunSpread;
// The drawn sky is paler than one that would light these surfaces.
// A bright, broken overcast: level ground gets about four times as much from
// the sun as from the sky.
const float skyGain=2.9;
vec3 skyward(vec3 d,float level){
  if(skyMips<=0.)return vec3(.13,.16,.2)*shown;
  vec3 seen=textureLod(sky,d*vec3(1.,-1.,-1.),max(0.,level)).rgb;
  if(broken(seen))return vec3(.13,.16,.2)*shown;
  // Undo the film for the brightest channel only. One curve for each would
  // turn clouds that are nearly white into yellow and green ones.
  float m=max(seen.r,max(seen.g,seen.b));
  return min(unpack(adopt(vec3(m))).r,12.)*unpack(seen/max(m,1e-3));
}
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
  if(facing>0.){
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
#define STILL 26
// Read from the bits, because a compiler may assume that every number is valid.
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
vec4 mirrored_(vec3 P,vec3 d,float reach,float shift){
  mat3 back=transpose(mat3(observer));
  vec3 a=back*(P-observer[3].xyz),b=back*d;
  float last=0.,t=0.;
  for(int i=0;i<STILL;i++){
    last=t;
    float u=(float(i)+shift)/float(STILL);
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
      if(kind==0||kind==5||texelFetch(emission,c,0).a>.5)continue;
      vec3 n=normalOf(texelFetch(surfaceNormal,c,0)),tone=texelFetch(surfaceBase,c,0).rgb;
      vec3 around=skyGain*skyward(normalize(n+vec3(0.,.35,0.)),skyMips-1.)*(.42+.3*max(0.,n.y))*meta.b;
      float facing=kind==3?.35+.35*max(0.,dot(n,sunward)):max(0.,dot(n,sunward));
      // It fades where the walk ends, by its length or by the edge of the picture.
      vec2 rim=min(at,1.-at);
      return vec4(tone*tone*(sunLight*facing*meta.g*.3183+around),(1.-smoothstep(.5,1.,t/reach))*smoothstep(0.,.08,min(rim.x,rim.y)));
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
  vec3 from=rayOrigin(P,P+N*lift+V*lift*.5,code);
  float sun=0.;
  if(dot(N,sunward)>0.||kind==3){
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
      vec4 near_=mirrored_(P+N*lift,r,min(140.,20.+4.*depth),stratum(gl_FragCoord.xy,7.).x);
      // Where the walk leaves the picture, what hides the sky over the water still hides it.
      seen=mix(seen*smoothstep(.2,.8,meta.b),near_.rgb,near_.a);
    }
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
      if(broken(prevB)||broken(prevM))continue;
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
  `
uniform sampler2D bounceMap,mirrorMap,guideMap,countMap,surfaceBase;
uniform vec2 full,pathCorner;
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
  float depth=abs(g.z),rough=texelFetch(surfaceBase,min(p*2+o,ivec2(full)-1),0).a;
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
    sb+=vec4(c.rgb,0.)*w;wb+=w;
    if(level<2.5){float u=k*e*exp(-abs(s-b.a)*(level<.5?1.:3.));sun+=s*u;ws+=u;}
    vec4 r=texelFetch(mirrorMap,t,0);
    float v=k*pow(near,mix(400.,24.,glossy))*e*glossy*exp(-abs(lum(r.rgb)-lum(m.rgb))/(2.5*(.1+lum(m.rgb))));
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

// Keep the complete fragment reference, including its generated tap code,
// inside the removable call. Production builds only the WGSL kernel.
export const resolveShader = /* @__PURE__ */ resolveFragment()
function resolveFragment() {
  // Keep row order for the tie-break between surfaces at exactly equal depth.
  const resolveTaps = Array.from({ length: 9 }, (_, i) => `
  {
    const int x=${i % 3 - 1},y=${Math.floor(i / 3) - 1};
    ivec2 t=clamp(centre+ivec2(x,y),ivec2(0),top);
    float z;
    vec4 there=lightAt(t,z);
    if(z>=0.){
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

  const reconstruction = String.raw`
vec3 toY(vec3 c){return vec3(dot(c,vec3(.25,.5,.25)),dot(c,vec3(.5,0.,-.5)),dot(c,vec3(-.25,.5,-.25)));}
vec3 fromY(vec3 c){float t=c.x-c.z;return vec3(t+c.y,c.x+c.z,t-c.y);}
vec3 calm(vec3 c){return c/(1.+max(c.r,max(c.g,c.b)));}
vec3 wake(vec3 c){return c/max(.001,1.-max(c.r,max(c.g,c.b)));}
vec4 readLight(ivec2 p,out float depth){
  vec4 c=texelFetch(lit,p,0);
  // A non-finite sample cannot contribute to the colour or the depth bounds.
  depth=texelFetch(depthMap,p,0).r;
  if(broken(c)){depth=-1.;return vec4(0.);}
  return vec4(toY(calm(clamp(c.rgb,vec3(0.),vec3(64.)))),c.a);
}
float cloudFace(vec3 far,float body){
  float front=far.b/body;
  return max(.001,front+.7*min(max(0.,far.r/body-front),.3+.05*front));
}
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
}`
  const resolvePixel = String.raw`
// At 720p -> 1080p every third output centre lies exactly on a source
// boundary. Interpolated UV rounding can select either side of a silhouette.
// Use the integer quotient for the footprint and its remainder for weights.
ivec2 footprint(ivec2 id){
  if(all(equal(full,target)))return id;
  return ((2*id+1)*ivec2(full))/(2*ivec2(target));
}
void resolvePixel(ivec2 id,out vec4 outColor){
  vec2 outputUV=(vec2(id)+.5)/target;
  ivec2 centre=footprint(id),top=ivec2(full)-1;
  vec3 sum=vec3(0.),mean=vec3(0.),square=vec3(0.);
  float w=0.,nearest=1.,farthest=0.,close=0.,blown=0.,samples=0.;
  // One box statistic per source pixel let a lone blade validate stale
  // colour across a 3 by 3 rectangle. Quadratic B-spline weights make
  // both moments continuous as the output crosses a texel boundary.
  // The same nine colours still reconstruct the current frame below.
  vec2 f=vec2((2*id+1)*ivec2(full)-2*centre*ivec2(target))/(2.*target);
  vec2 left=.5*(1.-f)*(1.-f),right=.5*f*f,mid=1.-left-right;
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
  if(!(c.w>0.)||broken(c))return;
  vec2 shift=c.xy/c.w*.5+.5-(centreUV-jitter/full);
  vec2 uv=outputUV+shift;
  if(any(lessThan(uv,vec2(0.)))||any(greaterThanEqual(uv,vec2(1.))))return;
  vec4 prior=texelFetch(past,ivec2(uv*target),0);
  if(broken(prior.a)||sign(prior.a)!=sign(tag))return;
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
  if(broken(old))return;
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

  return head + camera + surfaceDepth + reproject + rainReceiver + `
layout(location=0) out vec4 resolved;
uniform sampler2D lit,surfaceMeta;
uniform highp sampler2D depthMap,past,emission;
uniform vec2 full,target,jitter;
uniform float age,moving,shipDepth,gale,bodies,cloudy;
uniform sampler2D cloudLight,cloudAway;
uniform mat4 cloudView;
uniform vec4 planet;
uniform mat4 bodyBefore[${bodyLimit}];
${reconstruction}
vec4 lightAt(ivec2 p,out float z){return readLight(p,z);}
${resolvePixel}
void main(){resolvePixel(ivec2(gl_FragCoord.xy),resolved);}`
}

export const shrinkShader =
  head +
  `layout(location=0) out vec4 outColor;` +
  response +
  `
uniform sampler2D source,lamps;
uniform vec2 pitch;
uniform float first;
vec3 glare(vec2 d){
  vec2 p=(gl_FragCoord.xy*4.+d)*pitch;
  vec3 c=unpack(textureLod(source,p,0.).rgb);
  c/=1.+.12*luminance(c);
  if(first>1.5){
    vec3 l=textureLod(lamps,p,0.).rgb;
    if(!broken(l)){float k=.12*luminance(l);c+=l*k/(1.+k);}
  }
  return c;
}
vec3 band(float y){
  return glare(vec2(-3.,y))+glare(vec2(3.,y))+3.*(glare(vec2(-1.,y))+glare(vec2(1.,y)));
}
vec3 at(vec2 d){return textureLod(source,vUV+d*pitch,0.).rgb;}
void main(){
  if(first>.5){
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
  `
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
export const meterShader = head + `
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
  outColor=vec4(broken(gain)?1.:gain,0.,0.,1.);
}`
