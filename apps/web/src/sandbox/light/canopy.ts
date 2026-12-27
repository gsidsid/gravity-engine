import type { Scene } from '@babylonjs/core/scene'
import type { Deposit } from './matter'
import { scarLimit } from './wash.ts'

// Snow and dust that plants catch, and lose again to wind, warmth and engine
// wash. Plants have no place in the snow sheets: each one asks here how much
// it carries and how that looks. Same rules for any deposit.

/** Water held by a full crown, mm (Hedstrom and Pomeroy 1998 find 4 to 8 for
 * spruce and pine), and snow that has to fall to fill it to 63 percent. */
const fill_mm = 6
/** Unloading rates of Roesch et al. 2001: per second and m/s of wind, and per
 * second and kelvin above -3 degrees C. */
const byWind = 1 / 1.56e5,
  byWarmth = 1 / 1.87e5

export type Exposure = {
  time_s: number
  /** Fall of the deposit as water, mm per hour, and what lies on open ground, metres. */
  fall_mm_h: number
  depth_m: number
  wind_m_s: number
  temperature_k: number
}
type Bindable = {
  setVector4(name: string, v: { x: number; y: number; z: number; w: number }): unknown
  setArray4(name: string, v: number[]): unknown
}
export const canopyUniforms = ['laden', 'ladenPlace', 'ladenTone', 'ladenScars'] as const

export class Canopy {
  /** Load of an open crown, 0 to 1, hoar on needles, how gusty it has been,
   * and the depth on open ground, metres. */
  readonly laden = { x: 0, y: 0, z: 0, w: 0 }
  readonly place = { x: 0, y: 0, z: 0, w: 0 }
  readonly tone = { x: 0.86, y: 0.885, z: 0.92, w: 0.82 }
  readonly scars = new Array<number>(scarLimit * 4).fill(0)
  private last = NaN
  private lay = 0
  private counted = 0

  update(e: Exposure, matter: Deposit, hoar: number) {
    const dt = e.time_s - this.last
    this.last = e.time_s
    const melts = Number.isFinite(matter.melts) ? Math.max(0, e.temperature_k - matter.melts + 3) * byWarmth : 0
    // Above the melting point a load is gone within the hour.
    const thaw = e.temperature_k > matter.melts ? (e.temperature_k - matter.melts) / 3600 : 0
    // Strong wind lifts it at once, beyond the slow loss of a breeze.
    const strip = Math.max(0, e.wind_m_s - 12) ** 2 * 4e-5
    const loss = e.wind_m_s * byWind + melts + thaw + strip
    const gain = e.fall_mm_h / 3600 / fill_mm
    // Snow that came to lie beyond what was seen falling fell in between. The
    // depth is told in steps, so what fell counts until the next one, in mm.
    if (dt >= 0 && dt < 5) this.counted = Math.min(3, this.counted + (dt * e.fall_mm_h) / 3600)
    const more = Math.max(0, e.depth_m - this.lay) * 100,
      missed = Math.max(0, more - this.counted)
    this.counted = Math.max(0, this.counted - more)
    // What melts on the ground melts on a plant too, and there the air reaches
    // it from all sides.
    const left = Number.isFinite(matter.melts) && e.depth_m < this.lay ? (e.depth_m / this.lay) ** 1.5 : 1
    this.lay = e.depth_m
    let load = this.laden.x * left
    if (dt >= 0 && dt < 5) {
      // Exact for a steady hour, so the frame rate does not matter.
      const rate = gain + loss
      if (rate > 0) load = gain / rate + (load - gain / rate) * Math.exp(-rate * dt)
      load += (1 - load) * (1 - Math.exp(-missed / fill_mm))
    } else {
      // No past is known: snow of this depth fell, and the wind of now blew for
      // some hours since.
      load = (1 - Math.exp((-e.depth_m * 100) / fill_mm)) * Math.exp(-loss * 1.5e4)
      if (gain > 0) load = Math.max(load, gain / (gain + loss))
    }
    if (!(e.depth_m > 0 || gain > 0 || load > 0.002)) load = 0
    this.laden.x = Math.min(1, Math.max(0, load))
    this.laden.y = hoar
    this.laden.z = Math.min(1, e.wind_m_s / 20)
    this.laden.w = e.depth_m
    Object.assign(this.tone, { x: matter.fresh[0], y: matter.fresh[1], z: matter.fresh[2], w: matter.rough })
  }
  /** `origin` is the scene origin on the site. Scars come in site axes. */
  settle(origin: { x: number; y: number; z: number }, scars: readonly number[]) {
    Object.assign(this.place, { x: origin.x, y: origin.y, z: origin.z })
    scars.forEach((v, i) => (this.scars[i] = v))
  }
  bind(m: Bindable) {
    m.setVector4('laden', this.laden)
    m.setVector4('ladenPlace', this.place)
    m.setVector4('ladenTone', this.tone)
    m.setArray4('ladenScars', this.scars)
  }
}

