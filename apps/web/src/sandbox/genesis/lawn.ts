import { Constants } from '@babylonjs/core/Engines/constants'
import type { WebGPUEngine } from '@babylonjs/core/Engines/webgpuEngine.js'
import type { Effect } from '@babylonjs/core/Materials/effect'
import type { Scene } from '@babylonjs/core/scene'
import { Buffer, VertexBuffer } from '@babylonjs/core/Buffers/buffer'
import { BoundingInfo } from '@babylonjs/core/Culling/boundingInfo'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Geometry } from '@babylonjs/core/Meshes/geometry'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { SubMesh } from '@babylonjs/core/Meshes/subMesh'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { surfaceMaterial } from '../../gpu/surfaces.ts'
import type { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import { ShaderLanguage } from '@babylonjs/core/Materials/shaderLanguage.js'
import * as grass from './lawn.wgsl.ts'
import { inSight, sight } from '../land/footprint'
import type { PlotPriority } from '../land/motionDetail'
import { locate } from '../land/detail'
import { reach as projects } from '../view/detail'
import { forms } from '../view/forms'
import { frost as hold, mounds } from '../land/frost'
import { reading } from '../land/reading'
import { grassOrbit } from '../renderer/grassOrbit'
import { grassArrivalMs, grassFlight } from '../renderer/grassFlight'
import { grassSweep, plotIndex } from '../renderer/grassSweep'
import { flightDetail } from '../renderer/motionDetail.ts'
import { parkedCraft, plotCache } from '../renderer/plotCache'
import { sharedSurvey } from '../land/shared'
import { drying } from '../land/sere'
import { beach, clearance, elevation, lush, portSite, sowing, sown, type LandData } from '../land/field'
import { airflowOf, airUniforms } from '../particles/airflow'
import {
  bladeBytes,
  bladeRange,
  bladeShare,
  channels,
  lawnReach,
  levels,
  litterReach,
  ringEnd,
  rings,
  shareAt,
  span,
  steps,
  stretchFor,
  tallestTuft,
  vertexBytes,
  type Plot,
  type Strewn,
} from './pasture'
import { afar } from './afar'
import { canopyOf, canopyUniforms } from '../light/canopy'
import { bindPlantKinds } from './species'
import { grown, natives, organs } from './natives'
import type { Task } from './pasture.worker'

// Grass and litter around the camera. A worker sows square plots, one mesh
// each, so what is behind the camera is not drawn. Blades of a plot are sorted
// by rank: from further off only the first of them are drawn, and wider.

const flying = 6
/** Plots whose heights are looked at again each frame. */
const settling = 6
const localSide = 128, leafReach = 16
type LocalSquare = { x: number; z: number }
type Stand = { trees: Float32Array; offsets?: number[] }
// A square is queried only within its half-side. Keep every root in
// the surrounding halo, including those exactly on the outer boundary.
function outside(square: LocalSquare, trees: Float32Array, k: number, reach: number) {
  const half = localSide / 2 + reach
  return Math.abs(trees[k] - square.x) > half || Math.abs(trees[k + 2] - square.z) > half
}

/** How close a place is to the foot of a tree: 1 at the trunk, 0 where its
 * roots and most of what it sheds end. */
export function feet(woods: readonly Stand[], square?: LocalSquare) {
  const side = 8,
    cells = new Map<number, number[]>()
  const cell = (i: number, j: number) => (i + 32768) * 65536 + j + 32768
  for (const { trees, offsets } of woods)
    for (let r = 0, n = offsets?.length ?? trees.length / 8; r < n; r++) {
      const k = offsets ? offsets[r] : r * 8
      if (square && outside(square, trees, k, side)) continue
      const kind = trees[k + 7],
        tall = trees[k + 3]
      if (tall < 3 || (kind >= grown ? !natives[kind].tree : kind > 3)) continue
      const key = cell(Math.floor(trees[k] / side), Math.floor(trees[k + 2] / side))
      const held = cells.get(key)
      const radius = Math.min(side, 1.2 + 0.17 * tall)
      if (held) held.push(trees[k], trees[k + 2], radius)
      else cells.set(key, [trees[k], trees[k + 2], radius])
    }
  if (!cells.size) return () => 0
  return (x: number, z: number) => {
    const i = Math.floor(x / side),
      j = Math.floor(z / side)
    let near = 0
    for (let b = j - 1; b <= j + 1; b++)
      for (let a = i - 1; a <= i + 1; a++) {
        const held = cells.get(cell(a, b))
        if (!held) continue
        for (let k = 0; k < held.length; k += 3) {
          const dx = held[k] - x, dz = held[k + 1] - z, radius = held[k + 2]
          if (Math.abs(dx) >= radius || Math.abs(dz) >= radius) continue
          const off = Math.hypot(dx, dz) / radius
          if (off < 1) near = Math.max(near, 1 - off * off * (3 - 2 * off))
        }
      }
    return near
  }
}

/** Trees that drop their leaves on a place, each with how near it is, 0 to 1. */
function above(woods: readonly Stand[], square?: LocalSquare) {
  const side = leafReach,
    cells = new Map<number, number[]>()
  const cell = (i: number, j: number) => (i + 32768) * 65536 + j + 32768
  for (const { trees, offsets } of woods)
    for (let r = 0, n = offsets?.length ?? trees.length / 8; r < n; r++) {
      const k = offsets ? offsets[r] : r * 8
      if (square && outside(square, trees, k, side)) continue
      const kind = trees[k + 7],
        tall = trees[k + 3]
      if (tall < 3) continue
      const { tree, leaf } = natives[kind]
      if (!tree || (leaf !== organs.leaves && leaf !== organs.needles)) continue
      const key = cell(Math.floor(trees[k] / side), Math.floor(trees[k + 2] / side))
      const held = cells.get(key)
      if (held) held.push(trees[k], trees[k + 2], tall, kind)
      else cells.set(key, [trees[k], trees[k + 2], tall, kind])
    }
  if (!cells.size) return () => {}
  return (x: number, z: number, each: (near: number, tall: number, kind: number) => void) => {
    const i = Math.floor(x / side),
      j = Math.floor(z / side)
    for (let b = j - 1; b <= j + 1; b++)
      for (let a = i - 1; a <= i + 1; a++) {
        const held = cells.get(cell(a, b))
        if (!held) continue
        for (let k = 0; k < held.length; k += 4) {
          // The wind carries them about as far as the tree is tall.
          const dx = held[k] - x, dz = held[k + 1] - z, radius = Math.min(side, 3 + held[k + 2])
          if (Math.abs(dx) >= radius || Math.abs(dz) >= radius) continue
          const off = Math.hypot(dx, dz) / radius
          if (off < 1) each((1 - off) ** 2, held[k + 2], held[k + 3])
        }
      }
  }
}
/** Which trees drop their leaves on a place: kind and share, in pairs. */
export function shedders(woods: readonly { trees: Float32Array }[], trees = above(woods)) {
  return (x: number, z: number) => {
    const sum = new Map<number, number>()
    let all = 0
    trees(x, z, (near, tall, kind) => {
      sum.set(kind, (sum.get(kind) ?? 0) + tall * near)
      all += tall * near
    })
    return [...sum].flatMap(([kind, share]) => [kind, share / all])
  }
}
/** How closed the crowns over a place are, 0 to 1. The survey knows a wood
 * only as a share of a wide square, and its glades lie between real trees. */
export function crowns(woods: readonly { trees: Float32Array }[], trees = above(woods)) {
  return (x: number, z: number) => {
    let sum = 0
    trees(x, z, (near) => (sum += near))
    return 1 - Math.exp(-3 * sum)
  }
}

// A 384 m patch crosses several 128 m squares. Split it once, on demand,
// keeping offsets into its immutable survey instead of copying plant records.
// A root can touch four squares. Keep the full leaf halo even for short trees.
type Patch = { trees: Float32Array; squares?: Map<number, number[]> }
const squareKey = (i: number, j: number) => i * 65536 + j
function splitPatch(trees: Float32Array) {
  const squares = new Map<number, number[]>()
  for (let k = 0; k < trees.length; k += 8) {
    if (trees[k + 3] < 3) continue
    const x = trees[k], z = trees[k + 2]
    const left = Math.floor((x - leafReach) / localSide), right = Math.floor((x + leafReach) / localSide)
    const top = Math.floor((z - leafReach) / localSide), bottom = Math.floor((z + leafReach) / localSide)
    for (let j = top; j <= bottom; j++) for (let i = left; i <= right; i++) {
      const key = squareKey(i, j), offsets = squares.get(key)
      if (offsets) offsets.push(k)
      else squares.set(key, [k])
    }
  }
  return squares
}

/** Keep patch order across worker bands. It determines leaf sums at seams. */
export function nearbyTrees(woods: readonly { x?: number; z?: number; trees: Float32Array }[]) {
  const side = localSide
  const patches = new Map<number, Patch[]>()
  // A stand with no bounds can touch any square. In that case build the
  // small global index directly, preserving its place among bounded stands.
  if (woods.some((p) => p.x === undefined || p.z === undefined)) {
    const canopy = above(woods)
    return { feet: feet(woods), crowns: crowns(woods, canopy), shedders: shedders(woods, canopy) }
  }
  let ready = false
  function prepare() {
    const reach = side / 2 + 192 + leafReach
    for (const p of woods) {
      const source: Patch = { trees: p.trees }
      const left = Math.ceil((p.x! - reach) / side - 0.5), right = Math.floor((p.x! + reach) / side - 0.5)
      const top = Math.ceil((p.z! - reach) / side - 0.5), bottom = Math.floor((p.z! + reach) / side - 0.5)
      for (let j = top; j <= bottom; j++) for (let i = left; i <= right; i++) {
        const key = squareKey(i, j), list = patches.get(key)
        if (list) list.push(source)
        else patches.set(key, [source])
      }
    }
    ready = true
  }
  function index(i: number, j: number, key: number) {
    if (!ready) prepare()
    const near: Stand[] = []
    for (const p of patches.get(key) ?? []) {
      p.squares ??= splitPatch(p.trees)
      const offsets = p.squares.get(key)
      if (offsets) near.push({ trees: p.trees, offsets })
    }
    const square = { x: (i + 0.5) * side, z: (j + 0.5) * side }
    const canopy = above(near, square)
    return { foot: feet(near, square), cover: crowns(near, canopy), leaves: shedders(near, canopy) }
  }
  const held = new Map<number, ReturnType<typeof index>>()
  const at = (x: number, z: number) => {
    const i = Math.floor(x / side), j = Math.floor(z / side), key = squareKey(i, j)
    let local = held.get(key)
    if (!local) {
      if (held.size >= 128) held.delete(held.keys().next().value!)
      held.set(key, local = index(i, j, key))
    }
    return local
  }
  return {
    feet: (x: number, z: number) => at(x, z).foot(x, z),
    crowns: (x: number, z: number) => at(x, z).cover(x, z),
    shedders: (x: number, z: number) => at(x, z).leaves(x, z),
  }
}

const eased = (v: number) => {
  const t = Math.min(1, Math.max(0, v))
  return t * t * (3 - 2 * t)
}
/** Share of the year's growth that cold ground takes, by its mean kelvin. */
export const frost = (kelvin: number) => eased((271 - kelvin) / 10)

/** What it is like at a place, from the survey of the land. */
export function habitat(
  data: LandData,
  climate: Float32Array,
  height: (x: number, z: number) => number,
  foot: (x: number, z: number) => number = () => 0,
  crown: (x: number, z: number) => number = () => 1,
) {
  const { axis, south: down = axis, biomes, theme } = data
  const n = axis.length,
    ground = reading(data),
    strawy = drying(data),
    frosted = hold(data)
  const bare = { alpine: 0, meadow: 0, marsh: 0, dune: 1, badlands: 2, ice: 3 }[theme]
  const soils = [
    [0.13, 0.09, 0.055],
    [0.42, 0.28, 0.16],
    [0.3, 0.15, 0.085],
    [0.18, 0.18, 0.18],
  ][bare]
  const c = (v: number) => Math.min(1, Math.max(0, v))
  return (x: number, z: number, out: Float32Array, at: number) => {
    x = Math.min(axis[n - 1], Math.max(axis[0], x))
    z = Math.min(down[n - 1], Math.max(down[0], z))
    ground.go(x, z)
    const share = ground.cover
    const wet = ground.moist(),
      wood = c(ground.trees(climate)),
      kelvin = ground.kelvin()
    const snow = share(6),
      dry = biomes ? c(share(5) + 0.6 * share(4)) : bare === 1 || bare === 2 ? 0.8 : 0
    // Where the survey sees no cover, the ground is drawn bare.
    const living = biomes
      ? c((share(0) + share(1) + share(2) + 0.6 * share(3) + 0.35 * share(4) - 0.05) / 0.4)
      : 1
    // Snow lies where `land/ground.ts` draws it.
    const buried = 0.95 * eased((snow - 0.1) / 0.25)
    const room = clearance(data, x, z, true)
    // The survey calls all graded ground paved. Beside the pavement it is soil,
    // where grass comes back little by little.
    const verge = room > 0 && clearance(data, x, z) <= 0
    const rock = verge ? 0 : c(ground.rock())
    const worn = c(1 - room / (verge ? 25 : 9))
    // Bark, twigs and leaves pile up at a trunk, in shade and among roots.
    const near = room <= 0 ? 0 : foot(x, z)
    // In a glade there is light, and little falls. Wet ground turns what fell
    // to soil within the year, so moss and grass come through.
    const roof = room <= 0 || !wood ? 0 : wood * (0.2 + 0.8 * crown(x, z))
    // The small worlds were surveyed wetter.
    const drunk = data.globe ? 0.02 + 1.1 * c(wet) : 0.3 + 0.85 * c(wet)
    const water = c((drunk + 0.12 * share(2)) * (1 - 0.72 * dry))
    // Needles sour the soil of cold woods, also between the trees. Moss and low
    // heath bear that, grass hardly does.
    const sour = data.globe ? eased((wood - 0.12) / 0.35) * eased((290 - kelvin) / 5) : 0
    const rots = 1 - 0.5 * eased((water - 0.5) / 0.4)
    const top = height(x, z)
    // Waves turn the sand of a beach over and take what falls on it.
    // Turf drowns where water stands all year.
    const settled = (1 - beach(data, top, share(5))) * (1 - eased((ground.pool() + 0.2) / 0.16))
    // Write straight into the packet. A single view can sample thousands
    // of knots, and the same road clearance also gates distant fields.
    out[at] = top
    out[at + 1] = water
    out[at + 2] = (1 - (0.55 + 0.4 * Math.max(lush(kelvin, wet), sour)) * roof) * (1 - 0.45 * near)
    out[at + 3] = room <= 0 || !settled || !living ? 0
      : 0.7 * settled * (1 - frosted(ground, height, x, z)) * living *
        sown(data, x, z, share(5), wet, ground.laid()) *
        (1 - buried) * (1 - 0.85 * rock) * (1 - (data.globe ? 0.85 : 0.6) * dry) *
        (1 - 0.5 * near) * (1 - 0.82 * sour) * (verge ? 1 - 0.7 * worn : 1)
    out[at + 4] = c(0.03 + 0.55 * rock + 0.5 * share(7))
    out[at + 5] = room <= 0 ? 0 : settled * Math.max(0.85 * rots * roof, 0.95 * near, 0.35 * sour)
    out[at + 6] = worn
    out[at + 7] = c(Math.max(snow * 1.4, frost(kelvin)))
    out[at + 8] = kelvin
    out[at + 9] = c(0.2 + 0.7 * dry)
    out[at + 10] = 0.35
    out[at + 11] = soils[0]
    out[at + 12] = soils[1]
    out[at + 13] = soils[2]
    out[at + 14] = data.globe ? strawy(ground) : eased((kelvin - 285) / 12) * (1 - eased((water - 0.5) / 0.32))
    return room
  }
}

type Part = { mesh: Mesh; buffer: Buffer; bytes: number }
type Held = {
  i: number
  j: number
  level: number
  asked: number
  strewn: boolean
  slot?: Float32Array
  reserved?: number
  reserve?: Plot
  /** How far the ground between hummocks lies below the drawn land. */
  sunk?: Float32Array
  near: number
  ranks?: Uint32Array
  /** Share already present before the current sowing and its progress. */
  previous?: number
  arrived?: number
  low: number
  high: number
  blades?: Part
  still?: Part & { tris: number }
}

type Answer = { plot?: Plot; strewn?: Strewn }

// A gap between plots releases the last submesh's program even though the
// lawn is still in view. Hold one cache reference per actual shader until
// the last survey on this terrain retires. Meshes, vertex streams and all material
// bindings still belong to the individual plots and surveys.
const lawnPrograms = sharedSurvey((scene: Scene) => {
  const held = new Set<Effect>()
  return {
    keep({ effect }: { effect: Effect }) {
      if (held.has(effect) || effect.isDisposed) return
      // Babylon's createEffect acquires a reference on an exact cache hit.
      const acquired = scene.getEngine().createEffect(
        effect.name, effect.getAttributesNames(), effect.getUniformNames(), effect.getSamplers(), effect.defines,
        undefined, undefined, undefined, undefined, ShaderLanguage.WGSL,
      )
      if (acquired === effect) held.add(effect)
      else acquired.dispose()
    },
    dispose() {
      for (const effect of held) if (!effect.isDisposed) effect.dispose()
      held.clear()
    },
  }
})

export function lawn(
  root: TransformNode,
  data: LandData,
  climate: Float32Array,
  common: { defines: string[]; uniforms: string[]; samplers: string[] },
  cover: RawTexture,
  /** Middle of the map of shade, east and south, and its width. */
  sheet: Vector3,
  /** Heights of the drawn tiles, from `land/footings.ts`. */
  terrain: BaseTexture,
  woods: readonly { trees: Float32Array }[] = [],
) {
  const scene = root.getScene(),
    engine = scene.getEngine() as WebGPUEngine
  // The ground that is drawn, once the caller has given it.
  const drawn: { height?: (x: number, z: number) => number | undefined } = {}
  const soil = reading(data),
    mounded = mounds(data)
  const level = (x: number, z: number) => drawn.height?.(x, z) ?? elevation(data, x, z)
  const local = nearbyTrees(woods)
  const at = habitat(data, climate, level, local.feet, local.crowns)
  const trees = local.shedders
  const world = sowing(data) >>> 0
  const each = steps + 1
  const table = RawTexture.CreateRGBATexture(
    new Float32Array((grass.wrap * each) ** 2 * 4),
    grass.wrap * each,
    grass.wrap * each,
    scene,
    false,
    false,
    Texture.NEAREST_SAMPLINGMODE,
    Constants.TEXTURETYPE_FLOAT,
  )
  table.name = 'Lawn • heights'
  const { axis, south: down = axis } = data
  const chartU = (v: number, axis: Float64Array) => {
    const i = locate(axis, v)
    return (i + (v - axis[i]) / (axis[i + 1] - axis[i]) + 0.5) / axis.length
  }
  const make = (name: string, source: typeof grass.blades) => {
    const litter = source === grass.debris
    const m = new ShaderMaterial(
      name,
      scene,
      source,
      {
        shaderLanguage: ShaderLanguage.WGSL,
        defines: common.defines.filter(d => d === '#define WOODLAND'),
        attributes: litter ? ['place', 'facing', 'ink', 'trim'] : ['position', 'place', 'turn', 'form', 'rest'],
        uniforms: [
          ...common.uniforms,
          'bounds',
          'nested',
          'extent',
          'site',
          'plotScale',
          ...canopyUniforms,
          ...(litter ? [] : ['sown', 'ring', 'ringNext', 'grid', 'detailGrain', 'fillLawn', ...airUniforms]),
        ],
        samplers: [...common.samplers, 'heightfield', 'terrain', 'cover', 'table'],
      },
    )
    surfaceMaterial(m, litter ? 'cutout' : 'solid')
    m.backFaceCulling = false
    m.setTexture('cover', cover)
      .setTexture('table', table)
      .setTexture('terrain', terrain)
      .setVector3('extent', sheet)
    return m
  }
  const bladed = levels.map((l, k) => make('Lawn ' + k, grass.blades).setFloat('sown', shareAt(l.from)))
  const litter = make('Litter', grass.debris)
  bindPlantKinds(litter)
  const fields = afar({
    root,
    material: k => make('Lawn afar ' + k, grass.tufts).setFloat('sown', 1),
    world,
    sample: at,
    height: level,
    room: (x, z) => clearance(data, x, z, true),
    grid: [axis, down],
    chart: chartU,
  })
  const nearMaterials = [...bladed, litter]
  const materials = [...nearMaterials, ...fields.materials]
  const programs = lawnPrograms(scene, terrain, data.seed)
  // A pending survey can be cancelled before its plant generator returns.
  const retire = root.onDisposeObservable.addOnce(programs.release)
  for (const m of materials) m.onEffectCreatedObservable.add(programs.value.keep)
  // One strip for each number of steps, which narrows to a point.
  const strips = levels.map(({ rows }) => {
    const positions: number[] = [],
      indices: number[] = []
    for (let r = 0; r < rows; r++) {
      positions.push(-1, r / rows, rows, 1, r / rows, rows)
      const a = r * 2
      if (r + 1 < rows) indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2)
      else indices.push(a, a + 1, a + 2)
    }
    positions.push(0, 1, rows)
    return { positions, indices }
  })
  // Even the outer ring must fit inside the uninterrupted apron.
  const port = data.port && !data.town ? portSite(data.theme) : undefined
  const margin = Math.max(lawnReach(1.5) + 3 * span, ringEnd(rings.length - 1) + 2)
  let worker: Worker | undefined
  let helper: Worker | undefined, helping = 0, started = Infinity
  let rest: ReturnType<typeof setTimeout> | undefined
  let canHelp = (globalThis.navigator?.hardwareConcurrency ?? 0) >= 8
  const waiting = new Map<number, (r: Answer) => void>()
  const stats = {
    sown: 0,
    prepared: 0,
    reused: 0,
    spareBytes: 0,
    dormantBytes: 0,
    resumed: 0,
    ms: 0,
    worst: 0,
    blades: 0,
    triangles: 0,
    draws: 0,
    bytes: 0,
    plots: 0,
    waiting: 0,
    whole: false,
  }
  const overlap = { visible: false, ready: false, offer: fields.offer, inherit: fields.inherit }
  let turn = 1,
    gone = false
  function hand() {
    const w = new Worker(new URL('./pasture.worker.ts', import.meta.url), { type: 'module' })
    w.onmessage = complete
    return w
  }
  function ask(task: Task, id: number, done: (r: Answer) => void) {
    if (!worker) {
      started = performance.now()
      worker = hand()
    }
    // The first sweep belongs to the plots under the lens. Only after that
    // head start can a large backlog borrow a second worker. Both share the
    // same six jobs in flight so a turn never waits behind two long queues.
    if (canHelp && !helper && wanted.length >= 24 && performance.now() - started >= 400) {
      try {
        helper = hand()
      } catch {
        // A browser may impose a smaller worker quota than the CPU count.
        canHelp = false
      }
    }
    // Every packet owns its samples. No mesh or retained plot aliases them.
    const order = 'afar' in task ? task.afar : 'sow' in task ? task.sow : task.strew
    const transfer = [order.ground.buffer as ArrayBuffer]
    if ('afar' in task && task.afar.room) transfer.push(task.afar.room.metres.buffer as ArrayBuffer)
    if (helper && 2 * helping < waiting.size) {
      if (rest !== undefined) clearTimeout(rest)
      rest = undefined
      helping++
      waiting.set(id, (answer) => {
        helping--
        if (!helping)
          rest = setTimeout(() => {
            helper?.terminate()
            helper = rest = undefined
          }, 750)
        done(answer)
      })
      helper.postMessage(task, transfer)
    } else {
      waiting.set(id, done)
      worker.postMessage(task, transfer)
    }
  }
  function complete({ data }: MessageEvent<Answer & { ms: number }>) {
    if (gone) return
    stats.sown++
    stats.ms += data.ms
    stats.worst = Math.max(stats.worst, data.ms)
    const id = (data.plot ?? data.strewn)!.id
    const done = waiting.get(id)
    waiting.delete(id)
    done?.(data)
    pump()
  }
  /** What is missing, most wanted first. The worker is kept busy between
   * frames too, so a slow frame does not slow the sowing. */
  let wanted: { rank: number; go: () => void }[] = []
  function pump() {
    while (waiting.size < flying && wanted.length) wanted.shift()!.go()
  }
  const sample = (x0: number, z0: number) => {
    const g = new Float32Array(each * each * channels)
    for (let j = 0; j <= steps; j++)
      for (let i = 0; i <= steps; i++)
        at(x0 + (i * span) / steps, z0 + (j * span) / steps, g, (j * each + i) * channels)
    return g
  }

  const plots = new Map<string, Held>()
  const orbit = grassOrbit()
  const flight = grassFlight()
  const sweep = grassSweep(span)
  const parked = parkedCraft()
  const dormant = plotCache<Held>(300, 16 * 1024 * 1024, clear)
  // Outside the active disc the height slot can wrap under another plot.
  // Keep only the identity of its last upload, never a mesh reference.
  const owner = new Array<Float32Array | undefined>(grass.wrap * grass.wrap)
  let preparing = 0, room = true
  function forget(p: Held) {
    if (!p.reserve) return
    stats.spareBytes -= p.reserve.blades.byteLength + p.reserve.ranks.byteLength
    p.reserve = undefined
    if (stats.spareBytes < 6 * 1024 * 1024) room = true
  }
  function reserve(p: Held, key: string, to: number) {
    preparing++
    p.reserved = to
    const { i, j } = p
    const id = turn++
    const ground = sample(i * span, j * span)
    ask({ sow: { id, world, i, j, level: to, ground } }, id, ({ plot }) => {
      preparing--
      p.reserved = undefined
      // Only keep the worker buffer. It must not change the visible
      // mesh or add any GPU work before a real request for more blades.
      if (plot && plots.get(key) === p && plot.level < p.level) {
        forget(p)
        p.reserve = plot
        stats.spareBytes += plot.blades.byteLength + plot.ranks.byteLength
        if (stats.spareBytes > 8 * 1024 * 1024) {
          forget(p)
          room = false
        } else stats.prepared++
      }
    })
  }
  /** Puts the heights of a plot into the table. Finer ground may load after
   * the plot was sown, so this is done again from time to time. */
  function settle(p: Held) {
    const slot = p.slot ?? new Float32Array(each * each * 4)
    let moved = !p.slot
    p.sunk ??= Float32Array.from({ length: each * each }, (_, k) => {
      const x = (p.i + (k % each) / steps) * span,
        z = (p.j + Math.floor(k / each) / steps) * span
      soil.go(x, z)
      return mounded(soil, level, x, z)
    })
    let low = Infinity,
      high = -Infinity
    for (let k = 0; k < each * each; k++) {
      const x = (p.i + (k % each) / steps) * span,
        z = (p.j + Math.floor(k / each) / steps) * span,
        y = level(x, z) - p.sunk[k]
      low = Math.min(low, y)
      high = Math.max(high, y)
      if (Math.abs(slot[4 * k] - y) > 0.001) moved = true
      slot[4 * k] = y
      if (!p.slot) {
        slot[4 * k + 1] = chartU(x, axis)
        slot[4 * k + 2] = chartU(z, down)
      }
    }
    // A finer tile can change the height by metres. The frustum and LOD
    // tests must follow the roots even for plots that are already sown.
    if (low !== p.low || high !== p.high) {
      p.low = low
      p.high = high
      if (p.blades) bound(p.blades.mesh, p)
      if (p.still) bound(p.still.mesh, p)
    }
    p.slot = slot
    const texture = table.getInternalTexture()
    const u = ((p.i % grass.wrap) + grass.wrap) % grass.wrap,
      v = ((p.j % grass.wrap) + grass.wrap) % grass.wrap
    const index = v * grass.wrap + u
    if (!texture || (!moved && owner[index] === slot)) return
    owner[index] = slot
    engine.updateTextureData(texture, slot, u * each, v * each, each, each)
  }
  let next = 0
  const drop = (part?: Part) => {
    part?.mesh.dispose()
    part?.buffer.dispose()
  }
  // Litter drops out well before a whole plot leaves the active disc.
  const debris = plotCache<NonNullable<Held['still']>>(40, 2 * 1024 * 1024, drop)
  function clear(p: Held) {
    forget(p)
    drop(p.blades)
    drop(p.still)
    p.blades = p.still = undefined
  }
  function nearCraft(p: Held) {
    const dx = (p.i + 0.5) * span + root.position.x, dz = (p.j + 0.5) * span + root.position.z
    return dx * dx + dz * dz <= 40 * 40
  }
  function retirePlot(key: string, p: Held, resting: boolean) {
    if (!resting || !p.blades || !p.slot || !nearCraft(p)) {
      clear(p)
      return
    }
    forget(p)
    p.blades.mesh.setEnabled(false)
    p.still?.mesh.setEnabled(false)
    const size = p.blades.bytes + (p.still?.bytes ?? 0) + (p.ranks?.byteLength ?? 0) +
      p.slot.byteLength + (p.sunk?.byteLength ?? 0)
    // Keep a new identity. A late worker answer for the old one must stay
    // invalid even after a round trip to exactly the same plot.
    dormant.keep(key, { ...p, asked: p.level, reserved: undefined, strewn: !!p.still }, size)
  }
  function place(name: string, p: Held, material: ShaderMaterial) {
    const mesh = new Mesh(name, scene)
    // A prewarmed plot may arrive after selection but before submission.
    mesh.setEnabled(false)
    mesh.parent = root
    mesh.isPickable = false
    mesh.position.set(p.i * span, 0, p.j * span)
    mesh.material = material
    mesh.metadata = { skipRadiance: true }
    return mesh
  }
  const bound = (mesh: Mesh, p: Held) => {
    mesh.setBoundingInfo(
      new BoundingInfo(
        new Vector3(-0.7, p.low - 0.5, -0.7),
        new Vector3(span + 0.7, p.high + 2, span + 0.7),
      ),
    )
  }
  function receive(p: Held, plot: Plot) {
    // The two workers can finish in either order. A coarse reply is a
    // useful stand-in until a finer one lands. Replacing that finer mesh
    // would leave this plot coarse until eviction, since asked stays fine.
    if (plot.level >= p.level) return
    if (p.reserve && plot.level <= p.reserve.level) forget(p)
    p.previous = p.blades ? shareAt(levels[p.level].from) : 0
    p.arrived = 0
    drop(p.blades)
    p.blades = undefined
    p.level = plot.level
    p.ranks = plot.ranks
    if (plot.count) {
      const mesh = place('Lawn plot', p, bladed[plot.level])
      const { positions, indices } = strips[plot.level]
      mesh.setVerticesData('position', positions)
      mesh.setIndices(indices)
      const buffer = new Buffer(
        engine,
        new Uint8Array(plot.blades),
        false,
        bladeBytes,
        false,
        true,
        true,
      )
      const part = (kind: string, offset: number, count: number, type: number, normal: boolean) =>
        mesh.setVerticesBuffer(
          new VertexBuffer(
            engine,
            buffer,
            kind,
            false,
            false,
            bladeBytes,
            true,
            offset,
            count,
            type,
            normal,
            true,
          ),
        )
      part('place', 0, 2, VertexBuffer.UNSIGNED_SHORT, true)
      for (const [k, kind] of ['turn', 'form', 'rest'].entries())
        part(kind, 4 + 4 * k, 4, VertexBuffer.UNSIGNED_BYTE, true)
      mesh.forcedInstanceCount = plot.count
      bound(mesh, p)
      p.blades = { mesh, buffer, bytes: plot.blades.byteLength }
    }
  }
  function litters(p: Held, strewn: Strewn) {
    drop(p.still)
    p.still = undefined
    if (strewn.indices.length) {
      const mesh = place('Litter plot', p, litter)
      const n = strewn.mesh.byteLength / vertexBytes
      const shape = new Geometry('Litter plot', scene)
      const buffer = new Buffer(
        engine,
        new Uint8Array(strewn.mesh),
        false,
        vertexBytes,
        false,
        false,
        true,
      )
      const part = (kind: string, offset: number, count: number, type: number, normal: boolean) =>
        shape.setVerticesBuffer(
          new VertexBuffer(
            engine,
            buffer,
            kind,
            false,
            false,
            vertexBytes,
            false,
            offset,
            count,
            type,
            normal,
            true,
          ),
          n,
        )
      part('place', 0, 3, VertexBuffer.UNSIGNED_SHORT, true)
      part('facing', 8, 4, VertexBuffer.BYTE, true)
      part('ink', 12, 4, VertexBuffer.UNSIGNED_BYTE, true)
      part('trim', 6, 2, VertexBuffer.UNSIGNED_BYTE, true)
      shape.setIndices(strewn.indices, n)
      shape.applyToMesh(mesh)
      // Babylon only makes this by itself for meshes that have positions.
      mesh.subMeshes = []
      new SubMesh(0, 0, n, 0, strewn.indices.length, mesh, undefined, false)
      bound(mesh, p)
      p.still = {
        mesh,
        buffer,
        tris: strewn.indices.length / 3,
        bytes: strewn.mesh.byteLength + strewn.indices.byteLength,
      }
    }
  }

  const eye = new Vector3(),
    gaze = new Vector3(),
    forward = Vector3.Forward(true)
  /** `x`, `y`, `z`: the camera in site metres. */
  function update(x: number, y: number, z: number, pixel = 0, priority?: PlotPriority) {
    const { tier, preparing: prepareTier } = flightDetail(scene)
    const paved =
      port &&
      Math.abs(x - port.apron[0]) + margin + port.corner < port.apron[2] &&
      Math.abs(z - port.apron[1]) + margin + port.corner < port.apron[3]
    const above = y - level(x, z)
    eye.set(x, y, z)
    const lens = scene.activeCamera
    lens?.getDirectionToRef(forward, gaze)
    const aspect = lens ? engine.getAspectRatio(lens) : 1
    const cone = lens ? sight(lens.fov, aspect) : undefined
    const line = lens ? flight(root.position, x, z, above, gaze, lens.fov, aspect, engine.getDeltaTime(), !!priority) : undefined
    wanted = []
    let waitingForReserve = false
    const lowEye = orbit(x, y, z, lens?.globalPosition, engine.getDeltaTime(), level)
    const resting = parked(root.position, engine.getDeltaTime())
    if (!resting && dormant.size) dormant.trim(12)
    if (!resting && debris.size) debris.trim(4)
    const predict = lowEye && engine.getRenderingCanvas()?.dataset.state === 'ready' &&
      room && preparing < 3 ? lowEye : undefined
    const spare: { distance: number; key: string; plot: Held; to: number }[] = []
    const stretch = stretchFor(pixel, projects(tallestTuft, forms.grass.forms[0].until)),
      far = lawnReach(stretch)
    // Start sowing before any blade can be seen on approach. In particular
    // the altitude ceiling must not cut a whole field during its fade.
    // Keep unbuilt blade, litter and field work out of the worker queue.
    // The ordinary retirement pass also invalidates late responses.
    const reach = !prepareTier && !paved && Math.abs(above) < far + 2 * span ? far : 0
    const movingEye = sweep(x, z, above, gaze, lens?.fov ?? 0, aspect, engine.getDeltaTime(),
      !tier && !!reach && resting && !line && root.isEnabled(), stats.whole)
    const litterRange = litterReach * stretch
    stats.blades = stats.triangles = stats.draws = stats.bytes = 0
    if (reach) {
      const air = airflowOf(scene)
      const snow = canopyOf(scene)
      for (const m of nearMaterials) {
        m.setVector3('site', root.position).setFloat('plotScale', 1 / stretch)
        snow.bind(m)
      }
      for (const m of bladed) air.bind(m)
      const apron = reach + span
      const i0 = Math.floor((x - apron) / span),
        i1 = Math.floor((x + apron) / span),
        j0 = Math.floor((z - apron) / span),
        j1 = Math.floor((z + apron) / span)
      for (let j = j0; j <= j1; j++)
        for (let i = i0; i <= i1; i++) {
          const u = (i + 0.5) * span - x,
            v = (j + 0.5) * span - z
          // Roots can extend half a metre beyond their plot in both axes.
          const dx = Math.max(Math.abs(u) - span / 2 - 0.5, 0),
            dz = Math.max(Math.abs(v) - span / 2 - 0.5, 0)
          if (dx * dx + dz * dz > apron * apron) continue
          const key = i + ' ' + j
          let p = plots.get(key)
          if (!p && dormant.size) {
            p = dormant.take(key)
            if (p) {
              // The contact mesh or a finer tile may have arrived while
              // this was hidden. Refresh heights before culling any roots.
              settle(p)
              plots.set(key, p)
              stats.resumed++
            }
          }
          if (!p) {
            const low = level((i + 0.5) * span, (j + 0.5) * span)
            plots.set(key, (p = { i, j, level: 99, asked: 99, strewn: false, near: 0, low, high: low }))
          }
          p.near = Math.hypot(dx, dz, Math.max(y - p.high - 0.3, p.low - y, 0))
          if (predict && p.reserved === undefined && p.asked >= p.level) {
            const du = Math.max(0, Math.abs(u + x - predict.x) - span / 2 - .5)
            const dv = Math.max(0, Math.abs(v + z - predict.z) - span / 2 - .5)
            const distance = Math.hypot(du, dv, Math.max(predict.y - p.high - .3, p.low - predict.y, 0))
            if (distance < 6 * span && distance < p.near && (u * gaze.x + v * gaze.z > -span || distance < 8)) {
              const at = bladeRange(distance, stretch)
              let next = levels.length - 1
              while (next && levels[next].from > at) next--
              if (next < Math.min(p.level, p.reserve?.level ?? 99))
                spare.push({ distance, key, plot: p, to: next })
            }
          }
          if (p.near > apron) continue
          const h = (p.low + p.high) / 2 - y
          const ahead = u * gaze.x + h * gaze.y + v * gaze.z
          // Keep the close ring ready for a reversal. Outside that ring,
          // sow the visible swath plus a guard around the lens.
          if (
            p.near > 4 * span &&
            !inSight(cone, ahead, u * u + v * v + h * h, 5 + (p.high - p.low) / 2)
          )
            continue
          const d = bladeRange(p.near, stretch)
          let to = levels.length - 1
          while (to && levels[to].from > d) to--
          const held = p
          // Grass first, then what lies between it.
          if (!p.strewn && p.near < litterRange + 0.5 && debris.size) {
            p.still = debris.take(key)
            if (p.still) {
              p.strewn = true
              settle(p)
              bound(p.still.mesh, p)
            }
          }
          if (!p.strewn && p.near < litterRange + 0.5)
            wanted.push({
              rank: p.near + 5 + (ahead < -span ? 8 : 0),
              go() {
                held.strewn = true
                const id = turn++
                const ground = sample(i * span, j * span)
                ask(
                  {
                    strew: {
                      id,
                      world,
                      i,
                      j,
                      ground,
                      trees: trees((i + 0.5) * span, (j + 0.5) * span),
                    },
                  },
                  id,
                  ({ strewn }) => plots.get(key) === held && litters(held, strewn!),
                )
              },
            })
          if (to < p.level && p.reserve) {
            const available = p.reserve
            if (available.level < p.level) {
              if (!p.slot) settle(p)
              receive(p, available)
              stats.reused++
            }
          }
          if (to < p.level && p.reserved !== undefined && p.reserved <= to) waitingForReserve = true
          if (to < p.level && to < p.asked && to < (p.reserved ?? 99)) {
            wanted.push({
              rank: (p.level === 99 && movingEye
                ? movingEye.rank(u, v, span, p.near) : p.near) +
                (p.level === 99 ? 0 : 6) + (ahead < -span ? 8 : 0),
              go() {
                held.asked = to
                const ground = sample(i * span, j * span)
                settle(held)
                const id = turn++
                ask(
                  { sow: { id, world, i, j, level: to, ground } },
                  id,
                  ({ plot }) => plots.get(key) === held && receive(held, plot!),
                )
              },
            })
          }
        }
    }
    next = (next + settling) % Math.max(1, plots.size)
    let order = 0
    const advance = Math.min(50, Math.max(1, engine.getDeltaTime())) / grassArrivalMs
    for (const [key, p] of plots) {
      const off = Math.hypot((p.i + 0.5) * span - x, (p.j + 0.5) * span - z)
      if (!reach || off > reach + 3 * span) {
        retirePlot(key, p, resting)
        plots.delete(key)
        continue
      }
      if (p.slot && (order++ - next + plots.size) % plots.size < settling) settle(p)
      if (p.still && p.near > litterRange + span) {
        if (resting && nearCraft(p)) {
          p.still.mesh.setEnabled(false)
          debris.keep(key, p.still, p.still.bytes)
        } else drop(p.still)
        p.still = undefined
        p.strewn = false
      }
      stats.bytes += (p.blades?.bytes ?? 0) + (p.still?.bytes ?? 0)
      // Cached plots outside the sowing circle retain their old near distance.
      // Every root lies within 3.54 m of its centre, including the 0.5 m skirt.
      // Keep the mesh ready for a reversal without submitting invisible plots.
      const distant = !!tier || off > reach + span
      // A confirmed empty plot also retires its temporary field.
      if (movingEye && p.level !== 99 && !p.blades) movingEye.ready[plotIndex(p.i, p.j)] = 1
      if (p.blades && p.ranks) {
        // Only blades that some part of the plot is near enough to show.
        const needed = bladeShare(bladeRange(p.near, stretch))
        let share = needed
        // Late answers add widely scattered ranks over several frames. A
        // denser plot never withdraws the blades of its predecessor.
        if (!tier && p.arrived !== undefined && p.arrived < 1) {
          p.arrived = Math.min(1, p.arrived + Math.max(advance, movingEye?.advance ?? 0))
          share -= Math.max(0, share - (p.previous ?? 0)) * (1 - eased(p.arrived))
        }
        const supply = shareAt(levels[p.level].from)
        if (movingEye)
          movingEye.ready[plotIndex(p.i, p.j)] = needed > 0 ? Math.min(share, supply) / needed : 1
        const part = Math.min(1, share / supply)
        const count = distant ? 0 : p.ranks[Math.ceil(part * 32)]
        p.blades.mesh.setEnabled(count > 0)
        if (count) p.blades.mesh.forcedInstanceCount = count
      }
      p.still?.mesh.setEnabled(!distant && p.near < litterRange + 0.5)
      if (p.blades?.mesh.isEnabled() && scene.activeCamera?.isInFrustum(p.blades.mesh)) {
        stats.draws++
        stats.blades += p.blades.mesh.forcedInstanceCount
        stats.triangles += p.blades.mesh.forcedInstanceCount * (2 * levels[p.level].rows - 1)
      }
      if (p.still?.mesh.isEnabled() && scene.activeCamera?.isInFrustum(p.still.mesh)) {
        stats.draws++
        stats.triangles += p.still.tris
      }
    }
    wanted.push(
      ...fields.update(x, y, z, !paved && prepareTier < 2, stretch, advance, gaze, cone, (task, done) => {
        const id = turn++
        ask({ afar: { ...task, id } }, id, ({ plot }) => done(plot!))
      }, resting, priority, line, movingEye, tier),
    )
    stats.draws += fields.stats.draws
    stats.blades += fields.stats.blades
    stats.triangles += fields.stats.blades
    stats.dormantBytes = dormant.bytes + debris.bytes + fields.stats.dormantBytes
    stats.bytes += fields.stats.bytes + stats.dormantBytes
    // The terrain shader carries the broad turf. Wait only for the first
    // visible field to finish its fade before swapping the near stand.
    overlap.visible = fields.stats.blades > 0
    overlap.ready = fields.stats.settled
    wanted.sort((a, b) => a.rank - b.rank)
    // Never submit optional jobs while even one current plot
    // is queued. Keep half the flight slots free for a change of mind.
    if (!waitingForReserve && !wanted.length && waiting.size === preparing && spare.length) {
      spare.sort((a, b) => a.distance - b.distance)
      for (const option of spare) {
        if (preparing >= 3) break
        reserve(option.plot, option.key, option.to)
      }
    }
    pump()
    stats.plots = plots.size
    stats.waiting = wanted.length
    stats.whole = !waitingForReserve && !wanted.length && waiting.size === preparing && fields.stats.whole
  }
  if (import.meta.env?.DEV)
    Object.assign(globalThis, {
      __lawn: { fields, stats, root, height: level, at },
    })
  return {
    materials,
    field: fields.materials[0],
    overlap,
    drawn,
    stats,
    update,
    dispose() {
      gone = true
      if (rest !== undefined) clearTimeout(rest)
      helper?.terminate()
      worker?.terminate()
      waiting.clear()
      wanted.length = 0
      for (const p of plots.values()) clear(p)
      plots.clear()
      dormant.trim()
      debris.trim()
      owner.length = 0
      fields.dispose()
      table.dispose()
      for (const m of nearMaterials) m.dispose()
      root.onDisposeObservable.remove(retire)
      programs.release()
    },
  }
}
