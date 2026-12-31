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
import { ShaderLanguage } from '@babylonjs/core/Materials/shaderLanguage.js'
import { coreFragment, coreVertex, haloFragment, haloVertex, poolFragment, poolVertex } from './haze.wgsl.ts'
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

const HALOS = 3072,
  CORES = 8192,
  WIDE = 256
const optics = 'Apron • approach optics',
  finishes = 'Industrial finishes'

type Table = { texture: RawTexture; data: Float32Array; count: number; limit: number; from: Vector3 }
type MovingMarkers = { mesh: AbstractMesh; toSite: Matrix; profile?: Float64Array }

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
  private moving: MovingMarkers[] = []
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
        name: 'Light • ' + name, engine, shaderLanguage: ShaderLanguage.WGSL, vertexShader, fragmentShader, uniformNames, attributeNames: [],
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
      moving: MovingMarkers[] = []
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
  private lamps(mesh: AbstractMesh, toSite: Matrix, add: (v: number[]) => void,
    source?: MovingMarkers, room = Infinity) {
    const p = mesh.getVerticesData('position'), rgb = mesh.getVerticesData('color'), uv = mesh.getVerticesData('uv')
    if (!p || !rgb || !uv) return
    const count = Math.min(room, Math.floor(p.length / 12))
    // Moving signals publish fresh coordinates every frame. Keep their
    // photometry with the surveyed source, checking all four inputs in case
    // the buffer is rewritten in place. The signal phase remains live.
    if (source && (!source.profile || source.profile.length < count * 8))
      source.profile = new Float64Array(count * 8)
    const profile = source?.profile
    const at = new Vector3(), row = [0, 0, 0, 0, 0, 0, 0, .12, 0, 0, 0, 0]
    for (let i = 0; i < count; i++) {
      const pos = i * 12, uvAt = i * 16, slot = i * 8
      Vector3.TransformCoordinatesFromFloatsToRef(p[pos], p[pos + 1], p[pos + 2], toSite, at)
      row[0] = at.x
      row[1] = at.y
      row[2] = at.z
      row[11] = uv[uvAt + 3]
      const x = rgb[pos], y = rgb[pos + 1], z = rgb[pos + 2], size = uv[uvAt + 2]
      if (profile && profile[slot] === x && profile[slot + 1] === y && profile[slot + 2] === z && profile[slot + 3] === size) {
        for (let c = 0; c < 4; c++) row[3 + c] = profile[slot + 4 + c]
      } else {
        const r = Math.pow(x, 2.2), g = Math.pow(y, 2.2), b = Math.pow(z, 2.2)
        const k = 1 / Math.max(1e-3, 0.2126 * r + 0.7152 * g + 0.0722 * b)
        // Red warning lights cap at 2000 cd. An unoriented source
        // sends a quarter of the stored power each way.
        row[3] = 4 * Math.min(candelaOf(size), g + b < 0.25 * r ? 2000 : Infinity)
        row[4] = r * k
        row[5] = g * k
        row[6] = b * k
        profile?.set([x, y, z, size, row[3], row[4], row[5], row[6]], slot)
      }
      add(row)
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
    for (const source of this.moving) {
      if (n === HALOS) break
      if (source.mesh.isEnabled())
        this.lamps(source.mesh, source.toSite, (v) => this.live.data.set(v, n++ * EMBER), source, HALOS - n)
    }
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