const noiseGLSL = String.raw`
float ladenHash(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float ladenNoise(vec3 p){
  vec3 i=floor(p),f=p-i;f=f*f*(3.-2.*f);
  vec4 a=vec4(ladenHash(i),ladenHash(i+vec3(1.,0.,0.)),ladenHash(i+vec3(0.,1.,0.)),ladenHash(i+vec3(1.,1.,0.)));
  i.z+=1.;
  vec4 b=vec4(ladenHash(i),ladenHash(i+vec3(1.,0.,0.)),ladenHash(i+vec3(0.,1.,0.)),ladenHash(i+vec3(1.,1.,0.)));
  a=mix(a,b,f.z);
  return mix(mix(a.x,a.y,f.x),mix(a.z,a.w,f.x),f.y);
}
`
const heapGLSL = String.raw`
float snowHeapAt(vec3 site){
  float heap=ladenNoise(site*vec3(1.7,3.9,1.7)+ladenNoise(site*.8)*2.)*.68+ladenNoise(site*vec3(4.3,8.1,4.3)+9.)*.32;
  return clamp((heap-.5)*3.4,-1.,1.);
}
`
/** Leaves hold snow together: long heaps along the tops of the boughs, bare and
 * dark below each. `snowHeapAt(world+ladenPlace.xyz)` is -1 to 1 for the place.
 * For the vertex shader of near trees: worked out per pixel it made Apple's
 * cards draw small plants in black and glowing blue, even without snow. */
export const cornerHeapGLSL = 'uniform vec4 ladenPlace;' + noiseGLSL + heapGLSL
/** `float snowLoad(world, hold, shelter)` for vertex and fragment shaders: what
 * this leaf or spray carries, 0 to 1. Branches bend by it. */
export const canopyGLSL = String.raw`
uniform vec4 laden,ladenPlace,ladenTone;
uniform vec4 ladenScars[${scarLimit}];
` + noiseGLSL + String.raw`
float snowLoad(vec3 world,float hold,float shelter){
  if(laden.x<=.002)return 0.;
  vec3 site=world+ladenPlace.xyz;
  // Under a crown little arrives. In wind the sheltered part keeps it longest.
  float load=laden.x*mix(1.,.3+.4*laden.z,shelter);
  // No two boughs let go at the same time.
  float luck=ladenNoise(site*.9)-.5;
  load=clamp(load*(1.+1.1*luck)+.25*luck*laden.z,0.,1.)*smoothstep(0.,.35,hold+.5*load);
  for(int i=0;i<${scarLimit};i++){
    vec4 c=ladenScars[i];
    if(c.w>0.)load*=1.-c.w*(1.-smoothstep(.7,1.1,length(site.xz-c.xy)/c.z+.3*luck));
  }
  return load*mix(.35,1.,hold);
}
`
/** After canopyGLSL, for what grows low. How far the snow has buried the foot
 * of a plant that is `tall` metres high, and what the part above it carries. */
