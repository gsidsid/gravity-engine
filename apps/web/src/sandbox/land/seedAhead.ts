import { finish } from '../view/slices.ts'
import { packBeds, validBeds, type HerbBeds } from './herbBeds.ts'
import { company } from './company.ts'
import type { LandData } from './field.ts'
import { nursery } from './groundcover.ts'
import { bedSide, undergrowth } from './scatter.ts'
import { plotBounds } from './shorePlants.ts'
import { woodlandFloor } from './understorey.ts'

/** One survey, one lane and at most one packet in flight. This only
 * predicts which squares to prepare. The renderer always selects them
 * with the current lens, season, light, view height and actual position. */
export type Course = {
  x: number; z: number; east: number; south: number
  above: number; clumps: boolean
  beds?: { x: number; z: number; range: number }
}

const garden = -1
const blooms = 0, carpet = 1, heath = 2, clump = 3
const key = (kind: number, i: number, j: number) => kind + ' ' + i + ' ' + j
const capacity = 65536, outerLimit = 2 * capacity
const header = 6

/** Existing sowing worker. Each job fills only the entering edge of the
 * next disk. Never turn an aborted forecast or a sharp turn into a queue
 * of full disks. Missing plots use the same generators on demand. */
export function forecast(data: LandData) {
  const friends = company(data)
  const beds = nursery(data, friends, false)
  const floor = woodlandFloor(data, friends)
  const clumps = undergrowth(data, false, false)
  let known = new Set<string>()
  let staging: Float32Array | undefined
  return function prepare(course: Course) {
    const { x, z, east, south, above } = course
    const next = new Set<string>()
    // Transfer only filled bytes of an extended packet. Reuse the larger
    // work area here instead of retaining four mostly empty pages in flight.
    const packet = course.beds
      ? (staging ??= new Float32Array(capacity + outerLimit))
      : new Float32Array(capacity)
    let end = 0, room = 192
    function strip(kind: number, span: number, reach: number) {
      const snap = kind === clump
        ? (v: number) => Math.floor(v / span) * span
        : (v: number) => Math.round(v / 8) * 8
      const a = snap(x + east), b = snap(z + south), u = snap(x), v = snap(z)
      const half = kind === clump ? 0 : span / 2
      const h = Math.ceil(reach / span)
      const i0 = Math.floor(a / span), j0 = Math.floor(b / span)
      for (let j = j0 - h; j <= j0 + h; j++) for (let i = i0 - h; i <= i0 + h; i++) {
        if (room <= 0) return
        const cx = i * span + half, cz = j * span + half
        if ((cx - a) ** 2 + (cz - b) ** 2 > reach ** 2 ||
            (cx - u) ** 2 + (cz - v) ** 2 <= reach ** 2) continue
        const id = key(kind, i, j)
        next.add(id)
        if (known.has(id)) continue
        let first: ArrayLike<number>, second: Float32Array | undefined, third: Float32Array | undefined
        if (kind === blooms) {
          const bed = beds.sow(i, j)
          first = bed.flowers
          second = bed.reeds
        } else if (kind === clump) first = clumps(i, j)
        else {
          if (data.biomes && plotBounds(data, i * span, j * span, span)?.submerged) continue
          const bed = floor(i, j, kind === heath)
          first = bed.grass
          second = bed.ferns
          third = bed.fallen
        }
        room--
        const n = first.length, m = second?.length ?? 0, l = third?.length ?? 0
        if (end + header + n + m + l > capacity) {
          room = 0
          return
        }
        packet.set([kind, i, j, n, m, l], end)
        end += header
        packet.set(first, end)
        if (second) packet.set(second, end + n)
        if (third) packet.set(third, end + n + m)
        end += n + m + l
      }
    }
    if (above < 96) {
      strip(blooms, 11, 69)
      strip(heath, 8, 61)
      if (above < 60) strip(carpet, 8, 49)
    }
    if (course.clumps) strip(clump, bedSide, 223)
    // Finish the far ring on the survey lane. Appending it last guarantees
    // all near-field forecasts keep their capacity and original order.
    // A moving camera can outrun the main-thread generator before it
    // finishes even one whole ring. The next packet is independent.
    const target = course.beds
    if (target) {
      const { x, z, range } = target
      const sheet = packBeds(packet, end + 4, end + outerLimit)
      finish(beds.horizon(x, z, range, sheet.put))
      if (sheet.end <= packet.length) {
        packet.set([garden, x, z, range], end)
        end = sheet.end
      }
    }
    known = next
    return target ? packet.slice(0, end) : packet.subarray(0, end)
  }
}

