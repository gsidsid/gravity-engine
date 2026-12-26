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
  const [ax, az] = swell(x / 23 + 7.1, z / 23 + 7.1)
  const [bx, bz] = swell(x / 4.7 + 2.9, z / 4.7 + 2.9)
  const qx = (x + 2.6 * ax + 1.1 * bx) / 17,
    qz = (z + 2.6 * az + 1.1 * bz) / 17
  const i = Math.floor(qx),
    j = Math.floor(qz)
  const middle = (a: number, b: number) => {
    const [u, v] = lots(a, b)
    return [a + 0.5 + 0.84 * u - qx, b + 0.5 + 0.84 * v - qz]
  }
  let best = 9,
    near = [0, 0],
    home = [i, j]
  for (let b = j - 1; b <= j + 1; b++)
    for (let a = i - 1; a <= i + 1; a++) {
      const r = middle(a, b),
        d = r[0] * r[0] + r[1] * r[1]
      if (d < best) {
        best = d
        near = r
        home = [a, b]
      }
    }
  let edge = 9
  for (let b = home[1] - 2; b <= home[1] + 2; b++)
    for (let a = home[0] - 2; a <= home[0] + 2; a++) {
      const r = middle(a, b),
        dx = r[0] - near[0],
        dz = r[1] - near[1],
        length = Math.hypot(dx, dz)
      if (length < 0.004) continue
      edge = Math.min(edge, (0.5 * ((near[0] + r[0]) * dx + (near[1] + r[1]) * dz)) / length)
    }
  return [edge * 17, lots(home[0] + 91, home[1] + 91)[0] + 0.5]
}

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
  const low = moist + gathers - 0.4 * smooth(0.002, 0.012, grade)
  if (low < 0.5) return -9
  const lake = 45 * (low - 0.83) + 2.4 * swell(x / 7.3 + 1.7, z / 7.3 + 1.7)[0]
  const [off, id] = wedges(x, z)
  const full = smooth(0, 0.3, low - 0.68 + 0.4 * (id - 0.5))
  return Math.max(
    lake,
    Math.min(off, edge) - (10 - 8.3 * full) - 1.8 * swell(x / 3.1 + 5.7, z / 3.1 + 5.7)[0],
  )
}

/** Above 0 inside a bare patch of silt. */
export function boils(x: number, z: number) {
  const qx = x / 2.9,
    qz = z / 2.9,
    i = Math.floor(qx),
    j = Math.floor(qz)
  let inside = -9
  for (let b = j - 1; b <= j + 1; b++)
    for (let a = i - 1; a <= i + 1; a++) {
      const [u, v] = lots(a, b)
      const away = Math.hypot(a + 0.5 + 0.7 * u - qx, b + 0.5 + 0.7 * v - qz)
      inside = Math.max(inside, 0.15 + 0.46 * lots(a + 31, b + 17)[0] - away)
    }
  const zone = swell(x / 61 + 8, z / 61 + 8)[0] + 0.4 * swell(x / 17, z / 17)[0]
  return inside + 0.3 * swell(x / 1.1, z / 1.1)[0] - 0.6 * (1 - smooth(-0.02, 0.16, zone))
}

type Seat = ReturnType<typeof homes>[number]
const seenFrom = (x: number, z: number, [a, b, c, s]: Seat) =>
  [(x - a) * c + (z - b) * s, (z - b) * c - (x - a) * s] as const
/** A place in the metres of the closest station, how far the land of the next one
 * is, and how low the ground lies. `homeAt` and `lowland` of the shader. */
export function homeward(stations: readonly Seat[], x: number, z: number) {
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

/** Share of a place that frost, water or bare silt takes from plants. `ground` stands
 * at the place already, `height` is that of the land in metres. */
export function frost(data: { place?: Place; at?: readonly [number, number] }) {
  const stations = homes(data.place, data.at ?? [0, 0])
  return (
    ground: Pick<ReturnType<typeof reading>, 'yearly' | 'moist' | 'kelvin'>,
    height: (x: number, z: number) => number,
    x: number,
    z: number,
  ) => {
    // A survey without a yearly mean reads as 200 K.
    if (ground.yearly() <= 200) return 0
    const cold = 1 - smooth(270, 277, ground.yearly())
    if (cold <= 0.01) return 0
    // Nothing with roots lives where no summer day comes near to melting.
    const dead = 1 - smooth(263, 270, ground.kelvin())
    if (dead >= 1) return 1
    const grade = steep(height, x, z)
    const { at, edge, gathers } = homeward(stations, x, z)
    const water =
      shore(...at, ground.moist(), grade, gathers, edge) - 12 * smooth(268, 271.5, ground.yearly())
    const bare =
      smooth(-0.03, 0.05, boils(...at)) *
      cold *
      (1 - smooth(0.02, 0.1, grade)) *
      (1 - smooth(-2.5, -1, water))
    return Math.max(dead, smooth(-0.3, 0.1, water), bare)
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
