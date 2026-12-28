import { rankTag, type Ranks } from './standing.ts'

// The second crown pass is three crossed cards per plant. They retain the
// scatterer's order so coincident plants still win the same depth ties.
export const branchStep = 77
export const branchReach = 429
// The stand survey still follows 77 m cells. Refresh only the packed
// draw list between cells. An observer can move this much before a refill.
const travel = 8
const width = 4.25

/** Include the most distant corner of an off-centre right-handed frustum.
 * For orthographic, skewed or unknown projections keep all headings. */
export function branchCone(p: ArrayLike<number>, shortSide = Infinity) {
  // At 60% internal scale, 64 output pixels retain at least 38 samples.
  // A half-pixel temporal shift adds at most atan(1/76) to a corner ray.
  if (!(shortSide >= 64)) return Math.PI / 2
  if (!(p[0] && p[5] && p[11] === -1 && p[15] === 0 && p[1] === 0 && p[4] === 0 &&
    p[3] === 0 && p[7] === 0 && p[12] === 0 && p[13] === 0)) return Math.PI / 2
  const wide = (1 + Math.abs(p[8])) / p[0]
  const tall = (1 + Math.abs(p[9])) / p[5]
  const angle = Math.atan(Math.hypot(wide, tall))
  return Number.isFinite(angle) ? angle : Math.PI / 2
}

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
    const radius = Math.hypot(right - left, south - north) * .5
    runs.push({ start, end: i, x: (left + right) * .5, z: (north + south) * .5, radius, spread: radius + high * width })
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
  let dx = 0, dy = 0, dz = 0, angle = 0, lastX = Infinity, lastZ = Infinity, live = false
  return (stands: readonly (Ranks & {trees: Float32Array})[] | undefined, x: number, z: number,
    gaze: Direction, cone: number, eye?: { x: number; z: number }) => {
    // Without an exact observer the whole cell must remain covered.
    // Two more metres cover rounding in chart and shader coordinates.
    const drift = (eye ? travel : branchStep * Math.SQRT1_2) + 2
    const turn = eye ? .025 : .09
    if (eye) { x = eye.x; z = eye.z }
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
      if (live === !!eye && (x - lastX) ** 2 + (z - lastZ) ** 2 <= travel ** 2 &&
        margin >= 0 && dx * gaze.x + dy * gaze.y + dz * gaze.z >= Math.cos(margin)) return
    }
    live = !!eye
    lastX = x
    lastZ = z
    dx = gaze.x
    dy = gaze.y
    dz = gaze.z
    angle = cone
    // Project a circular cone enclosing the whole picture onto the ground.
    // If either pole lies inside, every azimuth must be kept. Pad for camera
    // turns, temporal jitter and normalization error before projecting.
    const horizontal = Math.hypot(dx, dz)
    const half = cone + turn + .02
    const extent = half < Math.PI / 2 ? Math.sin(half) : Infinity
    const side = horizontal > extent ? extent / horizontal : 0
    const front = horizontal > extent ? Math.sqrt(1 - side * side) : 0
    const far = branchReach + drift
    let n = 0
    for (const { records, runs } of chosen) {
      for (const run of runs) {
        const a = run.x - x, b = run.z - z
        const d2 = a * a + b * b
        if (d2 > (far + run.radius) ** 2) continue
        const gap = Math.abs(dx * b - dz * a) * front - (dx * a + dz * b) * side
        if (gap > horizontal * (run.spread + drift)) continue
        const next = n + run.end - run.start
        if (room.length < next) {
          const larger = new Float32Array(Math.max(32768, room.length * 2, next))
          larger.set(room)
          room = larger
        }
        // Only boundary runs need a test per stem. Preserve the original
        // record order and all exposure tags, including coincident roots.
        if (!eye || run.radius === 0 || (d2 <= (far - run.radius) ** 2 && gap <= horizontal * (drift - run.radius))) {
          room.set(records.subarray(run.start, run.end), n)
          n = next
          continue
        }
        for (let k = run.start; k < run.end; k += 8) {
          const u = records[k] - x, v = records[k + 2] - z
          if (u * u + v * v > far * far) continue
          if (Math.abs(dx * v - dz * u) * front - (dx * u + dz * v) * side > horizontal * (width * records[k + 3] + drift)) continue
          for (let i = k; i < k + 8; i++) room[n++] = records[i]
        }
      }
    }
    return room.subarray(0, n)
  }
}
