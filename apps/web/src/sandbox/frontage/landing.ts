import { fieldEdge, type Envelope } from './rim'
import type { Plan } from './inlay'
import { Inlay, octagon } from './inlay'
import { finish, stock } from './stock'
import { write } from './sign'
import { table, socket, footprint } from './transfer'
import { guidance, centres, leadEnd } from './guides'

export type Side = -1 | 1
const sides: Side[] = [-1, 1]

/** One rated drop-ship stand. 38 m between centre-lines leaves an 18 m
 * wing gap on a 19.9 m span. Keep the painted area outside the gear field.
 * Slanted broken bars provide cues at yaw even when the call sign is behind
 * the ship. The lamps are mounted in separate replaceable heat shields. */
export function shorthold(d: Inlay, x: number, label: string) {
  const p = (u: number, v: number): Plan => [x + u, v]
  d.cut(octagon(x, 0, 18.12, 22.6, 4.6), stock.alloy, finish.refractory)
  for (const s of sides) {
    for (const t of sides) {
      const u = s * 13.47,
        v = t * 14.2
      const section = (a: number, b: number): Plan => [x + u - s * a, v - t * b]
      d.cut(
        [section(0, 2.66), section(2.66, 0), section(3.14, 1.17), section(1.17, 3.14)],
        stock.quartz,
        finish.signal,
      )
      d.cut(
        [section(2.66, 0), section(7.28, 0), section(7.28, 1.17), section(3.14, 1.17)],
        stock.quartz,
        finish.signal,
      )
      d.cut(
        [section(0, 2.66), section(1.17, 3.14), section(1.17, 8.56), section(0, 8.56)],
        stock.quartz,
        finish.signal,
      )
      for (let i = 0; i < 2; i++) {
        const k = 9.23 + i * 0.72
        d.stroke(section(0.61, k), section(0.61, k + 0.32), 1.13, stock.quartz)
      }
    }
    d.stroke(p(s * 10.2, 0), p(s * 4.76, 0), 0.48, stock.safety)
    d.stroke(p(s * 10.2, -0.86), p(s * 10.2, 0.86), 0.304, stock.safety)
    d.stroke(p(s * 0.87, 11.13), p(s * 0.87, 6.49), 0.31, stock.safety)
    d.stroke(p(s * 0.87, -11.13), p(s * 0.87, -6.49), 0.31, stock.safety)
    d.stroke(p(s * 0.87, -11.13), p(s * 2.24, -9.76), 0.28, stock.safety)
    d.stroke(p(s * 3.8, 18.4), p(s * 10.3, 18.4), 0.284, stock.quartz)
    d.stroke(p(s * 12.16, -18.3), p(s * 4.41, -18.3), 0.76, stock.safety)
  }
  write(d, label, x, 18.4, 4.77, stock.quartz, finish.signal)
}

