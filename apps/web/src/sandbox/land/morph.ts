import { fitPreview, type Focus } from './preview.ts'
import { fall } from './curve.ts'
import { cell, corners, coverage, finest, fraction, quads, spacing, skirt, top, type Lookup, type TileKey } from './tile.ts'

const side = quads + 1,
  count = side * side
// Do not keep an entire detour through finer meshes for sub-millimetre
// differences in a level apron, flat seabed or the roundoff of curvature.
function differs(a: Float32Array, b: Float32Array) {
  if (a === b) return false
  for (let i = 0; i < count; i++) if (Math.abs(a[i] - b[i]) > 0.0002) return true
  return false
}
type Block = TileKey & { provisional?: boolean; heights?: Float32Array; low?: number; high?: number }
// For equal spacing stitch the survey to the worker, independent of
// the completion order. This also applies to a recentered chart.
function coarseFirst(a: Block, b: Block) {
  return b.level - a.level || Number(!!a.provisional) - Number(!!b.provisional)
}
type Range = { low: number; high: number }
type Surface = Range & { heights: Float32Array; spring?: Spring }
type Lattice<T> = ReadonlyMap<T, Surface>
const frequency = 19

type Goal<T extends Block> = Range & {
  tile: T
  heights: Float32Array
  neighbours: (Float32Array | undefined)[]
}
type Patch<T extends Block> = Range & {
  tile: T
  goal: Goal<T>
  end: Float32Array
  heights: Float32Array
  start?: Float32Array
  velocity?: Float32Array
  sparse?: Uint16Array
  spring?: Spring
  age: number
}

/** Dense moving grids share immutable endpoints with the GPU. Contacts,
 * interrupted springs and chart changes can still read the exact previous
 * JS result without waiting for a device copy. */
export function spring(start: Float32Array, end: Float32Array, velocity: Float32Array | undefined, output: Float32Array) {
  let pending = false
  return {
    start, end, velocity, output, a: 1, b: 0,
    step(a: number, b: number) {
      this.a = a
      this.b = velocity ? b : 0
      pending = true
    },
    at(i: number) {
      const y = end[i] + this.a * (start[i] - end[i])
      return Math.fround(velocity ? y + this.b * velocity[i] : y)
    },
    read() {
      if (pending) {
        for (let i = 0; i < count; i++) output[i] = this.at(i)
        pending = false
      }
      return output
    },
  }
}
export type Spring = ReturnType<typeof spring>
const current = (p: Surface) => p.spring?.read() ?? p.heights

// A new neighbour can move only a thin seam. Record at most a perimeter
// of changing vertices once, including any velocity carried by a turn.
// All other vertices stay at the exact same height for the entire spring.
function changes(start: Float32Array, end: Float32Array, v?: Float32Array) {
  // Test an interior sample off the parent knots to reject most dense
  // updates cheaply. A sparse patch must still check every sample.
  const middle = (quads / 2 - 1) * (side + 1)
  if (start[middle] !== end[middle] || v?.[middle]) return
  const indices = new Uint16Array(4 * quads)
  let used = 0
  for (let i = 0; i < count; i++) {
    if (start[i] === end[i] && (!v || v[i] === 0) && !Object.is(start[i], -0)) continue
    if (used === indices.length) return
    indices[used++] = i
  }
  return indices.subarray(0, used)
}

function sample(h: Float32Array, u: number, v: number, sag: number) {
  const i = Math.min(quads - 1, Math.max(0, Math.floor(u))),
    j = Math.min(quads - 1, Math.max(0, Math.floor(v)))
  const a = u - i,
    b = v - j,
    k = j * side + i
  const y =
    a + b <= 1
      ? h[k] * (1 - a - b) + h[k + 1] * a + h[k + side] * b
      : h[k + side + 1] * (a + b - 1) + h[k + 1] * (1 - b) + h[k + side] * (1 - a)
  // The shader bends vertices before rasterization. Interpolate the bent
  // triangle, then remove the bend at the new vertex. Translation cancels.
  return y - sag * (a * (1 - a) + b * (1 - b))
}

/** Evaluate an existing triangle at every vertex of a finer descendant.
 * A projected velocity uses exactly the same barycentrics without curvature. */
