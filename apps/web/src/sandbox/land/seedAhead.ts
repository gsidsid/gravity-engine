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
}

const blooms = 0, carpet = 1, heath = 2, clump = 3
const key = (kind: number, i: number, j: number) => kind + ' ' + i + ' ' + j
const capacity = 65536
const header = 6

/** Existing sowing worker. Each job fills only the entering edge of the
 * next disk. Never turn an aborted forecast or a sharp turn into a queue
 * of full disks. Missing plots use the same generators on demand. */
export function forecast(data: LandData) {
  const friends = company(data)
  const flowers = nursery(data, friends, false).sow
  const floor = woodlandFloor(data, friends)
  const clumps = undergrowth(data, false, false)
  let known = new Set<string>()
  return function prepare(course: Course) {
    const { x, z, east, south, above } = course
    const next = new Set<string>()
    const packet = new Float32Array(capacity)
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
          const bed = flowers(i, j)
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
    known = next
    return packet.subarray(0, end)
  }
}

type Page = { data: Float32Array; cells: Map<string, number> }
export type Ahead = ReturnType<typeof seedAhead>

/** On a miss, callers immediately use their ordinary local generators.
 * Copy a hit out of its packet so one retained cell never pins a page. */
export function seedAhead(worker: Worker) {
  const pages: Page[] = []
  let done = false, pending = false
  let px = NaN, pz = NaN, sentX = Infinity, sentZ = Infinity
  function dispose() {
    if (done) return
    done = true
    pages.length = 0
    worker.onmessage = worker.onerror = null
    worker.removeEventListener?.('messageerror', dispose)
    worker.terminate()
  }
  worker.onerror = dispose
  worker.addEventListener?.('messageerror', dispose)
  worker.onmessage = ({ data }: MessageEvent<Float32Array>) => {
    if (done) return
    pending = false
    if (!(data instanceof Float32Array) || data.length > capacity) return dispose()
    const cells = new Map<string, number>()
    for (let k = 0; k < data.length;) {
      const id = key(data[k], data[k + 1], data[k + 2])
      cells.set(id, k)
      const count = data[k + 3] + data[k + 4] + data[k + 5]
      if (!(count >= 0 && count % 8 === 0 && k + header + count <= data.length)) return dispose()
      k += header + count
    }
    pages.unshift({ data, cells })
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
    move(x: number, z: number, above: number, clumps: boolean) {
      const dx = x - px, dz = z - pz
      px = x
      pz = z
      if (done || pending || above >= 96 && !clumps) return
      const step = Math.hypot(dx, dz)
      if (!(step > 0.5 && step < 88) || Math.hypot(x - sentX, z - sentZ) < 8) return
      const lead = Math.min(48, Math.max(14, step * 2.2)) / step
      pending = true
      sentX = x
      sentZ = z
      try {
        worker.postMessage({ x, z, east: dx * lead, south: dz * lead, above, clumps } satisfies Course)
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
