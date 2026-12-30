import type { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Constants } from '@babylonjs/core/Engines/constants.js'
import type { WebGPUEngine } from '@babylonjs/core/Engines/webgpuEngine.js'
import type { RenderTargetWrapper } from '@babylonjs/core/Engines/renderTargetWrapper.js'
import type { InternalTexture } from '@babylonjs/core/Materials/Textures/internalTexture.js'
import { Sweep } from '../../gpu/work.ts'
import type { SurveyBudget, SurveyWriter } from './survey.ts'
import { Silhouettes, type Silhouette } from './silhouettes.ts'

// Cache the height along one ray per texel. Nine neighbouring rays
// must agree before the cache can replace a visibility test. Nearby
// details and ambiguous edges still get the full geometry test.
export const sunMapSize = [4096, 2048] as const
const roofSize = 2048

export type SunPlane = {
  across: [number, number, number]
  up: [number, number, number]
  toward: [number, number, number]
  /** Low corner and size of the map in metres, on the plane facing the sun. */
  box: [number, number, number, number]
}
/** Fit a plane that faces the sun around an area with buildings on it. */
export function sunPlane(sun: Vector3, plan: readonly [number, number, number, number], height = 420): SunPlane {
  const flat = Math.hypot(sun.x, sun.z) || 1
  const across: SunPlane['across'] = sun.x || sun.z ? [sun.z / flat, 0, -sun.x / flat] : [1, 0, 0]
  const up: SunPlane['up'] = [
    sun.y * across[2] - sun.z * across[1],
    sun.z * across[0] - sun.x * across[2],
    sun.x * across[1] - sun.y * across[0],
  ]
  const low = [Infinity, Infinity],
    high = [-Infinity, -Infinity]
  for (const x of [plan[0], plan[0] + plan[2]])
    for (const z of [plan[1], plan[1] + plan[3]])
      for (const y of [-20, height])
        [across, up].forEach((a, i) => {
          const d = a[0] * x + a[1] * y + a[2] * z
          low[i] = Math.min(low[i], d)
          high[i] = Math.max(high[i], d)
        })
  return { across, up, toward: [sun.x, sun.y, sun.z], box: [low[0], low[1], high[0] - low[0], high[1] - low[1]] }
}

const plane = `
uniform vec3 sunAcross,sunUp,sunToward;
uniform vec4 sunBox;
`
type MapImage = { image: RenderTargetWrapper; sweep: Sweep }
type Source = { revision: number } & ({ root: number; texture: InternalTexture } | { drawings: Iterable<Silhouette> })
type Solar = MapImage & { plane: SunPlane }

// The edge of a projected shadow already covers the apparent solar disc.
// Start replacing it at half a radius and retain the last complete map
// only while its own direction remains inside that disc. A new survey
// must still meet the tighter original tolerance before publication.
export const sunSpread = .0068
const refresh = Math.cos(sunSpread * .5), expire = Math.cos(sunSpread)
const aligned = (a: SunPlane, b: Vector3, minimum = .999999) =>
  a.toward[0] * b.x + a.toward[1] * b.y + a.toward[2] * b.z >= minimum

/** A changed static revision invalidates both maps before the first
 * replacement write. A moving sun can instead use a second target during
 * the sweep. Consumers always get an image with its own projection. */
export class SurveyMaps {
  private readonly engine: WebGPUEngine
  private readonly survey: SurveyWriter
  private projection?: Silhouettes
  private revision = -1
  private roofs?: MapImage
  private solar?: Solar
  private held?: Solar
  private previous?: Vector3

  constructor(engine: WebGPUEngine, survey: SurveyWriter) {
    this.engine = engine
    this.survey = survey
  }

  /** Rolling snow tiles use the same uncut static geometry as sunlight. */
  get shelter() { return this.projection }
  get roof() { return this.roofs?.sweep.complete ? this.roofs.image : undefined }
  get sun() { return this.solar?.sweep.complete ? this.solar : this.held }
  get refreshing() { return !!this.held }
  private releaseHeld() {
    this.held?.image.dispose()
    this.held = undefined
  }
  get pending() { return !!(this.roofs?.sweep.pending || this.solar?.sweep.pending) }

  private image(label: string, width: number, height: number) {
    return this.engine.createRenderTargetTexture({ width, height }, {
      label, type: Constants.TEXTURETYPE_HALF_FLOAT, format: Constants.TEXTUREFORMAT_R,
      samplingMode: 1, generateDepthBuffer: false, generateMipMaps: false,
    })
  }