export function project(tile: TileKey, source: TileKey, heights: Float32Array, velocity = false) {
  if (tile.level === source.level) return heights
  const out = new Float32Array(count)
  const scale = 2 ** (tile.level - source.level)
  const left = (tile.x * scale - source.x) * quads,
    north = (tile.z * scale - source.z) * quads
  const sag = velocity ? 0 : fall(spacing(source.level))
  // Most updates move one level. Read each triangle once for a quarter
  // of the grid, handling the final shared row and column explicitly.
  if (scale === 0.5) {
    const edge = 0.25 * sag,
      diagonal = 0.5 * sag
    for (let j = 0; j <= quads; j += 2) {
      let src = left + (north + j / 2) * side,
        dst = j * side
      for (let i = 0; i < quads; i += 2, src++, dst += 2) {
        const a = heights[src],
          b = heights[src + 1]
        out[dst] = a
        out[dst + 1] = (a + b) * 0.5 - edge
        if (j === quads) continue
        const c = heights[src + side]
        out[dst + side] = (a + c) * 0.5 - edge
        out[dst + side + 1] = (b + c) * 0.5 - diagonal
      }
      out[dst] = heights[src]
      if (j < quads) out[dst + side] = (heights[src] + heights[src + side]) * 0.5 - edge
    }
    return out
  }
  for (let j = 0, k = 0; j < side; j++)
    for (let i = 0; i < side; i++) out[k++] = sample(heights, left + i * scale, north + j * scale, sag)
  return out
}

/** A late neighbour can be several levels coarser. Matching just the last
 * row would turn the formerly exposed skirt into a one-cell cliff. Rebuild
 * two coarser cells of that same hill from aligned values of the fine grid.
 * A corner contributes to both adjacent edges, including across a sibling. */
function shoulder(h: Float32Array, out: Float32Array, edge: number, gap: number, fineLevel: number) {
  // The widest port cell can span several entire contact tiles. Only
  // sample this tile’s own knots here; stitch() samples the exact edge.
  const stride = Math.min(quads, 1 << gap),
    span = Math.min(16, 2 * stride),
    sag = fall(spacing(fineLevel) * stride)
  const west = edge === 0 || edge === 4 || edge === 6,
    east = edge === 1 || edge === 5 || edge === 7
  const north = edge === 2 || edge === 4 || edge === 5,
    south = edge === 3 || edge === 6 || edge === 7
  const x0 = east ? quads - span + 1 : 0,
    x1 = west ? span : side
  const z0 = south ? quads - span + 1 : 0,
    z1 = north ? span : side
  for (let j = z0; j < z1; j++)
    for (let i = x0; i < x1; i++) {
      const dx = west ? i : east ? quads - i : 0,
        dz = north ? j : south ? quads - j : 0
      const t = (dx * dx + dz * dz) / (span * span)
      if (t >= 1) continue
      const x = Math.min(quads - stride, i & -stride),
        z = Math.min(quads - stride, j & -stride)
      const a = (i - x) / stride,
        b = (j - z) / stride,
        k = z * side + x
      const y =
        a + b <= 1
          ? h[k] * (1 - a - b) + h[k + stride] * a + h[k + side * stride] * b
          : h[k + (side + 1) * stride] * (a + b - 1) +
            h[k + stride] * (1 - b) +
            h[k + side * stride] * (1 - a)
      const q = j * side + i,
        amount = (1 - t) * (1 - t)
      out[q] += amount * (y - sag * (a * (1 - a) + b * (1 - b)) - out[q])
    }
}

/** Coarse neighbours fix the exact edge of the finer grid. At a corner
 * shared by three different levels use the coarsest of them. Coarser
 * neighbours already have their own borders stitched when sampled here. */
