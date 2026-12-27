import { homes } from '../simulation/stations.ts'
import type { Place } from '../simulation/worlds.ts'
import type { reading } from './reading.ts'

// Where frozen ground holds water, and where frost has pressed bare silt up,
// for what grows there. `arctic.ts` draws the same shapes from the same numbers.

const lot = [0, 0]
function lots(i: number, j: number) {
  let h = Math.imul(Math.imul(i, 1597334673) ^ Math.imul(j, 3812015801), 1597334673)
  h ^= h >>> 15
  h = Math.imul(h, 2246822519)
  h ^= h >>> 13
  lot[0] = (h & 65535) / 65535 - 0.5
  lot[1] = (h >>> 16) / 65535 - 0.5
  return lot
}
const wave = [0, 0]
/** The same as `swell` of `ground.ts`, to the last lattice corner. */
function swell(x: number, z: number) {
  x *= 0.663
  z *= 0.663
  const i = Math.floor(x),
    j = Math.floor(z),
    f = x - i,
    g = z - j
  const u = f * f * f * (f * (f * 6 - 15) + 10),
    v = g * g * g * (g * (g * 6 - 15) + 10)
  wave[0] = wave[1] = 0
  for (let k = 0; k < 4; k++) {
    const right = k & 1,
      up = k >> 1,
      share = 2.56 * (right ? u : 1 - u) * (up ? v : 1 - v)
    const [a, b] = lots(i + right, j + up)
    wave[0] += share * (a * (f - right) + b * (g - up))
    wave[1] += share * (a * (g - up) - b * (f - right))
  }
  return wave
}
const smooth = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

/** Distance to the nearest ice wedge in metres, and the number of the field. */
export function wedges(x: number, z: number): [off: number, id: number] {
  return nearestIce(x, z, -Infinity)
}

/** For a planting test, one face inside the caller's limit is proof that
 * ice relief cannot reach the shore. Other consumers require every face. */
function nearestIce(x: number, z: number, limit: number): [off: number, id: number] {
  const [ax, az] = swell(x / 23 + 7.1, z / 23 + 7.1)
  const [bx, bz] = swell(x / 4.7 + 2.9, z / 4.7 + 2.9)
  const qx = (x + 2.6 * ax + 1.1 * bx) / 17,
    qz = (z + 2.6 * az + 1.1 * bz) / 17
  const i = Math.floor(qx),
    j = Math.floor(qz)
  let best = 9, second = Infinity
  let nx = 0, nz = 0, hx = i, hz = j, sx = 0, sz = 0
  for (let b = j - 1; b <= j + 1; b++)
    for (let a = i - 1; a <= i + 1; a++) {
      const [u, v] = lots(a, b)
      const rx = a + 0.5 + 0.84 * u - qx, rz = b + 0.5 + 0.84 * v - qz
      const d = rx * rx + rz * rz
      if (d < best) {
        second = best
        sx = nx
        sz = nz
        best = d
        nx = rx
        nz = rz
        hx = a
        hz = b
      } else if (d < second) {
        second = d
        sx = rx
        sz = rz
      }
    }
  // The runner-up in the 3x3 search necessarily lies in the final 5x5.
  // Its bisector often rules out an entire pond before the larger search.
  const ax2 = sx - nx, az2 = sz - nz
  let edge = (0.5 * ((nx + sx) * ax2 + (nz + sz) * az2)) / Math.hypot(ax2, az2)
  if (edge * 17 <= limit) return [edge * 17, 0]
  for (let b = hz - 2; b <= hz + 2; b++)
    for (let a = hx - 2; a <= hx + 2; a++) {
      if (a === hx && b === hz) continue
      const [u, v] = lots(a, b)
      const rx = a + 0.5 + 0.84 * u - qx, rz = b + 0.5 + 0.84 * v - qz
      const dx = rx - nx, dz = rz - nz
      const numerator = 0.5 * ((nx + rx) * dx + (nz + rz) * dz)
      // Different cells are separated by at least .16. Avoid hypot on
      // the distant ones, retaining exact evaluation for any close call.
      if (numerator > 0 && numerator * numerator > edge * edge * (dx * dx + dz * dz) + 1e-12) continue
      edge = Math.min(edge, numerator / Math.hypot(dx, dz))
    }
  return [edge * 17, lots(hx + 91, hz + 91)[0] + 0.5]
}

// Each gradient component is at most .5. Along each axis the weighted
// corner distance f + u - 2fu is at most .5 (f and u share a midpoint).
const peak = 2.56 * .5 * (.5 + .5)
const hollows = (x: number, z: number) =>
  0.5 * swell(x / 170 + 3.3, z / 170 + 3.3)[0] + 0.3 * swell(x / 43 + 9.1, z / 43 + 9.1)[0]
