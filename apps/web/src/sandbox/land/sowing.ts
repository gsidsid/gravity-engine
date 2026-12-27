import { grain } from '../simulation/survey.ts'
import type { SitePlan } from '../simulation/sites.ts'
import type { Capital } from '../urban/chart.ts'
import { patient, resumeOnReply, wait, type Built, type Slices } from '../view/slices.ts'
import { canopy, shootMap } from './canopy.ts'
import { opacity } from './crownLight.ts'
import { shading } from './company.ts'
import type { LandData } from './field.ts'
import { castingCrowns, scattering } from './scatter.ts'

export type Sun = { x: number; y: number; z: number }
type Survey = LandData & { site?: SitePlan }
type Crop = Built<typeof scattering> & { atlas?: Uint8Array; alpha?: Uint8Array; shoots?: Uint8Array }
export type Request = {
  data: Survey
  atlas?: number
  shoots?: number
  climate: Float32Array
  sun?: Sun
  lane: number
  lanes: number
}

/** Plants only consult capitalBoxes(..., true). Keep its local perimeter,
 * without copying all the addresses, streets and roofs of a 262 km chart.
 * Beyond the last plot, allow a 448 m clearance bin and its 206 m margin,
 * both adjacent ward widths (334 + 178 m each at most), their gallery
 * (65 m), and the outermost tree on a 32 m plot. */
export function* survey(data: Survey) {
  const site = data.site, city = site?.capital
  if (!site || !city) return data
  const [x, z] = data.at ?? [0, 0], { seat } = data
  const reach = seat ? (seat.step * (Math.sqrt(seat.heights.length) - 1)) / 2 : Infinity
  const radius = Math.min(6700, reach) + 2048
  const wards: Capital['wards'] = [], galleries: [number, number][] = [], walks: Capital['walks'] = []
  const map = new Int32Array(city.wards.length).fill(-1)
  for (let k = 0; k < city.wards.length; k++) {
    if (k % 8192 === 0) yield
    const w = city.wards[k]
    if (Math.abs(w[0] - x) <= radius && Math.abs(w[1] - z) <= radius) {
      map[k] = wards.length
      wards.push(w)
    }
  }
  if (city.galleries)
    for (let k = 0; k < city.galleries.length; k++) {
      if (k % 8192 === 0) yield
      const [a, b] = city.galleries[k]
      if (map[a] >= 0 && map[b] >= 0) galleries.push([map[a], map[b]])
    }
  for (let k = 0; k < city.walks.length; k++) {
    if (k % 8192 === 0) yield
    const w = city.walks[k]
    // A cable can cross the survey with both its ends outside.
    if (Math.min(w[0], w[3]) <= x + radius && Math.max(w[0], w[3]) >= x - radius &&
        Math.min(w[2], w[5]) <= z + radius && Math.max(w[2], w[5]) >= z - radius) walks.push(w)
  }
  const { basins, gate, quays } = city
  const capital = { basins, wards, gate, quays, galleries, walks, houses: [] }
  return { ...data, site: { ...site, capital } }
}

export function* prepare({ data, climate, sun, lane, lanes, atlas, shoots }: Request): Slices<Crop> {
  const crop = yield* scattering(data, climate, lane, lanes)
  // Casting uses only horizontal position, species, growth and height above
  // the roots. Settling the roots on finer ground later cannot change it.
  if (crop.patches.length && sun)
    yield* castingCrowns(crop.patches, crop.shade, crop.size, sun.x, sun.y, sun.z, data.at, shading(data))
  const result: Crop = crop
  if (atlas && crop.patches.length) {
    result.atlas = yield* canopy(atlas)
    result.alpha = opacity({ size: atlas, pixels: result.atlas })
  }
  if (shoots) result.shoots = yield* shootMap(shoots)
  return result
}

/** Keep patch insertion order and every tree index, including those used by
 * remembered fallen trees. Only the patches crossing bands need a copy. */