function stitch<T extends Block>(
  tile: T,
  at: ReturnType<typeof coverage<T>>['at'],
  limit: number,
  done: Map<T, Goal<T>>,
  old?: Goal<T>,
  source?: Surface,
): Goal<T> {
  const size = 2 ** tile.level,
    x = tile.x * size,
    z = tile.z * size
  const neighbour = (i: number, j: number) => {
    const n = at(i, j)
    // A survey grid must also follow a true neighbour at its own
    // spacing. The worker has the authoritative shared heights.
    return n && (n.level > tile.level || (tile.provisional && !n.provisional && n.level === tile.level))
      ? done.get(n) : undefined
  }
  const edges = [
    neighbour(x - fraction, z),
    neighbour(x + size, z),
    neighbour(x, z - fraction),
    neighbour(x, z + size),
    neighbour(x - fraction, z - fraction),
    neighbour(x + size, z - fraction),
    neighbour(x - fraction, z + size),
    neighbour(x + size, z + size),
  ]
  const neighbours = edges.map((n) => n?.heights)
  if (old && neighbours.every((h, i) => h === old.neighbours[i])) return old
  const raw = source?.heights ?? tile.heights!
  let heights = raw
  // The critically damped response to a succession of target heights
  // is a weighted average with non-negative weights. Include every
  // contributing source in the conservative culling bounds.
  let low = source?.low ?? tile.low ?? 0,
    high = source?.high ?? tile.high ?? 0
  if (!edges.some(Boolean)) return { tile, heights, neighbours, low, high }
  // Apply each level in order so two siblings agree even at a corner
  // touching differently sized neighbours.
  for (let level = tile.level + 2; level <= limit; level++)
    for (let e = 0; e < 8; e++) {
      if (edges[e]?.tile.level !== level) continue
      if (heights === tile.heights) heights = heights.slice()
      shoulder(tile.heights!, heights, e, level - tile.level, tile.level)
    }
  const rank = new Int8Array(4).fill(finest - 1)
  function match(n: Goal<T>, i: number, j: number) {
    const corner = (i === quads ? 1 : 0) + (j === quads ? 2 : 0)
    if ((i === 0 || i === quads) && (j === 0 || j === quads)) {
      if (rank[corner] >= n.tile.level) return
      rank[corner] = n.tile.level
    }
    const scale = 2 ** n.tile.level
    const u = (x * quads + i * size) / scale - n.tile.x * quads
    const v = (z * quads + j * size) / scale - n.tile.z * quads
    const y = Math.fround(sample(n.heights, u, v, fall(cell * scale)))
    const k = j * side + i
    if (heights[k] === y) return
    if (heights === raw) heights = heights.slice()
    heights[k] = y
  }
  for (let e = 0; e < 8; e++) {
    const n = edges[e]
    if (!n) continue
    low = Math.min(low, n.low)
    high = Math.max(high, n.high)
    if (e >= 4) match(n, (e & 1) * quads, ((e >> 1) & 1) * quads)
    else for (let k = 0; k < side; k++) match(n, e < 2 ? e * quads : k, e < 2 ? k : (e - 2) * quads)
  }
  if (old && heights !== old.heights && !differs(heights, old.heights)) heights = old.heights
  return { tile, heights, neighbours, low, high }
}

function velocity<T extends Block>(p: Patch<T>) {
  if (!p.start) return
  const { age, start, end, velocity: v } = p
  if (!age) return v
  const decay = Math.exp(-frequency * age),
    c = -frequency * frequency * age * decay,
    d = (1 - frequency * age) * decay
  const result = new Float32Array(count)
  if (v) for (let i = 0; i < count; i++) result[i] = c * (start[i] - end[i]) + d * v[i]
  else for (let i = 0; i < count; i++) result[i] = c * (start[i] - end[i])
  return result
}

/** Keep the source mesh for a retreat, or subdivide the exact triangles
 * already visible on approach. Only topology changes allocate new grids.
 * Worker heights remain immutable and authoritative for contact. */
