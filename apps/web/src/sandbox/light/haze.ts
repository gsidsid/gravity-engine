import { Constants } from '@babylonjs/core/Engines/constants'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture'
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { Effect } from '@babylonjs/core/Materials/effect'
import type { WebGPUEngine } from '@babylonjs/core/Engines/webgpuEngine'
import { EffectWrapper } from '@babylonjs/core/Materials/effectRenderer'
import type { InternalTexture } from '@babylonjs/core/Materials/Textures/internalTexture'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import { camera, response } from './glsl'
import { candelaOf, EMBER, Hearth, Kindling, placeEmbers } from './embers'
import { writeTexels } from './upload.ts'
import type { Web } from './web'
import { advance, type Slices } from '../view/slices'
import { daylight as shares } from '../sky/daylight'

/** What the air between the lens and a lamp is like. */
export type Air = {
  /** Distance at which a dark object fades from sight, metres. */
  sight_m: number
  /** Cloud cover and falling weather, 0 to 1. */
  cloud: number
  precipitation: number
  /** Sine of the sun's height, and its strength against the one on Earth. */
  sunHeight: number
  sunshine: number
  /** How far forward the grains in the air scatter, 0 to 1. Drops and flakes
   * are much larger than light waves and scatter mostly ahead. */
  forward: number
}

const thickness = new WeakMap<Scene, { value: number }>()
/** Share of light that ground air takes per metre, as in throughAir. Decals that
 * are drawn after the haze must fade by it themselves. */
export function thicknessOf(scene: Scene) {
  let air = thickness.get(scene)
  if (!air) thickness.set(scene, (air = { value: 0 }))
  return air
}
/** From the numbers that the frame carries, on or off, wetness and sight in
 * kilometres, and the colour of the fog, which tells dusty air from fair. */
export function thicknessFor([on, wet, sight]: readonly number[], tint: { r: number; b: number }) {
  const ease = (from: number, to: number, v: number) => {
    const t = Math.max(0, Math.min(1, (v - from) / (to - from)))
    return t * t * (3 - 2 * t)
  }
  const fair = ease(4, 20, sight),
    murk = (3.9 + (1.35 - 3.9) * fair) / sight
  const dull = 0.072 + murk,
    clean = 0.012 + 0.35 * murk + 0.0169
  return on * (dull + (clean - dull) * fair * (1 - ease(0.05, 0.2, tint.r - tint.b)) + 0.09 * wet) * 0.001
}

/** Light on level ground under a clear or covered sky, lux. Clear sky after the
 * IES daylight formulas, cloud after Kasten and Czeplak, twilight as a fall of
 * a factor of ten for each 2.8 degrees below the horizon. */
export function daylight({ sunHeight, sunshine, cloud, precipitation }: Air) {
  const h = Math.max(-1, Math.min(1, sunHeight)), degrees = (Math.asin(h) * 180) / Math.PI
  const clear = h > 0
    ? 133000 * Math.exp(-0.21 / Math.max(0.03, h)) * h + 800 + 15500 * Math.sqrt(h)
    : 800 * Math.pow(10, Math.max(-6, degrees) * 0.36)
  return clear * sunshine * (1 - 0.75 * Math.pow(cloud, 3.4)) * (1 - 0.7 * precipitation)
}
/** How bright the scene is drawn against a clear morning, and what a candela is
 * worth in it. The eye opens as the light falls, so a dusk ten times darker
 * looks half as bright, and a lamp ten times brighter beside it. The sky is
 * drawn with the same curve. */
