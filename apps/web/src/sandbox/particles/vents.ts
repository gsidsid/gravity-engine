import type { Triple } from './airflow'

/** A crack in warm ground that lets steam out, and how strong it is, 0 to 1. */
export type Vent = { x: number; y: number; z: number; force: number }

const cell = 26
const reach = 340
/** As many as the cloud of parcels has room for. */
const most = 11

/** Whole numbers to an even spread of shares. */
function share(a: number, b: number, n: number) {
  let h = Math.imul(a, 0x27d4eb2d) ^ Math.imul(b, 0x165667b1) ^ Math.imul(n, 0x9e3779b1)
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b)
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

/** The strongest and nearest vents around a place. The same ground always
 * steams in the same places. */
export function ventsAround(
  east: number,
  south: number,
  heat: (east: number, south: number) => number,
  height: (east: number, south: number) => number,
): Vent[] {
  const found: (Vent & { rank: number })[] = [],
    n = Math.ceil(reach / cell),
    i0 = Math.floor(east / cell),
    j0 = Math.floor(south / cell)
  for (let j = j0 - n; j <= j0 + n; j++)
    for (let i = i0 - n; i <= i0 + n; i++) {
      const x = (i + share(i, j, 1)) * cell,
        z = (j + share(i, j, 2)) * cell,
        far = Math.hypot(x - east, z - south)
      if (far > reach) continue
      const warm = heat(x, z)
      if (!(warm > 0.12) || share(i, j, 3) > 0.7 * warm) continue
      const y = height(x, z)
      if (!Number.isFinite(y)) continue
      const own = share(i, j, 4)
      const force = Math.min(1, warm * (0.3 + 0.9 * own * own))
      found.push({ x, y, z, force, rank: force / (60 + far) })
    }
  return found.sort((a, b) => b.rank - a.rank).slice(0, most)
}

/** Steam cools and mixes into dry warm air sooner than into cold air. */
export function lingers(temperature_k: number) {
  return Math.min(1.5, Math.max(0.6, 1 + (283 - temperature_k) / 45))
}

export const white: Triple = [0.88, 0.89, 0.9]
