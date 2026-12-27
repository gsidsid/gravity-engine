// Chart convention: east, height in the supplied datum, south. Chainage
// increases from the first point to the last. Positive cross-track is
// ninety degrees clockwise looking down on the map.
export type Point = readonly [x: number, z: number]
export type Ground = (x: number, z: number) => number
export type Available = (x: number, z: number, radius: number) => boolean
export type IntercityLine = {
  seed: number
  points: readonly Point[]
  stops?: readonly number[]
  /** Minimum finished ground level for each served station, in route order. */
  floors?: readonly number[]
}
export type Station = {
  x: number
  y: number
  z: number
  turn: number
  seed: number
  distance: number
  line: number
  stop: number
}
export type Sample = {
  x: number
  y: number
  z: number
  c: number
  s: number
  grade: number
}
type SurveyPoint = Sample & { d: number }
export const gauge = 3.79
export const deckHalf = 6.425
export const railHeight = 11.434
export const endRun = 70.86
const platform = 85
const step = 6
const magnitude = Math.hypot
const clamp = (x: number, from: number, to: number) => Math.min(to, Math.max(from, x))

function vector(a: Point, b: Point) {
  const x = b[0] - a[0],
    z = b[1] - a[1],
    length = magnitude(x, z)
  if (length < 1e-3) throw new RangeError('Repeated intercity waypoint')
  return [x / length, z / length]
}

// Stations are exact tangential, level segments. Interpolate the gaps
// with cubic Hermite arcs through the surveyed points, retaining one
// tangent on both sides of every joint.
function trace({ points, stops, seed }: IntercityLine) {
  const n = points.length
  if (n < 2) throw new RangeError('A line needs at least two points')
  const served = new Set([0, ...(stops ?? []), n - 1])
  const nodes: SurveyPoint[] = []
  const indexes: number[] = []
  const put = (x: number, z: number, c: number, s: number) => {
    const prev = nodes.at(-1)
    const d = prev ? prev.d + magnitude(x - prev.x, z - prev.z) : 0
    if (prev && d - prev.d < 1e-5) return
    const l = magnitude(c, s)
    nodes.push({ x, y: 0, z, c: c / l, s: s / l, grade: 0, d })
  }
  const tangents = points.map((p, i) => {
    const [u, v] = vector(points[Math.max(0, i - 1)], i === 0 ? points[1] : p)
    const [a, b] = i === n - 1 ? [u, v] : vector(p, points[i + 1])
    const l = magnitude(u + a, v + b)
    if (l < 0.2) throw new RangeError('Intercity route ' + seed + ' reverses at point ' + i)
    return [(u + a) / l, (v + b) / l]
  })
  for (const [i, [x, z]] of points.entries()) {
    const [c, s] = tangents[i]
    const berth = served.has(i)
    const before = !berth ? 0 : i ? platform : endRun
    const after = !berth ? 0 : i < n - 1 ? platform : endRun
    const a = x - c * before,
      b = z - s * before
    const p = nodes.at(-1)
    if (p) {
      const dx = a - p.x,
        dz = b - p.z,
        len = magnitude(dx, dz)
      if (len < 0.1 || dx * c + dz * s <= 0 || dx * p.c + dz * p.s <= 0)
        throw new RangeError('Intercity line ' + seed + ' needs more approach room at point ' + i)
      const steps = Math.ceil(len / step)
      for (let j = 1; j < steps; j++) {
        const u = j / steps,
          v = 1 - u
        const k = u * u * (3 - 2 * u),
          t = u * v * v * len,
          r = -u * u * v * len
        const dk = (6 * u * v) / len,
          dt = v * (1 - 3 * u),
          dr = u * (3 * u - 2)
        put(
          p.x + k * dx + t * p.c + r * c,
          p.z + k * dz + t * p.s + r * s,
          dk * dx + dt * p.c + dr * c,
          dk * dz + dt * p.s + dr * s,
        )
      }
    }
    if (berth) {
      const steps = Math.ceil(before / step)
      for (let j = 0; j < steps; j++) {
        const t = (j / steps - 1) * before
        put(x + t * c, z + t * s, c, s)
      }
    }
    put(x, z, c, s)
    if (berth) {
      indexes.push(nodes.length - 1)
      const steps = Math.ceil(after / step)
      for (let j = 1; j <= steps; j++) {
        const t = (after * j) / steps
        put(x + t * c, z + t * s, c, s)
      }
    }
  }
  return { nodes, indexes }
}