export function adaptation(air: Air, under = 1, local = 1) {
  const { sun, sky, beam } = shares(air.sunHeight, air.cloud, air.precipitation, air.sight_m * 0.001)
  const open = Math.min(40, Math.pow(sky, -0.72))
  // Broken cloud leaves the light of today's pictures, a closed deck does not.
  const deck = Math.max(1 - Math.pow(air.cloud, 6), Math.min(1, beam) * 0.15) * (1 - 0.8 * air.precipitation)
  // The cockpit and hull share the column still overhead. Optical depth
  // scales with the remaining thickness, so transmission rises to one at
  // the top. Lamps on the ground always use the full column.
  const depth = under * local
  const through = depth === 1 ? deck : Math.pow(deck, depth)
  const gain = (v: number) => local === 1 ? v : 1 + (v - 1) * local
  const shown = Math.max(0.02, Math.pow(sky, 0.28)) * (1 - 0.35 * air.precipitation)
  const real = daylight(air) / (115000 * Math.max(0.2, air.sunHeight))
  const lamp = Math.min(24, Math.max(1, shown / Math.max(1e-6, real)))
  return {
    /** Factors for the direct sun, red, green and blue. */
    sun: sun.map((c) => gain(c * open) * through) as [number, number, number],
    /** For surfaces and haze that were drawn for daylight. */
    shown: gain(shown),
    /** Scene light per cd/m². */
    lamp: lamp / 17900,
    /** How much a lamp dazzles the lens: fully by day, no more after dark. */
    glare: Math.min(1, 1 / lamp),
    /** For windows and lamp light drawn to be seen by day, where they are
     * stronger than true. */
    kindled: gain(Math.pow(lamp, 0.6)),
    /** The eye opens further for dark ground beside a lamp than for the picture
     * as a whole: one gain for all light of lamps on what stands around them. */
    ground: Math.pow(lamp, 0.7),
  }
}

const sources = String.raw`
uniform highp sampler2D embers;
uniform mat4 siteToWorld;
uniform vec4 beam;       // extinction per metre, forward share, scene units per candela, faintest halo
uniform float clock;
struct Ember{vec3 at;float power;vec3 color;float radius;vec3 axis;float beat;};
Ember emberAt(int i){
  int w=textureSize(embers,0).x/3;
  ivec2 p=ivec2((i%w)*3,i/w);
  vec4 a=texelFetch(embers,p,0),b=texelFetch(embers,p+ivec2(1,0),0),c=texelFetch(embers,p+ivec2(2,0),0);
  Ember e;
  e.at=(siteToWorld*vec4(a.xyz,1.)).xyz;e.power=a.w*beam.z;
  e.color=b.rgb;e.radius=b.a;e.axis=mat3(siteToWorld)*c.xyz;e.beat=c.w;
  // The same beat as the lamps on the ground.
  float level=1.;
  if(e.beat>2.5)level=.72+1.02*pow(max(0.,cos((e.beat-3.)*18.84956+clock*9.)),9.);
  else if(e.beat>1.5)level=.89+.145*cos(clock*3.);
  else if(e.beat>.5)level=.28+.82*pow(max(0.,cos(clock*4.+(e.beat-1.)*12.56637)),8.);
  e.power*=level;
  return e;
}
`
/** Render pixels per halo pixel, each way. */
export const COARSE = 4
/** Phase function of the grains summed over the angle seen from a lamp, and the
 * same times the angle, for a forward and a wide lobe. */
function sums() {
  const n = 256,
    data = new Float32Array(n * 4),
    phase = (mu: number, g: number) => (0.0795775 * (1 - g * g)) / Math.pow(1 + g * g - 2 * g * mu, 1.5)
  const fine = 16,
    step = Math.PI / ((n - 1) * fine)
  const total = [0, 0, 0, 0]
  for (let i = 1; i < n; i++) {
    for (let k = 0; k < fine; k++) {
      const a = -Math.PI / 2 + ((i - 1) * fine + k + 0.5) * step
      ;[0.82, 0.2].forEach((g, j) => {
        const p = phase(-Math.sin(a), g) * step
        total[j * 2] += p
        total[j * 2 + 1] += p * a
      })
    }
    data.set(total, i * 4)
  }
  return data
}

const vertexHead = `
precision highp float;
precision highp int;
precision highp sampler2D;
uniform highp sampler2D depthMap;
uniform vec2 full;
`
const seen = String.raw`
// How much of the source shows past the things in front of it. A wide ring of
// samples lets it fade behind an edge instead of going out.
float showing(vec2 uv,float depth,float ring){
  float sum=0.,all=0.;
  for(int i=0;i<12;i++){
    float a=2.39996*float(i),r=ring*sqrt((float(i)+.5)/12.);
    vec2 p=uv+r*vec2(cos(a)*full.y/full.x,sin(a));
    if(any(lessThan(p,vec2(0.)))||any(greaterThanEqual(p,vec2(1.))))continue;
    all+=1.;
    sum+=step(depth*.985-.6,metres(texelFetch(depthMap,ivec2(p*full),0).r));
  }
  return all>0.?sum/all:1.;
}
`

