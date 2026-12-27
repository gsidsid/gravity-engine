import { Constants } from '@babylonjs/core/Engines/constants'
import { Buffer, VertexBuffer } from '@babylonjs/core/Buffers/buffer'
import { BoundingInfo } from '@babylonjs/core/Culling/boundingInfo'
import { Vector2, Vector3, Vector4 } from '@babylonjs/core/Maths/math.vector'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import { canopyOf } from '../light/canopy'
import { airflowOf } from '../particles/airflow'
import { fading, seen } from '../view/detail'
import { bladeBytes, channels, longest, ringEnd, rings, type Expanse, type Plot } from './pasture'

// Grass beyond the lawn, to where a blade is no taller than a pixel. It grows by
// the same law as the blades at the feet, on plots that get twice as wide with
// every doubling of the distance.

/** Share of a frame that goes into reading the land for new plots, and the most
 * milliseconds of it. */
const patience = 0.05,
  most = 50
/** Low turf hides its ground with a second blade for each record, up to this
 * ring. Tall grass does without. */
const dense = 2
/** What of a plot's blades decides how much is drawn: the height of the tallest,
 * and how much its turf needs second blades, 0 to 1. */
function stature(blades: ArrayBuffer, count: number) {
  const bytes = new Uint8Array(blades),
    many = new Uint32Array(256)
  // The root of the height is the fifth byte, see `turn` in lawn.ts.
  for (let k = 0; k < count; k++) many[bytes[k * bladeBytes + 4]]++
  const size = (v: number) => (v / 255) ** 2 * longest
  let tall = 255,
    upper = 255
  while (tall && !many[tall]) tall--
  for (let above = many[upper]; upper && above < count / 4; ) above += many[--upper]
  const t = Math.min(1, Math.max(0, (0.32 - size(upper)) / 0.14))
  return { tallest: size(tall), thin: t * t * (3 - 2 * t) }
}
/** Metres to a road below which the space between samples is read more finely. */
const finer = 4

type Field = {
  ring: number
  i: number
  j: number
  near: number
  low: number
  high: number
  asked: boolean
  /** Height of its tallest blade, and the blades that a record draws. */
  tallest: number
  each: number
  mesh?: Mesh
  buffer?: Buffer
  ranks?: Uint32Array
}
type Land = {
  root: TransformNode
  /** Each ring has its own, since it has its own distances. */
  material: (ring: number) => ShaderMaterial
  world: number
  /** What it is like at a place, see `habitat` in lawn.ts. */
  sample: (x: number, z: number, out: Float32Array, at: number) => void
  height: (x: number, z: number) => number
  /** Metres to the next road or pad. */
  room: (x: number, z: number) => number
  /** Lines of the survey, east and south, and where one of its places is on
   * the map of light. */
  grid: readonly [Float64Array, Float64Array]
  chart: (v: number, axis: Float64Array) => number
}
type Send = (task: Omit<Expanse, 'id'>, done: (plot: Plot) => void) => void

/** Samples along one side of a plot, less one: 4 m apart, further off wider. */
const samples = (side: number) => Math.min(16, Math.max(4, side / 8))