export function transitions<T extends Block>(limit = top, animate?: (tile: T) => boolean) {
  let goals = new Map<T, Goal<T>>()
  let shown = new Map<T, Patch<T>>()
  let moving = new Set<Patch<T>>()
  let fold = false
  const changed = new Set<T>()
  const fit=fitPreview<T,Goal<T>>()
  let anchor:Focus<T>|undefined
  function choose(tiles: T[], focus?: Focus<T>, preparing = false, chart?: Lookup<T>) {
    if (!fold && focus===anchor && goals.size === tiles.length && tiles.every((t) => goals.has(t))) return
    fold = false
    anchor=focus
    const base = new Map<T, Goal<T>>()
    const target = chart ?? coverage(tiles, limit).at
    for (const t of tiles.slice().sort(coarseFirst))
      base.set(t, stitch(t, target, limit, base, goals.get(t)))
    const next=fit(base,focus)
    // No previous picture exists behind the opaque launch panel. Assemble
    // the same stitched goals but skip projecting, animating and uploading
    // the discarded survey. The first exposed frame then starts at rest.
    const old = preparing ? undefined : coverage(shown.keys(), limit).at
    const smaller = new Map<T, Patch<T>[]>()
    if (old) for (const p of shown.values()) {
      const t = p.tile,
        n = target(t.x * 2 ** t.level, t.z * 2 ** t.level)
      if (!n || n.level <= t.level) continue
      const set = smaller.get(n)
      if (set) set.push(p)
      else smaller.set(n, [p])
    }
    const visible = new Map<T, Patch<T>>()
    const active = new Set<Patch<T>>()
    // Evaluate velocity only when interrupting an active transition.
    const derivatives = new Map<Patch<T>, Float32Array | undefined>()
    function draw(t: T, goal: Goal<T>, from?: Patch<T>) {
      let p = shown.get(t)
      if (!p || p.goal !== goal) {
        const end = project(t, goal.tile, goal.heights)
        if (p && p.goal.tile === goal.tile && p.end === end) {
          // An adjacent side can change without touching this one. Keep
          // the original start time so it cannot postpone settling.
          p.goal = goal
          if (p.start) active.add(p)
          visible.set(t, p)
          return
        }
        const source = old && (p ?? from)
        const h = source ? project(t, source.tile, current(source)) : end
        let v: Float32Array | undefined
        if (source?.start) {
          if (!derivatives.has(source)) derivatives.set(source, velocity(source))
          const derivative = derivatives.get(source)
          if (derivative) v = project(t, source.tile, derivative, true)
        }
        p = { tile: t, goal, end, heights: h, age: 0, low: goal.low, high: goal.high }
        if (v || differs(h, end)) {
          // Move a private copy. An old tile can supply four new siblings.
          p.low = Math.min(source!.low, goal.low)
          p.high = Math.max(source!.high, goal.high)
          p.start = h
          p.heights = h.slice()
          p.velocity = v
        } else p.heights = end
        changed.add(t)
      }
      if (p.start) active.add(p)
      visible.set(t, p)
    }
    for (const [t, goal] of next) {
      const children = smaller.get(t)
      if (children?.some((p) => p.goal !== goal || p.start)) {
        for (const p of children) draw(p.tile, goal)
        if (children.some((p) => active.has(visible.get(p.tile)!))) continue
        for (const p of children) visible.delete(p.tile)
      }
      const from = old?.(t.x * 2 ** t.level, t.z * 2 ** t.level)
      draw(t, goal, from && from !== t && from.level >= t.level ? shown.get(from) : undefined)
    }
    shown = visible
    moving = active
    goals = base
    return { target, old }
  }
  /** A replacement scan may be centred kilometres ahead on the same chart.
   * Never throw away a finer triangle under the pilot or its immediate rim.
   * A normal retreat already folds those triangles before releasing them. */
  function fits(previous: Lattice<T>, x: number, z: number) {
    const here = coverage(shown.keys(), limit).at
    for (const t of previous.keys()) {
      const n = here(t.x * 2 ** t.level, t.z * 2 ** t.level)
      if (!n) return false
      if (n.level <= t.level) continue
      const pad = 256 + spacing(n.level), size = quads * spacing(t.level)
      if (x >= t.x * size - pad && x <= (t.x + 1) * size + pad &&
          z >= t.z * size - pad && z <= (t.z + 1) * size + pad) return false
    }
    return true
  }

  /** Adopt only the drawn heights. The successor owns separate meshes,
   * local exposure coordinates and plant charts, and keeps its own targets.
   * Subdivision projects the exact previously visible triangle. On the
   * distant retreat read only the old knots aligned with the coarser grid. */
  function inherit(previous: Lattice<T>) {
    const before = coverage(previous.keys(), limit).at
    const here = coverage(shown.keys(), limit).at
    const coarse = new Map<T, Surface>()
    for (const [t, old] of previous) {
      const n = here(t.x * 2 ** t.level, t.z * 2 ** t.level)
      if (!n || n.level <= t.level) continue
      let out = coarse.get(n)
      if (!out) {
        out = { heights: new Float32Array(count), low: old.low, high: old.high }
        coarse.set(n, out)
      }
      out.low = Math.min(out.low, old.low)
      out.high = Math.max(out.high, old.high)
      const stride = 1 << (n.level - t.level)
      const a = (t.x - n.x * stride) * quads, b = (t.z - n.z * stride) * quads
      const surface = current(old)
      for (let j = Math.ceil(b / stride); j * stride <= b + quads; j++)
        for (let i = Math.ceil(a / stride); i * stride <= a + quads; i++)
          out.heights[j * side + i] = surface[(j * stride - b) * side + i * stride - a]
    }
    const done = new Map<T, Goal<T>>()
    for (const [t, p] of [...shown].sort(([a], [b]) => coarseFirst(a,b))) {
      const n = before(t.x * 2 ** t.level, t.z * 2 ** t.level)
      if (!n) continue
      const old = previous.get(n)!
      const source = coarse.get(t) ?? {
        low: old.low, high: old.high, heights: project(t, n, current(old)),
      }
      // The old shoulders are already drawn. Only stitch the new edges.
      const start = stitch(t, here, t.level, done, undefined, source)
      done.set(t, start)
      const displaced = differs(start.heights, p.end)
      if (!p.start && !displaced) continue
      p.age = 0
      p.spring = undefined
      p.velocity = undefined
      p.sparse = undefined
      if (displaced) {
        p.low = Math.min(start.low, p.goal.low)
        p.high = Math.max(start.high, p.goal.high)
        p.start = start.heights
        p.heights = start.heights.slice()
        moving.add(p)
      } else {
        p.start = undefined
        p.heights = p.end
        p.low = p.goal.low
        p.high = p.goal.high
        moving.delete(p)
        if (p.goal.tile !== t) fold = true
      }
      changed.add(t)
    }
  }
  // A common clock keeps shared vertices identical through reversals. On
  // steep ridges the ordinary spring step after a long frame can move the
  // ground by many metres. Limit that step from the actual vertex motion in
  // the craft's footprint, without slowing detail changes on the horizon.
  function stride(dt: number, x: number, z: number) {
    let peak = 0
    // Include the previous frame's 128 m footprint on a 2,140 m/s pass.
    const radius = 224, metresPerFrame = 1.7
    for (const p of moving) {
      const { tile, heights, end, velocity: v } = p
      const step = spacing(tile.level)
      const left = x / step - tile.x * quads,
        north = z / step - tile.z * quads,
        pad = radius / step
      if (left < -pad || left > quads + pad || north < -pad || north > quads + pad) continue
      const i0 = Math.max(0, Math.floor(left - pad)),
        i1 = Math.min(quads, Math.ceil(left + pad)),
        j0 = Math.max(0, Math.floor(north - pad)),
        j1 = Math.min(quads, Math.ceil(north + pad))
      const t = p.age + dt,
        decay = Math.exp(-t * frequency),
        a = (1 + t * frequency) * decay,
        b = t * decay
      const start = p.start!
      for (let j = j0; j <= j1; j++)
        for (let i = i0; i <= i1; i++) {
          const k = j * side + i
          const y = end[k] + a * (start[k] - end[k]) + (v ? b * v[k] : 0)
          peak = Math.max(peak, Math.abs(y - (p.spring?.at(k) ?? heights[k])))
        }
    }
    return peak > metresPerFrame ? dt * Math.max(0.03, metresPerFrame / peak) : dt
  }
  let previousStep: number | undefined
  function advance(seconds: number, x?: number, z?: number, distanceStep = 0) {
    if (!(seconds > 0 || distanceStep > 0) || !moving.size) {
      previousStep = undefined
      return
    }
    // Exact critically damped step. A reversal carries velocity along with
    // position. The same linear filter on both sides preserves a shared edge.
    // A long worker turn otherwise moves an entire ridge in one frame.
    // Share each capped interval equally with the next frame. At most
    // 25 ms can be outstanding, independent of flight duration.
    const span = Math.min(seconds, 0.05)
    const elapsed = (span + (previousStep ?? Math.min(span, 1 / 60))) / 2
    previousStep = span
    // The retirement distance bounds live geometry at high speed. Apply
    // it after filtering so a sudden acceleration cannot extend the trail.
    const raw = Math.max(elapsed, Math.min(distanceStep, 0.05))
    let dt = raw
    if (x !== undefined && z !== undefined) {
      dt = stride(raw, x, z)
      // A spring may already be decelerating. The shorter step can still
      // exceed the estimate from the full interval. Correct that once.
      if (dt < raw) dt = stride(dt, x, z)
    }
    for (const p of moving) {
      const h = p.heights,
        start = p.start!,
        v = p.velocity,
        end = p.end
      if (!p.age) p.sparse = changes(start, end, v)
      p.age += dt
      if (p.age >= 0.8) {
        changed.add(p.tile)
        p.spring = undefined
        p.heights = end
        p.start = undefined
        p.low = p.goal.low
        p.high = p.goal.high
        p.velocity = undefined
        p.sparse = undefined
        moving.delete(p)
        if (p.goal.tile !== p.tile) fold = true
        continue
      }
      const t = p.age,
        decay = Math.exp(-t * frequency),
        a = (1 + t * frequency) * decay,
        b = t * decay
      if (p.sparse) {
        // The spring clock keeps running even when a small displacement
        // rounds back to exactly the last R32F value, including its sign.
        let dirty = false
        for (let k = 0; k < p.sparse.length; k++) {
          const i = p.sparse[k]
          const before = h[i]
          const y = end[i] + a * (start[i] - end[i])
          h[i] = v ? y + b * v[i] : y
          dirty ||= !Object.is(before, h[i])
        }
        if (dirty) changed.add(p.tile)
        continue
      }
      if (p.spring || animate?.(p.tile)) {
        p.spring ??= spring(start, end, v, h)
        p.spring.step(a, b)
        changed.add(p.tile)
        continue
      }
      // The clock can still move after the whole grid has stopped
      // changing in R32F. Skip the identical prefix, then resume the
      // four-wide loop at the first differing group.
      let first = 0
      for (; first < count; first++) {
        const y = end[first] + a * (start[first] - end[first])
        const next = Math.fround(v ? y + b * v[first] : y)
        if (!Object.is(h[first], next)) break
      }
      if (first === count) continue
      changed.add(p.tile)
      // The regular grid has 4n + 1 vertices. Work four at a time on
      // dense patches, keeping each sample's original arithmetic order.
      if (v) {
        for (let i = first & ~3; i < count - 1; i += 4) {
          h[i] = end[i] + a * (start[i] - end[i]) + b * v[i]
          h[i+1] = end[i+1] + a * (start[i+1] - end[i+1]) + b * v[i+1]
          h[i+2] = end[i+2] + a * (start[i+2] - end[i+2]) + b * v[i+2]
          h[i+3] = end[i+3] + a * (start[i+3] - end[i+3]) + b * v[i+3]
        }
        h[count-1] = end[count-1] + a * (start[count-1] - end[count-1]) + b * v[count-1]
      } else {
        for (let i = first & ~3; i < count - 1; i += 4) {
          h[i] = end[i] + a * (start[i] - end[i])
          h[i+1] = end[i+1] + a * (start[i+1] - end[i+1])
          h[i+2] = end[i+2] + a * (start[i+2] - end[i+2])
          h[i+3] = end[i+3] + a * (start[i+3] - end[i+3])
        }
        h[count-1] = end[count-1] + a * (start[count-1] - end[count-1])
      }
    }
  }
  return {
    choose,
    fits,
    inherit,
    advance,
    changed,
    get shown() {
      return shown
    },
    get folding() {
      return fold
    },
    get moving() {
      return moving.size
    },
    dispose() {
      shown.clear()
      goals.clear()
      moving.clear()
      previousStep = undefined
      changed.clear()
    },
  }
}