type Page = { data: Float32Array; cells: Map<string, number> }
export type Ahead = ReturnType<typeof seedAhead>

/** On a miss, callers immediately use their ordinary local generators.
 * Copy a hit out of its packet so one retained cell never pins a page. */
export function seedAhead(worker: Worker) {
  const pages: Page[] = []
  let fresh: HerbBeds | undefined
  let done = false, pending = false
  let px = NaN, pz = NaN, sentX = Infinity, sentZ = Infinity, sentRange = 0
  function dispose() {
    if (done) return
    done = true
    pages.length = 0
    fresh = undefined
    worker.onmessage = worker.onerror = null
    worker.removeEventListener?.('messageerror', dispose)
    worker.terminate()
  }
  worker.onerror = dispose
  worker.addEventListener?.('messageerror', dispose)
  worker.onmessage = ({ data }: MessageEvent<Float32Array>) => {
    if (done) return
    pending = false
    fresh = undefined
    if (!(data instanceof Float32Array) || data.length > capacity + outerLimit) return dispose()
    const cells = new Map<string, number>()
    for (let k = 0; k < data.length;) {
      if (k > capacity) return dispose()
      if (data[k] === garden) {
        if (data.length - k > outerLimit) return dispose()
        const x = data[k + 1], z = data[k + 2], range = data[k + 3], plots = data.subarray(k + 4)
        if (!Number.isInteger(x) || !Number.isInteger(z) || !(range > 0 && range <= 200) || !validBeds(plots)) return dispose()
        fresh = { x, z, range, cells: plots }
        break
      }
      if (!Number.isInteger(data[k]) || data[k] < blooms || data[k] > clump ||
          !Number.isInteger(data[k + 1]) || !Number.isInteger(data[k + 2])) return dispose()
      const n = data[k + 3], m = data[k + 4], l = data[k + 5]
      const count = n + m + l
      if (!(n >= 0 && m >= 0 && l >= 0 && n % 8 === 0 && m % 8 === 0 && l % 8 === 0 &&
            k + header + count <= Math.min(data.length, capacity))) return dispose()
      cells.set(key(data[k], data[k + 1], data[k + 2]), k)
      k += header + count
    }
    if (cells.size) pages.unshift({ data, cells })
    if (pages.length > 4) pages.pop()
  }
  function take(kind: number, i: number, j: number) {
    const id = key(kind, i, j)
    for (const { data, cells } of pages) {
      const k = cells.get(id)
      if (k === undefined) continue
      const a = k + header, b = a + data[k + 3], c = b + data[k + 4]
      return [data.slice(a, b), data.slice(b, c), data.slice(c, c + data[k + 5])]
    }
  }
  return {
    arrivals() {
      const incoming = fresh
      fresh = undefined
      return incoming
    },
    move(x: number, z: number, above: number, clumps: boolean, radius = 0) {
      const dx = x - px, dz = z - pz
      px = x
      pz = z
      const step = Math.hypot(dx, dz)
      // A dive or teleport may finish while an old reply is in flight.
      // Let a stationary camera request its own patch on the next free frame.
      if (!radius || step >= 88) sentRange = 0
      if (done || pending || above >= 96 && !clumps && !radius) return
      const moving = step > 0.5 && step < 88
      const restart = radius && radius !== sentRange
      if (!restart && (!moving || Math.hypot(x - sentX, z - sentZ) < 8)) return
      const lead = moving ? Math.min(48, Math.max(14, step * 2.2)) / step : 0
      pending = true
      sentX = x
      sentZ = z
      sentRange = radius
      try {
        // Aim one measured frame ahead for the complete ring. Foreground
        // caches span several frames and keep their longer lead.
        const beds = radius ? {
          x: 16 * Math.round((moving ? x + dx : x) / 16),
          z: 16 * Math.round((moving ? z + dz : z) / 16),
          range: radius,
        } : undefined
        const course: Course = moving
          ? { x, z, east: dx * lead, south: dz * lead, above, clumps }
          : { x, z, east: 0, south: 0, above: Infinity, clumps: false }
        if (beds) course.beds = beds
        worker.postMessage(course)
      } catch {
        dispose()
      }
    },
    nursery(i: number, j: number) {
      const got = take(blooms, i, j)
      if (got) return { grasses: got[2], flowers: got[0], reeds: got[1] }
    },
    floor(i: number, j: number, shrubs: boolean) {
      const got = take(shrubs ? heath : carpet, i, j)
      if (got) return { grass: got[0], ferns: got[1], fallen: got[2] }
    },
    clumps: (i: number, j: number) => take(clump, i, j)?.[0],
    dispose,
  }
}