export function afar({ root, material, world, sample, height, room, grid, chart }: Land) {
  const scene = root.getScene(),
    engine = scene.getEngine()
  const entries = 2048
  const [east, south] = grid.map((axis) => [axis[0], axis[axis.length - 1]])
  const lines = new Float32Array(entries * 4)
  for (let k = 0; k < entries; k++) {
    const t = k / (entries - 1)
    lines[4 * k] = chart(east[0] + t * (east[1] - east[0]), grid[0])
    lines[4 * k + 1] = chart(south[0] + t * (south[1] - south[0]), grid[1])
  }
  const table = RawTexture.CreateRGBATexture(
    lines,
    entries,
    1,
    scene,
    false,
    false,
    Texture.NEAREST_SAMPLINGMODE,
    Constants.TEXTURETYPE_FLOAT,
  )
  table.name = 'Lawn • lines'
  const per = (a: number[]) => (entries - 1) / (a[1] - a[0])
  const lined = new Vector4(east[0], south[0], per(east), per(south))
  const materials = rings.map(({ from }, k) =>
    material(k)
      .setTexture('table', table)
      .setVector4('grid', lined)
      .setVector2('ringNext', new Vector2(rings[k + 1]?.from ?? 2 * from, ringEnd(k))),
  )
  const reaches = rings.map(({ side, from, full }) => new Vector4(side, from, full, 1))
  const fields = new Map<string, Field>()
  const stats = { plots: 0, blades: 0, draws: 0, bytes: 0, whole: false }
  const clear = (p: Field) => {
    p.mesh?.dispose()
    p.buffer?.dispose()
    p.mesh = p.buffer = undefined
  }
  function receive(p: Field, plot: Plot) {
    clear(p)
    p.ranks = plot.ranks
    if (!plot.count) return
    const { tallest, thin } = stature(plot.blades, plot.count)
    p.tallest = tallest
    p.each = thin > 0.02 && p.ring < dense ? 2 : 1
    // The last number is the blade's own, and behind its point `thin`.
    const mates = p.each > 1 ? [0, 1 + 0.9 * thin] : [0]
    const { side } = rings[p.ring]
    const mesh = (p.mesh = new Mesh('Lawn field', scene))
    mesh.parent = root
    mesh.isPickable = false
    mesh.position.set(p.i * side, 0, p.j * side)
    mesh.material = materials[p.ring]
    mesh.metadata = { skipRadiance: true }
    mesh.setVerticesData(
      'position',
      mates.flatMap((z) => [-1, 0, z, 1, 0, z, 0, 1, z]),
    )
    mesh.setIndices(mates.flatMap((_, k) => [3 * k, 3 * k + 1, 3 * k + 2]))
    const buffer = (p.buffer = new Buffer(
      engine,
      new Uint8Array(plot.blades),
      false,
      bladeBytes,
      false,
      true,
      true,
    ))
    const part = (kind: string, offset: number, count: number, type: number) =>
      mesh.setVerticesBuffer(
        // Shares `buffer`, which clear() frees.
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
          true,
          true,
        ),
      )
    part('place', 0, 2, VertexBuffer.UNSIGNED_SHORT)
    for (const [k, kind] of ['turn', 'form', 'rest'].entries())
      part(kind, 4 + 4 * k, 4, VertexBuffer.UNSIGNED_BYTE)
    // The drawn tile can lie some way from the survey on far steep land.
    const spare = 2 * longest + 0.15 * side
    mesh.setBoundingInfo(
      new BoundingInfo(
        new Vector3(-1, p.low - spare, -1),
        new Vector3(side + 1, p.high + spare, side + 1),
      ),
    )
  }

  /** Reads the land for one plot, some of it at a time. */
  function* survey(p: Field): Generator<void, Omit<Expanse, 'id'>> {
    const { side } = rings[p.ring],
      n = samples(side),
      x0 = p.i * side,
      z0 = p.j * side,
      step = side / n
    const ground = new Float32Array((n + 1) ** 2 * channels),
      gaps = new Float32Array((n + 1) ** 2)
    let least = Infinity
    p.low = Infinity
    p.high = -Infinity
    for (let j = 0; j <= n; j++)
      for (let i = 0; i <= n; i++) {
        const q = j * (n + 1) + i,
          x = x0 + i * step,
          z = z0 + j * step
        sample(x, z, ground, q * channels)
        gaps[q] = room(x, z)
        least = Math.min(least, gaps[q])
        p.low = Math.min(p.low, ground[q * channels])
        p.high = Math.max(p.high, ground[q * channels])
        yield
      }
    const task = { world, i: p.i, j: p.j, ring: p.ring, n, ground }
    if (least > finer + step) return task
    // A road is narrower than the samples are apart.
    const each = Math.min(4, Math.max(1, Math.round(step / 2))),
      m = n * each
    const metres = new Float32Array((m + 1) ** 2)
    for (let j = 0; j <= m; j++)
      for (let i = 0; i <= m; i++) {
        const q = Math.min(n, Math.round(j / each)) * (n + 1) + Math.min(n, Math.round(i / each))
        const far = gaps[q] > finer + step
        metres[j * (m + 1) + i] = far ? gaps[q] : room(x0 + (i * step) / each, z0 + (j * step) / each)
        if (!far) yield
      }
    return { ...task, room: { m, metres } }
  }
  let reading: { p: Field; steps: ReturnType<typeof survey> } | undefined
  let ready: { p: Field; task: Omit<Expanse, 'id'> }[] = []

  let last = performance.now()
  /** `x`, `y`, `z`: the camera in site metres. Gives what the worker should sow. */
  function update(x: number, y: number, z: number, growing: boolean, send: Send) {
    const camera = scene.activeCamera
    // The measure of `detailGLSL` for one real pixel, since a blade is as thin.
    const { pixel } = seen()
    // The tallest grass can't be seen from here on.
    const sight = (1.5 * longest) / (fading.to * pixel)
    const above = growing ? Math.max(0, y - height(x, z)) : Infinity
    const air = airflowOf(scene),
      snow = canopyOf(scene)
    stats.blades = stats.draws = stats.bytes = 0
    const missing: Field[] = []
    const kept = new Set<string>()
    rings.forEach(({ side, from }, ring) => {
      const reach = Math.min(ringEnd(ring), sight)
      if (above > reach || from > sight) return
      const m = materials[ring]
      m.setVector3('site', root.position)
      reaches[ring].w = pixel
      m.setVector4('ring', reaches[ring])
      snow.bind(m)
      air.bind(m)
      const wide = Math.sqrt(Math.max(0, reach * reach - above * above))
      for (let j = Math.floor((z - wide) / side); j <= Math.floor((z + wide) / side); j++)
        for (let i = Math.floor((x - wide) / side); i <= Math.floor((x + wide) / side); i++) {
          const dx = Math.max(i * side - x, x - (i + 1) * side, 0),
            dz = Math.max(j * side - z, z - (j + 1) * side, 0)
          if (Math.hypot(dx, dz) > wide) continue
          // All of it can lie inside the ring.
          const out = Math.hypot(
            Math.max(Math.abs(i * side - x), Math.abs((i + 1) * side - x)),
            Math.max(Math.abs(j * side - z), Math.abs((j + 1) * side - z)),
          )
          if (Math.hypot(out, above) < from) continue
          const key = ring + ' ' + i + ' ' + j
          kept.add(key)
          let p = fields.get(key)
          if (!p) fields.set(key, (p = { ring, i, j, near: 0, low: 0, high: 0, asked: false, tallest: longest, each: 1 }))
          p.near = p.asked
            ? Math.hypot(dx, dz, Math.max(y - p.high - 1, p.low - y, 0))
            : Math.hypot(dx, dz)
          if (!p.asked) missing.push(p)
          if (!p.mesh || !p.ranks) continue
          const part = Math.min(1, (from / Math.max(from, p.near)) ** 2)
          const count = p.near > Math.min(reach, (sight * p.tallest) / longest) ? 0 : p.ranks[Math.ceil(part * 32)]
          p.mesh.setEnabled(count > 0)
          stats.bytes += p.ranks[32] * bladeBytes
          if (!count) continue
          p.mesh.forcedInstanceCount = count
          if (camera?.isInFrustum(p.mesh)) {
            stats.draws++
            stats.blades += count * p.each
          }
        }
    })
    for (const [key, p] of fields)
      if (!kept.has(key)) {
        clear(p)
        fields.delete(key)
      }
    // Nearest first, as a share of what the ring reaches.
    missing.sort((a, b) => a.near / rings[a.ring].from - b.near / rings[b.ring].from || a.ring - b.ring)
    const now = performance.now()
    const until = now + Math.min(most, patience * (now - last))
    last = now
    const held = (p: Field) => fields.get(p.ring + ' ' + p.i + ' ' + p.j) === p
    if (reading && !held(reading.p)) reading = undefined
    ready = ready.filter(({ p }) => held(p))
    while (performance.now() < until && ready.length < 8) {
      if (!reading) {
        const p = missing.shift()
        if (!p) break
        p.asked = true
        reading = { p, steps: survey(p) }
      }
      const { value } = reading.steps.next()
      if (value) {
        ready.push({ p: reading.p, task: value })
        reading = undefined
      }
    }
    stats.plots = fields.size
    stats.whole = !missing.length && !reading && !ready.length
    return ready.map((one) => ({
      rank: 14 + one.p.near / 4,
      go() {
        ready = ready.filter((r) => r !== one)
        send(one.task, (plot) => held(one.p) && receive(one.p, plot))
      },
    }))
  }
  return {
    materials,
    stats,
    update,
    dispose() {
      for (const p of fields.values()) clear(p)
      fields.clear()
      table.dispose()
      for (const m of materials) m.dispose()
    },
  }
}