export function* combine(crops: Crop[]): Generator<void, Crop, void> {
  if (crops.length === 1) return crops[0]
  const { shade, size } = crops[0]
  const parts = crops.flatMap(({ bands, patches }) =>
    bands.map(({ row, start }, i) => ({ row, records: patches.slice(start, bands[i + 1]?.start) })),
  )
  const byPatch = new Map<number, Crop['patches']>()
  for (const { records } of parts.sort((a, b) => a.row - b.row)) {
    for (const p of records) {
      const key = p.x + p.z * 1000
      const chunks = byPatch.get(key)
      if (chunks) chunks.push(p)
      else byPatch.set(key, [p])
    }
  }
  const patches: Crop['patches'] = []
  let copied = 0
  for (const chunks of byPatch.values()) {
    const first = chunks[0]
    if (chunks.length === 1) {
      patches.push(first)
      continue
    }
    const trees = new Float32Array(chunks.reduce((sum, p) => sum + p.trees.length, 0))
    let at = 0, yMin = first.yMin, yMax = first.yMax
    for (const p of chunks) {
      trees.set(p.trees, at)
      at += p.trees.length
      yMin = Math.min(yMin, p.yMin)
      yMax = Math.max(yMax, p.yMax)
    }
    patches.push({ ...first, trees, yMin, yMax })
    copied += trees.length
    if (copied >= 262144) {
      copied = 0
      yield
    }
  }
  // Shade and overhead cover are maxima, so no tree can darken twice.
  const pixels = new Uint32Array(shade.buffer)
  for (let n = 1; n < crops.length; n++) {
    if (!crops[n].patches.length) continue
    const other = crops[n].shade, words = new Uint32Array(other.buffer)
    for (let start = 0; start < pixels.length; start += 131072) {
      yield
      const end = Math.min(pixels.length, start + 131072)
      for (let i = start; i < end; i++) {
        if (!words[i]) continue
        if (!pixels[i]) pixels[i] = words[i]
        else for (let k = i * 4; k < i * 4 + 4; k++) if (other[k] > shade[k]) shade[k] = other[k]
      }
    }
  }
  return { patches, size, shade, bands: [], atlas: crops[1].atlas, alpha: crops[1].alpha, shoots: crops[0].shoots }
}

/** Cold sites with no canopy cost less to scan in slices than to copy and
 * reindex. Use a sparse temperature sample only to schedule the job. Both
 * paths examine all plots and run exactly the same placement rules. */
function busy(cover: Uint8Array) {
  for (let k = 2; k < cover.length; k += grain * 113)
    if (200 + 0.5 * cover[k] >= 270) return true
  return false
}

export function* sow(
  data: Survey,
  climate: Float32Array,
  sun: Sun | undefined,
  atlas: number,
  create: () => Worker,
  onDispose: (stop: () => void) => () => void,
  shoots = 0,
  onForest?: () => void,
): Slices<Crop> {
  if (patient() && data.seat?.cover && busy(data.seat.cover) && typeof Worker !== 'undefined') {
    // City workers also index the perimeter. Bound copies of both it and the
    // terrain survey while other cores stream the ground and nearby buildings.
    const cores = globalThis.navigator?.hardwareConcurrency ?? 4
    const lanes = Math.max(1, Math.min(data.port || data.town ? 2 : 3, Math.floor(cores / 3)))
    const workers: Worker[] = [], crops: Crop[] = []
    let done = 0, failed = false, resume: ReturnType<typeof resumeOnReply>
    const stop = () => {
      failed = true
      resume = undefined
      for (const worker of workers) worker.terminate()
    }
    const detach = onDispose(stop)
    try {
      const request = yield* survey(data)
      for (let lane = 0; lane < lanes && !failed; lane++) {
        const worker = create()
        workers.push(worker)
        worker.onmessage = (event: MessageEvent<Crop>) => {
          if (failed) return
          crops[lane] = event.data
          done++
          worker.terminate()
          // Reuse this worker's place as soon as a real stand is known.
          // The other lanes can still be drawing its atlas and shadows.
          if (onForest && event.data.patches.length) {
            onForest()
            onForest = undefined
          }
          if (done === lanes) resume?.()
        }
        worker.onerror = worker.onmessageerror = () => {
          const wake = resume
          stop()
          wake?.()
        }
        worker.postMessage({ data: request, climate, sun, lane, lanes,
          atlas: lane === Math.min(1, lanes - 1) ? atlas : 0, shoots: lane ? 0 : shoots } satisfies Request)
        yield
      }
      while (patient() && !failed && done < lanes) {
        resume = resumeOnReply()
        yield wait
        resume = undefined
      }
    } catch {
      // The platform can refuse another worker or reject a clone.
    } finally {
      detach()
      stop()
    }
    if (done === lanes) return yield* combine(crops)
  }
  return yield* prepare({ data, climate, sun, lane: 0, lanes: 1 })
}