export const buriedGLSL = String.raw`
float buried(vec3 at,float tall){
  if(laden.w<=0.)return 0.;
  // The wind fills hollows and sweeps humps, and snow presses grass down.
  float lie=laden.w*(.55+.9*ladenNoise(at*.43));
  for(int i=0;i<${scarLimit};i++){
    vec4 c=ladenScars[i];
    if(c.w>0.)lie*=1.-c.w*(1.-smoothstep(.7,1.1,length(at.xz-c.xy)/c.z));
  }
  return lie*(1.+.6*smoothstep(.1,.5,tall));
}
// \`above\` is the height over the snow, \`flat_\` how level the blade lies.
float caught(vec3 at,float above,float flat_){
  if(laden.w+laden.x<=.002)return 0.;
  float luck=ladenNoise(at*9.)-.5;
  float drift=smoothstep(0.,.02,laden.w)*(1.-smoothstep(.0,.09,above+.07*luck));
  float load=clamp(laden.x*(1.+luck),0.,1.);
  return max(drift,load*smoothstep(1.-.95*load,1.15-.75*load,flat_+.5*luck));
}
`
/** `float snowPlant(...)` for the fragment shader, after canopyGLSL. Whitens
 * what faces up and returns the share covered, 0 to 1. Above about .6 light no
 * longer passes through the leaf, so the surface is a solid one (kind 1). */
export const plantSnowGLSL = heapGLSL + String.raw`
// The same per pixel, for distant trees: 0 where a heap is smaller than a pixel.
float snowHeap(vec3 world){
  float px=max(length(dFdx(world)),length(dFdy(world)));
  return snowHeapAt(world+ladenPlace.xyz)*(1.-smoothstep(.12,.4,px));
}
// How much of the shape of what is drawn is smaller than a pixel. The edge of
// the snow is then as wide as the shape was deep, so the mean stays the same.
float snowBlur=0.;
float snowPlant(vec3 world,vec3 normal,float share,float hold,float shelter,inout vec3 tone,inout float rough,inout vec3 n){
  vec3 site=world+ladenPlace.xyz;
  float px=max(length(dFdx(world)),length(dFdy(world)));
  // Pillows on the sprays, crumbs at their edge. Each fades to its mean before
  // it is smaller than a pixel.
  float clump=mix(.5,ladenNoise(site*13.),1.-smoothstep(.02,.07,px));
  float crumb=mix(.5,ladenNoise(site*61.),1.-smoothstep(.004,.015,px));
  float cover=0.;
  float load=snowLoad(world,hold,shelter)*mix(.8,1.1,share);
  if(load>.002){
    float limit=mix(1.08,-.12,min(1.,load)),soft=.10+.25*smoothstep(.01,.1,px)+snowBlur;
    cover=smoothstep(limit-soft,limit+soft,normal.y+.5*(clump-.5)+.22*(crumb-.5));
    tone=mix(tone,ladenTone.rgb*(.9+.1*clump),cover);
    rough=mix(rough,ladenTone.a,cover);
    // A pillow hides the leaf below and is rounder than it.
    n=normalize(mix(n,normalize(normal+vec3(0.,.7,0.)+.35*vec3(crumb-.5,0.,clump-.5)),cover*.85));
  }
  // Hoar grows on every side, most on thin tips.
  float hoar=laden.y*(1.-cover)*(1.-.7*shelter)*(.10+.32*share*crumb);
  tone=mix(tone,vec3(.70,.755,.79),hoar);
  rough=mix(rough,.7,hoar);
  return cover;
}
`

const canopies = new WeakMap<Scene, Canopy>()
/** What the plants of a scene carry. Everyone gets the same one. */
export function canopyOf(scene: Scene) {
  let c = canopies.get(scene)
  if (!c) canopies.set(scene, (c = new Canopy()))
  return c
}