// Airside pedestrian and tug route. The coloured binder sits inside a
// separate anti-skid course. Ends meet into the intersecting lanes rather
// than stopping in mid-apron. Chamfers match the towing tractor turn.
function service(d: Inlay, plan: Envelope, tint: number) {
  const { id, u, v, bevel } = plan
  const long = id === 3
  const a = u - 18,
    b = v - (long ? 34 : 18)
  const k = bevel - 7.8
  // The rear gallery on R3 can accommodate component exchanges. R1
  // has the shorter walk-in lanes to suit turnaround traffic. Both use
  // the same keep-clear radius and the same deck handling standards.
  const lanes: Plan[] = [
    [-29, b],
    [-a + k, b],
    [-a, b - k],
    [-a, -b + k],
    [-a + k, -b],
    [a - k, -b],
    [a, -b + k],
    [a, b - k],
    [a - k, b],
    [29, b],
  ]
  const lay = (w: number, color: number, process: number) => {
    for (let i = 1; i < lanes.length; i++) d.stroke(lanes[i - 1], lanes[i], w, color, process)
    for (const [x, z] of lanes.slice(1, -1))
      d.cut(octagon(x, z, w / 2, w / 2, w * 0.292893), color, process)
  }
  lay(9.8, tint, finish.nonslip)
  lay(0.29, stock.safety, finish.paint)
  for (const s of sides) {
    for (const t of sides) {
      d.stroke([s * a + 4.09 * t, -b + k], [s * a + 4.09 * t, b - k], 0.174, stock.quartz)
      d.stroke([s * (a - k), b + t * 4.09], [s * 37, b + t * 4.09], 0.174, stock.quartz)
    }
    d.stroke([s * 41, b - 3.93], [s * 41, b + 3.93], 0.432, stock.quartz)
    d.stroke([s * 43, b - 3.93], [s * 43, b + 3.93], 0.179, stock.safety)
    // Rear marshalling tines. The compact centre line stays clear to
    // leave a tow route to all three seats.
    for (let j = 0; j < (long ? 4 : 3); j++) {
      const x = s * (25 + j * 8.9)
      d.stroke([x, -b + 7], [x, -b + (long ? 24 : 18)], 0.213, stock.quartz)
    }
  }
  if (long) {
    d.cut(octagon(0, -b - 14, 62, 8.64, 3.1), stock.alloy, finish.nonslip)
    d.stroke([-47, -b - 17], [47, -b - 17], 0.24, stock.safety)
    d.stroke([-47, -b - 11], [47, -b - 11], 0.24, stock.safety)
    write(d, 'R3', 0, -b - 14, 4.3, stock.casing)
    // Crews on this lane work behind the vehicles, protected by a
    // broad strip holding the lifting gear clear of the aircraft.
    d.cut(octagon(0, b + 14, 50, 6.3, 3.1), stock.alloy, finish.nonslip)
    d.stroke([-40, b + 14], [40, b + 14], 0.27, stock.safety)
    for (const s of sides) d.stroke([s * 29, b], [s * 29, b + 14], 0.27, stock.safety)
  }
  return sides.map((s): Plan => [29 * s, b])
}

function arrival(d: Inlay, plan: Envelope) {
  const transit = plan.id === 3
  const quartz = stock.quartz
  // A single, uninterrupted landing court with load paths extending
  // through the drain field. Centre of mass stays on the charted mark.
  d.cut(octagon(0, 0, 66.35, transit ? 41.8 : 34.11, 11.83), stock.ceramic, finish.plate)
  for (const [i, x] of centres.entries()) {
    shorthold(d, x, ['A', 'B', 'C'][i])
    const endpoint = leadEnd(plan.id)
    for (const s of sides) {
      const rail = x + s * 15.04
      d.stroke([rail, 26], [rail, endpoint], 0.378, quartz)
      d.stroke([rail, -25], [rail, -29], 0.613, stock.safety)
    }
    if (!x) continue
    // Keep the high-contrast identifier clear in the pilot's approach
    // corridor. The centre lane has lead-in lights either side of it.
    for (let j = 0; j < 3; j++) d.stroke([x, 28 + j * 12], [x, 34 + j * 12], 0.494, quartz)
    for (const t of sides) d.stroke([x, 62], [x + t * 3.01, 65.4], 0.53, quartz)
  }
  write(d, 'R' + plan.id, 0, 52, transit ? 15.23 : 16.01, quartz, finish.signal)
  for (const s of sides) {
    // The two amber crosswind restraints lie on the upwind side only.
    d.stroke([s * 9.73, -28.3], [s * 51, -28.3], 1.04, stock.safety)
    d.stroke([s * 9.73, -30.41], [s * 51, -30.41], 0.278, stock.safety)
    const u = transit ? 75 : 70
    const z = transit ? -60 : -51
    d.stroke([s * u, -21], [s * u, 28], 1.44, stock.coolant)
    d.stroke([s * u, -20], [s * (u - 8), -28], 1.44, stock.coolant)
    d.stroke([s * 8.3, z], [s * 54, z], 0.64, stock.quartz)
    d.stroke([s * 8.3, z + 1.51], [s * 54, z + 1.51], 0.31, stock.quartz)
    for (let j = 0; j < 3; j++)
      d.stroke([s * (54 + 2.3 * j), z - 1.2], [s * (52 + 2.3 * j), z + 2.6], 0.944, stock.casing)
  }
}