/** Light that the air around a source sends to the lens. */
const haloVertex = vertexHead + camera + sources + seen + String.raw`
flat varying vec3 vAt,vLight,vAxis;
flat varying vec4 vSpan;     // radius, reach, share that shows, distance
void main(){
  Ember e=emberAt(gl_InstanceID);
  vec3 eye=observer[3].xyz,to=e.at-eye;
  vec3 v=to*mat3(observer);            // view axes: x right, y up, -z ahead
  float d=length(to);
  float lost=exp(-.45*beam.x*d);
  // Distance from the source at which its halo is no longer worth drawing.
  float reach=beam.x*e.power*lost*.55/beam.w;
  reach=min(reach,min(4./beam.x,900.));
  vSpan=vec4(max(.05,e.radius),reach,1.,d);
  vAt=e.at;vLight=e.color*e.power;vAxis=e.axis;
  vec2 corner=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;
  if(reach<.4||v.z>reach){gl_Position=vec4(2.,2.,2.,1.);return;}
  // Smaller than a pixel, the lamp itself says it all.
  if(-v.z>reach*1.25+clip.x){
    vec2 c=v.xy/-v.z/lens.xy-lens.zw,r=1.16*reach/(-v.z-reach*.8)/lens.xy;
    // Too small for the coarse grid of the halos.
    if(r.y*full.y<6.){gl_Position=vec4(2.,2.,2.,1.);return;}
    vSpan.z=showing(c*.5+.5,-v.z,clamp(1.5*e.radius/(-v.z*lens.y),.004,.05));
    gl_Position=vec4(c+corner*r,0.,1.);
  }else{
    if(v.z<-clip.x){
      vec2 c=v.xy/-v.z/lens.xy-lens.zw;
      if(all(lessThan(abs(c),vec2(1.))))vSpan.z=showing(c*.5+.5,-v.z,.02);
    }
    gl_Position=vec4(corner,0.,1.);
  }
}`
const haloFragment = String.raw`
precision highp float;
precision highp int;
uniform highp sampler2D depthMap,phaseSums;
uniform vec2 full;
uniform vec4 beam;
flat varying vec3 vAt,vLight,vAxis;
flat varying vec4 vSpan;
layout(location=0) out vec4 outColor;
` + camera + String.raw`
vec4 upTo(float a){
  float x=clamp(a/3.14159265+.5,0.,1.)*255.;
  int i=int(min(x,254.));
  return mix(texelFetch(phaseSums,ivec2(i,0),0),texelFetch(phaseSums,ivec2(i+1,0),0),x-float(i));
}
void main(){
  ivec2 q=ivec2(gl_FragCoord.xy)*COARSE+COARSE/2;
  vec2 uv=(vec2(q)+.5)/full;
  float depth=metres(texelFetch(depthMap,min(q,ivec2(full)-1),0).r);
  vec3 ray=mat3(observer)*viewRay(uv);
  float along=length(ray),wall=depth*along;ray/=along;
  vec3 to=vAt-observer[3].xyz;
  float b=dot(to,ray),off=sqrt(max(1e-6,dot(to,to)-b*b));
  if(off>=vSpan.y)discard;
  float D=max(off,vSpan.x*.5);
  // What stands in front of the source also shades the air before it.
  float open=mix(vSpan.z,1.,smoothstep(-1.5,1.5,wall-b));
  if(open<.004)discard;
  // Seen from the source, light along the ray is even over the angle, so the
  // sum over the grains' phase function can be looked up. Losses on the way and
  // the direction of the lamp are taken at the middle of that light.
  float from=atan(-b,D),upto=atan(min(wall,b+6.*vSpan.y)-b,D);
  vec4 sum=upTo(upto)-upTo(from);
  vec2 s=mix(sum.zw,sum.xy,beam.y);
  if(s.x<=0.)discard;
  float a=clamp(s.y/s.x,from,upto),t=b+D*tan(a);
  vec3 w=to-ray*t;float r=max(length(w),1e-3);
  float lobe=max(0.,-dot(vAxis,w/r))+.25*(1.-length(vAxis));
  float edge=1.-off*off/(vSpan.y*vSpan.y);
  // Light scattered a little aside still arrives, so less than half of the
  // extinction is lost to a halo.
  outColor=vec4(vLight*(lobe*s.x*exp(-.45*beam.x*(max(t,0.)+r))*beam.x*edge*edge*open/D),1.);
}`.replaceAll('COARSE', String(COARSE))

