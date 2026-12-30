import { metal } from '../../port/metalwork'
import type { Coating } from '../../vessel/geometry'
import { stud } from '../cladding/reveals'
import type { WeatherFace, WeatherOpening } from './weather'

const clay = metal.grit(0xa56146)
const firebrick = metal.ceramic(0x793d2d)
const iron = metal.carbon(0x352e2c)
const sand = metal.grit(0xb49773)
const bronze = metal.satin(0x97674b)

// Find a continuous run of supports exposed to the sun. Some apartments
// have another wing crossing them or solid piers less than a metre away.
// Leave those bays in shade and take the full projection in the open bay.
function exposure(f: WeatherFace, o: WeatherOpening, bearings: number[]) {
  const [x, , z] = f.point(0, 0, 0)
  const banks = f.site.wings.filter(([l, r, , front, low, high]) =>
    front > z && low < o.high && high > o.sill && l < x + o.right && r > x + o.left)
  const clearance = (l: number, r: number) => {
    let d = Math.min(2.53, f.setback * .74)
    for (const [a, b, back] of banks) {
      if (a < x + r + .53 && b > x + l - .53) d = Math.min(d, back - z - .73)
    }
    return d
  }
  let first = 0, last = 0, start = 0
  for (let i = 1; i < bearings.length; i++) {
    if (clearance(bearings[i - 1], bearings[i]) < .39) start = i
    if (bearings[i] - bearings[start] > bearings[last] - bearings[first]) {
      first = start
      last = i
    }
  }
  if (first === last) return
  return { first, last, reach: clearance(bearings[first], bearings[last]) }
}

const bevel = (h: number) => Math.min(h * .32, .187)

// A deep shelf with a replaceable wear strip below the leading arris.
// The clipped nose keeps a distinct upper highlight in raking light.
function shelf(f: WeatherFace, l: number, r: number, y: number, h: number,
  reach: number, rear: number, cap: Coating, edge: Coating) {
  const { site, point, n } = f
  const t = site.g.g
  const k = bevel(h)
  const cheek = (x: number) => [
    point(x, y, rear), point(x, y, -reach + k), point(x, y - k, -reach),
    point(x, y - h, -reach), point(x, y - h, rear),
  ]
  const a = cheek(l), b = cheek(r)
  t.face(a, site.soffit, [-1, 0, 0])
  t.face(b, iron, [1, 0, 0])
  t.face([a[0], a[1], b[1], b[0]], cap, [0, 1, 0])
  t.face([a[1], a[2], b[2], b[1]], bronze, n)
  t.face([a[2], a[3], b[3], b[2]], edge, n)
  t.face([a[3], a[4], b[4], b[3]], iron, [0, -1, 0])
  t.face([a[4], a[0], b[0], b[4]], site.soffit, [0, 0, -1])
}