/** Elevate only where the terrain forces us to. A pair of grade-limited
 * sweeps gives the lowest possible profile over the ground samples.
 * Measure distance on a second axis that is stopped across platforms
 * and eased into each approach. Then filter out vertical kinks on this
 * axis, restoring the freeboard lost by smoothing a ridge. */
function grade(nodes: SurveyPoint[], indexes: number[], ground: Ground, floors?: readonly number[]) {
  const last = nodes.length - 1
  const chain = new Float64Array(nodes.length)
  const height = new Float64Array(nodes.length)
  let next = 0
  for (let i = 0; i <= last; i++) {
    const p = nodes[i],
      prev = nodes[i - 1]
    const d = prev ? (p.d + prev.d) * 0.5 : 0
    while (next + 1 < indexes.length && d > 0.5 * (nodes[indexes[next]].d + nodes[indexes[next + 1]].d))
      next++
    const approach = clamp((Math.abs(d - nodes[indexes[next]].d) - platform) / 104, 0, 1)
    const rate = approach * approach * (3 - 2 * approach)
    if (prev) chain[i] = chain[i - 1] + rate * (p.d - prev.d)
    let y = -Infinity
    for (const w of [-deckHalf, 0, deckHalf]) y = Math.max(y, ground(p.x - w * p.s, p.z + w * p.c))
    if (!Number.isFinite(y)) throw new RangeError('No intercity terrain under ' + p.x + ', ' + p.z)
    height[i] = y + railHeight
  }
  if (floors) {
    if (floors.length !== indexes.length || !floors.every(Number.isFinite))
      throw new RangeError('Invalid station levels')
    indexes.forEach((k, i) => (height[k] = Math.max(height[k], floors[i] + railHeight)))
  }
  const slope = 0.042
  for (let i = 1; i <= last; i++)
    height[i] = Math.max(height[i], height[i - 1] - slope * (chain[i] - chain[i - 1]))
  for (let i = last - 1; i >= 0; i--)
    height[i] = Math.max(height[i], height[i + 1] - slope * (chain[i + 1] - chain[i]))
  const at = (d: number) => {
    if (d <= 0) return height[0]
    if (d >= chain[last]) return height[last]
    let a = 0,
      b = last
    while (b - a > 1) {
      const i = (a + b) >> 1
      if (chain[i] <= d) a = i
      else b = i
    }
    return height[a] + ((height[b] - height[a]) * (d - chain[a])) / (chain[b] - chain[a])
  }
  let lift = 0
  for (let i = 0; i <= last; i++) {
    let total = 0
    const width = 21
    for (let k = 1 - width; k < width; k++) total += (width - Math.abs(k)) * at(chain[i] + k * 6)
    nodes[i].y = total / (width * width)
    lift = Math.max(lift, height[i] - nodes[i].y)
  }
  for (let i = 0; i <= last; i++) nodes[i].y += lift
  for (let i = 1; i < last; i++) {
    const [a, b, c] = [nodes[i - 1], nodes[i], nodes[i + 1]]
    const u = (b.y - a.y) / (b.d - a.d),
      v = (c.y - b.y) / (c.d - b.d)
    // A monotone tangent prevents overshoot into a flat station.
    b.grade = u * v <= 0 ? 0 : (2 * u * v) / (u + v)
  }
}