/** Light that the lamps send to the ground, walls and snow around them, and where
 * it comes from. Drawn on the same coarse grid as the halos, so it must not know
 * the slope: that differs in every pixel, and rough snow would show the grid. */
const poolVertex = vertexHead + camera + sources + String.raw`
flat varying vec3 vAt,vLight,vAxis;
flat varying vec2 vSpan;     // radius, reach
// The tangents between which a ball is seen along one axis of the view, where
// z runs ahead. The first is larger than the second when it lies behind.
vec2 seenFrom(float x,float z,float r){
  float d=length(vec2(x,z));
  if(d<=r*1.001)return vec2(-99.,99.);
  float a=atan(x,z),h=asin(r/d);
  if(a-h>1.55||a+h<-1.55)return vec2(1.,-1.);
  return vec2(tan(max(a-h,-1.55)),tan(min(a+h,1.55)));
}
void main(){
  Ember e=emberAt(gl_InstanceID);
  vec3 to=e.at-observer[3].xyz,v=to*mat3(observer);
  float reach=min(sqrt(e.power/.12),90.);
  vAt=e.at;vLight=e.color*e.power;vAxis=e.axis;vSpan=vec2(e.radius,reach);
  gl_Position=vec4(2.,2.,2.,1.);
  if(reach<.6||v.z>reach)return;
  vec2 x=seenFrom(v.x,-v.z,reach),y=seenFrom(v.y,-v.z,reach);
  if(x.x>x.y||y.x>y.y)return;
  vec2 low=vec2(x.x,y.x)/lens.xy-lens.zw,high=vec2(x.y,y.y)/lens.xy-lens.zw;
  if((high.y-low.y)*full.y<10.||any(greaterThan(low,vec2(1.)))||any(lessThan(high,vec2(-1.))))return;
  gl_Position=vec4(clamp(mix(low,high,vec2(gl_VertexID&1,gl_VertexID>>1)),-1.,1.),0.,1.);
}`
const poolFragment = String.raw`
precision highp float;
precision highp int;
uniform highp sampler2D depthMap;
uniform vec2 full;
flat varying vec3 vAt,vLight,vAxis;
flat varying vec2 vSpan;
layout(location=0) out vec4 outColor;
layout(location=1) out vec4 outWay;   // direction times brightness, brightness
` + camera + String.raw`
void main(){
  ivec2 q=min(ivec2(gl_FragCoord.xy)*COARSE+COARSE/2,ivec2(full)-1);
  float far=texelFetch(depthMap,q,0).r;
  if(far>=.999999)discard;
  vec3 P=worldAt((vec2(q)+.5)/full,metres(far)),L=vAt-P;
  float d2=dot(L,L),d=sqrt(d2);
  if(d>=vSpan.y)discard;
  L/=max(d,1e-3);
  float window=1.-pow(d/vSpan.y,4.);
  float lobe=max(0.,-dot(vAxis,L))+.25*(1.-length(vAxis));
  vec3 sent=vLight*(lobe*window*window/(d2+vSpan.x*vSpan.x+.3));
  float bright=dot(sent,vec3(.2126,.7152,.0722));
  outColor=vec4(sent,1.);outWay=vec4(L*bright,bright);
}`.replaceAll('COARSE', String(COARSE))

/** The lamps themselves. One that is smaller than a pixel is drawn as large as
 * a pixel, with the light it has. By day a point that small would go unseen, so
 * marker lamps also dazzle the lens a little, with the same angle at any
 * distance. After dark their halos and the bloom take over. */