/** Metres inside the shore of a pond or lake, less than 0 on land. */
export function shore(
  x: number,
  z: number,
  moist: number,
  grade: number,
  gathers = hollows(x, z),
  edge = Infinity,
) {
  return waterline(x, z, moist, grade, gathers, edge, -Infinity)
}

function waterline(x: number, z: number, moist: number, grade: number, gathers: number, edge: number, floor: number) {
  const low = moist + gathers - 0.4 * smooth(0.002, 0.012, grade)
  if (low < 0.5) return -9
  const lake = 45 * (low - 0.83) + 2.4 * swell(x / 7.3 + 1.7, z / 7.3 + 1.7)[0]
  // A full pond still loses 1.7 m of its width. Even the strongest
  // distortion cannot overcome that beyond this bound. Allow 1 mm.
  const limit = Math.max(floor, lake) + 1.7 - 1.8 * peak - .001
  if (edge <= limit) return lake
  const [off, id] = nearestIce(x, z, limit)
  if (off <= limit) return lake
  const full = smooth(0, 0.3, low - 0.68 + 0.4 * (id - 0.5))
  return Math.max(
    lake,
    Math.min(off, edge) - (10 - 8.3 * full) - 1.8 * swell(x / 3.1 + 5.7, z / 3.1 + 5.7)[0],
  )
}

/** Above 0 inside a bare patch of silt. */
export function boils(x: number, z: number) {
  return silt(x, z, -Infinity)
}

function silt(x: number, z: number, floor: number) {
  const qx = x / 2.9,
    qz = z / 2.9,
    i = Math.floor(qx),
    j = Math.floor(qz)
  const [u0, v0] = lots(i, j)
  let inside = 0.15 + 0.46 * lots(i + 31, j + 17)[0] -
    Math.hypot(i + 0.5 + 0.7 * u0 - qx, j + 0.5 + 0.7 * v0 - qz)
  for (let b = j - 1; b <= j + 1; b++)
    for (let a = i - 1; a <= i + 1; a++) {
      if (a === i && b === j) continue
      const [u, v] = lots(a, b)
      const dx = a + 0.5 + 0.7 * u - qx, dz = b + 0.5 + 0.7 * v - qz
      if (Math.max(Math.abs(dx), Math.abs(dz)) > .15 + .46 * .5 + .001 - inside) continue
      const radius = 0.15 + 0.46 * lots(a + 31, b + 17)[0]
      if (radius <= inside || dx * dx + dz * dz > (radius - inside) ** 2 + 1e-12) continue
      inside = Math.max(inside, radius - Math.hypot(dx, dz))
    }
  const rim = inside + 0.3 * swell(x / 1.1, z / 1.1)[0]
  if (rim <= floor) return rim
  const zone = swell(x / 61 + 8, z / 61 + 8)[0] + 0.4 * swell(x / 17, z / 17)[0]
  return rim - 0.6 * (1 - smooth(-0.02, 0.16, zone))
}

type Seat = ReturnType<typeof homes>[number]
const seenFrom = (x: number, z: number, [a, b, c, s]: Seat) =>
  [(x - a) * c + (z - b) * s, (z - b) * c - (x - a) * s] as const
/** A place in the metres of the closest station, how far the land of the next one
 * is, and how low the ground lies. `homeAt` and `lowland` of the shader. */
export function homeward(stations: readonly Seat[], x: number, z: number) {
  if (stations.length === 1) {
    const at = seenFrom(x, z, stations[0])
    return { at, edge: Infinity, gathers: hollows(...at) }
  }
  const away = stations.map(([a, b]) => Math.hypot(x - a, z - b))
  let a = 0,
    b = -1
  for (let k = 1; k < away.length; k++)
    if (away[k] < away[a]) {
      b = a
      a = k
    } else if (b < 0 || away[k] < away[b]) b = k
  let own = a,
    edge = Infinity
  if (b >= 0) {
    const first = Math.min(a, b),
      last = Math.max(a, b),
      sum = away[a] + away[b]
    let gap = (away[last] - away[first]) / 2
    if (Math.abs(gap) < 20) gap += 16 * swell(sum / 67, 0.37)[0] + 5 * swell(sum / 13, 0.71)[0]
    own = gap > 0 ? first : last
    edge = Math.abs(gap)
  }
  let all = 0,
    gathers = 0
  stations.forEach((seat, k) => {
    const t = 1 - (away[k] - away[a]) / 1200
    if (t <= 0) return
    const share = t * t * (3 - 2 * t)
    all += share
    gathers += share * hollows(...seenFrom(x, z, seat))
  })
  return { at: seenFrom(x, z, stations[own]), edge, gathers: gathers / all }
}

