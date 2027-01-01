import { Constants } from '@babylonjs/core/Engines/constants'
import type { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { SeaMaterial, seaLaunch } from './launch.ts'
import { surfaceMaterial } from '../../gpu/surfaces.ts'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import type { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture'
import { Matrix, Vector2, Vector3, Vector4 } from '@babylonjs/core/Maths/math.vector'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import { grain } from '../view/detail.ts'
import { observedAt } from '../transmission/observation.ts'
import { bathymetry } from './bathymetry'
import { dryShelf, seaReach } from './inView'
import { vertexSource, fragmentSource, shaderLanguage } from './surface'
import { packWaves, swellCount, rippleCurrent, type OceanFrame } from './waves'
import { createSpray } from './spray'
import { airflowOf, airUniforms } from '../particles/airflow'
import { pipelineOf } from '../light/pipeline'
import { oceanGrid } from './sheet.ts'
import { submitWater } from './submission.ts'
import { seaDepth } from '../renderer/ocean-depth.ts'
import { fall } from '../land/curve.ts'
import { packPatches, patches } from './cascades'
import { WaveMaps } from './mipmaps.ts'
import { createPattern, patternSize } from './pattern'
import type { CoastRequest, CoastResult } from './coast.worker'
import { likeEarth, seas, type Sea } from './liquids'
import { lakeCount, mineralsAt, type Lake } from './lake'
import type { Elevations } from '../simulation/relief'
import type { Fire } from '../simulation/survey'
import { between } from '../simulation/stations'
import type { Place } from '../simulation/worlds'
import { createSpindrift } from './spindrift'
import type { Blast } from './wash'
import { seaCover, type Seabed } from '../visibility/seabed.ts'
import { RADIUS } from '../simulation/body.ts'

export type { OceanFrame } from './waves'

// A single index buffer grows from centimetres at the contact point to
// kilometre-scale rings beyond the haze. No clipmap cracks or moving seams.
function sheet(scene: Scene, parent: TransformNode) {
  const { positions, indices } = oceanGrid()
  const ocean = new Mesh('Open water', scene)
  ocean.setVerticesData('position', positions)
  ocean.setIndices(indices)
  ocean.parent = parent
  ocean.isPickable = false
  ocean.alwaysSelectAsActiveMesh = true
  return { mesh: ocean, indices }
}

// Patches of wind sea, their foam, and the pattern of foam and light.
function windSea(scene: Scene, water: ShaderMaterial, sea: Sea) {
  const pattern = RawTexture.CreateRGBATexture(createPattern(), patternSize, patternSize, scene,
    true, false, Texture.TRILINEAR_SAMPLINGMODE)
  pattern.wrapU = pattern.wrapV = Texture.WRAP_ADDRESSMODE
  pattern.anisotropicFilteringLevel = 4
  water.setTexture('pattern', pattern)
  const waves = new WaveMaps(scene, sea), { layers } = waves
  for (const { name, texture } of layers) water.setTexture(name, texture)
  const place = Array<number>(patches.length * 4).fill(0),
    body = new Vector4()
  let prepared = NaN, shown = NaN
  return {
    long: layers[0].cascade.pixels,
    middle: layers[1].cascade.pixels,
    reset() {
      prepared = shown = NaN
      for (const { cascade } of layers) cascade.reset()
    },
    update(time: number, wind: OceanFrame['wind'], offset: OceanFrame['offset'], visible: boolean) {
      if ((visible ? shown : prepared) !== time) {
        for (const { cascade } of layers) cascade.step(time, wind[0], wind[2], visible)
        if (visible) waves.upload()
        prepared = time
        shown = visible ? time : NaN
      }
      packPatches(place, offset)
      water.setArray4('patchAt', place)
      water.setVector4('body', body.set(layers[0].cascade.variance, layers[1].cascade.variance,
        layers[2].cascade.variance, sea.index))
    },
    dispose() {
      pattern.dispose()
      waves.dispose()
    },
  }
}

// Crater lakes, each a circle on dry land with water of its own inside.
function craterLakes(water: ShaderMaterial) {
  const lake = Array<number>(4 * lakeCount).fill(0),
    colours = { lakeAbsorbs: Array<number>(3 * lakeCount).fill(0), lakeScatters: Array<number>(3 * lakeCount).fill(0), lakeBed: Array<number>(3 * lakeCount).fill(0) }
  let place: Place | undefined, fire: Fire | undefined
  const send = () => {
    water.setArray4('lake', lake)
    for (const [name, values] of Object.entries(colours)) water.setArray3(name, values)
  }
  send()
  return {
    /** The lakes stay where they are on the planet until the new chart is surveyed. */
    move(to: Place | undefined, next: Fire | undefined) {
      const shift = between(place, to)
      for (let i = 0; i < lake.length; i += 4) {
        if (!lake[i + 3]) continue
        const [x, z] = shift(lake[i], lake[i + 1])
        if (place && to && Number.isFinite(x + z)) ((lake[i] = x), (lake[i + 1] = z))
        else lake[i + 3] = 0
      }
      place = to
      fire = next
      send()
    },
    show(found: Lake[]) {
      lake.fill(0)
      if (fire)
        for (const [i, one] of found.entries()) {
          const { absorbs, scatters, bed } = mineralsAt(fire, one)
          lake.splice(4 * i, 4, ...one, 1)
          colours.lakeAbsorbs.splice(3 * i, 3, ...absorbs)
          colours.lakeScatters.splice(3 * i, 3, ...scatters)
          colours.lakeBed.splice(3 * i, 3, ...bed)
        }
      send()
    },
  }
}

// How the land bends and shelters the waves, once per survey and wind.
function shores(scene: Scene, water: ShaderMaterial, sea: Sea, found: (lakes: Lake[]) => void) {
  const blank = RawTexture.CreateRGBATexture(
    new Float32Array(4),
    1,
    1,
    scene,
    false,
    false,
    Texture.NEAREST_SAMPLINGMODE,
    Constants.TEXTURETYPE_FLOAT,
  )
  let land: Elevations | undefined, texture: RawTexture | undefined
  let mean = 0,
    from = NaN,
    sent = false,
    asked = 0
  water.setTexture('coast', blank).setTexture('terrain', blank)
  const show = (rows: number, cells: Float32Array) => {
    texture?.dispose()
    texture = RawTexture.CreateRGBATexture(
      cells,
      rows,
      rows,
      scene,
      false,
      false,
      Texture.NEAREST_SAMPLINGMODE,
      Constants.TEXTURETYPE_FLOAT,
    )
    water.setTexture('coast', texture)
  }
  // A survey takes a second or two, which the picture must not wait for.
  let worker: Worker | undefined
  const hire = () => {
    worker = new Worker(new URL('./coast.worker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = ({ data }: MessageEvent<CoastResult>) => {
      if (data.id !== asked) return
      show(data.rows, data.cells)
      found(data.lakes)
    }
    worker.onerror = (e) => console.error(e.message || 'The coast could not be surveyed')
    return worker
  }
  return {
    set(next: Elevations | undefined, level: number) {
      land = next?.east.length ? next : undefined
      mean = level
      sent = false
      from = NaN
      asked++
      if (!land) return
      // No shore near, and waves between those of a bay and of the open sea,
      // until the coast is known.
      const rows = land.east.length,
        cells = new Float32Array(4 * rows * rows)
      for (let i = 0; i < cells.length; i += 4) {
        cells[i] = 2000
        cells[i + 3] = 5000.3
      }
      show(rows, cells)
    },
    update(wind: OceanFrame['wind']) {
      if (!land) return
      const angle = Math.atan2(wind[2], wind[0])
      if (Math.cos(angle - from) > 0.8) return
      from = angle
      const { east, south, vertices } = land
      ;(worker ?? hire()).postMessage({
        id: ++asked,
        land: sent ? undefined : { east, south, vertices },
        mean,
        gravity: sea.gravity,
        wind: [wind[0], wind[2]],
      } satisfies CoastRequest)
      sent = true
    },
    dispose() {
      worker?.terminate()
      blank.dispose()
      texture?.dispose()
    },
  }
}

export function createOcean(scene: Scene, sea: Sea = seas.ocean) {
  const light = pipelineOf(scene)
  if (!light) throw Error('Open water requires the flight lighting pipeline')
  const { frame } = light
  const root = new TransformNode('Sea level', scene)
  const { mesh, indices } = sheet(scene, root)
  // A sea can leave the frustum or the chart for many kilometres.
  // Keep a disabled sheet from wetting the next mountain or hangar.
  const dry = () => { frame.weather.tide = [0, 0] }
  root.onEnabledStateChangedObservable.add((enabled) => {
    if (!enabled) dry()
  })
  const water = new SeaMaterial(
    'Swell and whitecaps',
    scene,
    { vertexSource, fragmentSource },
    {
      shaderLanguage,
      attributes: ['position'],
      uniforms: [
        'world',
        'worldViewProjection',
        'curvature',
        'cameraPosition',
        'sun',
        'seaState',
        'washOrigin',
        'stir',
        'swells',
        'gustOrigin',
        'airflow',
        'impact',
        'contactPoint',
        'shelfBox',
        'shallowShelf',
        'shallowsBox',
        'contactBand', 'interiorDepth',
        'shoreOrigin',
        'surf', 'roller', 'patchAt', 'absorbs', 'scatters', 'bed', 'body', 'rain', 'detailGrain', 'ice', 'seaLevel', 'lake', 'lakeAbsorbs', 'lakeScatters', 'lakeBed',
        ...airUniforms,
      ],
      samplers: [
        'long_', 'middle_', 'fine_', 'pattern', 'coast',
        'washMap',
        'terrain',
        'shelf',
        'shallows',
      ],
    },
  )
  water.setFloat('curvature', fall(1))
  surfaceMaterial(water, 'water')
  mesh.material = water
  water.backFaceCulling = false
  const opening = seaLaunch(mesh, water, light)
  const submission = submitWater(mesh, water, indices, RADIUS)
  const spray = createSpray(scene, root)
  const spindrift = createSpindrift(scene, root, water, 3 * sea.foams)
  const coast = bathymetry(scene, water, root)
  const noBand = new Vector4()
  water.setVector4('contactBand', noBand).setFloat('interiorDepth', 0)
  const shoreOrigin = new Vector2()
  const depth = submission && seaDepth(mesh, water, light, shoreOrigin, () => opening.drawn)
  const winds = windSea(scene, water, sea)
  let shelf: Elevations | undefined, level = 0, detailActive = false
  const cover = RADIUS >= 1e6 ? seaCover(mesh, water, winds.long, winds.middle) : undefined
  let above: ((x: number, z: number, reach: number, floor: number) => boolean) | undefined
  const fromScreen = new Matrix()
  const hidden = (state: OceanFrame) => {
    const camera = scene.activeCamera, env = state.tick?.air?.environment
    if (!camera || !above || !shelf || detailActive || state.clearance < 200 || state.contact ||
        state.power || (env?.water && !env.pool_m) || scene.activeCameras?.length) return false
    camera.getViewMatrix().getRotationMatrixToRef(fromScreen)
    const eye = camera.globalPosition
    if (Math.hypot(eye.x, eye.z) > 300) return false
    fromScreen.multiplyToRef(camera.getProjectionMatrix(), fromScreen)
    const reach = seaReach(fromScreen.invert().m, eye.y - root.position.y)
    if (!(reach < 1600)) return false
    let swell = 0
    for (const wave of state.waves) swell += Math.abs(wave[2])
    if (!(swell < 10)) return false
    const x = state.offset[0] + eye.x, z = state.offset[1] + eye.z
    return dryShelf(shelf, x, z, reach, level + 40) && above(x, z, reach, level + 40)
  }
  const lakes = craterLakes(water)
  const shore = shores(scene, water, sea, lakes.show)
  const surf = new Vector4()
  const gustOrigin = new Vector2()
  const frozen = new Vector4()
  let beat = 0,
    ashore = false
  // Stays with the water while the root follows the ship.
  const anchor = new TransformNode('Sea anchor', scene)
  let current = rippleCurrent()
  const packed = Array<number>(swellCount * 4).fill(0)
  const params = new Vector4(),
    impact = new Vector4()
  const flow = new Vector2()
  const wind = new Vector3(),
    point = new Vector2(),
    contactAt = new Vector2()
  let lastImpact: number | undefined
  const tint = (look: Sea) =>
    water
      .setVector3('absorbs', Vector3.FromArray(look.absorbs))
      .setVector3('scatters', Vector3.FromArray(look.scatters))
      .setVector3('bed', Vector3.FromArray(look.bed))
  tint(sea)
  // Exhaust that reaches the water, as the shared air field knows it.
  function blasts(): Blast[] {
    const { burning, density_kg_m3, thin } = airflowOf(scene)
    if (thin) return []
    return burning.flatMap(({ at, along, thrust_n }) => {
      const height = (at[1] - root.position.y) / Math.max(0.01, -along[1])
      if (along[1] > -0.17 || height > 150) return []
      const push = Math.sqrt(thrust_n / density_kg_m3)
      return [{ east: at[0] + along[0] * height, south: at[2] + along[2] * height, height: Math.max(2, height), push }]
    })
  }
  function update(state: OceanFrame) {
    if (import.meta.env.DEV) {
      // Weather for picture tests. The flight itself stays as simulated.
      const trial = (
        window as { __sea?: { wind?: OceanFrame['wind']; swell?: number; look?: keyof typeof seas; ice?: [number, number, number, number] } }
      ).__sea
      if (trial?.look) tint(seas[trial.look])
      if (trial)
        state = {
          ...state,
          wind: trial.wind ?? state.wind,
          ice: trial.ice,
          waves: state.waves.map(([e, s, a, l, p]) => [e, s, a * (trial.swell ?? 1), l, p] as const),
        }
    }
    if (!state.tick) {
      const tick = observedAt(state.wind, state.contact?.time ?? state.time)
      if (tick) state = { ...state, tick }
    }
    const { time, offset, clearance } = state
    const contact = state.contact && time >= state.contact.time ? state.contact : undefined
    // The rigid body rides the solver's phase, even after a long wait on
    // shore. Spray and wind use visual time throughout the flight.
    const phase = state.tick?.craft.state.time_s ?? contact?.time ?? time
    const contactHeight = packWaves(packed, { time: phase, offset, waves: state.waves })
    const age = contact ? Math.max(0, time - contact.time) : 0
    if (lastImpact !== contact?.time) {
      contactAt.set(...offset)
      lastImpact = contact?.time
    }
    if (contact) point.set(contactAt.x - offset[0], contactAt.y - offset[1])
    else point.setAll(0)
    // A flooded terrace may be visible along with the ocean. Its hull
    // and thrusters disturb only the upper water surface.
    const wash = spindrift.update(state, packed, state.tick?.air?.environment?.pool_m ? [] : blasts())
    wind.set(...state.wind)
    const strength = contact ? Math.min(1.68, 0.43 + Math.abs(contact.speed) * 0.084) : 0
    impact.set(age, strength, contactHeight, clearance)
    const travel = current(state)
    const speed = Math.hypot(wind.x, wind.z)
    // Integrate the wind so a gust does not shift a whole flight of history.
    water.setVector2('gustOrigin', gustOrigin.set(offset[0] - 0.7 * travel[0], offset[1] - 0.7 * travel[2]))
    const visible = !!wash || !hidden(state)
    winds.update(time, state.wind, offset, visible)
    shore.update(state.wind)
    // Surf comes in with the period and height of the whole swell.
    let energy = 0,
      flux = 0
    for (const [, , a, l] of state.waves) {
      energy += a * a
      flux += a * a * Math.sqrt(l)
    }
    const near = Math.sqrt((2 * Math.PI) / sea.gravity) * (energy ? flux / energy : 5)
    const height = Math.max(0.05, 2 * Math.sqrt(energy))
    // Somewhere on a sea the wind always blows. It raises the more the thicker
    // the air and the weaker the pull are. Its swell is long and does not get
    // through ice.
    const swell = 0.85 * Math.min(2.5, likeEarth(sea, 1) ** 2),
      roller = swell * (1 - Math.min(1, Math.max(0, frozen.x + offset[0] * frozen.y + offset[1] * frozen.z)))
    const long = Math.max(near, 8 * Math.sqrt(9.81 / sea.gravity)),
      far = swell ** 2 / (swell ** 2 + height ** 2)
    surf.set(near + (long - near) * far, height, sea.gravity, sea.foams)
    water.setFloat('roller', roller)
    submission?.update(height, roller)
    // Where there is land, the wash keeps its edge wet.
    // Sea level has no parent. Read the position set for this submission.
    // Its absolute transform is still at the origin on the first frame
    // and can be a full frame behind during a fast vertical manoeuvre.
    frame.weather.tide = [root.position.y, ashore ? 0.12 + 1.1 * Math.max(surf.y, 0.75 * roller) : 0]
    // The air at the ship tells how cold it is at the water, as long as the
    // ship flies low enough for one lapse rate.
    if (state.ice) frozen.set(...state.ice)
    else if (state.air_k !== undefined && clearance < 9000) {
      const cold = sea.freezes - state.air_k - 6.6e-4 * sea.gravity * clearance
      const cover = Math.min(1, Math.max(0, cold / 14))
      frozen.set(0.97 * cover * cover * (3 - 2 * cover), 0, 0, 0.15 + 0.05 * Math.max(0, cold))
    }
    water.setVector4('ice', frozen)
    if (visible && opening.drawn) cover?.update(state, surf.y, roller, frozen, wash)
    else cover?.reset()
    water.setVector4('surf', surf).setFloat('rain', frame.weather.rain).setFloat('detailGrain', grain())
    params.set(time, beat++ % 4096, likeEarth(sea, speed), wash)
    anchor.position.set(-offset[0], root.position.y, -offset[1])
    water
      .setVector2('shoreOrigin', shoreOrigin.set(...offset))
      .setArray4('swells', packed)
      .setVector4('seaState', params)
      .setVector4('impact', impact)
      .setVector2('contactPoint', point)
      .setVector3('sun', state.sun)
      .setVector2('airflow', flow.set(wind.x, wind.z))
    airflowOf(scene).bind(water)
    spray.update(impact, point, wind)
  }
  return {
    root,
    anchor,
    get drawn() { return opening.drawn },
    get prepared() { return opening.prepared },
    tint,
    update,
    /** A new placement can start at the same instant in completely
     * different weather. Keep the chart, seabed, meshes and textures. */
    restart() {
      winds.reset()
      cover?.reset()
      spindrift.restart()
      current = rippleCurrent()
      lastImpact = undefined
      beat = 0
      frozen.set(0, 0, 0, 0)
      dry()
    },
    /** Heights of the ground tiles that are drawn, from `land/footings.ts`. */
    setGround(heights: BaseTexture, higher?: typeof above, seabed?: Seabed & { contactBand?: Vector4 }) {
      above = higher
      cover?.bind(seabed)
      water.setTexture('terrain', heights).setVector4('contactBand', seabed?.contactBand ?? noBand)
    },
    setSeabed(base: (Elevations & { fire?: Fire }) | undefined, mean: number, detail = false, place?: Place) {
      coast.set(base, mean, detail)
      cover?.survey(base, mean, detail)
      water.setFloat('seaLevel', mean)
      if (detail) {
        detailActive = !!base
        return
      }
      depth?.survey(base, mean)
      shelf = base
      level = mean
      ashore = !!base?.east.length
      lakes.move(place, base?.fire)
      shore.set(base, mean)
    },
    dispose() {
      dry()
      opening.dispose()
      cover?.bind()
      anchor.dispose()
      coast.dispose()
      winds.dispose()
      shore.dispose()
      spray.dispose()
      depth?.dispose()
      submission?.dispose()
      spindrift.dispose()
      water.dispose()
      root.dispose()
    },
  }
}