const coreVertex = vertexHead + camera + sources + seen + String.raw`
uniform float glare;
varying vec2 vAcross;
flat varying vec3 vCore,vGlare;
flat varying float vWide;    // size of the drawn square against the lamp
void main(){
  Ember e=emberAt(gl_InstanceID);
  vec3 to=e.at-observer[3].xyz,v=to*mat3(observer);
  float d=max(.2,length(to));
  gl_Position=vec4(2.,2.,2.,1.);
  if(v.z>-clip.x*1.5)return;
  float share=length(e.axis),lobe=max(0.,-dot(e.axis,to/d))+.25*(1.-share);
  // Tangent of the angle that one drawn pixel covers.
  float pixel=2.*lens.y/full.y;
  // The burner of a marker lamp is smaller than its housing.
  float wide=max((e.radius<.13?.35:1.)*e.radius/-v.z,.9*pixel);
  vec2 c=v.xy/-v.z/lens.xy-lens.zw;
  if(any(greaterThan(abs(c),vec2(1.05))))return;
  // Windows and panels wide enough to be seen as such are drawn by their own
  // surface. A marker lamp has none.
  float small=e.radius<.13?1.:1.-smoothstep(.4,.9,e.radius/(-v.z*pixel));
  if(small<=0.)return;
  float light=e.power*lobe*exp(-beam.x*d)/(d*d*3.14159*wide*wide);
  if(light<.004)return;
  float shows=showing(c*.5+.5,-v.z,.0035)*small;
  if(shows<=0.)return;
  vAcross=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;
  vCore=e.color*min(light,400.)*shows;
  // Panels and windows shine to one side, marker lamps all around. Fades out
  // before the limit above, where a lamp is no longer drawn.
  float dazzle=glare*smoothstep(.004,.02,light)*(1.-smoothstep(.02,.2,share))*min(1.6,pow(.25*e.power/(beam.z*2200.),.35))*exp(-beam.x*d);
  vGlare=e.color*dazzle*shows;
  float span=max(2.4*wide,dazzle>.01?.0085+min(.03,.7/d):0.);
  vWide=span/(2.4*wide);
  gl_Position=vec4(c+vAcross*span/lens.xy,0.,1.);
}`
const coreFragment = String.raw`
precision highp float;
varying vec2 vAcross;
flat varying vec3 vCore,vGlare;
flat varying float vWide;
layout(location=0) out vec4 outColor;
void main(){
  // A soft point with the light of an even disc of the lamp's own size.
  float r=dot(vAcross,vAcross),d=r*vWide*vWide*5.76;
  vec3 dazzle=vGlare*max(0.,.19*exp(-4.8*r)+1.05*exp(-34.*r)-.00157);
  outColor=vec4(vCore*max(0.,exp(-d)-.00315)+dazzle,1.);
}`

/** Adds both to the shaded frame. */
export const mistShader = String.raw`
precision highp float;
precision highp int;
in vec2 vUV;
layout(location=0) out vec4 outColor;
uniform sampler2D lit,halo,core;
uniform highp sampler2D depthMap;
uniform vec2 full;
` + camera + response + String.raw`
void main(){
  ivec2 q=ivec2(gl_FragCoord.xy),size=textureSize(halo,0);
  float z=metres(texelFetch(depthMap,q,0).r);
  vec2 at=(vec2(q)+.5)/float(COARSE)-.5,f=fract(at);
  ivec2 i=ivec2(floor(at));
  vec3 sum=vec3(0.);float w=0.;
  for(int j=0;j<4;j++){
    ivec2 s=ivec2(j&1,j>>1),t=clamp(i+s,ivec2(0),size-1);
    float y=metres(texelFetch(depthMap,min(t*COARSE+COARSE/2,ivec2(full)-1),0).r);
    float k=(s.x==1?f.x:1.-f.x)*(s.y==1?f.y:1.-f.y)/(.02+abs(1./y-1./z)*min(y,z)*4.)+1e-5;
    sum+=texelFetch(halo,t,0).rgb*k;w+=k;
  }
  vec4 seen=texelFetch(lit,q,0);
  outColor=vec4(pack(unpack(seen.rgb)+sum/w+texelFetch(core,q,0).rgb),seen.a);
}`.replaceAll('COARSE', String(COARSE))

const HALOS = 3072,
  CORES = 8192,
  WIDE = 256
const optics = 'Apron • approach optics',
  finishes = 'Industrial finishes'

type Table = { texture: RawTexture; data: Float32Array; count: number; limit: number; from: Vector3 }