// The narrowest two adjacent bearings flank the wet wall. Sheltered
// court buildings draw through that duct. Low blocks shade the sleeping
// bay instead, leaving the wide living room open beneath the overhang.
export function sunRooms(f: WeatherFace, o: WeatherOpening, bearings: number[]): boolean {
  const { site, point, facing } = f
  const { p, near, lod } = site
  const { sill, high, floors, storey, depth } = o
  if (f.setback < .54 || bearings.length < 4) return false
  const run = exposure(f, o, bearings)
  // A fully sheltered wall needs no further shade. The generic visor
  // would project into the wing already standing across the windows.
  if (!run) return true
  const { first, last, reach } = run
  let duct = 0
  for (let i = 1; i < bearings.length - 1; i++) {
    if (bearings[i + 1] - bearings[i] < bearings[duct + 1] - bearings[duct]) duct = i
  }
  const court = site.lease.line === 'portico'
  const side = facing ? 1 : -1
  const bay = court ? duct : floors <= 5 ? duct - side : duct + side
  const slot = Math.max(first, Math.min(last - 1, bay))
  const a = bearings[slot], b = bearings[slot + 1]
  const l = bearings[first] - .361, r = bearings[last] + .361
  const crest = high - .284
  const lower = Math.max(1, Math.floor(floors * (court ? .32 : .414)))
  const floor = sill + lower * storey + .277
  const h = court ? .739 : .574
  const width = Math.min(.532, (b - a) * .147)
  const head = crest - h
  const clear = head - floor
  if (clear < .82) return false
  const finish = court ? firebrick : clay
  // Keep the two ledges and their pair of supports at skyline range.
  if (!lod) {
    for (const y of [crest, floor]) {
      f.ledge(y === crest ? sand : site.deck, l, r, y, -reach, 0, true)
      f.wall(y === crest ? finish : site.concrete, l, r, y - h, y, -reach)
      f.ledge(iron, l, r, y - h, -reach, 0, false)
      f.side(l, y - h, y, -reach, 0, iron, -1)
      f.side(r, y - h, y, -reach, 0, iron, 1)
    }
    for (const x of [a, b]) {
      const u = x - width / 2, v = x + width / 2, front = -.81 * reach
      f.wall(p.flank, u, v, floor, head, front)
      f.side(u, floor, head, front, 0, iron, -1)
      f.side(v, floor, head, front, 0, iron, 1)
    }
    return true
  }

  // Cast cheeks extend into the posts. They end within the two slabs,
  // leaving the original balcony guards and recessed windows behind.
  const web = depth * .193
  shelf(f, l, r, crest, h, reach, web, sand, finish)
  shelf(f, l, r, floor, h, reach, web, site.deck, site.concrete)
  for (const i of [slot, slot + 1]) {
    const x = bearings[i], rear = depth * .169
    stud(f, x, floor - .139, head + .171, width, -.81 * reach, rear, p.flank)
    // The outer bearings are behind the reveal. Close the exposed back
    // of the end cheek where no existing post fills its channel.
    if (i === 0 || i === bearings.length - 1) {
      site.g.g.face(f.quad(x - width / 2, x + width / 2, floor, head, rear), iron, [0, 0, -1])
    }
  }
  const tall = clear > 14
  if (tall) {
    const y = sill + Math.floor((floors + lower) / 2) * storey + .162
    // The intermediate awning stops at a cheek so the adjacent room
    // keeps its view down into the street or transfer court.
    const left = a - l > r - b
    shelf(f, left ? l : a - .12, left ? b + .12 : r, y, .46, reach * .691, web, sand, iron)
  }
  // Open space between the baffles is functional. The outer knife
  // takes blowing sand while the recessed second blade traps the fines.
  const pitch = Math.min(clear / 3.4, court ? .93 : 1.35)
  const blade = (y: number, fine: boolean) => {
    shelf(f, a + .036, b - .036, y, pitch * (fine ? .174 : .382),
      (fine ? .546 : .949) * reach, .07, fine ? bronze : finish, fine ? iron : site.lining)
  }
  for (let i = 0; i < (tall ? 2 : 3); i++) {
    const y = head - (i + .318) * pitch
    blade(y, false)
    if (near) blade(y - .638 * pitch, true)
  }
  if (!near) return true
  if (tall) {
    for (let i = 0; i < 3; i++) {
      const y = floor + (i + 1.1) * pitch
      blade(y, false)
      blade(y - .638 * pitch, true)
    }
  }
  // The end bearings have no projecting posts. Short steel corbels
  // return both overhangs to the masonry on either side of the windows.
  const t = site.g.g
  for (const y of [crest, floor]) {
    for (const x of [bearings[first], bearings[last]]) {
      t.box(iron, point(x, y - h * .68, depth * .476), [.394, h * .831, depth * 1.104])
    }
  }
  // Standing seams over the intermediate bearings divide the collector
  // into replaceable pans. A pale witness plate marks the service pair.
  for (let i = first + 1; i < last; i++) {
    const x = bearings[i], flat = reach - bevel(h)
    t.box(iron, point(x, crest + .018, -.5 * flat), [.116, .119, flat - .043])
  }
  for (const x of [a, b]) {
    t.box(iron, point(x, floor - h * .653, -reach), [width + .117, .264, .139])
    t.box(sand, point(x, floor - h * .665, -reach - .089), [width * .532, .127, .093])
  }
  return true
}
