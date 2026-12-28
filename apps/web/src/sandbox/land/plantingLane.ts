import { finish } from '../view/slices.ts'
import { wooded } from '../genesis/natives.ts'
import { company } from './company.ts'
import { contacts, maskExtent, maskSize, nursery } from './groundcover.ts'
import { floorContacts, thickets } from './understorey.ts'
import type { LandData } from './field.ts'
import type { Sun } from './sowing.ts'

export type Eye = {
  x: number; y: number; z: number
  angle: number | null; low: boolean; sun: Sun
}
export type Place = Eye & { key: string; context: string }
export type Storage = { mask: Uint8Array; records: Float32Array }
export type Packet = Storage & { p: Place; ends: number[] }
export type Order = { p: Place; roots: Float32Array; spare?: Storage }
export type Woods = readonly { x: number; z: number; trees: Float32Array }[]

// Reuse the joining worker only when its existing copy is bounded. Never
// retain the city, climate, atlas or tree buffers along with the survey.
export function smallSurvey(data: LandData) {
  if (!data.seat?.cover || data.port || data.town || data.districts?.length || data.roads?.length) return false
  // packet() makes compact copies for the larger surveys. The smaller
  // ones use structured clone, which retains a view's whole backing store.
  const cloned = data.seat.cover.byteLength < 1024 * 1024
  const counted = new Set<ArrayBufferLike>()
  let bytes = 0
  for (const a of [data.axis, data.south, data.vertices, data.biomes, data.soils, data.seat.heights, data.seat.cover]) {
    if (!a) continue
    if (!cloned) bytes += a.byteLength
    else if (!counted.has(a.buffer)) {
      counted.add(a.buffer)
      bytes += a.buffer.byteLength
    }
  }
  return bytes <= 20 * 1024 * 1024
}

// Stock replaces root geometry. Only four columns enter the receiver,
// none of which change when a finer tile settles the root elevation.
export function planar(patches: Woods, p: Place) {
  const selected: number[] = []
  const radius2 = (maskExtent / 2 + 8) ** 2
  for (const patch of patches) {
    if (Math.abs(patch.x - p.x) > 274 || Math.abs(patch.z - p.z) > 274) continue
    const a = patch.trees
    for (let i = 0; i < a.length; i += 8) {
      const dx = a[i] - p.x, dz = a[i + 2] - p.z
      if (dx * dx + dz * dz <= radius2 && wooded(a[i + 7], 9))
        selected.push(a[i], a[i + 2], a[i + 3], a[i + 6])
    }
  }
  return Float32Array.from(selected)
}

export function buffers(packet?: Storage) {
  return packet ? [packet.mask.buffer, packet.records.buffer] as Transferable[] : []
}
export function drawLists({ records, ends }: Packet) {
  return ends.map((end, i) => records.subarray(ends[i - 1] ?? 0, end))
}

// This runs only on the stock + lawn path. The distant beds stay on the
// frame thread where their arrival dates are keyed by array identity.
export function prepareFloor(data: LandData) {
  const friends = company(data)
  const local = nursery(data, friends, false)
  const floorAt = thickets(data, [], undefined, friends)
  return function build({ p, roots, spare }: Order): Packet {
    const mask = spare?.mask ?? new Uint8Array(2 * maskSize * maskSize)
    const near = finish(local(p.x, p.z))
    finish(contacts(mask, near, p.x, p.z, p.sun))
    const floor = finish(floorAt(p.x, p.y, p.z, p.angle, p.low))
    for (let i = 0; i < roots.length; i += 4)
      floor.roots.push(roots[i], 0, roots[i + 1], roots[i + 2], 0, 0, roots[i + 3], 0)
    finish(floorContacts(mask, floor, p.x, p.z, p.sun))
    // Stock.show walks records in order and assigns wetness per list.
    // Send four views, preserving order within each kind and every bit.
    const lists = [near.flowers, near.reeds, [floor.bracken], [floor.debris]]
    let n = 0
    const ends = lists.map(layer => {
      for (const list of layer) n += list.length
      return n
    })
    const records = spare && spare.records.length >= n ? spare.records : new Float32Array(Math.ceil(n / 4096) * 4096)
    let offset = 0
    for (const layer of lists) for (const list of layer) {
      records.set(list, offset)
      offset += list.length
    }
    return { p, mask, records, ends }
  }
}