/** Finds the light sources of a site and draws the light they leave in the air. */
export class Haze {
  /** Locally streamed assemblies keep their own origins. A city can
   * update its storefronts without rebuilding the static airfield. */
  readonly local = new Set<{root:TransformNode,data:Float32Array,count:number}>()
  /** Switches for measuring and comparing. */
  on = true
  halos = true
  cores = true
  pools = true
  /** Development: replaces parts of the simulated air. */
  trial?: Partial<Air>
  private readonly effects: { halo: EffectWrapper; core: EffectWrapper; pool: EffectWrapper }
  /** Far groups count as one halo, but as separate lamps for as long as the
   * picture can tell them apart. */
  private readonly still: Record<'halo' | 'core', Table>
  private readonly live: Table
  private hearth?: Hearth
  private signature = ''
  private place?: number
  private search?: Slices<void>
  private last = performance.now()
  private moving: { mesh: AbstractMesh; toSite: Matrix }[] = []
  private hidden: AbstractMesh[] = []
  private readonly site = Matrix.Identity()
  private readonly inverse = Matrix.Identity()
  private tick = 0
  private threshold = 0.008
  private readonly sums: RawTexture
  private readonly scene: Scene
  private readonly engine: WebGPUEngine
  private readonly web: Web
  constructor(scene: Scene, engine: WebGPUEngine, web: Web) {
    this.scene = scene
    this.engine = engine
    this.web = web
    const make = (name: string, vertexShader: string, fragmentShader: string, uniformNames: string[]) =>
      new EffectWrapper({
        name: 'Light • ' + name, engine, vertexShader, fragmentShader, uniformNames, attributeNames: [],
        samplerNames: name === 'halo' ? ['depthMap', 'embers', 'phaseSums'] : ['depthMap', 'embers'],
        onError: (_e, message) => console.error('Haze', message),
      })
    const shared = ['lens', 'clip', 'observer', 'full', 'siteToWorld', 'beam', 'clock']
    this.effects = {
      halo: make('halo', haloVertex, haloFragment, shared),
      core: make('core', coreVertex, coreFragment, [...shared, 'glare']),
      pool: make('pool', poolVertex, poolFragment, [...shared]),
    }
    this.sums = new RawTexture(sums(), 256, 1, Constants.TEXTUREFORMAT_RGBA, scene, false, false, 1, Constants.TEXTURETYPE_FLOAT)
    this.sums.name = 'Light • scattering'
    const table = (name: string, limit: number): Table => {
      const data = new Float32Array(limit * EMBER)
      const texture = new RawTexture(engine.doNotHandleContextLost ? null : data, WIDE * 3, limit / WIDE,
        Constants.TEXTUREFORMAT_RGBA, scene, false, false, 1, Constants.TEXTURETYPE_FLOAT)
      texture.name = name
      return { texture, data, count: 0, limit, from: new Vector3(Infinity, 0, 0) }
    }
    this.still = { halo: table('Light • halos', HALOS), core: table('Light • lamps', CORES) }
    this.live = table('Light • moving lamps', HALOS)
  }
  get ready() {
    return this.effects.halo.effect.isReady() && this.effects.core.effect.isReady() && this.effects.pool.effect.isReady()
  }
  get count() {
    return { found: this.hearth?.size ?? 0, halos: this.still.halo.count, lamps: this.still.core.count, moving: this.live.count }
  }

