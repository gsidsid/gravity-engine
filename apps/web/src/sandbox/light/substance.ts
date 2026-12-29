import { Constants } from '@babylonjs/core/Engines/constants'
import '@babylonjs/core/Engines/WebGPU/Extensions/engine.multiRender'
import '@babylonjs/core/Engines/WebGPU/Extensions/engine.rawTexture'
import { EffectRenderer, EffectWrapper } from '@babylonjs/core/Materials/effectRenderer'
import { gpu } from '../../gpu/device.ts'
import type { InternalTexture } from '@babylonjs/core/Materials/Textures/internalTexture'
import { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture'
import type { Scene } from '@babylonjs/core/scene'
import { recipes, type Recipe } from './recipes'
import { computeSurfaces } from './surfaceCompute'

// Physical surface library. Two array textures share layer numbers:
//   grain   rgb colour relative to the paint (0.5 is unchanged), a height
//   finish  rg slope, b roughness, a share of bare metal
// Every layer tiles, and covers the number of metres given here.
export const layers = {
  concrete: 0,
  enamel: 1,
  steel: 2,
  rust: 3,
  asphalt: 4,
  rubber: 5,
  tread: 6,
} as const
// Flight materials select only the seven layers above. Apron margins and
// terrain use their own gravel. Keep the eighth recipe in the visual lab.
export const studyLayers = { ...layers, gravel: 7 } as const
export const metresPerTile = [3, 2.3, 1.7, 1.9, 3, 0.9, 0.61, 2.6]
/** Steepest slope each layer stores. Bytes are too coarse for flat floors. */
export const slopeRange = [0.2, 1, 1, 1, 0.8, 1, 1, 1]
/** Layers built from a learned recipe. The others are drawn by hand below. */
const learned: Record<number, Recipe> = { 0: recipes.concrete, 4: recipes.asphalt }
const portPaint = Object.values(layers).map(index => learned[index])

/** Natural ground, for terrain. The same two textures, all from recipes. */
export const grounds = ['rock', 'soil', 'grass', 'snow', 'sand', 'alpine', 'bark'] as const
type Four = [number, number, number, number]
/** Shapes per ground. cracks: blocks per side, width, darkness, depth.
 * pebbles: per side, share of cells, height. plates: across, along, gap, depth.
 * blades: per side, width, contrast, height. Depths are parts of the tile. */
const forms: Partial<Record<(typeof grounds)[number], Partial<Record<'cracks' | 'pebbles' | 'plates' | 'blades', Four>>>> = {
  rock: { cracks: [5, 0.035, 1.8, 0.05] },
  soil: { pebbles: [13, 0.3, 0.7, 0], blades: [46, 0.05, 0.5, 0.05] },
  grass: { blades: [52, 0.07, 1.5, 0.5] },
  sand: { pebbles: [36, 0.12, 0.6, 0] },
  alpine: { pebbles: [30, 0.16, 0.7, 0] },
  bark: { plates: [15, 5, 0.22, 0.02] },
}
export const groundMetres = grounds.map((k) => recipes[k].metres)

// Development-only fragment reference. Keep the original scalar evaluation
// independent of the four-channel WGSL kernel used for flight.
function fragmentControl() {
  const surface = `
uint mixBits(uvec3 v){
  v=v*1664525u+1013904223u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;
  v^=v>>16u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;return v.x^v.z;
}
float rnd(ivec2 p,int k){return float(mixBits(uvec3(p+4096,k+77))>>8)/16777216.;}
ivec2 wrap(ivec2 p,int n){return ((p%n)+n)%n;}
float noise(vec2 p,int n,int k){
  p*=float(n);ivec2 i=ivec2(floor(p));vec2 f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);
  return mix(mix(rnd(wrap(i,n),k),rnd(wrap(i+ivec2(1,0),n),k),f.x),
    mix(rnd(wrap(i+ivec2(0,1),n),k),rnd(wrap(i+ivec2(1,1),n),k),f.x),f.y);
}
float cloud(vec2 p,int n,int k,int octaves,float fall){
  float a=1.,s=0.,t=0.;
  for(int i=0;i<octaves;i++){s+=a*noise(p,n,k+i*13);t+=a;a*=fall;n*=2;}
  return s/t;
}
// Distance to the closest point, to the cell border, and the cell's number.
vec3 stones(vec2 p,int n,int k,float loose){
  p*=float(n);ivec2 i=ivec2(floor(p));vec2 f=fract(p);
  float d1=9.,d2=9.;float id=0.;
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
    ivec2 c=ivec2(x,y),w=wrap(i+c,n);
    vec2 q=vec2(c)+.5+loose*(vec2(rnd(w,k),rnd(w,k+1))-.5)-f;
    float d=length(q);
    if(d<d1){d2=d1;d1=d;id=rnd(w,k+2);}else if(d<d2)d2=d;
  }
  return vec3(d1,d2-d1,id);
}
#ifdef CELL_COVERAGE
// Scalar control for the two closest stones of one size.
vec2 gravel(vec2 p,int n,int k,float lift){
  p*=float(n);ivec2 i=ivec2(floor(p));vec2 f=fract(p);
  float nearD=9.,nextD=9.,a=0.,b=0.;
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
    ivec2 c=ivec2(x,y),w=wrap(i+c,n);
    float d=length(vec2(c)+.5+.95*(vec2(rnd(w,k),rnd(w,k+1))-.5)-f);
    if(d<nearD){nextD=nearD;b=a;nearD=d;a=rnd(w,k+2);}
    else if(d<nextD){nextD=d;b=rnd(w,k+2);}
  }
  float share=.5*(1.-smoothstep(0.,float(n)/size,nextD-nearD));
  if(lift==1.)lift=mix(step(.35,a)*(.6+.4*a),step(.35,b)*(.6+.4*b),share);
  return vec2(lift*sqrt(max(0.,1.-nearD*nearD*1.9)),mix(a,b,share));
}
#endif
// The same with its own count along each side.
vec4 cells(vec2 p,ivec2 n,int k,float loose){
  p*=vec2(n);ivec2 i=ivec2(floor(p));vec2 f=fract(p);
  float d1=9.,d2=9.;ivec2 id=ivec2(0);
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
    ivec2 c=ivec2(x,y),w=((i+c)%n+n)%n;
    float d=length(vec2(c)+.5+loose*(vec2(rnd(w,k),rnd(w,k+1))-.5)-f);
    if(d<d1){d2=d1;d1=d;id=w;}else if(d<d2)d2=d;
  }
  return vec4(d1,d2-d1,rnd(id,k+2),rnd(id,k+3));
}
// Short strokes lying every way: height above the ground and a number each.
vec2 strokes(vec2 p,int n,int k,float len,float wide){
  p*=float(n);ivec2 i=ivec2(floor(p));vec2 f=fract(p),best=vec2(0.);
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
    ivec2 c=ivec2(x,y),w=wrap(i+c,n);
    vec2 q=f-vec2(c)-vec2(rnd(w,k),rnd(w,k+1));
    float a=6.2832*rnd(w,k+2),l=len*(.5+.5*rnd(w,k+3));
    vec2 u=vec2(cos(a),sin(a));float along=dot(q,u),across=dot(q,vec2(-u.y,u.x))+.5*along*along*(rnd(w,k+5)-.5);
    float taper=1.-smoothstep(.5,1.,abs(along)/l);
    float h=smoothstep(wide,0.,abs(across))*taper*(.4+.6*rnd(w,k+4));
    if(h>best.x)best=vec2(h,rnd(w,k+6));
  }
  return best;
}
float scratches(vec2 p,int k){
  float s=0.;
  for(int i=0;i<5;i++){
    vec2 q=p;q.y+=.04*sin(6.2831853*(p.x+rnd(ivec2(i,3),k)))*(rnd(ivec2(i,4),k)-.5)*2.;
    int n=90+i*37;
    float row=floor(fract(q.y)*float(n));
    float live=step(.86,rnd(ivec2(int(row),i),k+5));
    float start=rnd(ivec2(int(row),i),k+6),len=.05+.3*rnd(ivec2(int(row),i),k+7);
    float x=fract(p.x-start);
    float across=abs(fract(fract(q.y)*float(n))-.5);
    s=max(s,live*smoothstep(len,len*.8,x)*smoothstep(0.,.02,x)*smoothstep(.32,.05,across)*(.4+.6*rnd(ivec2(int(row),i),k+8)));
  }
  return s;
}
struct S{float h;vec3 tint;float rough;float metal;float relief;float z;};
// One octave with unit spread: soft noise, or grains and pits where the scan
// was lopsided.
float octave(vec2 p,int i,int k){
  int n=int(exp2(float(i)))*2;
  float soft=(noise(p,n,k)*.6+noise(p+.37,n,k+5)*.4-.5)/.155;
  float a=clamp(abs(skewAt(i))*1.1,0.,1.);
  if(a<.08||i<2)return soft;
  float bump=(.42-stones(p,n,k+9,.95).x)/.17;
  return mix(soft,sign(skewAt(i))*bump,a)/sqrt(a*a+(1.-a)*(1.-a));
}
S learnt(vec2 p){
  S s;s.metal=0.;s.relief=0.;s.z=0.;
  float tone=0.,energy=0.;int k=int(seed);
  for(int i=0;i<9;i++){
    float a=octave(p,i,k+i*31),b=octave(p,i,k+i*31+400);
    // The coarsest steps would show as a repeat, so they stay faint.
    float g=gainAt(i)*(i<2?.35:1.);
    tone+=g*a;energy+=g*g;
    s.z+=(follow*a+sqrt(1.-follow*follow)*b)*slopeAt(i)/(6.2832*exp2(float(i)))*1.2;
  }
  tone/=sqrt(energy);
#ifdef FORMS
  // Shapes the statistics cannot hold. They only move the tone and height, so
  // the colours stay those of the scan.
  vec2 bend=vec2(cloud(p,5,k+601,4,.55),cloud(p,5,k+631,4,.55))-.5;
  if(plates.x>0.){
    vec4 c=cells(p+.22*bend/vec2(plates.xy)*4.,ivec2(plates.xy),k+700,.9);
    float gap=1.-smoothstep(0.,plates.z,c.y);
    tone+=.9*(c.z-.5)-1.5*gap;
    s.z+=plates.w*(.35*c.z-gap);
  }
  if(cracks.x>0.){
    vec2 q=p+.16*bend;
    vec4 a=cells(q,ivec2(int(cracks.x)),k+740,1.),b=cells(q+.05*bend.yx,ivec2(int(cracks.x*3.)),k+780,1.);
    float live=smoothstep(.42,.58,cloud(p,4,k+820,3,.5));
    float open=(1.-smoothstep(0.,cracks.y,a.y))+.6*live*(1.-smoothstep(0.,cracks.y*1.6,b.y));
    // Each block leans its own way, as split rock does.
    vec2 lean=vec2(a.z,a.w)-.5;
    vec2 at=fract(q*cracks.x)-.5;
    tone+=1.1*(a.z-.5)+.5*(b.z-.5)-cracks.z*min(1.,open);
    s.z+=cracks.w*(.5*dot(lean,at)+.4*a.z*0.+.15*live*b.z-min(1.,open)*.35);
  }
  if(pebbles.x>0.){
    float n=pebbles.x;
    for(int i=0;i<3;i++){
      vec4 c=cells(p+.4*bend/n,ivec2(int(n)),k+850+i*20,.95);
      float r=.18+.27*c.w,dome=sqrt(max(0.,1.-c.x*c.x/(r*r)))*step(1.-pebbles.y,c.z);
#ifdef CELL_COVERAGE
      float h=.5*floor(n)/size;
      float edge=smoothstep(r-h,r+h,c.x);
      tone+=step(1.-pebbles.y,c.z)*mix(.5+1.3*(c.w-.4),-.35*smoothstep(r*1.5,r,c.x),edge);
#else
      tone+=dome>0.?.5+1.3*(c.w-.4):-.35*step(1.-pebbles.y,c.z)*smoothstep(r*1.5,r,c.x);
#endif
      s.z=max(s.z,s.z*.3+pebbles.z*dome*r/n);
      n*=2.3;
    }
  }
  if(blades.x>0.){
    vec2 top=vec2(0.);
    for(int i=0;i<4;i++){vec2 b=strokes(p,int(blades.x)+i*11,k+930+i*30,1.1,blades.y);if(b.x>top.x)top=b;}
    tone+=blades.z*(top.x*(.6+1.3*(top.y-.4))-.35);
    s.z+=blades.w*top.x/blades.x;
  }
#endif
  float t=clamp((tone+2.2)/4.4*11.,0.,10.999);int j=int(t);
  float other=0.;for(int i=0;i<9;i++)other+=hueAt(i)*octave(p,i,k+1300+i*31);
  s.tint=mix(rampAt(j),rampAt(j+1),fract(t))*exp(axis*clamp(other,-1.5,1.5));
  s.rough=rough.x+rough.y*clamp(tone,-2.5,2.5);
  for(int i=1;i<9;i++)s.rough+=glossAt(i)*octave(p,i,k+1700+i*31);
  s.h=clamp(.55+.12*tone,0.,1.);
  return s;
}
S surface(vec2 p){
  S s;s.h=.5;s.tint=vec3(1.);s.rough=.6;s.metal=0.;s.relief=1.;s.z=0.;
  if(gainAt(8)>0.){
    s=learnt(p);
    if(layer>=0.){
      // Paint decides the colour here, the scan only how it varies.
      vec3 middle=.5*(rampAt(5)+rampAt(6));
      s.tint/=middle;
      if(layer>3.5){
        vec2 w=p+.03*vec2(noise(p,9,71)+.4*noise(p,40,73),noise(p,9,72)+.4*noise(p,40,74));
        vec3 plate=stones(w,2,73,.9);
        float crack=smoothstep(.011,.002,plate.y)*smoothstep(.5,.6,cloud(p,4,75,3,.5));
        s.tint*=1.-.72*crack;s.z-=.0016*crack;s.h*=1.-.8*crack;
      }else{
        vec2 w=p+.03*vec2(noise(p,8,21),noise(p,8,22));
        float crack=smoothstep(.005,.0,stones(w,3,24,.8).y)*smoothstep(.55,.66,cloud(p,5,26,3,.5));
        vec3 pore=stones(p,150,6,.95);
        float hole=smoothstep(.3,.1,pore.x)*step(.93,pore.z);
        s.tint*=1.-.35*crack-.3*hole;s.z-=.0008*crack+.0004*hole;s.rough+=.16;
      }
    }
    return s;
  }
  int L=int(layer+.5);
  if(L==1){
    float peel=cloud(p,150,11,2,.5),grime=cloud(p,4,12,5,.6);
    float edge=cloud(p,26,13,5,.62)+.16*(noise(p,120,14)-.5);
    float chip=smoothstep(.785,.795,edge),under=smoothstep(.765,.785,edge);
    float s1=scratches(p,31)*smoothstep(.42,.6,cloud(p,5,16,3,.5));
    float run=cloud(vec2(p.x,p.y*.125),24,17,3,.6)*cloud(p,3,18,3,.5);
    s.h=.6+.018*(peel-.5)-.16*under-.1*chip-.07*s1;
    s.tint=vec3(1.+.12*(grime-.5));
    s.tint*=mix(vec3(1.),vec3(.74,.69,.62),smoothstep(.36,.6,run)*.6);
    s.tint=mix(s.tint,vec3(.62,.6,.58),under*.6);
    s.tint=mix(s.tint,vec3(.5,.4,.33),chip*.8);
    s.tint=mix(s.tint,vec3(1.2),s1*.35);
    s.rough=.36+.2*(grime-.4)+.18*smoothstep(.36,.6,run)+.3*under+.06*(peel-.5);
    s.metal=chip*.5+s1*.3;
    s.relief=.8;
  }else if(L==2){
    // Rolled plate: fine directional grain, soft handling marks, faint stains.
    float brushed=noise(vec2(p.x,p.y*.03125),320,44)*.6+noise(vec2(p.x,p.y*.0625),640,45)*.4;
    float dull=cloud(p,9,46,6,.7),film=cloud(p,11,48,6,.66),s1=scratches(p.yx,47);
    float run=cloud(vec2(p.x,p.y*.125),24,49,4,.6);
    s.h=.6+.02*(brushed-.5)-.04*s1+.03*(film-.5);
    s.tint=vec3(.95+.1*(brushed-.5)+.3*(dull-.5)+.16*(film-.5));
    s.tint*=mix(vec3(1.),vec3(.86,.83,.78),smoothstep(.5,.72,run)*.45);
    s.rough=.46+.34*(dull-.5)+.24*(film-.5)+.08*(brushed-.5)-.1*s1;
    s.metal=1.-.25*smoothstep(.5,.7,film);
    s.relief=.6;
  }else if(L==3){
    float flake=cloud(p,18,51,6,.62),broad=cloud(p,4,52,5,.6);
    vec3 pit=stones(p,60,53,1.);
    s.h=.5+.34*(flake-.5)-.12*smoothstep(.3,.1,pit.x)*step(.5,pit.z);
    s.tint=mix(vec3(.62,.44,.32),vec3(1.32,.93,.62),smoothstep(.3,.7,flake*.6+broad*.4));
    s.tint=mix(s.tint,vec3(.36,.28,.25),smoothstep(.55,.7,broad)*.7);
    s.rough=.86-.1*broad;s.metal=.1*smoothstep(.6,.4,flake);
    s.relief=1.6;
  }else if(L==5){
    float g=cloud(p,220,81,2,.5),dust=cloud(p,6,82,5,.6);
    s.h=.5+.05*(g-.5);
    s.tint=mix(vec3(1.),vec3(1.5,1.42,1.3),smoothstep(.45,.8,dust)*.45);
    s.rough=.62+.24*dust+.05*(g-.5);s.relief=.7;
  }else if(L==6){
    // Alternating lens-shaped studs of rolled tread plate.
    vec2 q=p*12.;ivec2 c=ivec2(floor(q));vec2 f=fract(q)-.5;
    float turnBar=((c.x+c.y)&1)==0?1.:-1.;
    vec2 r=vec2(f.x+turnBar*f.y,f.y-turnBar*f.x)*.7071;
    float stud=smoothstep(1.,.45,length(r*vec2(2.5,8.5)));
    float wear=cloud(p,5,91,5,.6),fine=cloud(p,90,92,3,.6);
    s.h=.35+.4*stud+.04*(fine-.5);
    s.tint=vec3(.9+.3*(wear-.5)+.22*stud*wear);
    s.tint*=mix(vec3(1.),vec3(.7,.62,.52),(1.-stud)*smoothstep(.4,.7,cloud(p,7,93,4,.6)));
    s.rough=.52-.2*stud*wear+.2*(fine-.5)+.14*(1.-stud);
    s.metal=.55+.45*stud*wear;s.relief=2.;
  }else{
#ifdef CELL_COVERAGE
    vec2 a=gravel(p,30,101,1.),b=gravel(p,64,104,.62),c=gravel(p,130,107,.36);
    s.h=max(a.x,max(b.x,c.x));
    float u=1.-smoothstep(0.,15./size,s.h-a.x);
    float v=1.-smoothstep(0.,32.*.62/size,s.h-b.x);
    float w=1.-smoothstep(0.,65.*.36/size,s.h-c.x);
    float id=mix(c.y,(a.y*u+b.y*v+c.y*w)/(u+v+w),smoothstep(0.,15./size,s.h));
#else
    vec3 a=stones(p,30,101,.95),b=stones(p,64,104,.95),c=stones(p,130,107,.95);
    float ha=sqrt(max(0.,1.-a.x*a.x*1.9))*step(.35,a.z),hb=.62*sqrt(max(0.,1.-b.x*b.x*1.9)),hc=.36*sqrt(max(0.,1.-c.x*c.x*1.9));
    s.h=max(ha*(.6+.4*a.z),max(hb,hc));
    float id=s.h==hc?c.z:s.h==hb?b.z:a.z;
#endif
    s.tint=mix(vec3(.62,.6,.57),vec3(1.4,1.33,1.22),id)*(.35+.75*s.h);
    s.rough=.88;s.relief=3.2;
  }
  return s;
}`

  const encode = `
  vec2 tilt=-(h-s.h)*s.relief*14.-(z-s.z)*size;
  grain=vec4(clamp(layer<0.?sqrt(s.tint):s.tint*.5,0.,1.),clamp(s.h,0.,1.));
  finish=vec4(clamp(tilt/range*.5+.5,0.,1.),clamp(s.rough,0.02,1.),clamp(s.metal,0.,1.));`

  return `
precision highp float;
precision highp int;
varying vec2 vUV;
layout(location=0) out vec4 grain;
layout(location=1) out vec4 finish;
uniform float layer,size,seed,range;
uniform float gain[9],skew[9],slope[9];
uniform vec3 ramp[12],rough;
uniform float follow,hue[9],gloss[9];
uniform vec3 axis;
uniform vec4 cracks,pebbles,plates,blades;
float gainAt(int i){return gain[i];}
float skewAt(int i){return skew[i];}
float slopeAt(int i){return slope[i];}
float hueAt(int i){return hue[i];}
float glossAt(int i){return gloss[i];}
vec3 rampAt(int i){return ramp[i];}
${surface}
void main(){
  vec2 p=vUV;float e=1./size;
  // In a loop, because three calls make a shader three times as large. The first
  // use of it held the graphics card for over a second.
  S s;vec2 h,z;
  for(int i=2;i>=0;i--){
    s=surface(p+vec2(i==1?e:0.,i==2?e:0.));
    if(i>0){h[i-1]=s.h;z[i-1]=s.z;}
  }
  ${encode}
}`
}

const wrapTexture = (scene: Scene, internal: InternalTexture, name: string) => {
  const t = new BaseTexture(scene, internal)
  t.name = name
  return t
}
const details = ['cracks', 'pebbles', 'plates', 'blades'] as const
const size = 1024
type Surfaces = { grain: BaseTexture; finish: BaseTexture; ready: boolean }
type Job = {
  ground: number; row: number; end: number; surfaces: Surfaces
  generator: ReturnType<typeof library>['generator']
}
type Strip = {
  frame: number; ground: number; layer: number; from: number; rows: number
  dispatches: number; workgroups: number
}
type Schedule = {
  sets: Map<number, Surfaces>; queue: Job[]; remove?: () => void
  rows: number; pending: number; completedRows: number; totalRows: number
  dispatches: number; workgroups: number; last?: Strip
}
const schedules = new WeakMap<Scene, Schedule>()
const painted = new WeakMap<object, number>()

/** All requested libraries have been submitted, including their smallest mips. */
export const substancesReady = (scene: Scene) => !schedules.get(scene)?.pending
export function substanceProgress(scene: Scene) {
  const s = schedules.get(scene)
  return {
    ready: !s?.pending, pending: s?.pending ?? 0,
    completedRows: s?.completedRows ?? 0, totalRows: s?.totalRows ?? 0,
    dispatches: s?.dispatches ?? 0, workgroups: s?.workgroups ?? 0, last: s?.last && { ...s.last },
  }
}

export function substances(scene: Scene) {
  return request(scene, 0)
}
/** Natural surfaces store the square root of linear colour. */
export function groundSubstances(scene: Scene, seed = 0) {
  // Reserve zero for port paint without aliasing a signed planet seed.
  return request(scene, seed < 0 ? seed : seed + 1)
}

function schedule(scene: Scene): Schedule {
  const s: Schedule = {
    sets: new Map(), queue: [], rows: 256, pending: 0, completedRows: 0, totalRows: 0,
    dispatches: 0, workgroups: 0,
  }
  schedules.set(scene, s)
  scene.onDisposeObservable.addOnce(() => {
    s.remove?.()
    for (const job of s.queue) job.generator.dispose()
    for (const { grain, finish } of s.sets.values()) {
      grain.dispose()
      finish.dispose()
    }
    schedules.delete(scene)
  })
  return s
}

function request(scene: Scene, ground: number): Readonly<Surfaces> {
  const s = schedules.get(scene) ?? schedule(scene)
  const cached = s.sets.get(ground)
  if (cached) return cached
  const list = ground ? grounds.map(k => recipes[k]) : portPaint
  const controls = import.meta.env.DEV || import.meta.env.MODE === 'test'
  const compute = !controls || new URLSearchParams(globalThis.location?.search).get('lightMaterials') !== 'fragment'
  const status = scene.getEngine().getRenderingCanvas()?.dataset
  if (status) status.lightMaterials = compute ? 'compute' : 'fragment'
  const { maps, generator } = library(scene, list, ground, size, compute)
  const surfaces = { grain: maps[0], finish: maps[1], ready: false }
  s.sets.set(ground, surfaces)
  if (!s.queue.length) {
    // The launch loop gives materials their own fenced turns. A second
    // camera, probe or normal scene draw must not spend that budget again.
    const draw = scene.onBeforeRenderObservable.add(() => {
      if (status?.launch !== 'preparing') advanceSubstances(scene)
    })
    s.remove = () => draw.remove()
  }
  const end = size * list.length
  s.queue.push({ ground, row: 0, end, surfaces, generator })
  s.totalRows += end
  s.pending++
  return surfaces
}

/** At most one strip per engine frame. Only isolated, full-sized launch
 * strips inform the next budget. Queue latency includes work ahead of us,
 * so keep a wide dead band around the 30 Hz loading target. */
export function advanceSubstances(scene: Scene, previousMs?: number): boolean {
  const s = schedules.get(scene)
  if (!s?.queue.length) return false
  const engine = gpu(scene.getEngine())
  const frame = engine.frameId
  if (painted.get(engine) === frame) return false
  const index = s.queue.findIndex(job => job.generator.ready())
  if (index < 0) return false
  const job = s.queue[index]
  const launch = engine.getRenderingCanvas()?.dataset.launch === 'preparing'
  if (launch && previousMs !== undefined && previousMs > 0 && s.last?.rows === s.rows) {
    if (previousMs < 1000 / 60) s.rows = Math.min(512, s.rows * 2)
    if (previousMs > 1000 / 15) s.rows = Math.max(128, s.rows / 2)
  }
  const layer = Math.floor(job.row / size), from = job.row % size
  const rows = Math.min(size - from, launch ? s.rows : 128)
  const final = job.row + rows === job.end
  const { dispatches, workgroups } = job.generator.draw(layer, from, rows, final)
  painted.set(engine, frame)
  s.last = { frame, ground: job.ground, layer, from, rows, dispatches, workgroups }
  s.dispatches += dispatches
  s.workgroups += workgroups
  s.completedRows += rows
  job.row += rows
  s.queue.splice(index, 1)
  if (!final) s.queue.push(job)
  else {
    job.generator.dispose()
    engine.onEndFrameObservable.addOnce(() => {
      job.surfaces.ready = true
      s.pending--
    })
  }
  if (!s.queue.length) {
    s.remove?.()
    s.remove = undefined
  }
  return true
}

/** Isolated comparison without other scene draws or loading-screen timing. */
export function surfaceFixture(scene: Scene, ground: number, size: number, compute: boolean,
  mode: 'all' | 'original' | 'flight' = 'all') {
  if (!import.meta.env?.DEV) throw new Error('Surface fixture requires a development build')
  const list = ground ? grounds.map(k => recipes[k]) : mode === 'flight' ? portPaint : Object.values(studyLayers).map(i => learned[i])
  return library(scene, list, ground, size, compute, mode !== 'original')
}

function library(scene: Scene, list: (Recipe | undefined)[], ground: number, size: number, compute: boolean,
  coverage = true) {
  const COUNT = list.length
  const engine = gpu(scene.getEngine())
  const maps = [0, 1].map((i) => {
    const internal = engine.createRawTexture2DArray(
      null,
      size,
      size,
      COUNT,
      Constants.TEXTUREFORMAT_RGBA,
      true,
      false,
      Constants.TEXTURE_TRILINEAR_SAMPLINGMODE,
      null, Constants.TEXTURETYPE_UNSIGNED_BYTE, compute ? Constants.TEXTURE_CREATIONFLAG_STORAGE : 0,
    )
    internal._cachedAnisotropicFilteringLevel = 0
    const t = wrapTexture(scene, internal, 'Surfaces • ' + (i ? 'finish' : 'grain'))
    t.wrapU = t.wrapV = Constants.TEXTURE_WRAP_ADDRESSMODE
    t.anisotropicFilteringLevel = 8
    return t
  })
  const textures = maps.map(t => t.getInternalTexture()!)
  // Make the entire fragment control (MRT, shader and setters) removable.
  if ((import.meta.env.PROD && import.meta.env.MODE !== 'test') || compute) {
    const spec = list.map((recipe, i) => ({
      recipe, range: ground ? 1 : slopeRange[i],
      forms: details.map(kind => ground ? forms[grounds[i]]?.[kind] : undefined),
    }))
    return { maps, generator: computeSurfaces(engine, textures, size, ground, spec) }
  }
  // One persistent MRT directs the shader's outputs into the requested
  // array slices. Keep Raw2DArray ownership so WebGPU builds all layers'
  // mips together, once the last strip is complete.
  const target = engine.createMultipleRenderTarget({ width: size, height: size }, {
    label: 'Surfaces • layers', textureCount: maps.length, generateDepthBuffer: false,
    dontCreateTextures: true,
  }, true)
  target.setTextures(textures)
  const quad = new EffectRenderer(engine)
  const wrapper = new EffectWrapper({
    engine,
    name: 'Surfaces • generator',
    defines: [ground ? '#define FORMS' : '', coverage ? '#define CELL_COVERAGE' : ''].filter(Boolean),
    fragmentShader: fragmentControl(),
    uniformNames: ['layer', 'size', 'range', 'seed', 'gain', 'skew', 'slope', 'ramp', 'rough', 'follow', 'hue', 'gloss', 'axis', 'cracks', 'pebbles', 'plates', 'blades'],
  })
  function draw(i: number, from: number, rows: number, last: boolean) {
    target.setLayerAndFaceIndices([i, i], [0, 0])
    engine.bindFramebuffer(target)
    quad.setViewport()
    engine.setAlphaMode(Constants.ALPHA_DISABLE)
    quad.applyEffectWrapper(wrapper)
    const recipe = list[i],
      none = new Array<number>(9).fill(0)
    wrapper.effect.setFloat('layer', ground ? -1 : i)
    wrapper.effect.setFloat('range', ground ? 1 : slopeRange[i])
    wrapper.effect.setFloat('seed', 100 + i * 977 + ground * 131)
    wrapper.effect.setFloatArray('gain', recipe?.gain ?? none)
    wrapper.effect.setFloatArray('skew', recipe?.skew ?? none)
    wrapper.effect.setFloatArray('slope', recipe?.slope ?? none)
    wrapper.effect.setFloatArray3('ramp', recipe?.ramp.flat() ?? new Array<number>(36).fill(0))
    wrapper.effect.setFloat3('rough', ...((recipe?.rough ?? [0, 0, 0]) as [number, number, number]))
    wrapper.effect.setFloat('follow', recipe?.follow ?? 0)
    wrapper.effect.setFloatArray('hue', recipe?.hue ?? none)
    wrapper.effect.setFloatArray('gloss', recipe?.gloss ?? none)
    wrapper.effect.setFloat3('axis', ...((recipe?.axis ?? [0, 0, 0]) as [number, number, number]))
    const form = (ground && forms[grounds[i]]) || {}
    for (const kind of details)
      wrapper.effect.setFloat4(kind, ...(form[kind] ?? ([0, 0, 0, 0] as Four)))
    wrapper.effect.setFloat('size', size)
    engine.setDepthWrite(false)
    engine.enableScissor(0, from, size, rows)
    quad.draw()
    engine.disableScissor()
    engine.unBindFramebuffer(target, !last)
    engine.setDepthWrite(true)
    engine.wipeCaches(true)
    return { dispatches: 0, workgroups: 0 }
  }
  function dispose() {
    target.dispose(true)
    quad.dispose()
    wrapper.dispose()
  }
  return { maps, generator: { ready: () => wrapper.effect.isReady(), draw, dispose } }
}
