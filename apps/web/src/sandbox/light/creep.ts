// Snow, sand and fine dust that strong wind drives low over the ground, in
// streamers that wind and part and merge again. A small map around the lens
// holds the lie of the land and what lies loose on it. The rest is worked out
// where it is drawn, so this has no memory of the wind.

/** Cells on a side of the map, and their size in metres. */
export const cells = 96,
  cell_m = 12
/** Metres after which every pattern repeats, so distances stay short. */
export const repeat_m = 720
/** Cells laid in one frame. A whole map takes about a quarter of a second. */
const pace = 640
/** Nothing is seen of it from higher above the ground. */
export const highest_m = 400

const clamp = (x: number) => Math.min(1, Math.max(0, x))
const ease = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}
/** Fade on the actual height of the eye over the terrain. The moving map
 * can still be based on the other side of a ridge during a climb. */
export const driftFade = (clearance: number) => ease(240, highest_m, clearance)
export const wrap = (x: number, by = repeat_m) => x - by * Math.floor(x / by)

/** Wind ten metres up that lifts dry snow, m/s. It clings most just below
 * freezing and once it is wet (Li and Pomeroy 1997). */
export function liftsSnow(kelvin: number) {
  const c = Math.min(0, Math.max(-28, kelvin - 273.15))
  return 9.43 + 0.18 * c + 0.0033 * c * c - 1.4 + 6 * ease(272.6, 274.5, kelvin)
}
/** The same for loose dry sand, as `STARTS_M_S` in crates/environment/src/planet/dust.rs. */
export const liftsSand = 6.5

/** What lies on the ground at a place, 0 to 1 each. */
export type Loose = { snow: number; sand: number }
export type Land = {
  /** Height of the ground in the picture. */
  height(east: number, south: number): number
  loose(east: number, south: number, into: Loose): void
}

export class Creep {
  /** Height over `base`, snow and sand, and one to spare, for each cell. */
  readonly map = new Float32Array(cells * cells * 4)
  private next = new Float32Array(cells * cells * 4)
  /** The corner of the finished map, in cells of the chart, and its height. */
  corner: [number, number] = [0, 0]
  base = 0
  ready = false
  version = 0
  private begun: [number, number] | undefined
  private rise = 0
  private done = 0
  private land: object | undefined
  private readonly found: Loose = { snow: 0, sand: 0 }

  clear() {
    this.ready = false
    this.begun = undefined
  }
  /** `key` names the land. Another one starts the map afresh. `lift` is the
   * height of the chart's zero in the picture, which changes with the craft. */
  update(east: number, south: number, land: Land, key: object, lift: number) {
    if (key !== this.land) {
      this.clear()
      this.land = key
    }
    const half = cells / 2,
      i = Math.round(east / cell_m) - half,
      j = Math.round(south / cell_m) - half
    if (!this.begun) {
      if (this.ready && Math.max(Math.abs(i - this.corner[0]), Math.abs(j - this.corner[1])) < 6) return
      const middle = land.height(east, south) - lift
      if (!Number.isFinite(middle)) return
      this.begun = [i, j]
      this.rise = middle
      this.done = 0
    }
    const [a, b] = this.begun,
      { next, found } = this
    // The first map is laid at once, or the ground would lie still at the start.
    const until = this.ready ? Math.min(cells * cells, this.done + pace) : cells * cells
    for (; this.done < until; this.done++) {
      const x = (a + (this.done % cells)) * cell_m,
        z = (b + Math.floor(this.done / cells)) * cell_m,
        y = land.height(x, z) - lift
      const on = Number.isFinite(y)
      land.loose(x, z, found)
      next[4 * this.done] = on ? y - this.rise : 0
      next[4 * this.done + 1] = on ? found.snow : 0
      next[4 * this.done + 2] = on ? found.sand : 0
    }
    if (this.done < cells * cells) return
    this.map.set(next)
    this.corner = this.begun
    this.base = this.rise
    this.begun = undefined
    this.ready = true
    this.version++
  }
}

/** What the shader needs besides the map. */
export type Creeping = {
  creep: Creep
  /** Of the craft on the chart, and the height of the chart's zero, in the picture. */
  at: [number, number]
  lift: number
  clearance: number
  /** How far the wind has blown, metres east and south. */
  run: [number, number]
  /** Wind ten metres up, and what it takes to lift snow and sand. */
  wind: [number, number]
  snow_m_s: number
  sand_m_s: number
  /** Share of the ground's stock that is dry enough to go, 0 while it is off. */
  dry: number
}
export const stillGround = (): Creeping => ({
  creep: new Creep(), at: [0, 0], lift: 0, clearance: 0, run: [0, 0], wind: [0, 0], snow_m_s: 8, sand_m_s: liftsSand, dry: 0,
})

/** Directions that the threads can lie along. The wind turns between two of
 * them, because a pattern far from its zero would sweep over the ground. */
const ways = 64
export function lay({ at, run, wind }: Creeping) {
  const turn = wrap((Math.atan2(wind[1], wind[0]) / (2 * Math.PI)) * ways, ways),
    first = Math.floor(turn),
    way: number[] = [],
    shift: number[] = []
  for (const k of [0, 1]) {
    const angle = (((first + k) % ways) / ways) * 2 * Math.PI,
      [c, s] = [Math.cos(angle), Math.sin(angle)]
    const along = (share: number) => wrap((at[0] - share * run[0]) * c + (at[1] - share * run[1]) * s, 2880)
    way.push(c, s, ease(0, 1, k ? turn - first : 1 - turn + first), 0)
    // Near the ground the air is slower than the gusts that pass overhead.
    shift.push(along(0.6), wrap((at[1] - 0.6 * run[1]) * c - (at[0] - 0.6 * run[0]) * s, 720), along(0.75), along(0.48))
  }
  return { way, shift }
}

/** Whether anything moves at all, with the strongest gusts. */
export function stirs(c: Creeping) {
  return c.dry > 0.01 && c.creep.ready && Math.hypot(...c.wind) * gusty[1] > Math.min(c.snow_m_s, c.sand_m_s)
}
/** Wind between and within gusts, as shares of the mean. */
export const gusty = [0.7, 1.35] as const

/** A tile of smooth noise for the streamers: two independent fields. */
export const grainSize = 256
export function grainTile() {
  const n = grainSize,
    side = 32,
    out = new Uint8Array(n * n * 4)
  let state = 48271
  const dice = () => (state = (state * 48271) % 2147483647) / 2147483647
  for (const channel of [0, 1]) {
    const knots = Float32Array.from({ length: side * side }, dice)
    const at = (i: number, j: number) => knots[((j + side) % side) * side + ((i + side) % side)]
    const weights = (t: number) => [(1 - t) ** 3 / 6, (3 * t ** 3 - 6 * t * t + 4) / 6, (-3 * t ** 3 + 3 * t * t + 3 * t + 1) / 6, t ** 3 / 6]
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const u = (x * side) / n, v = (y * side) / n, i = Math.floor(u), j = Math.floor(v)
        const a = weights(u - i), b = weights(v - j)
        let sum = 0
        for (let q = 0; q < 4; q++) for (let p = 0; p < 4; p++) sum += a[p] * b[q] * at(i + p - 1, j + q - 1)
        // A smooth sum of dice stays near the middle, so spread it out.
        out[4 * (y * n + x) + channel] = Math.round(255 * clamp(0.5 + 1.75 * (sum - 0.5)))
      }
  }
  for (let i = 3; i < out.length; i += 4) out[i] = 255
  return out
}