  update(web: Source, sun: Vector3, plan: readonly [number, number, number, number], budget: SurveyBudget, grant: number) {
    const stop = budget.used + grant
    const flat = 'drawings' in web
    const changed = web.revision !== this.revision
    // A new source measures its sweep in different units.
    const switching = flat !== !!this.projection
    this.revision = web.revision
    if (changed || switching) {
      if (flat) (this.projection ??= new Silhouettes(this.engine)).upload(web.drawings)
      else {
        this.projection?.dispose()
        this.projection = undefined
      }
    }
    const draw = this.projection
    const sweep = (width: number, height: number) =>
      draw ? new Sweep(1, Math.max(1, draw.triangles)) : new Sweep(width, height)
    const advance = (map: MapImage, view: { kind: 'roof'; plan: readonly number[] } | { kind: 'sun'; plane: SunPlane }) => {
      if (map.sweep.complete) return
      const remaining = stop - budget.used
      if (draw) {
        if (!draw.ready()) budget.defer(view.kind, 1, map.sweep.pending)
        else budget.project(view.kind, map.sweep, remaining, (first, count) =>
          draw.draw(map.image.texture!, view, first, count))
      } else if (!flat) {
        budget.advance(view.kind, map.sweep, 1, (y, h) => {
          this.survey.write(web.texture, map.image.texture!, { ...view, root: web.root }, 0, y, map.sweep.width, h)
        }, remaining)
      }
    }
    if (changed || !this.roofs || switching && !this.roofs.sweep.complete) this.roofs = {
      image: this.roofs?.image ?? this.image('roofs', roofSize, roofSize),
      sweep: sweep(roofSize, roofSize),
    }
    advance(this.roofs, { kind: 'roof', plan })

    if (this.held && (changed || sun.y < .05 || !aligned(this.held.plane, sun, expire))) this.releaseHeld()
    if (sun.y < .05) {
      this.solar?.image.dispose()
      this.previous = this.solar = undefined
      return
    }
    const [width, height] = sunMapSize
    const previous = this.previous
    this.previous = sun
    if (!changed && this.solar?.sweep.complete) {
      if (aligned(this.solar.plane, sun, refresh)) return
      if (aligned(this.solar.plane, sun, expire)) {
        this.held = this.solar
        this.solar = undefined
      }
    }
    // Aim at the expected direction at publication, never chase the
    // current angle stripe by stripe. A jump or a wrong prediction must
    // still pass the original direction check on the final stripe.
    const aim = (pixels: number) => {
      if (!previous || grant < width || pixels <= grant) return sun
      const drift = sun.subtract(previous)
      if (drift.lengthSquared() > .000004) return sun
      const predicted = sun.add(drift.scale(Math.ceil(pixels / grant) - 1)).normalize()
      return predicted.y >= .05 ? predicted : sun
    }
    if (changed || !this.solar || switching && !this.solar.sweep.complete ||
        !aligned(this.solar.plane, aim(this.solar.sweep.pending))) {
      this.solar = {
        image: this.solar?.image ?? this.image('sun map', width, height),
        plane: sunPlane(aim(draw?.triangles ?? width * height), plan),
        sweep: sweep(width, height),
      }
    }
    const solar = this.solar
    advance(solar, { kind: 'sun', plane: solar.plane })
    if (solar.sweep.complete) {
      if (aligned(solar.plane, sun)) this.releaseHeld()
      else solar.sweep = sweep(width, height)
    }
  }

  clear() {
    this.projection?.clear()
    this.releaseHeld()
    this.roofs?.image.dispose()
    this.solar?.image.dispose()
    this.previous = this.roofs = this.solar = undefined
    this.revision = -1
  }
  dispose() {
    this.clear()
    this.projection?.dispose()
    this.projection = undefined
  }
}

/** 1 in sunlight, 0 in shadow, and below 0 where a ray has to decide. */
export const sunLookup =
  plane +
  String.raw`
uniform sampler2D sunMap;
uniform float sunMapped;
float sunFromMap(vec3 p,vec3 n,bool guess){
  if(sunMapped<.5)return -1.;
  vec3 a=abs(n);
  // Relief in the normal is too fine for this map.
  if(a.y>.92)n=vec3(0.,sign(n.y),0.);
  float facing=dot(n,sunToward);
  if(facing<.06)return guess?0.:-1.;
  vec2 size=vec2(textureSize(sunMap,0)),texel=sunBox.zw/size;
  vec2 at=(vec2(dot(p,sunAcross),dot(p,sunUp))-sunBox.xy)/texel;
  if(any(lessThan(at,vec2(2.)))||any(greaterThan(at,size-2.)))return guess?1.:-1.;
  float s=dot(p,sunToward)+dot(p,sunUp)*sunUp.y/sunToward.y;
  vec2 slope=clamp(-vec2(dot(n,sunAcross),dot(n,sunUp))/facing+vec2(0.,sunUp.y/sunToward.y),-12.,12.)*texel;
  float slack=.14+.5*(abs(slope.x)+abs(slope.y));
  ivec2 c=ivec2(at);
  if(guess){
    float h=texelFetch(sunMap,c,0).r;
    return h<=s+slack+.5?1.:0.;
  }
  bool lit=true,dark=true;
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
    ivec2 t=c+ivec2(x,y);
    float here=s+dot(slope,vec2(t)+.5-at);
    float h=texelFetch(sunMap,t,0).r;
    lit=lit&&h<=here+slack;
    dark=dark&&h>here+slack+.3;
    if(!lit&&!dark)return -1.;
  }
  return lit?1.:0.;
}
`
