import type { PortTheme } from '../berths/reserve'
import type { Road } from '../simulation/sites'
import { overlook as terrace } from '../headhouses/overlook'
import { skin, zinc } from '../headhouses/section'
import { Yard, type Pose } from '../port/fabrication'
import type { Works } from '../port/kit'
import { metal } from '../port/metalwork'
import { Y, type Coating, type V } from '../vessel/geometry'
import { cell } from '../land/tile'

const clamp = (v: number) => Math.max(0, Math.min(1, v))
const stairEnd = 25.14,
  roadEdge = 27,
  half = 2.63
const gravel = metal.grit(0x6a6c66),
  tread = metal.grit(0x85857a)
type Drawing = (g: Works) => void

// Within the cut shoulder every lattice height belongs to the road.
// Match Roadway::build's blend of adjoining sections before sampling
// the NE–SW contact triangles. The raw deck line alone can miss a
// curved or graded turnout by over 30 cm. Only a few vertices are needed.
function shoulder(roads: readonly Road[], x: number, z: number, c: number, s: number) {
  const cx = x + s * roadEdge,
    cz = z + c * roadEdge
  const nearby = roads.filter(
    ({ a, b }) =>
      Math.min(a[0], b[0]) <= cx + 120 &&
      Math.max(a[0], b[0]) >= cx - 120 &&
      Math.min(a[1], b[1]) <= cz + 120 &&
      Math.max(a[1], b[1]) >= cz - 120,
  )
  if (!nearby.length) return
  const memo = new Map<number, number>()
  function height(u: number, v: number) {
    const key = u * 1e6 + v
    const saved = memo.get(key)
    if (saved !== undefined) return saved
    let close = Infinity,
      total = 0,
      weight = 0
    const samples = nearby.map(({ a, b, deck }) => {
      const i = b[0] - a[0],
        j = b[1] - a[1]
      const t = clamp(((u - a[0]) * i + (v - a[1]) * j) / Math.max(i * i + j * j, 1e-9))
      const distance = Math.hypot(u - a[0] - i * t, v - a[1] - j * t)
      close = Math.min(close, distance)
      return [distance, deck[0] + (deck[1] - deck[0]) * t]
    })
    for (const [distance, h] of samples) {
      const t = clamp((distance - close) / (2 + Math.max(0, close - 6)))
      const w = 1 - t * t * (3 - 2 * t)
      total += w * h
      weight += w
    }
    const result = Math.fround(total / weight)
    memo.set(key, result)
    return result
  }
  return (u: number, v: number) => {
    const a = x + u * c + v * s,
      b = z - u * s + v * c
    let i = Math.floor(a / cell) * cell,
      j = Math.floor(b / cell) * cell
    let dx = (a - i) / cell,
      dz = (b - j) / cell,
      step = cell
    if (dx + dz > 1) {
      i += cell
      j += cell
      dx = 1 - dx
      dz = 1 - dz
      step = -cell
    }
    return (1 - dx - dz) * height(i, j) + dx * height(i + step, j) + dz * height(i, j + step)
  }
}
type Surface = (x: number, z: number) => number

