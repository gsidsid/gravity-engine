import { metal } from '../../port/metalwork'
import { plans, type Unit } from '../../urban/fronts/plans'
import sizes from '../../urban/fronts/sizes.json' with { type: 'json' }
import type { Site } from '../../urban/fronts/site'
import { shopDepth, upstand } from '../fitout/refectoryKit'
import type { Collector } from '../tenants/returnsFilm'
import type { ReturnLight } from '../tenants/returnsPlan'

// The weather line is recessed 14 mm from the face of the masonry.
// Derive both render passes from the same shop datum. The hall units
// turn through opposite right angles at the ends of the portico.
const seat = .014
export function galleryWalls(id: number) {
  const [u, v] = sizes[id]
  return { edge: u - 1.71, side: 4.26, back: -v + 2.124, front: v - plans[id].porch }
}

export function shopWindow(w: number, hand: number) {
  return { store: -hand * w * .174, wide: Math.min(11.81, w * .396) }
}

function casement([name, trade]: Unit, width: number, low: number): ReturnLight {
  const span = width - .143
  // Leave a broad sightline into the kitchen. Place a narrow fixed
  // leaf against the return for the controller and take-up reel.
  const lowWindow = trade === 'cafe' || trade === 'kitchen'
  const count = Math.max(2, Math.ceil(span / (lowWindow ? 3.35 : 2.53)))
  const bars = [0]
  for (let j = 1; j < count; j++) {
    const station = j / count
    const delta = name === 'PANTRY' || name === 'SLIPWARE' ? .37 :
      name === 'DINING' ? -.35 : lowWindow ? -.22 : .12
    bars.push(station + (station > .5 ? delta : -delta) / span)
  }
  bars.push(1)
  const base = low + .011
  return { name, wall: 0, glass: 0, back: 0, liner: 0,
    span, sill: base - .031, head: 3.218, height: 3.194 - base,
    hatch: -1, bars, display: trade === 'counter' || name === 'COFFEE' ? 'ribbed' :
      lowWindow || name === 'PANTRY' ? 'warm' : 'work' }
}

function survey(id: number) {
  const plan = plans[id], { edge, side, front, back } = galleryWalls(id)
  const list: { panel: ReturnLight, x: number, z: number, c: number, s: number }[] = []
  for (const hand of [-1, 1]) {
    const j = hand < 0 ? 0 : 1
    for (const inner of [false, true]) {
      const unit = inner ? plan.hall[j] : plan.street[j]
      if (!shopDepth(...unit)) continue
      const { store, wide } = shopWindow(inner ? front - back : edge - side, hand)
      const panel = casement(unit, wide, upstand(...unit))
      if (inner) list.push({ panel, x: hand * (side + seat),
        z: (front + back) * .5 + hand * store, c: 0, s: -hand })
      else list.push({ panel, x: hand * (edge + side) * .5 + store,
        z: front - seat, c: 1, s: 0 })
    }
  }
  return list
}
const schedule: ReturnType<typeof survey>[] = []

export function passageGlass(out: Collector, placed: Float32Array, id: number) {
  const openings = schedule[id] ??= survey(id)
  const cx = placed[0], sx = placed[8]
  // The pane batch uses an inward-facing basis and negates its local U.
  for (const { panel, x, z, c, s } of openings)
    out.set(panel, placed[12] + cx*x + sx*z, placed[13], placed[14] - sx*x + cx*z,
      sx*s - cx*c, -sx*c - cx*s)
}

const gasket = metal.elastic(0x181c1c)
const nickel = metal.satin(0x989c98)
const umber = metal.turned(0x997152)
const folded = metal.carbon(0x343738)
const bronzed = metal.turned(0x584439)

export function shopCasement(b: Site, store: number, wide: number, low: number, unit: Unit) {
  const { box, ice, dry } = b
  const { span, bars } = casement(unit, wide, low)
  const warm = unit[1] === 'cafe' || unit[1] === 'kitchen'
  const trim = ice ? nickel : warm ? bronzed : folded
  // Bed the heel on the existing sill. A detachable cap sits over the
  // thermal break and a folded rain hood projects from the top channel.
  const width = wide - .18
  box(gasket, store, low + .012, .011, width, .026, .063)
  box(gasket, store, 3.207, .016, width - .002, .047, .071)
  box(trim, store, 3.222, .072, width - .006, .069, .049)
  box(dry ? umber : folded, store, 3.242, .142, width - .012, .026, .106)
  box(nickel, store, 3.225, .188, width - .015, .017, .021)
  const foot = low + .017, rise = 3.198 - foot
  for (let i = 1; i < bars.length; i++) {
    const left = store + span * (bars[i-1] - .5)
    const right = store + span * (bars[i] - .5)
    const x = (left + right) * .5
    // Separate aluminium sill pans drain at both ends without one
    // unbroken highlight running through the post.
    box(trim, x, low + .027, .057, right - left - .052, .039, .036)
    for (const sign of [-1, 1])
      box(gasket, x + sign * ((right - left)*.5 - .142), low + .024, .075, .099, .012, .005)
    if (i === bars.length - 1) continue
    box(gasket, right, foot + rise*.5, .012, .048, rise, .066)
    box(trim, right, foot + rise*.5 - .002, .061, .033, rise - .009, .042)
    box(ice ? folded : nickel, right - .009, foot + rise*.5, .082, .005, rise - .047, .004)
    for (const y of [low + .091, 3.118]) {
      box(folded, right, y, .058, .056, .078, .06)
      box(ice ? nickel : umber, right, y, .089, .028, .036, .006)
      box(gasket, right, y, .092, .016, .005, .002)
    }
  }
}
