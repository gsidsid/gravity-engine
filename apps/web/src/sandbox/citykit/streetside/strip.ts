import type { PortTheme } from '../../berths/reserve'
import type { Ward, Capital } from '../../urban/chart'
import type { Piece, Seat } from '../../urban/fittings'
import { way, across } from '../../urban/pavement/surface'
import { roll } from '../mobility/abrasion/places.ts'
import { duty, municipalPrefix } from './register.ts'
import { vergeDuty, type Verge } from './verge.ts'
import { conditions } from './district.ts'
import type { Service } from './services.ts'

type SeatPiece = (p: Piece, x: number, z: number, turn: number) => boolean
type Duty = Service['category']

export function streetInventory(entries: Map<string, Piece>) {
  const pieces = new Map<Duty, Piece>()
  for (const [id, category] of duty) {
    const p = entries.get(id)
    if (!p) continue
    // These have measured bodies at both distances. Never change from
    // a generic litter bin into a transformer as the player approaches.
    p.far = g => p.build(g, false)
    p.sameBody = true
    p.radius = 204
    pieces.set(category, p)
  }
  const verge = new Map<Verge, Piece[]>()
  for (const [id, kind] of vergeDuty) {
    const p = entries.get(id)
    if (!p) continue
    // Thin infill needs neither a proxy building nor an entrance slab.
    // Its published mounting and service apron stay at pavement level.
    p.floor = false
    p.radius = kind === 'notice' ? 125 : kind === 'heave' ? 68 : kind === 'cartons' ? 47 : 48
    const drawings = verge.get(kind) ?? []
    drawings.push(p)
    verge.set(kind, drawings)
  }
  return { pieces, verge }
}

type Strip = { xAxis: boolean; side: number; direction: number; low: number;
  high: number; gate: number; reach: number; turn: number; seed: number }

/** Work with the exact three ordinates used by furnish. The public face
 * looks away from traffic, into the uninterrupted walk along the leases.
 * The operating apron and the 1.83 m through-walk are separate clearances. */
export function serviceStrips(w: Ward, street: number, cross: number, key: number) {
  const strips: Strip[] = []
  const spiral = Math.floor(roll(key, 52) * 8)
  for (let j = 0; j < 8; j++) {
    const i = (spiral + 3 * j) % 8
    const xAxis = !(i & 1), side = i & 2 ? 1 : -1, direction = i & 4 ? 1 : -1
    const low = (xAxis ? way : across) + .172
    const high = (xAxis ? street : cross) - 1.83
    const gate = xAxis ? 12.64 : 9.28, reach = xAxis ? w[2] - 27 : w[3] - 10
    if (reach - gate < 5 || high - low < .65) continue
    const turn = xAxis ? (side === 1 ? 0 : 2) : side === 1 ? 1 : 3
    strips.push({ xAxis, side, direction, low, high, gate, reach, turn, seed: key ^ (i + 17) * 97 })
  }
  return strips
}

function findSlot(p: Piece, strip: Strip, id: number, seats: Seat[], ground: SeatPiece) {
  const { xAxis, low, high, side, gate, reach, direction, turn, seed } = strip
  const [margin, back, front] = p.clear
  const width = p.width + 2 * margin, spare = high - low - p.depth - front - back
  if (spare < 0 || reach < gate + width) return false
  // Debris gathers in the wind shadow at the edge. The drainage
  // grating also has to stay at the gutter, well clear of foundations.
  const kind = vergeDuty.get(p.id)
  const apron = kind === 'basin' ? 0 : kind === 'cartons' ? .087 : .43
  const inward = low + back + .5 * p.depth + Math.min(apron, spare * .3)
  const span = reach - gate - width, offset = roll(seed, 91 + id)
  const steps = Math.min(10, Math.ceil(span / 5) + 1)
  for (let i = 0; i < steps; i++) {
    const at = direction * (gate + .5 * width + ((offset + i * .618033989) % 1) * span)
    const x = xAxis ? at : side * inward
    const z = xAxis ? side * inward : at
    const category = duty.get(p.id)
    if (category && seats.some(s => {
      if (s.y > .08 || Math.abs(x - s.x) > 28 || Math.abs(z - s.z) > 28) return false
      const other = s.piece.id
      if (other.startsWith(municipalPrefix)) return true
      if (category === 'power') return /transformer|switchgear|rectifier|feeder-bank/.test(other)
      if (category === 'post') return /letters-box|parcel|dispatch-rack/.test(other)
      return /bin-|refuse|ash-trap|recycler/.test(other)
    })) continue
    if (ground(p, x, z, turn)) return true
  }
  return false
}

// A neighbourhood may need a post counter and a power terminus. A yard
// may need a compactor. Give the curb to the shops, stops, column seats,
// crossings and booked repair teams first. This pass can fill a gap only.
export function streetServices(
  theme: PortTheme, kit: ReturnType<typeof streetInventory>, city: Capital, w: Ward,
  street: number, cross: number, seats: Seat[], ground: SeatPiece,
) {
  if (w[10] >= 12) return
  const block = conditions(theme, city, w)
  const { key, freight, managed, outskirts } = block
  const strips = serviceStrips(w, street, cross, key)
  if (!strips.length) return
  const preference: Duty[] = freight ? ['power', 'waste', 'post'] : ['post', 'power', 'waste']
  const rate = { power: freight ? .76 : .29, post: freight ? .2 : managed ? .41 : .57,
    waste: freight ? .61 : outskirts ? .43 : .22 }
  let used = 0
  const cursor = Math.floor(roll(key, 446) * 3)
  for (let j = 0; j < 3 && used < 2; j++) {
    const id = (j + cursor) % 3
    const purpose = preference[id], piece = kit.pieces.get(purpose)
    if (!piece || roll(key, 611 + id) >= rate[purpose]) continue
    for (let i = 0; i < strips.length; i++) {
      if (findSlot(piece, strips[i], id, seats, ground)) {
        used++
        strips.splice(i, 1)
        break
      }
    }
  }

  // A cleared transfer core, inhabited quarters and a worn freight
  // estate share the same survey, but different upkeep. Skip sites
  // without the surveyed room. Furniture never displaces an entry.
  function assign(kind: Verge, id: number, probability: number, edition?: number) {
    if (!strips.length || roll(key, 1130 + id) >= probability) return
    const series = kit.verge.get(kind)
    if (!series?.length) return
    const variant = edition ?? Math.floor(roll(key, 1306 + id) * series.length)
    const p = series[variant]
    if (!p) return
    const start = Math.floor(roll(key, 1467 + id) * strips.length)
    for (let j = 0; j < strips.length; j++) {
      const i = (j + start) % strips.length
      if (!findSlot(p, strips[i], id, seats, ground)) continue
      strips.splice(i, 1)
      return
    }
  }
  const { wear, dry, salt } = block
  assign('basin', 4, salt ? .62 : dry ? .23 : .52)
  if (salt || !wear) return
  const neglected = !managed && outskirts && wear > (dry ? .51 : .392)
  const notice = roll(key, 1504)
  // The third sheet alone carries unsanctioned marks. Use the intact,
  // working sign close to the centre and around managed facilities.
  const issue = neglected && notice < wear * .71 ? 2 :
    !managed && notice < wear * .92 ? 1 : 0
  assign('notice', 5, freight ? .19 : outskirts ? .163 : .055, issue)
  if (managed || wear < .247) return
  assign('heave', 6, wear * (dry ? .33 : .197))
  if (neglected) assign('cartons', 7, wear * (freight ? .512 : .328))
}