export function guideway(line: IntercityLine, ground: Ground, route = 0) {
  const { nodes, indexes } = trace(line)
  grade(nodes, indexes, ground, line.floors)
  const length = nodes.at(-1)!.d
  const stations = indexes.map((i, stop): Station => {
    const { x, y, z, c, s, d } = nodes[i]
    return {
      x,
      y,
      z,
      turn: Math.atan2(s, c),
      distance: d,
      line: route,
      stop,
      seed: (line.seed + Math.imul(stop, 1789)) >>> 0,
    }
  })
  const at = (distance: number): Sample => {
    const d = clamp(distance, 0, length)
    let a = 0,
      b = nodes.length - 1
    while (b - a > 1) {
      const i = (a + b) >> 1
      if (nodes[i].d <= d) a = i
      else b = i
    }
    const p = nodes[a],
      q = nodes[b]
    const l = q.d - p.d,
      u = (d - p.d) / l,
      v = 1 - u
    const k = u * u * (3 - 2 * u),
      t = u * v * v * l,
      r = -u * u * v * l
    const dk = (6 * u * v) / l,
      dt = v * (1 - 3 * u),
      dr = u * (3 * u - 2)
    const c = dk * (q.x - p.x) + dt * p.c + dr * q.c,
      s = dk * (q.z - p.z) + dt * p.s + dr * q.s
    const scale = 1 / Math.sqrt(c * c + s * s)
    return {
      x: p.x + k * (q.x - p.x) + t * p.c + r * q.c,
      y: p.y + k * (q.y - p.y) + t * p.grade + r * q.grade,
      z: p.z + k * (q.z - p.z) + t * p.s + r * q.s,
      c: c * scale,
      s: s * scale,
      grade: dk * (q.y - p.y) + dt * p.grade + dr * q.grade,
    }
  }
  return { nodes, stations, at, length, seed: line.seed }
}
export type Guide = ReturnType<typeof guideway>

// The urban placement solver asks this many times for parcels well
// away from the railway. Only near a guideway do we test individual
// chords. Each chord is at most a few metres long.
function footprint(guides: Guide[]) {
  const grid = new Map<number, number[]>()
  const bin = (x: number) => Math.floor(x / 112)
  for (const { nodes } of guides)
    for (let i = 1; i < nodes.length; i++) {
      const p = nodes[i - 1],
        q = nodes[i]
      const dx = q.x - p.x,
        dz = q.z - p.z,
        scale = 1 / (dx * dx + dz * dz)
      for (let j = bin(Math.min(p.x, q.x) - 96); j <= bin(Math.max(p.x, q.x) + 96); j++)
        for (let k = bin(Math.min(p.z, q.z) - 96); k <= bin(Math.max(p.z, q.z) + 96); k++) {
          const key = j + 65536 * k
          let cell = grid.get(key)
          if (!cell) grid.set(key, (cell = []))
          cell.push(p.x, p.z, dx, dz, scale)
        }
    }
  return (x: number, z: number) => {
    const cell = grid.get(bin(x) + 65536 * bin(z))
    if (!cell) return Infinity
    let best = Infinity
    for (let i = 0; i < cell.length; i += 5) {
      const u = x - cell[i],
        v = z - cell[i + 1],
        dx = cell[i + 2],
        dz = cell[i + 3]
      const s = clamp((u * dx + v * dz) * cell[i + 4], 0, 1)
      const a = u - dx * s,
        b = v - dz * s
      best = Math.min(best, a * a + b * b)
    }
    return Math.sqrt(best) - deckHalf
  }
}

export function intercityPlan(
  lines: readonly IntercityLine[],
  ground: Ground,
  clear: Available = () => true,
) {
  return surveyed(
    lines.map((line, i) => guideway(line, ground, i)),
    ground,
    clear,
  )
}

export function surveyed(guides: Guide[], ground: Ground, clear: Available) {
  const stations = guides.flatMap((g) => g.stations)
  const clearance = footprint(guides)
  return { guides, stations, clearance, ground, clear }
}
export type IntercityPlan = ReturnType<typeof intercityPlan>
