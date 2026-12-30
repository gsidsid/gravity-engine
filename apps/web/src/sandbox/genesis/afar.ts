import type { WebGPUEngine } from '@babylonjs/core/Engines/webgpuEngine.js'
import { Constants } from '@babylonjs/core/Engines/constants'
import { Buffer, VertexBuffer } from '@babylonjs/core/Buffers/buffer'
import { BoundingInfo } from '@babylonjs/core/Culling/boundingInfo'
import { Vector2, Vector3, Vector4 } from '@babylonjs/core/Maths/math.vector'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import { inSight, type sight } from '../land/footprint'
import type { PlotPriority } from '../land/motionDetail'
import type { DetailTier } from '../renderer/motionDetail.ts'
import { canopyOf } from '../light/canopy'
import { airflowOf } from '../particles/airflow'
import { grain, reach as projects, seen } from '../view/detail'
import { forms } from '../view/forms'
import { plotCache } from '../renderer/plotCache'
import { grassArrivalMs, type GrassFlight } from '../renderer/grassFlight'
import { plotWrap, type GrassSweep } from '../renderer/grassSweep'
import {
  bladeBytes,
  channels,
  emptyField,
  fieldCount,
  lawnReach,
  longest,
  pairedRings,
  ringEnd,
  ringStart,
  rings,
  tallestTuft,
  type Expanse,
  type Plot,
} from './pasture'

// Grass beyond the lawn, to where a blade is no taller than a pixel. It grows by
// the same law as the blades at the feet, on plots that get twice as wide with
// every doubling of the distance.

/** Share of a frame that goes into reading the land for new plots, and the most
 * milliseconds of it. */
const patience = 0.05,
  most = 1.5
/** Metres to a road below which the space between samples is read more finely. */
const finer = 4