/** How far the land leans over 16 metres: 0 where it is level. */
const steep = (height: (x: number, z: number) => number, x: number, z: number) =>
  1 -
  1 /
    Math.hypot(
      1,
      (height(x + 8, z) - height(x - 8, z)) / 16,
      (height(x, z + 8) - height(x, z - 8)) / 16,
    )

type Position = { place?: Place; at?: readonly [number, number] }
type Ground = Pick<ReturnType<typeof reading>, 'yearly' | 'moist' | 'kelvin'>
type Height = (x: number, z: number) => number

/** Share of a place that frost, water or bare silt takes from plants. */
export function frost(data: Position): (ground: Ground, height: Height, x: number, z: number) => number {
  return exposure(data)
}

/** Planting only needs the result of comparing this fraction with one
 * particular roll. Keep the full-valued function for the other callers. */
export function frostTest(data: Position) {
  const evaluate = exposure(data)
  return (ground: Ground, height: Height, x: number, z: number, roll: number) =>
    roll < evaluate(ground, height, x, z, roll)
}

function exposure(data: Position) {
  const stations = homes(data.place, data.at ?? [0, 0])
  let col = NaN, row = NaN, local = stations
  return (ground: Ground, height: Height, x: number, z: number, roll = -1) => {
    // A survey without a yearly mean reads as 200 K.
    const year = ground.yearly()
    if (year <= 200) return 0
    const cold = 1 - smooth(270, 277, year)
    if (cold <= 0.01) return 0
    // Nothing with roots lives where no summer day comes near to melting.
    const dead = 1 - smooth(263, 270, ground.kelvin())
    if (dead >= 1 || (roll >= 0 && dead > roll)) return dead
    // Neighbouring plants usually occupy the same block. A station's
    // distance advantage can change by at most one block diagonal from
    // its centre to a corner. Beyond 1200 m its blend weight is zero and
    // its boundary is farther than any ice field can extend.
    const side = 160
    const i = Math.floor(x / side), j = Math.floor(z / side)
    if (i !== col || j !== row) {
      col = i
      row = j
      const u = (i + .5) * side, v = (j + .5) * side
      const away = stations.map(([a, b]) => Math.hypot(u - a, v - b))
      const within = Math.min(...away) + 1200 + side * Math.SQRT2 + .001
      local = stations.filter((_, k) => away[k] <= within)
    }
    const { at, edge, gathers } = homeward(local, x, z)
    const drop = 12 * smooth(268, 271.5, year)
    const moist = ground.moist()
    const siltCover = roll < 0 ? undefined : cold <= roll ? 0 : smooth(-0.03, 0.05, silt(...at, -0.03)) * cold
    // Tilting the land can only decrease both water terms. If even
    // flat ground is dry and uncovered, avoid four fine height samples.
    if (siltCover !== undefined && siltCover <= roll &&
      waterline(...at, moist, 0, gathers, edge, drop - .301) - drop <= -.3) return dead
    const grade = steep(height, x, z)
    const water = waterline(...at, moist, grade, gathers, edge, drop - 2.501) - drop
    const wet = Math.max(dead, smooth(-.3, .1, water))
    if (water >= -1 || grade >= .1 || wet >= cold) return wet
    const cover = siltCover ?? smooth(-.03, .05, silt(...at, -.03)) * cold
    const bare = cover * (1 - smooth(.02, .1, grade)) * (1 - smooth(-2.5, -1, water))
    return Math.max(wet, bare)
  }
}

/** Metres that the hummocks of the shader lie below the drawn land at a place. */
export function mounds(data: { place?: Place; at?: readonly [number, number] }) {
  const stations = homes(data.place, data.at ?? [0, 0])
  return (
    ground: Pick<ReturnType<typeof reading>, 'yearly' | 'moist' | 'kelvin'>,
    height: (x: number, z: number) => number,
    x: number,
    z: number,
  ) => {
    const year = ground.yearly(),
      moist = ground.moist()
    if (year <= 200 || year >= 277) return 0
    const { at, gathers } = homeward(stations, x, z)
    const grade = steep(height, x, z)
    const low = year < 272 ? moist + gathers - 0.4 * smooth(0.002, 0.012, grade) : 0
    const many =
      (1 - smooth(270, 277, year)) *
      smooth(263, 270, ground.kelvin()) *
      smooth(0.25, 0.45, moist) *
      (1 - smooth(0.55, 0.72, low)) *
      (1 - smooth(0.03, 0.12, grade))
    if (many <= 0) return 0
    const s =
      swell(at[0] / 3.7 + 6.3, at[1] / 3.7 + 6.3)[0] +
      0.45 * swell(at[0] / 1.45 + 2.1, at[1] / 1.45 + 2.1)[0]
    return many * 0.3 * (1 - smooth(-0.28, 0.22, s))
  }
}