function heavy(d: Inlay, plan: Envelope) {
  // Thermal island and blast shoulders are sized to the lift region.
  // There is no drop-ship compartment in the carrier exhaust field.
  const r = plan.radius
  d.cut(octagon(0, 0, r + 12, r + 15, 39), stock.alloy, finish.plate)
  d.cut(octagon(0, 0, r - 7, r - 8, 32), 0x3d4a50, finish.thermal)
  for (const s of sides) {
    for (const t of sides) {
      // Balanced landing brackets are separate from the outer jet
      // hazard chevrons. These are the carrier pilot's roll reference.
      const corner = (a: number, b: number): Plan => [s * (68 - a), t * (67 - b)]
      d.cut(
        [corner(0, 15), corner(15, 0), corner(16.36, 3.3), corner(3.3, 16.36)],
        stock.quartz,
        finish.signal,
      )
      d.cut(
        [corner(15, 0), corner(37, 0), corner(37, 3.3), corner(16.36, 3.3)],
        stock.quartz,
        finish.signal,
      )
      d.cut(
        [corner(0, 15), corner(3.3, 16.36), corner(3.3, 39), corner(0, 39)],
        stock.quartz,
        finish.signal,
      )
      for (let i = 0; i < 3; i++) {
        d.stroke(corner(0.8, 42 + i * 2.3), corner(0.8, 42.97 + i * 2.3), 1.6, stock.casing)
        d.stroke(corner(40 + i * 2.3, 0.8), corner(41 + i * 2.3, 0.8), 1.6, stock.casing)
        d.stroke([s * (78 + i * 4), t * 71], [s * (71 + i * 4), t * 78], 2.1, stock.safety)
      }
      // Load datum, with clear teeth for yaw and position alignment.
      d.stroke([s * 9.58, t * 3.2], [s * 27.17, t * 3.2], 0.93, stock.safety)
      d.stroke([s * 9.58, t * 3.2], [s * 9.58, t * 5.03], 0.93, stock.safety)
      d.stroke([s * 1.66, t * 11.47], [s * 1.66, t * 29.31], 0.93, stock.safety)
      d.stroke([s * 1.66, t * 29.31], [s * 5.72, t * 25.25], 0.93, stock.safety)
    }
    d.stroke([s * 35, 0], [s * 56, 0], 2.1, stock.quartz)
    d.stroke([s * 56, -6], [s * 56, 6], 1.56, stock.quartz)
    d.stroke([s * 22.6, 81], [s * 22.6, 137], 0.53, stock.quartz)
    d.cut(
      [
        [s * 94, -59],
        [s * 104, -49],
        [s * 104, 49],
        [s * 94, 59],
      ],
      stock.safety,
    )
    d.stroke([s * 99, -41], [s * 99, 41], 0.57, stock.alloy)
    for (const t of sides) {
      d.stroke([s * 43, t * 99], [s * 72, t * 99], 2.06, stock.casing)
      d.stroke([s * 71.4, t * 99.4], [s * 88, t * 82.8], 2.06, stock.casing)
    }
  }
  write(d, 'LIFT', 0, -49, 10.2, stock.quartz, finish.signal)
  write(d, 'R2', 0, 102, 23.4, stock.quartz, finish.signal)
}

export function markings(plan: Envelope, seed: number) {
  const deck = new Inlay(fieldEdge(plan), stock.mineral)
  const sockets = guidance(plan.id)
  // Recoating history changes the colour of the road binder. The site
  // survey, rated spans, lanes and sight lines do not depend on chance.
  const treatment = Math.imul(seed + plan.id, 0x9e3779b1) >>> 30
  const lifts = service(deck, plan, [0x555958, 0x515759, 0x575d5d, 0x515857][treatment])
  if (plan.id === 2) heavy(deck, plan)
  else arrival(deck, plan)
  for (const { x, z } of sockets) deck.cut(octagon(x, z, 0.76, 0.45, 0), null)
  const outlets: Plan[] = []
  for (const s of sides) {
    const x = s * (plan.id === 2 ? 116 : 64)
    for (const t of sides) outlets.push([x, t * (plan.id === 2 ? 47 : 17.38)])
  }
  for (const p of lifts) deck.cut(footprint(table, p), null)
  for (const p of outlets) deck.cut(footprint(socket, p), null)
  return { deck, sockets, lifts, outlets }
}