/** The inner 82% of a contact patch keeps the authoritative survey. The
 * outer ring meets the same currently displayed triangle as the terrain.
 * Mirror the shader at the four vertices used by the CPU camera. */
export const rimWidth = 0.09
export function patchHeight(
  raw: number,
  around: (x: number, z: number) => number | undefined,
  x: number,
  z: number,
  [west, north, east, south]: readonly number[],
  share = 1,
) {
  const distance = Math.min(
    (x - west) / (east - west),
    (east - x) / (east - west),
    (z - north) / (south - north),
    (south - z) / (south - north),
  )
  if (distance >= rimWidth && share === 1) return raw
  const t = Math.max(0, Math.min(1, distance / rimWidth))
  const base = around(x, z) ?? raw
  return base + (raw - base) * share * t * t * (3 - 2 * t)
}

/** Update just the visible vertices. The extra clipped ones lie on the
 * original triangles and each skirt vertex follows its top. */
export function writeHeights(tile: TileKey, position: Float32Array, heights: Float32Array) {
  const step = spacing(tile.level)
  for (let i = 0; i < count; i++) position[3 * i + 1] = heights[i]
  const drop = skirt * step
  for (let i = 0; i < quads; i++) {
    position[3 * (count + i) + 1] = heights[i] - drop
    position[3 * (count + quads + i) + 1] = heights[i * side + quads] - drop
    position[3 * (count + 2 * quads + i) + 1] = heights[count - 1 - i] - drop
    position[3 * (count + 3 * quads + i) + 1] = heights[(quads - i) * side] - drop
  }
  for (let k = 3 * corners; k < position.length; k += 3)
    position[k + 1] = sample(
      heights,
      position[k] / step - tile.x * quads,
      position[k + 2] / step - tile.z * quads,
      0,
    )
}
