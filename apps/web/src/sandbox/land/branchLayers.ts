import { rankTag, type Ranks } from './standing.ts'

// The second crown pass is three crossed cards per plant. They retain the
// scatterer's order so coincident plants still win the same depth ties.
export const branchStep = 77
export const branchReach = 429
const turn = 0.09
// Select from the centre of the cell. Allow two more metres for rounding
// coordinates in the vertex shader even at the edge of a large chart.
const drift = branchStep * Math.SQRT1_2 + 2

type Direction = { x: number; y: number; z: number }
type Run = { start: number; end: number; x: number; z: number; radius: number; spread: number }

/** Mixed stands cache a compact copy on first use. A wholly shared stand
 * keeps receiving new foot heights from the tile scheduler. */
function shared(trees: Float32Array, firstGrown: number, ranks: Ranks) {
  let n = 0
  for (let k = 7; k < trees.length; k += 8) if (trees[k] < firstGrown) n += 8
  if (n === trees.length && ranks.added === undefined && !ranks.advancing) return trees
  const records = new Float32Array(n)
  let at = 0
  for (let k = 0; k < trees.length; k += 8) {
    if (trees[k + 7] >= firstGrown) continue
    for (let i = k; i < k + 8; i++) records[at++] = trees[i]
    records[at - 4] += 2 * rankTag(ranks, k / 8)
  }
  return records
}

/** Neighbours in a bank of reeds or a cohort of seedlings tend to be
 * contiguous. Bound short runs once instead of retesting every root. */
function group(records: Float32Array, portraits: boolean) {
  const runs: Run[] = []
  for (let i = 0; i < records.length;) {
    const start = i
    let left = records[i], right = left, north = records[i + 2], south = north, high = 0
    for (; i < records.length; i += 8) {
      // growth.cards draws mature trees only in the primary pass. In
      // layer 1 its H is zero at *every* distance, including underneath.
      if (portraits && records[i + 7] < 3.5 && records[i + 3] >= 4.5) break
      const x = records[i], z = records[i + 2]
      if (x < right - 48 || x > left + 48 || z < south - 48 || z > north + 48) break
      left = Math.min(left, x)
      right = Math.max(right, x)
      north = Math.min(north, z)
      south = Math.max(south, z)
      high = Math.max(high, records[i + 3])
    }
    if (i === start) { i += 8; continue }
    // Even the widest grass card in foliage.ts extends < 2.22 heights
    // either side, plus 1.41 of growth across a bank and < .32 of wind
    // and lean. Use only XZ, so no height refinement can reveal a cut.
    const radius = Math.hypot(right - left, south - north) * .5 + drift
    runs.push({ start, end: i, x: (left + right) * .5, z: (north + south) * .5, radius, spread: radius + high * 4.25 })
  }
  return { records, runs }
}

/** Branch layers do not enter reflection probes or cast the baked canopy
 * shadow. A new camera direction can reveal them even inside the same
 * ground cell. A new cell always replaces the entire list of stands. */
export function branchLayers(firstGrown: number, portraits: boolean) {
  const cache = new WeakMap<Float32Array, ReturnType<typeof group>>()
  let chosen: ReturnType<typeof group>[] = []
  let room = new Float32Array(0)
  let dx = 0, dy = 0, dz = 0, angle = 0
  return (stands: readonly (Ranks & {trees: Float32Array})[] | undefined, x: number, z: number, gaze: Direction, cone: number) => {
    if (stands) {
      chosen = stands.map((p) => {
        const { trees } = p
        let plot = cache.get(trees)
        if (!plot) {
          plot = group(shared(trees, firstGrown, p), portraits)
          cache.set(trees, plot)
        }
        // A heading-only change inside this cell must draw from the same
        // heights as the last upload, even after more tiles have settled.
        return plot.records === trees ? { records: trees.slice(), runs: plot.runs } : plot
      })
    } else {
      const margin = turn - Math.max(0, cone - angle)
      if (margin >= 0 && dx * gaze.x + dy * gaze.y + dz * gaze.z >= Math.cos(margin)) return
    }
    dx = gaze.x
    dy = gaze.y
    dz = gaze.z
    angle = cone
    // Project a circular cone enclosing the whole picture onto the ground.
    // If either pole lies inside, every azimuth must be kept. Pad for camera
    // turns, temporal jitter and normalization error before projecting.
    const horizontal = Math.hypot(dx, dz)
    const extent = Math.sin(Math.min(Math.PI / 2, cone + turn + .02))
    const side = horizontal > extent ? extent / horizontal : 0
    const front = horizontal > extent ? Math.sqrt(1 - side * side) : 0
    let n = 0
    for (const { records, runs } of chosen) {
      for (const run of runs) {
        const a = run.x - x, b = run.z - z
        if (a * a + b * b > (branchReach + run.radius) ** 2) continue
        if (Math.abs(dx * b - dz * a) * front - (dx * a + dz * b) * side > horizontal * run.spread) continue
        const next = n + run.end - run.start
        if (room.length < next) {
          const larger = new Float32Array(Math.max(32768, room.length * 2, next))
          larger.set(room)
          room = larger
        }
        room.set(records.subarray(run.start, run.end), n)
        n = next
      }
    }
    return room.subarray(0, n)
  }
}