  /** Look for sources again when the site or its buildings have changed. */
  private look(site: TransformNode) {
    // One search ends before the next begins, unless its site is gone.
    if (this.search && this.place === site.uniqueId) return
    const meshes = this.scene.meshes.filter((m) => m.material && (m.material.name === optics || m.material.name === finishes))
    const signature = site.uniqueId + '/' + this.web.staticRevision + '/' + meshes.length
    if (signature === this.signature) return
    this.signature = signature
    if (this.place !== site.uniqueId) {
      this.show()
      this.moving = []
      this.hearth = undefined
    }
    this.place = site.uniqueId
    this.search = this.survey(meshes)
  }
  /** A large port takes much longer than one frame. What was found before stays
   * until all of it is known. */
  private *survey(meshes: AbstractMesh[]): Slices<void> {
    const list: number[] = [],
      hidden: AbstractMesh[] = [],
      moving: { mesh: AbstractMesh; toSite: Matrix }[] = []
    for (const mesh of meshes) {
      // A departing settlement can stay resident while the new one opens.
      // Keep the buildings that are individually culled by their detail level.
      if (mesh.isDisposed() || mesh.parent?.isEnabled() === false) continue
      const toSite = mesh.computeWorldMatrix(true).multiply(this.inverse)
      if (mesh.material!.name === optics) {
        hidden.push(mesh)
        if (mesh.getVertexBuffer('position')?.isUpdatable()) moving.push({ mesh, toSite })
        else this.lamps(mesh, toSite, (v) => list.push(...v))
      } else if (!/ (fittings|services|motion)$/.test(mesh.name)) this.windows(mesh as Mesh, toSite, list)
      yield
    }
    for (const { embers, matrices, count } of this.web.glowing())
      for (let i = 0; i < count; i++) placeEmbers(embers, matrices, i * 16, list)
    yield
    const hearth = yield* Hearth.from(list)
    this.show()
    this.hidden.push(...hidden)
    this.moving = moving
    this.hearth = hearth
    this.still.halo.from.x = this.still.core.from.x = Infinity
  }
  /** Marker lamps are drawn as four corners around one place. */
  private lamps(mesh: AbstractMesh, toSite: Matrix, add: (v: number[]) => void) {
    const p = mesh.getVerticesData('position'), rgb = mesh.getVerticesData('color'), uv = mesh.getVerticesData('uv')
    if (!p || !rgb || !uv) return
    const at = new Vector3()
    for (let i = 0; i < p.length / 3; i += 4) {
      Vector3.TransformCoordinatesFromFloatsToRef(p[i * 3], p[i * 3 + 1], p[i * 3 + 2], toSite, at)
      const [r, g, b] = [0, 1, 2].map((j) => Math.pow(rgb[i * 3 + j], 2.2)), k = 1 / Math.max(1e-3, 0.2126 * r + 0.7152 * g + 0.0722 * b)
      // Red warning lights on towers and cranes have 2000 candela at most.
      const power = Math.min(candelaOf(uv[i * 4 + 2]), g + b < 0.25 * r ? 2000 : Infinity)
      // Four times the candela: a source without an axis sends a quarter each way.
      add([at.x, at.y, at.z, 4 * power, r * k, g * k, b * k, 0.12, 0, 0, 0, uv[i * 4 + 3]])
    }
  }
  /** District walls say in their finish which of them have windows. About a
   * tenth of the rooms are lit, and glass is three quarters of the wall. */
  private windows(mesh: Mesh, toSite: Matrix, list: number[]) {
    const p = mesh.getVerticesData('position'), finish = mesh.getVerticesData('uv2'), index = mesh.getIndices()
    const places = mesh.thinInstanceCount ? mesh.thinInstanceGetWorldMatrices() : []
    if (!p || !finish || !index || !places.length) return
    // Rooms on the ice worlds are lit colder, as in the finish itself.
    const season = (mesh.material as unknown as { _vectors2?: Record<string, { x: number }> })._vectors2?.season
    const cold = (season?.x ?? 0) > 0.5
    const kindling = new Kindling(1e9)
    for (let i = 0; i < index.length; i += 3) {
      const kind = Math.round(finish[index[i] * 2 + 1])
      const light = kind === 1 || kind === 2 ? 400 * 0.08 : kind === 9 ? 400 * 0.12 : kind === 7 ? 600 : 0
      if (light) kindling.add(p, index[i] * 3, index[i + 1] * 3, index[i + 2] * 3, cold ? [0.56, 0.84, 1] : [0.92, 0.7, 0.45], light)
    }
    const embers = kindling.take()
    if (!embers.length) return
    for (const place of places) placeEmbers(embers, place.multiply(toSite).m, 0, list)
  }

  /** The old sprites stand in whenever this stage does not draw. */
  private show() {
    for (const mesh of this.hidden) mesh.isVisible = true
    this.hidden.length = 0
  }

