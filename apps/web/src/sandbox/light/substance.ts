import { Constants } from '@babylonjs/core/Engines/constants'
import '@babylonjs/core/Engines/WebGPU/Extensions/engine.rawTexture'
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
/** Layers built from a learned recipe. The other recipes live in surface.wgsl.ts. */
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
  const status = scene.getEngine().getRenderingCanvas()?.dataset
  const { maps, generator } = library(scene, ground, size)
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
  const end = size * (ground ? grounds.length : portPaint.length)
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
  const { dispatches, workgroups } = job.generator.draw(layer, from, rows)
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
export function surfaceFixture(scene: Scene, ground: number, size: number, mode: 'all' | 'flight' = 'all') {
  if (!import.meta.env?.DEV) throw new Error('Surface fixture requires a development build')
  return library(scene, ground, size, mode === 'all')
}

export function surfaceLayers(ground: number, study = false) {
  const list = ground ? grounds.map(k => recipes[k]) : study ? Object.values(studyLayers).map(i => learned[i]) : portPaint
  return list.map((recipe, i) => ({
    recipe, range: ground ? 1 : slopeRange[i],
    forms: details.map(kind => ground ? forms[grounds[i]]?.[kind] : undefined),
  }))
}

function library(scene: Scene, ground: number, size: number, study = false) {
  const layers = surfaceLayers(ground, study)
  const engine = gpu(scene.getEngine())
  const maps = [0, 1].map((i) => {
    const internal = engine.createRawTexture2DArray(
      null,
      size,
      size,
      layers.length,
      Constants.TEXTUREFORMAT_RGBA,
      true,
      false,
      Constants.TEXTURE_TRILINEAR_SAMPLINGMODE,
      null, Constants.TEXTURETYPE_UNSIGNED_BYTE, Constants.TEXTURE_CREATIONFLAG_STORAGE,
    )
    internal._cachedAnisotropicFilteringLevel = 0
    const t = wrapTexture(scene, internal, 'Surfaces • ' + (i ? 'finish' : 'grain'))
    t.wrapU = t.wrapV = Constants.TEXTURE_WRAP_ADDRESSMODE
    t.anisotropicFilteringLevel = 8
    return t
  })
  const textures = maps.map(t => t.getInternalTexture()!)
  return { maps, generator: computeSurfaces(engine, textures, size, ground, layers) }
}
