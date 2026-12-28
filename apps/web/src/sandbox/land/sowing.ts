import { grain } from '../simulation/survey.ts'
import type { SitePlan } from '../simulation/sites.ts'
import type { Capital } from '../urban/chart.ts'
import { patient, resumeOnReply, wait, type Built, type Slices } from '../view/slices.ts'
import { canopy, shootMap } from './canopy.ts'
import { opacity } from './crownLight.ts'
import { shading } from './company.ts'
import type { LandData } from './field.ts'
import { castingCrowns, plotSide, scattering, shadeSide } from './scatter.ts'
import { openWater } from './submerged.ts'
import { fill, join, portion, type Standing } from './standing.ts'

export type Sun = { x: number; y: number; z: number }
type Survey = LandData & { site?: SitePlan }
export type Crop = Built<typeof scattering> & { atlas?: Uint8Array; alpha?: Uint8Array; shoots?: Uint8Array }
export type Request = {
  data: Survey
  atlas?: number
  shoots?: number
  climate: Float32Array
  sun?: Sun
  lane: number
  lanes: number
  inherited?: Standing
}
/** Lane zero receives one port per other lane, in survey order. The frame
 * thread sees only the finished crop and early notices for the sheets. */
export type Job = Request & { inputs?: MessagePort[]; output?: MessagePort; keepFloor?: boolean }
export type Reply = Crop | { planted: boolean } | { joined: Crop }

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

export function* prepare({ data, climate, sun, lane, lanes, atlas, shoots, inherited }: Request): Slices<Crop> {
  const parts = yield* scattering(data, climate, lane, lanes, inherited)
  const crop = lanes === 1 && inherited ? yield* combine([parts]) : parts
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
  if (crops.length === 1 && !crops[0].bands.length) return crops[0]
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
    if (first.added === undefined && chunks[1].added === 0) {
      patches.push(yield* fill(chunks))
      continue
    }
    const length = chunks.reduce((sum, p) => sum + p.trees.length, 0)
    patches.push(join(chunks, length))
    copied += length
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
  return { patches, size, shade, bands: [], atlas: crops[1]?.atlas, alpha: crops[1]?.alpha, shoots: crops[0].shoots }
}

/** Cold sites with no canopy cost less to scan in slices than to copy and
 * reindex. Use a sparse temperature sample only to schedule the job. Both
 * paths examine all plots and run exactly the same placement rules. */
function busy(cover: Uint8Array) {
  for (let k = 2; k < cover.length; k += grain * 113)
    if (200 + 0.5 * cover[k] >= 270) return true
  return false
}

/** One worker owns its copy. The source serves terrain, contact and the
 * next lane, so never transfer (or mutate) it. Browser cloning otherwise
 * copies every shared backing store in one uninterrupted postMessage. */
