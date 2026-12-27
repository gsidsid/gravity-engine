import { type V } from '../../../vessel/geometry'
import { tile } from '../../../port/kit'
import { tug } from '../../../citykit/mobility/tug'
import { shore } from '../../../citykit/mobility/shore'
import { rescue } from '../../../citykit/mobility/rescue'
import { tractor } from '../../quays/tractor'
import { type Yard, sides, zinc, ink, rib, bronze } from '../works'
import boxes from './clearance.json' with { type: 'json' }

// A quarter-turn in the deck frame. Preserve the local finish, AO records,
// surveyed sheets and pilot lamps of the installed library piece.
function mount(d: Yard, x: number, z: number, c: number, s: number, k: number, draw: () => void) {
  const { g, t } = d
  const start = t.pos.length,
    ring = t.rounds.length,
    face = g.faces.length,
    lamp = g.lamps.length
  draw()
  const point = ([u, h, v]: V): V => [x + k * (u * c + v * s), h * k, z + k * (v * c - u * s)]
  for (let i = start; i < t.pos.length; i += 3) {
    const u = t.pos[i],
      v = t.pos[i + 2],
      a = t.norm[i],
      b = t.norm[i + 2]
    t.pos[i] = x + k * (u * c + v * s)
    t.pos[i + 1] *= k
    t.pos[i + 2] = z + k * (v * c - u * s)
    t.norm[i] = a * c + b * s
    t.norm[i + 2] = b * c - a * s
  }
  for (let i = ring; i < t.rounds.length; i++) {
    const item = t.rounds[i]
    item.at = point(item.at)
    item.radius *= k
  }
  for (let i = face; i < g.faces.length; i++) {
    const item = g.faces[i],
      [a, b, r] = item.normal
    item.p = item.p.map(point)
    item.normal = [a * c + r * s, b, r * c - a * s]
  }
  for (let i = lamp; i < g.lamps.length; i++) g.lamps[i].at = point(g.lamps[i].at)
}

function equipment(d: Yard, s: number) {
  const { t, g, theme, fine, box, lip, p, glass, feature, light } = d
  const index = s === 1 ? 1 : 0
  const [a, b] = boxes[7 + index]
  // The baggage train has a 3.305 m aft offset to the centre of its
  // swept rectangle. Keep its whole articulated length inside the bay.
  mount(d, a - 3.305 * 0.88 * s, b, 0, -s, 0.88, () => {
    tractor(g, theme, false)
    if (fine) tractor(g, theme, true)
  })
  const [x, z] = boxes[9 + index]
  const [r, v] = boxes[17 + index]
  if (fine) {
    // The two power couplings face each other on the same datum, 1.47
    // and .52 metres from their asset origins.
    mount(d, x, z + 0.52 * s, s, 0, 1, () => tug.draw(g, theme, false))
    mount(d, x, z - 1.47 * s, s, 0, 1, () => shore.draw(g, theme, false))
    mount(d, r, v, 1, 0, 1, () => rescue.draw(g, theme, false))
    return
  }
  box(lip, x, 0.344, z + 0.52 * s, 1.322, 0.423, 2.71)
  box(feature, x, 0.801, z + 0.939 * s, 1.278, 0.53, 1.299)
  box(glass, x, 1.246, z + 0.938 * s, 1.164, 0.527, 1.224)
  box(p.rib, x, 1.558, z + 0.938 * s, 1.341, 0.132, 1.357)
  for (const side of sides)
    for (const j of sides)
      t.pipe(
        ink,
        [x + side * 0.41, 0.303, z + 0.52 * s + j * 0.827],
        [x + side * 0.737, 0.303, z + 0.52 * s + j * 0.827],
        0.303,
        8,
      )
  box(rib, x, 0.973, z - s * 1.468, 0.92, 1.946, 0.88)
  box(light, x, 1.416, z - s * 1.018, 0.663, 0.09, 0.032)
  box(feature, r, 1.009, v, 0.903, 2.018, 0.473)
  box(light, r, 1.743, v + 0.24, 0.667, 0.123, 0.044)
}

// Retractable power and purge lines on the protected side of the deck.
// Cooling hoses are paid out towards the aircraft, clear of the cart road.
function dock(d: Yard, index: number) {
  const { g, t, box, hull, feature, mid, fine, service, p, lip, light } = d
  const [x, z, u, v] = boxes[index],
    s = Math.sign(x)
  box(rib, x, 0.121, z, 2 * u - 0.136, 0.242, 2 * v - 0.092)
  box(service, x, 0.912, z, 3.935, 1.454, 23.611)
  for (let k = -1; k <= 1; k++) {
    const q = z + 7.83 * k
    box(hull, x, 1.837, q, 4.172, 0.574, 7.393, mid ? 0.169 : 0)
    box(ink, x + 2.053 * s, 1.111, q, 0.363, 1.556, 6.472)
    box(light, x + 2.249 * s, 1.537, q, 0.071, 0.247, 4.84)
    if (!mid) continue
    for (const m of sides) box(lip, x + 1.924 * s, 0.946, q + m * 3.31, 0.683, 1.679, 0.471)
    g.face(tile.vent, x - s * 2.049, 0.88, q, 6.261, 1.052, -s, 0x434a4a)
    for (const j of [-1, 0, 1]) {
      const a = q + j * 1.884
      const p0: V = [x + 1.652 * s, 0.865, a],
        p1: V = [x + 2.343 * s, 0.865, a]
      t.pipe(feature, p0, p1, 0.534, fine ? 14 : 7)
      t.pipe(p.frame, p1, [x + 2.387 * s, 0.865, a], 0.412, fine ? 14 : 7)
      if (!fine) continue
      t.pipe(zinc, [x + 2.372 * s, 0.865, a], [x + 2.442 * s, 0.865, a], 0.255, 12)
      t.pipe(ink, [x + 2.435 * s, 0.865, a], [x + 2.467 * s, 0.865, a], 0.171, 12)
      box(lip, x, 2.094, a, 3.314, 0.104, 1.547, 0.022)
      box(rib, x, 2.169, a, 1.877, 0.077, 0.563)
      t.pipe(bronze, [x - 0.563, 2.216, a], [x + 0.563, 2.216, a], 0.073, 8)
      for (const sign of sides) box(zinc, x + 0.554 * sign, 2.224, a, 0.155, 0.168, 0.271)
    }
  }
}

export function service(d: Yard) {
  for (const s of sides) {
    dock(d, s < 0 ? 11 : 12)
    if (d.mid) equipment(d, s)
  }
}
