import type { Field as Image } from '../../../gpu/fields.ts'
import { shut } from '../../citykit/nightfall/windows.ts'
import { TileIndex } from '../../../gpu/tiles.ts'
import type { Capital } from '../chart.ts'
import type { Eye } from '../../metropolis/intercity'
import { survey, tile, width, steps, type Catchment, type Field, type Profile, type Volume, type ReadWindows } from './plan.ts'
import { tileSize, stampSize } from './wells.ts'

const height = (metres: number) => Math.max(1, Math.min(65535, Math.round((metres + 512) * 10)))
const middle = (width - 1) * .5

/** Clip in chart coordinates before casting to floats. One compact record
 * can illuminate many tiles. The ordering in the survey breaks height ties. */
export function lightVolumes() {
  let tiles = new TileIndex(width, width, tileSize)
  let records = new Float32Array(8 * 256)
  let count = 0
  // A header and optional stamps travel with the same immutable dispatch
  // as the heights. Daytime and distant pages send only the two-word header.
  let stamps = new Uint32Array(2), metric = new Float32Array(stamps.buffer)
  let lighting = false, occupied = false
  function begin(field: Field, night = false): Volume {
    lighting = night
    occupied = false
    // A jump can abandon a partially built table before its lists are closed.
    if (count) tiles = new TileIndex(width, width, tileSize)
    count = 0
    const step = field.unit
    return (x, z, u, v, c, s, low, high, source = shut, front) => {
      const cx = (x - field.x) / step + middle, cz = (z - field.z) / step + middle
      const dx = u / step, dz = v / step
      const a = Math.abs(c), b = Math.abs(s)
      const halfX = a * dx + b * dz, halfZ = b * dx + a * dz
      const left = Math.max(0, Math.ceil(cx - halfX)), right = Math.min(width - 1, Math.floor(cx + halfX))
      const first = Math.max(0, Math.ceil(cz - halfZ)), last = Math.min(width - 1, Math.floor(cz + halfZ))
      if (first > last || left > right) return
      const top = height(high), bottom = height(low)
      if (top < bottom) return
      const offset = tiles.add(left, first, right, last) * 8
      if (offset === records.length) {
        const larger = new Float32Array(records.length * 2)
        larger.set(records)
        records = larger
      }
      records[offset] = cx
      records[offset + 1] = cz
      records[offset + 2] = dx
      records[offset + 3] = dz
      records[offset + 4] = c
      records[offset + 5] = s
      records[offset + 6] = bottom
      records[offset + 7] = top
      if (lighting) {
        const index = 2 + count * stampSize
        if (index + stampSize > stamps.length) {
          const larger = new Uint32Array(2 + stampSize * records.length / 8)
          larger.set(stamps)
          stamps = larger
          metric = new Float32Array(stamps.buffer)
        }
        stamps[index] = source
        if (front) {
          occupied = true
          metric[index + 1] = front.x * front.u + 2
          metric[index + 2] = front.z * front.v + 2
          metric[index + 3] = step * front.u
          metric[index + 4] = step * front.v
          stamps.set(front.lights, index + 5)
        }
      }
      count++
    }
  }
  function finish(index: number) {
    const data = records.subarray(0, count * 8)
    stamps[0] = index * width
    stamps[1] = index === 0 && occupied ? 1 : 0
    const windows = stamps.subarray(0, 2 + (stamps[1] ? count * stampSize : 0))
    count = 0
    return [data, tiles.finish(), windows] as const
  }
  return { begin, finish }
}

type Job = { index: number, night: boolean, field: Field, lines: ReturnType<typeof survey>, complete?: boolean }
const distance = (field: Field, eye: Eye) => Math.max(Math.abs(field.x - eye.x), Math.abs(field.z - eye.z))

/** A field can spend multiple updates collecting silhouettes. Its origin
 * changes only when the corresponding dispatch is encoded for every view. */
export function lightWells(image: Image, city: Capital, profiles: readonly Profile[], templates: Uint16Array, catchment?: Catchment, lighting?: { sun: Eye; read: ReadWindows }) {
  const fields: (Field | undefined)[] = []
  const volumes = lightVolumes()
  let job: Job | undefined, illuminated = false
  function update(eye: Eye) {
    const dark = !!lighting && lighting.sun.y < .24
    if (job && (distance(job.field, eye) > job.field.unit * width * .29 ||
        (job.index === 0 && dark !== job.night))) job = undefined
    if (!job) {
      for (let index = 0; index < steps.length; index++) {
        const old = fields[index], unit = steps[index]
        const night = index === 0 && dark
        if (old && (!night || illuminated) && distance(old, eye) < width * unit * .097) continue
        const field = tile(unit, eye.x, eye.z)
        const draw = volumes.begin(field, night)
        const lines = survey(city, profiles, field, draw, templates, catchment, night ? lighting?.read : undefined)
        job = { index, field, lines, night }
        break
      }
    }
    if (!job || job.complete) return
    const until = performance.now() + 1.5
    do {
      if (job.lines.next().done) {
        const current = job
        current.complete = true
        image.schedule(() => {
          if (current !== job) return
          const packet = volumes.finish(current.index)
          fields[current.index] = current.field
          if (current.index === 0) illuminated = current.night
          job = undefined
          return packet
        })
        return
      }
    } while (performance.now() < until)
  }
  return { fields, update }
}