function* packet(data: Survey, climate: Float32Array) {
  const transfer: ArrayBuffer[] = []
  const seat = data.seat
  const chunk = 1024 * 1024
  if (!seat?.cover || seat.cover.byteLength < chunk) return { data, climate, transfer }
  let room = chunk
  function* copy(source: ArrayBufferView) {
    const bytes = new Uint8Array(source.buffer, source.byteOffset, source.byteLength)
    const output = new Uint8Array(bytes.length)
    transfer.push(output.buffer)
    for (let at = 0; at < bytes.length;) {
      const size = Math.min(room, bytes.length - at)
      output.set(bytes.subarray(at, at + size), at)
      room -= size
      at += size
      if (!room) {
        yield
        room = chunk
      }
    }
    return output.buffer
  }
  const request: Survey = {
    ...data,
    // Even the short axes can be views into a complete region.
    axis: data.axis.slice(),
    south: data.south?.slice(),
    vertices: new Float32Array(yield* copy(data.vertices)),
    biomes: data.biomes && new Float32Array(yield* copy(data.biomes)),
    soils: data.soils && new Uint8Array(yield* copy(data.soils)),
    seat: {
      step: seat.step,
      heights: new Float32Array(yield* copy(seat.heights)),
      cover: new Uint8Array(yield* copy(seat.cover)),
    },
  }
  return { data: request, climate: new Float32Array(yield* copy(climate)), transfer }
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
  previous?: Standing,
  keep?: (lane: Worker) => void,
  keepFloor?: (worker: Worker, patches: Crop['patches']) => void,
): Slices<Crop> {
  if (!previous?.patches.length && openWater(data, plotSide)) {
    const crop: Crop = { patches: [], bands: [], size: shadeSide, shade: new Uint8Array(shadeSide * shadeSide * 4) }
    if (shoots) crop.shoots = yield* shootMap(shoots)
    return crop
  }
  if (patient() && data.seat?.cover && busy(data.seat.cover) && typeof Worker !== 'undefined') {
    // City workers also index the perimeter. Bound copies of both it and the
    // terrain survey while other cores stream the ground and nearby buildings.
    const cores = globalThis.navigator?.hardwareConcurrency ?? 4
    const lanes = Math.max(1, Math.min(data.port || data.town ? 2 : 3, Math.floor(cores / 3)))
    const workers: Worker[] = [], crops: Crop[] = [], channels: MessageChannel[] = []
    let done = 0, failed = false, resume: ReturnType<typeof resumeOnReply>
    const stop = () => {
      failed = true
      resume = undefined
      for (const worker of workers) worker.terminate()
      // Some endpoints may still be ours if a copy or launch was cancelled.
      for (const pair of channels) {
        pair.port1.close()
        pair.port2.close()
      }
    }
    const fail = () => {
      if (failed) return
      const wake = resume
      stop()
      wake?.()
    }
    const detach = onDispose(stop)
    try {
      const request = yield* survey(data)
      if (typeof MessageChannel !== 'undefined')
        for (let lane = 1; lane < lanes; lane++) channels.push(new MessageChannel())
      // A completed lane can serve one client. Never give two scheduling
      // protocols access to the same worker or retain another survey.
      const retain = keep ?? (lanes === 1 || channels.length ? keepFloor : undefined)
      for (let lane = 0; lane < lanes && !failed; lane++) {
        const worker = create()
        workers.push(worker)
        worker.onmessage = ({ data }: MessageEvent<Reply>) => {
          if (failed) return
          const planted = 'planted' in data ? data.planted : ('joined' in data ? data.joined : data).patches.length
          if (onForest && planted) {
            onForest()
            onForest = undefined
          }
          if ('planted' in data) {
            // Peers have already transferred their crop. Lane zero still
            // needs to receive them and run the merge.
            if (lane) worker.terminate()
            return
          }
          if (lane || !retain) worker.terminate()
          if ('joined' in data) {
            crops[0] = data.joined
            done = lanes
          } else {
            crops[lane] = data
            done++
          }
          if (done === lanes) resume?.()
        }
        worker.onerror = fail
        // Chromium can dispatch messageerror without an onmessageerror
        // property on Worker. Never strand the scheduler on a failed clone.
        worker.addEventListener?.('messageerror', fail)
        const copy = yield* packet(request, climate)
        const inherited = previous && (yield* portion(previous, lane, lanes, copy.transfer))
        if (failed) break
        const job: Job = { data: copy.data, climate: copy.climate, sun, lane, lanes, inherited,
          atlas: lane === Math.min(1, lanes - 1) ? atlas : 0, shoots: lane ? 0 : shoots }
        if (!keep && retain && !lane) job.keepFloor = true
        const transfer: Transferable[] = copy.transfer
        if (channels.length) {
          if (lane) {
            job.output = channels[lane - 1].port2
            transfer.push(job.output)
          } else {
            job.inputs = channels.map(pair => pair.port1)
            transfer.push(...job.inputs)
          }
        }
        worker.postMessage(job, transfer)
        yield
      }
      while (patient() && !failed && done < lanes) {
        resume = resumeOnReply()
        yield wait
        resume = undefined
      }
      if (retain && !failed && done === lanes) {
        const result = yield* combine(crops)
        if (!failed) {
          const lane = workers[0]
          lane.onmessage = lane.onerror = null
          lane.removeEventListener?.('messageerror', fail)
          retain(lane, result.patches)
          workers.shift()
        }
        return result
      }
    } catch {
      // The platform can refuse another worker or reject a clone.
    } finally {
      detach()
      stop()
    }
    if (done === lanes) return yield* combine(crops)
  }
  const inherited = previous && (yield* portion(previous, 0, 1, []))
  return yield* prepare({ data, climate, sun, lane: 0, lanes: 1, inherited })
}