type Field = {
  ring: number
  i: number
  j: number
  near: number
  rank: number
  low: number
  high: number
  asked: boolean
  arrived: number
  /** Height of its tallest blade, and the blades that a record draws. */
  tallest: number
  each: number
  mesh?: Mesh
  buffer?: Buffer
  /** Borrowed bounds and count for drawing only. The current survey can
   * already be sampling p.low and p.high. Its count stays unset until its
   * own answer, even if that answer will be an empty field. */
  previous?: { low: number; high: number; count: number }
  count?: number
  sight?: Plot['sight']
}
type Land = {
  root: TransformNode
  /** Each ring has its own, since it has its own distances. */
  material: (ring: number) => ShaderMaterial
  world: number
  /** What it is like at a place, see `habitat` in lawn.ts. */
  sample: (x: number, z: number, out: Float32Array, at: number) => number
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
    engine = scene.getEngine() as WebGPUEngine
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
  const materials = rings.map((_, k) => material(k).setTexture('table', table).setVector4('grid', lined))
  // The first two components carry the light chart. Use the spare
  // third component for the wrapping 32 by 32 plot coverage map.
  const nearLines = lines.subarray(0, 4 * plotWrap * plotWrap)
  const next = rings.map(({ from }, k) => new Vector2(rings[k + 1]?.from ?? 2 * from, ringEnd(k)))
  const reaches = rings.map(({ side, from, full }) => new Vector4(side, from, full, 1))
  const fields = new Map<string, Field>()
  const stats = { plots: 0, blades: 0, draws: 0, bytes: 0, dormantBytes: 0, whole: false, settled: false }
  const clear = (p: Field) => {
    p.mesh?.dispose()
    p.buffer?.dispose()
    p.mesh = p.buffer = p.previous = undefined
  }
  // Move an already visible buffer exactly once. The incoming field keeps
  // its queue identity, samples and reply. Reparent before disposing the old
  // root and use the NEW survey's light, table, wind and drawn terrain.
  function offer(seed: number, parent: TransformNode, target: Map<string, Field>, light: ShaderMaterial[]) {
    if (seed !== world || parent.getScene() !== scene || parent === root) return
    for (const [key, old] of fields) {
      if (!old.count || !old.mesh?.isEnabled() || !old.sight || !old.arrived) continue
      const p = target.get(key)
      if (!p || p.count === 0 || p.previous) continue
      p.arrived = Math.max(p.arrived, old.arrived)
      if (p.count !== undefined) continue
      p.previous = { low: old.low, high: old.high, count: old.count }
      p.sight = old.sight
      p.tallest = old.tallest
      p.each = old.each
      p.buffer = old.buffer
      p.mesh = old.mesh
      p.mesh.setEnabled(false)
      p.mesh.parent = parent
      p.mesh.material = light[p.ring]
      fields.delete(key)
    }
  }
  const dormant = plotCache<Field>(160, 8 * 1024 * 1024, clear)
  function receive(p: Field, plot: Plot) {
    clear(p)
    p.count = plot.count
    p.sight = plot.sight
    if (!plot.count || !plot.sight) return
    const { tallest, thin } = plot.sight
    p.tallest = tallest
    p.each = thin > 0.02 && p.ring < pairedRings ? 2 : 1
    // The last number is the blade's own, and behind its point `thin`.
    const mates = p.each > 1 ? [0, 1 + 0.9 * thin] : [0]
    const { side } = rings[p.ring]
    const mesh = (p.mesh = new Mesh('Lawn field', scene))
    // A reply may arrive between update and draw. The current lens and
    // the rank prefix for this camera must be set before the first draw.
    mesh.setEnabled(false)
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
  function* survey(p: Field): Generator<void, Omit<Expanse, 'id'> | undefined> {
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
        const gap = sample(x, z, ground, q * channels)
        // The habitat clamps the chart edge. Roads continue across it.
        gaps[q] = x < east[0] || x > east[1] || z < south[0] || z > south[1] ? room(x, z) : gap
        least = Math.min(least, gaps[q])
        p.low = Math.min(p.low, ground[q * channels])
        p.high = Math.max(p.high, ground[q * channels])
        if ((q & 7) === 7) yield
      }
    // An empty square has no road edge to resolve and no blades to
    // transfer. Keep its completed state until it leaves the footprint.
    if (emptyField(world, ground)) return
    const minimum = forms.grass.forms[1].until * grain()
    const task = { world, i: p.i, j: p.j, ring: p.ring, n, ground, minimum }
    if (least > finer + step) return task
    // A road is narrower than the samples are apart.
    const each = Math.min(4, Math.max(1, Math.round(step / 2))),
      m = n * each
    const metres = new Float32Array((m + 1) ** 2)
    for (let j = 0; j <= m; j++)
      for (let i = 0; i <= m; i++) {
        const q = Math.min(n, Math.round(j / each)) * (n + 1) + Math.min(n, Math.round(i / each))
        const known = gaps[q] > finer + step || i % each === 0 && j % each === 0
        const at = j * (m + 1) + i
        metres[at] = known ? gaps[q] : room(x0 + (i * step) / each, z0 + (j * step) / each)
        if ((at & 31) === 31) yield
      }
    return { ...task, room: { m, metres } }
  }
  let reading: { p: Field; steps: ReturnType<typeof survey> } | undefined
  let ready: { p: Field; task: Omit<Expanse, 'id'> }[] = []

  let last = performance.now()
  /** `x`, `y`, `z`: the camera in site metres. Gives what the worker should sow. */
  function update(
    x: number,
    y: number,
    z: number,
    growing: boolean,
    stretch: number,
    advance: number,
    gaze: Vector3,
    cone: ReturnType<typeof sight> | undefined,
    send: Send,
    resting = false,
    priority?: PlotPriority,
    flight?: GrassFlight,
    sweep?: GrassSweep,
    tier: DetailTier = 0,
  ) {
    if (!resting && dormant.size) dormant.trim(8)
    const camera = scene.activeCamera
    const texture = sweep && table.getInternalTexture()
    if (texture && sweep) {
      for (let k = 0; k < sweep.ready.length; k++) nearLines[4 * k + 2] = sweep.ready[k]
      engine.updateTextureData(texture, nearLines, 0, 0, sweep.ready.length, 1)
    }
    // A negative value covers the entire inner field without reading or
    // uploading a blade-readiness table. No individual blades can be drawn.
    materials[0].setFloat('fillLawn', tier ? -1 : texture && sweep ? sweep.weight : 0)
    // Heights use the same lens as other forms. Minimum blade width uses
    // real output pixels, independent of intermediate render targets.
    const { pixel } = seen()
    const minimum = forms.grass.forms[1].until * grain()
    const far = projects(tallestTuft, forms.grass.forms[1].until)
    const above = growing ? Math.max(0, y - height(x, z)) : Infinity
    const air = airflowOf(scene),
      snow = canopyOf(scene)
    stats.settled = false
    stats.blades = stats.draws = stats.bytes = 0
    const missing: Field[] = [], later: Field[] = []
    let arriving = false
    const kept = new Set<string>()
    reaches[0].y = ringStart(0, stretch)
    reaches[0].z = lawnReach(stretch)
    next[0].x = reaches[1].y = ringStart(1, stretch)
    rings.forEach(({ side }, ring) => {
      const from = reaches[ring].y
      const fill = !ring && (tier || sweep)
      const reach = Math.min(ringEnd(ring), far)
      if (above > reach || from > far) return
      const profile = priority && {
        height: tallestTuft, pixel, fadeFrom: next[ring].x, fadeEnd: ringEnd(ring), rampMs: grassArrivalMs,
      }
      const m = materials[ring]
      m.setVector3('site', root.position)
      reaches[ring].w = pixel
      m.setVector4('ring', reaches[ring]).setVector2('ringNext', next[ring]).setFloat('detailGrain', grain())
      snow.bind(m)
      air.bind(m)
      const margin = 0.5 + (ring < pairedRings ? side / 128 : 0)
      const wide = Math.sqrt(Math.max(0, reach * reach - above * above)) + margin
      // Only the two middle rings travel ahead. The inner one turns over
      // too fast and the outer rings already span the whole forecast.
      const lead = flight && (ring === 1 || ring === 2) ? flight : undefined
      const lookX = x + (lead?.leadX ?? 0), lookZ = z + (lead?.leadZ ?? 0)
      const left = Math.floor((x - wide) / side), right = Math.floor((x + wide) / side)
      const top = Math.floor((z - wide) / side), bottom = Math.floor((z + wide) / side)
      const x0 = lookX < x ? Math.floor((lookX - wide) / side) : left
      const x1 = lookX > x ? Math.floor((lookX + wide) / side) : right
      const z0 = lookZ < z ? Math.floor((lookZ - wide) / side) : top
      const z1 = lookZ > z ? Math.floor((lookZ + wide) / side) : bottom
      for (let j = z0; j <= z1; j++)
        for (let i = x0; i <= x1; i++) {
          const dx = Math.max(i * side - x - margin, x - (i + 1) * side - margin, 0),
            dz = Math.max(j * side - z - margin, z - (j + 1) * side - margin, 0)
          const outside = i < left || i > right || j < top || j > bottom || Math.hypot(dx, dz) > wide
          if (outside && !lead) continue
          // A complete plot may lie inside the ring's inner radius.
          // Keep such a plot hidden if only the next view will need it.
          const out = Math.hypot(
            Math.max(Math.abs(i * side - x), Math.abs((i + 1) * side - x)) + margin,
            Math.max(Math.abs(j * side - z), Math.abs((j + 1) * side - z)) + margin,
          )
          const aheadOnly = outside || (!fill && Math.hypot(out, above) < from)
          if (aheadOnly) {
            if (!lead) continue
            const du = Math.max(i * side - lookX - margin, lookX - (i + 1) * side - margin, 0),
              dv = Math.max(j * side - lookZ - margin, lookZ - (j + 1) * side - margin, 0)
            if (Math.hypot(du, dv) > wide) continue
          }
          const key = ring + ' ' + i + ' ' + j
          let p = fields.get(key)
          if (!p && dormant.size) {
            p = dormant.take(key)
            if (p) fields.set(key, p)
          }
          if (!p) {
            // Allow the whole plot, room for a slope and a turn. Once sown,
            // keep it behind the camera until we fly out of the ring.
            const u = (i + 0.5) * side - x,
              v = (j + 0.5) * side - z
            const ahead = u * gaze.x + v * gaze.z - above * gaze.y
            if (!inSight(cone, ahead, u * u + v * v + above * above, side + 2)) {
              if (!lead) continue
              const a = u - lead.leadX, b = v - lead.leadZ
              if (!inSight(cone, a * gaze.x + b * gaze.z - above * gaze.y, a * a + b * b + above * above, side + 2)) continue
            }
          }
          const spare = 2 * longest + 0.15 * side
          const rank = p?.count === undefined && priority
            ? priority(i, j, side, 1 + tallestTuft, spare, reach, profile) : 2
          if (!rank) continue
          kept.add(key)
          if (!p) {
            p = { ring, i, j, near: 0, rank: 0, low: 0, high: 0, asked: false, arrived: 0, tallest: longest, each: 1 }
            fields.set(key, p)
          }
          // The drawn terrain can differ from the survey. Use the same
          // vertical allowance as the mesh bounds before clipping its blades.
          const bounds = p.previous ?? p
          p.near = p.sight
            ? Math.hypot(dx, dz, Math.max(y - bounds.high - spare, bounds.low - spare - y, 0))
            : Math.hypot(dx, dz)
          if (p.count === undefined) p.rank = flight
            ? flight.field((i + .5) * side - x - flight.leadX, (j + .5) * side - z - flight.leadZ, side, reach)
            : p.near / rings[ring].from
          if (fill && sweep && p.count === undefined)
            p.rank = sweep.rank((i + .5) * side - x, (j + .5) * side - z, side, p.rank)
          // A newly sown plot can leave the lens before the blades arrive.
          // Rank the whole sweep at arrival, even ahead of the current ring.
          if (!p.asked && (!priority || !flight || Number.isFinite(p.rank)))
            (rank === 2 || flight ? missing : later).push(p)
          const total = p.count ?? p.previous?.count
          if (!p.mesh || !p.sight || !total) continue
          if (tier === 2) {
            p.mesh.setEnabled(false)
            continue
          }
          // Introduce scattered stalks over several frames, longest sight first.
          const t = (p.arrived = Math.min(1, p.arrived + (fill && sweep ? Math.max(sweep.advance, advance) : advance)))
          if (t < 1) arriving = true
          const part = t * t * (3 - 2 * t)
          const count = aheadOnly || p.near > Math.min(reach, (far * p.tallest) / longest) ? 0
            // The usual prefix discards ranks hidden by the inner
            // ramp. Retain them here so every real tuft can fill in.
            : Math.ceil(part * (fill && p.near < reaches[0].z ? total : fieldCount(p.sight, ring, p.near, minimum)))
          p.mesh.setEnabled(count > 0)
          stats.bytes += total * bladeBytes
          if (!count) continue
          p.mesh.forcedInstanceCount = count
          if (camera?.isInFrustum(p.mesh)) {
            stats.draws++
            stats.blades += count * p.each
            if (t === 1) stats.settled = true
          }
        }
    })
    for (const [key, p] of fields)
      if (!kept.has(key)) {
        fields.delete(key)
        const side = rings[p.ring].side
        const dx = (p.i + 0.5) * side + root.position.x, dz = (p.j + 0.5) * side + root.position.z
        // Keep only complete fields within a short orbit of the ship. They
        // sample the live ground in the vertex shader, including on return.
        if (resting && p.mesh && p.count && p.sight &&
          dx * dx + dz * dz <= (ringEnd(p.ring) + side + 24) ** 2) {
          p.mesh.setEnabled(false)
          dormant.keep(key, p, p.count * bladeBytes + p.sight.counts.byteLength)
        } else clear(p)
      }
    stats.dormantBytes = dormant.bytes
    // Outside a confirmed flight serve the live footprint first.
    const arrival = (a: Field, b: Field) => a.rank - b.rank || a.ring - b.ring
    missing.sort(arrival)
    if (later.length) missing.push(...later.sort(arrival))
    const now = performance.now()
    // A confirmed pass can move past a field within its reveal. Keep
    // the full refill budget on turns, on approach and at rest.
    const until = now + Math.min(priority && flight ? 1 : most, patience * (now - last))
    last = now
    const held = (p: Field) => fields.get(p.ring + ' ' + p.i + ' ' + p.j) === p
    // Do not let the eight sampled but unsent jobs fill with plots we
    // have already passed. In-flight replies still use the identity check.
    const useful = (p: Field) => {
      if (!held(p)) return false
      if (p.rank !== Infinity || !Number.isFinite(missing[0]?.rank)) return true
      p.asked = false
      return false
    }
    if (reading && !useful(reading.p)) reading = undefined
    ready = ready.filter(({ p }) => useful(p))
    while (performance.now() < until && ready.length < 8) {
      if (!reading) {
        const p = missing.shift()
        if (!p) break
        p.asked = true
        reading = { p, steps: survey(p) }
      }
      const { value, done } = reading.steps.next()
      if (done) {
        if (value) ready.push({ p: reading.p, task: value })
        else {
          // A dry survey can retire a borrowed mesh without a worker reply.
          if (reading.p.previous) clear(reading.p)
          reading.p.count = 0
        }
        reading = undefined
      }
    }
    stats.plots = fields.size
    stats.whole = !missing.length && !reading && !ready.length && !arriving
    // Give the most imminent field a slot ahead of fine, close work.
    let first: Field | undefined
    if (flight)
      for (const { p } of ready) if (p.rank < (first?.rank ?? Infinity)) first = p
    // The two middle rings travel together. When the first occupies
    // the only free slot for several frames, the other can fall behind.
    // Let one central plot from it through before finer colour squares.
    let second: Field | undefined
    if (flight && first && (first.ring === 1 || first.ring === 2))
      for (const { p } of ready) {
        if (p.ring !== (first.ring === 1 ? 2 : 1) || !(p.rank < (second?.rank ?? Infinity))) continue
        const side = rings[p.ring].side
        if (flight.centred((p.i + .5) * side - x, (p.j + .5) * side - z, side)) second = p
      }
    return ready.map((one) => ({
      rank: flight ? (one.p === first ? -.5 : one.p === second ? -.375 : one.p.rank)
        : sweep && one.p.rank < 0 ? one.p.rank : 5 + one.p.near / 4 + one.p.ring * 3,
      go() {
        ready = ready.filter((r) => r !== one)
        send(one.task, (plot) => held(one.p) && receive(one.p, plot))
      },
    }))
  }
  return {
    materials,
    offer,
    inherit: (source: typeof offer) => source(world, root, fields, materials),
    stats,
    update,
    dispose() {
      for (const p of fields.values()) clear(p)
      fields.clear()
      dormant.trim()
      table.dispose()
      for (const m of materials) m.dispose()
    },
  }
}
