import { elevation, clearance, random, smooth, type LandData } from './field.ts'
import { reading } from './reading.ts'
import { plots } from '../simulation/stations.ts'
import { grain } from '../simulation/survey.ts'

export const variants = 4
export const row = 9
const cell = 7
export type Bed = { x: number; z: number; half: number; bottom: number; top: number }
export type Harvest = { i: number; plants: Float32Array }
export type Order = { data: LandData; beds: Float64Array; x: number; z: number }

/** The still water of a survey is known at vertices and half steps. Reject
 * only blocks in which no interpolation can produce warm shallow water.
 * Each strip shares a turn with one of the sixteen near meshes. */
export function* beds(data: LandData, copy?: (start: number, stop: number) => void) {
  const result: Bed[] = [], seat = data.seat, cover = seat?.cover
  if (!seat || !cover || !data.biomes) return result
  const side = Math.round(Math.sqrt(seat.heights.length)), end = side - 1
  const [east, down] = data.at ?? [0, 0]
  const step = 8, half = step * seat.step / 2
  for (let j = 0; j < end; j += step) {
    if (j && j % (6 * step) === 0) yield
    const before = result.length
    for (let i = 0; i < end; i += step) {
      let high = 0, low = 255, warm = 0, leaves = 0
      let bottom = Infinity, top = -Infinity
      for (let r = j; r <= Math.min(end, j + step); r++)
        for (let c = i; c <= Math.min(end, i + step); c++) {
          const k = (r * side + c) * grain
          const h = seat.heights[r * side + c]
          bottom = Math.min(bottom, h)
          top = Math.max(top, h)
          high = Math.max(high, cover[k + 3], cover[k + 24], cover[k + 25], cover[k + 26])
          low = Math.min(low, cover[k + 3], cover[k + 24], cover[k + 25], cover[k + 26])
          warm = Math.max(warm, cover[k + 2])
          leaves |= cover[k + 5] | cover[k + 6]
        }
      if (high < 26 || low > 184 || warm <= 152 || !leaves) continue
      result.push({ x: east + (i - end / 2) * seat.step + half, z: down + (j - end / 2) * seat.step + half, half, bottom, top })
    }
    // Include the last row of each wet strip for interpolation.
    if (result.length > before) copy?.(j * side, Math.min(side, j + step + 1) * side)
  }
  return result
}

/** The wet grid alone can grow wood. The two regional maps are never
 * sampled outside it. Keep the presence of biomes for reading(). */
export function wetSurvey(data: LandData): LandData {
  const { theme, seed, port, districts, town, roads, axis, south, sea, place, at, seat } = data
  const empty = new Float32Array(0)
  return { theme, seed, port, districts, town, roads, axis, south, sea, place, at, seat, vertices: empty, biomes: data.biomes && empty }
}

/** Exactly the same seeded cells, orientations and tide marks as the live
 * contact patch, in disjoint blocks. A rebased camera can reuse every row. */
export function harvest(data: LandData) {
  const read = reading(data)
  return ({ x: a, z: b, half }: Pick<Bed, 'x' | 'z' | 'half'>) => {
    const list: number[] = []
    for (const plot of plots(data.place, [a, b], half + cell)) {
      const [X, Z] = plot.from(a, b)
      // The owner's chart can be turned relative to the one on display.
      const radius = half * 1.42 + 1
      for (let j = Math.floor((Z - radius) / cell); j <= (Z + radius) / cell; j++)
        for (let i = Math.floor((X - radius) / cell); i <= (X + radius) / cell; i++) {
          const rand = random(data.seed ^ Math.imul(i, 0x2c1b3c6d) ^ Math.imul(j, 0x297a2d39))
          rand()
          const pick = rand()
          if (pick >= 0.615) continue
          const east = (i + rand()) * cell, south = (j + rand()) * cell
          const [x, z] = plot.to(east, south)
          if (x < a - half || x >= a + half || z < b - half || z >= b + half || !read.go(x, z)) continue
          const pool = read.pool()
          if (pool < -0.3 || pool > 0.95 || !plot.owns(east, south)) continue
          const forest = read.cover(1), kelvin = read.kelvin()
          const wood = Math.min(1, forest + 0.3 * read.cover(2)) * smooth((kelvin - 276) / 6)
          const warm = smooth((kelvin - 284) / 6)
          const odds = [0.34 * warm * forest, 0.1 * wood, 0.075 * wood, 0.1 * wood]
          let kind = 0, sum = 0
          while (kind < 4 && pick >= (sum += odds[kind])) kind++
          if (kind === 4 || clearance(data, x, z) <= 2) continue
          const variant = kind * variants + Math.floor(rand() * variants)
          list.push(x, elevation(data, x, z) - (kind === 3 ? 0.5 * Math.max(0, 0.2 - pool) * 0.3 : 0.02),
            z, rand() * 6.283, 0.75 + 0.6 * rand(), read.at.s, read.at.t, rand(), variant)
        }
    }
    return Float32Array.from(list)
  }
}