// Carry road crossfall up the last flight. At the top the stair and
// handrails still seat on the horizontal veranda. At the foot the tread
// meets the fitted strip along the entire width. Normals follow the shear.
function camber(g: Works, grade: number) {
  const { pos, norm } = g.g
  for (let k = 0; k < pos.length; k += 3) {
    const phase = (pos[k + 2] - 22) / (stairEnd - 22)
    const dx = grade * clamp(phase)
    const dz = phase <= 0 || phase >= 1 ? 0 : (grade * pos[k]) / (stairEnd - 22)
    pos[k + 1] += pos[k] * dx
    const nx = norm[k] - norm[k + 1] * dx,
      ny = norm[k + 1],
      nz = norm[k + 2] - norm[k + 1] * dz
    const scale = 1 / Math.hypot(nx, ny, nz)
    norm[k] = nx * scale
    norm[k + 1] = ny * scale
    norm[k + 2] = nz * scale
  }
}
function sill(g: Works, theme: PortTheme, datum: number, grade: number, y: number, ground: Surface) {
  const { dark, accent } = skin[theme]
  const at = (u: number, t: number): V => {
    const x = u * (half + t * 1.12),
      z = stairEnd + (roadEdge - stairEnd) * t
    const h = datum + x * grade
    const toe = ground(x, z) + 0.026
    return [x, Math.max(toe, h + t * (toe - h)) - y, z]
  }
  const band: [number, Coating][] = [
    [-1, dark],
    [-0.925, accent],
    [-0.884, gravel],
    [-0.742, zinc],
    [-0.716, tread],
    ...Array.from({ length: 11 }, (_, i): [number, Coating] => [(i - 5) * 0.119, tread]),
    [0.716, zinc],
    [0.742, gravel],
    [0.884, accent],
    [0.925, dark],
    [1, dark],
  ]
  const t = g.g
  const edge = (a: V, b: V, n: V) =>
    t.face([a, b, [b[0], b[1] - 0.97, b[2]], [a[0], a[1] - 0.97, a[2]]], dark, n)
  let row = band.map(([u]) => at(u, 0))
  for (const step of [0.18, 0.36, 0.54, 0.72, 0.87, 0.97, 1]) {
    const next = band.map(([u]) => at(u, step))
    for (let k = 1; k < row.length; k++) {
      const surf = step === 1 ? zinc : band[k - 1][1]
      t.face([row[k - 1], next[k - 1], next[k]], surf, Y)
      t.face([row[k - 1], next[k], row[k]], surf, Y)
      if (step === 1) edge(next[k - 1], next[k], [0, 0, 1])
    }
    edge(row[0], next[0], [-1, 0, 0])
    edge(row.at(-1)!, next.at(-1)!, [1, 0, 0])
    row = next
  }
}

export function overlook(
  yard: Yard,
  x: number,
  y: number,
  z: number,
  turn: number,
  theme: PortTheme,
  depth: number,
  road: number,
  grade: number,
  roads: readonly Road[] = [],
) {
  const angle = turn * Math.PI * 0.5
  const ground = shoulder(roads, x, z, Math.cos(angle), Math.sin(angle))
  const original = () => terrace(yard, x, y, z, turn, theme, depth, road, grade)
  if (!ground) return original()
  const fall = (ground(half, stairEnd) - ground(-half, stairEnd)) / (2 * half)
  const tilt = Math.max(-0.072, Math.min(0.072, fall))
  let datum = -Infinity
  for (let j = -8; j <= 8; j++) {
    const u = (half * j) / 8
    datum = Math.max(datum, ground(u, stairEnd) - tilt * u + 0.077)
  }
  if (!Number.isFinite(datum) || datum >= y - 0.75 || datum < y - 2.5) return original()
  // Only these two orders are bespoke. Keep every other headhouse asset
  // shared. Combining the warp strip and flight in one drawing also ensures
  // they stream and change detail together at the edge of the road.
  const name = 'Lookout • ' + theme + ' • '
  const id = name + 'sill ' + x + '/' + z
  const flight = (draw: Drawing) => (g: Works) => {
    draw(g)
    camber(g, tilt)
    sill(g, theme, datum, tilt, y, ground)
  }
  class Fitted extends Yard {
    override order(key: string, draw: Drawing, ...poses: Pose[]) {
      if (key === name + 'threshold 0') return
      if (key.startsWith(name + 'stair ')) yard.order(id, flight(draw), ...poses)
      else yard.order(key, draw, ...poses)
    }
    override detail(key: string, draw: Drawing, radius = 150) {
      if (key.startsWith(name + 'stair ')) yard.detail(id, flight(draw), radius)
      else yard.detail(key, draw, radius)
    }
  }
  const result = terrace(new Fitted(yard.lights), x, y, z, turn, theme, depth, datum, 0)
  return { ...result, edge: result.point(0, ground(0, roadEdge) + 0.026 - y, roadEdge) }
}