  /** Before the scene is drawn: choose what to draw from this place. */
  prepare(site: TransformNode | undefined, eye: Vector3) {
    const active = this.on && !!site?.isEnabled() && this.web.usable && this.ready
    if (active) {
      // A survey spans frames. Each mesh must use the same origin and
      // orientation as its world matrix, including during a fast turn.
      this.site.copyFrom(site!.computeWorldMatrix(true))
      this.site.invertToRef(this.inverse)
      if (this.tick++ % 30 === 0 || this.place !== site!.uniqueId) this.look(site!)
    }
    const now = performance.now(),
      gap = now - this.last
    this.last = now
    // Slow frames take larger pieces, or the search would take minutes there.
    if (active && this.search && advance(this.search, Math.min(100, Math.max(3, gap * 0.15)))) this.search = undefined
    for (const mesh of this.hidden) mesh.isVisible = !active
    this.active = active && !!this.hearth
    if (!this.active) return
    const at = Vector3.TransformCoordinates(eye, this.inverse)
    // A few metres change nothing for a far group, but near ones split. In
    // fast flight the two lists take turns.
    for (const [kind, fine, turn] of [['halo', 0.03, 0], ['core', 0.0015, 4]] as const) {
      const t = this.still[kind]
      if (t.from.x !== Infinity && (this.tick % 8 !== turn || Vector3.DistanceSquared(at, t.from) < 4)) continue
      t.from.copyFrom(at)
      t.count = this.hearth!.pick([at.x, at.y, at.z], fine, t.data, t.limit)
      writeTexels(t.texture, t.data, 0, t.count * EMBER / 4)
    }
    let n = 0
    for (const { mesh, toSite } of this.moving)
      if (mesh.isEnabled()) this.lamps(mesh, toSite, (v) => n < HALOS && this.live.data.set(v, n++ * EMBER))
    if(this.local.size){
      for(const {root,data,count} of this.local){
        if(!count||!root.isEnabled())continue
        const m=root.computeWorldMatrix(true).multiply(this.inverse).m
        for(let i=0;i<count&&n<HALOS;i++){
          const at=i*EMBER,j=n++*EMBER,d=this.live.data
          for(let t=3;t<EMBER;t++)d[j+t]=data[at+t]
          for(let t=0;t<3;t++){
            d[j+t]=m[t]*data[at]+m[t+4]*data[at+1]+m[t+8]*data[at+2]+m[t+12]
            d[j+t+8]=m[t]*data[at+8]+m[t+4]*data[at+9]+m[t+8]*data[at+10]
          }
        }
      }
    }
    this.live.count = n
    // Three RGBA texels per instance. A draw cannot index past its count.
    writeTexels(this.live.texture, this.live.data, 0, n * EMBER / 4)
  }
  active = false

  /** Halos, lamps or their light on surfaces into the bound target, which is
   * cleared first. */
  draw(kind: 'halo' | 'core' | 'pool', air: Air, depth: InternalTexture, full: readonly [number, number], time: number, see: (e: Effect) => void, share = 1) {
    const { engine } = this
    engine.clear({ r: 0, g: 0, b: 0, a: 0 }, true, false, false)
    if (!{ halo: this.halos, core: this.cores, pool: this.pools }[kind]) return
    const wrapper = this.effects[kind], effect = wrapper.effect
    const now = { ...air, ...this.trial }
    engine.enableEffect(wrapper.drawWrapper)
    // Surface lights accumulate (direction × luminance, luminance).
    // Preserving destination alpha here would leave the divisor at zero.
    engine.setAlphaMode(kind === 'pool' ? Constants.ALPHA_ONEONE_ONEONE : Constants.ALPHA_ONEONE)
    engine.setState(false)
    engine.setDepthBuffer(false)
    engine.setDepthWrite(false)
    see(effect)
    effect._bindTexture('depthMap', depth)
    effect.setFloat2('full', full[0], full[1])
    effect.setMatrix('siteToWorld', this.site)
    const { lamp, ground, glare } = adaptation(now)
    effect.setFloat4('beam', 3.912 / Math.max(5, now.sight_m), now.forward, share * (kind === 'pool' ? lamp * ground : lamp), this.threshold)
    effect.setFloat('clock', time % (2 * Math.PI))
    if (kind === 'core') effect.setFloat('glare', glare)
    if (kind === 'halo') effect._bindTexture('phaseSums', this.sums.getInternalTexture())
    engine.bindBuffers({}, null, effect)
    for (const { texture, count } of [this.still[kind === 'core' ? 'core' : 'halo'], this.live]) {
      if (!count) continue
      effect._bindTexture('embers', texture.getInternalTexture())
      engine.drawArraysType(Constants.MATERIAL_TriangleStripDrawMode, 0, 4, count)
    }
    engine.setAlphaMode(Constants.ALPHA_DISABLE)
  }
  dispose() {
    this.show()
    for (const t of Object.values(this.still)) t.texture.dispose()
    this.live.texture.dispose()
    this.sums.dispose()
    this.effects.halo.dispose()
    this.effects.core.dispose()
    this.effects.pool.dispose()
  }
}
