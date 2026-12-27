import type { V } from '../../../vessel/geometry'
import { formedTube } from '../../../port/metalwork'
import { signs, slab, vertical } from '../../../citykit/civic/fabrication'
import { bentRail, tint } from '../../../citykit/civic/joinery'
import { type Yard, timber, heartwood, brass, steel } from './yard'
import { light, lunch, tea } from './service'

// Bent laminations are deeper than the outer skin. The bevel of each
// end plate is cut to meet the same pitched curve as the central member.
function rafters(s: Yard) {
  const { g, m, fine, mid } = s
  const x = -5.42,
    span = 9.43
  const y = (z: number) => 3.971 - (z + 0.93) ** 2 * 0.064
  const curve = (drop: number) => {
    const n = fine ? 16 : mid ? 6 : 3
    return Array.from({ length: n + 1 }, (_, i): [number, number] => {
      const z = -5.02 + (7.11 * i) / n
      return [y(z) - drop, z]
    })
  }
  bentRail(g, s.ice ? m.panel : m.inlay, heartwood, x, span, curve(0), 0.117)
  for (const a of [-9.618, -1.117]) {
    if (mid) bentRail(g, heartwood, m.frame, a, 0.253, curve(0.104), 0.242)
    for (const z of [-4.16, 1.08]) {
      const h = y(z) - (mid ? 0.28 : 0.113)
      if (!fine) {
        g.box(m.frame, [a, h / 2, z], [0.295, h, 0.326])
        continue
      }
      slab(g, m.seam, [a, 0.062, z], 0.491, 0.124, 0.523, 0.087)
      slab(g, m.trim, [a, 0.117, z], 0.442, 0.075, 0.481, 0.064)
      g.loft(
        m.frame,
        [
          [0.145, 0.174, 0.165, 0.033],
          [0.38, 0.154, 0.14, 0.028],
          [h - 0.274, 0.114, 0.1, 0.02],
          [h, 0.161, 0.13, 0.025],
        ],
        [a, 0, z],
        vertical,
      )
      const sign = z < 0 ? 1 : -1
      const toe: V = [a, h - 0.841, z],
        head: V = [a, y(z + sign * 1.07) - 0.307, z + sign * 1.07]
      g.beam(m.frame, toe, head, 0.143, 0.142, 0.014)
      for (const k of signs) {
        const b = a + k * 0.163
        g.beam(
          timber,
          [b, h - 0.89, z],
          [b, y(z + sign * 1.14) - 0.228, z + sign * 1.14],
          0.155,
          0.082,
          0.009,
        )
        g.pipe(brass, [b - k * 0.122, h - 0.876, z], [b + k * 0.049, h - 0.876, z], 0.045, 10)
        g.pipe(
          steel,
          [b - k * 0.122, head[1] + 0.014, head[2]],
          [b + k * 0.049, head[1] + 0.014, head[2]],
          0.035,
          10,
        )
      }
    }
    if (fine)
      for (const k of signs) {
        bentRail(g, m.trim, m.frame, a + k * 0.128, 0.045, curve(0.183), 0.047)
      }
  }
  if (!mid) return
  // A single collector runs to the back. The downpipe bends in under
  // the eave and is clipped to the outside of the wet column.
  if (fine) {
    bentRail(g, timber, m.frame, x, 0.218, curve(0.105), 0.238)
    for (const k of signs) {
      bentRail(g, m.frame, m.trim, x + k * span * 0.5, 0.064, curve(-0.015), 0.143)
      bentRail(g, brass, m.frame, x + k * span * 0.5, 0.079, curve(0.066), 0.024)
    }
    for (let i = 0; i < 11; i++) {
      const z = -4.7 + 0.583 * i
      g.box(tint(timber, 0.841 + 0.015 * i), [x, y(z) - 0.137, z], [span - 0.105, 0.067, 0.117], 0.009)
    }
    const b = -9.888
    g.pipe(m.frame, [x - span * 0.5, 2.823, -5.012], [x + span * 0.5, 2.823, -5.012], 0.112, 12)
    formedTube(
      g,
      steel,
      [
        [b, 2.83, -5.012],
        [b, 2.57, -5.012],
        [b, 2.459, -4.16],
        [b, 0.147, -4.16],
      ],
      0.067,
      0.127,
      10,
    )
    g.pipe(m.frame, [b, 0.013, -4.16], [b, 0.268, -4.16], 0.104, 12)
    for (const h of [0.667, 2.179]) {
      g.box(m.frame, [b + 0.12, h, -4.16], [0.272, 0.062, 0.135], 0.008)
      g.pipe(brass, [b, h - 0.049, -4.16], [b, h + 0.049, -4.16], 0.081, 12)
    }
  }
  // Separate pendant rails span the two bays. Keep the low edge
  // above standing height even at the end beside the visitor.
  for (const a of [-7.493, -3.38]) {
    for (const k of signs)
      g.pipe(
        m.frame,
        [a + k * 1.184, 2.854, -1.329],
        [a + k * 1.184, 3.89, -1.329],
        0.023,
        fine ? 9 : 4,
      )
    light(s, a, 2.912, -1.329, 2.721)
  }
}

function feast(s: Yard) {
  const { g, m, mid, fine } = s
  const x = -6.285,
    z = -1.415,
    w = 4.94
  if (!mid) {
    g.box(heartwood, [x, 0.402, z], [w, 0.804, 1.074])
    return
  }
  if (!fine) {
    g.box(timber, [x, 0.761, z], [w, 0.088, 1.07])
    for (const k of signs) {
      g.box(heartwood, [x, 0.457, z + k * 0.917], [w - 0.274, 0.077, 0.433])
      g.box(m.frame, [x + k * 1.733, 0.377, z], [0.181, 0.754, 1.013])
      g.box(m.frame, [x + k * 1.733, 0.312, z], [0.164, 0.118, 2.183])
      for (const v of signs) g.box(m.frame, [x + k * 1.733, 0.39, z + v * 0.917], [0.142, 0.107, 0.171])
    }
    return
  }
  // Feet are anchored to the walk. The cantilevered seat brackets are
  // tenoned into each trestle, leaving both ends clear to slide in.
  for (const a of [x - 1.733, x + 0.072, x + 1.733]) {
    slab(g, m.trim, [a, 0.052, z], 0.321, 0.076, 1.364, 0.081)
    for (const k of signs) {
      g.beam(m.frame, [a, 0.081, z + k * 0.462], [a, 0.695, z + k * 0.268], 0.153, 0.142, 0.012)
      g.beam(m.frame, [a, 0.139, z + k * 0.406], [a, 0.349, z + k * 0.983], 0.09, 0.103, 0.01)
      g.box(brass, [a, 0.362, z + k * 0.917], [0.147, 0.081, 0.371], 0.012)
    }
    g.box(m.frame, [a, 0.669, z], [0.177, 0.125, 1.014], 0.008)
    g.pipe(steel, [a, 0.685, z - 0.53], [a, 0.685, z + 0.53], 0.041, 10)
  }
  for (let i = -3; i <= 3; i++) {
    const top = tint(timber, 1 + 0.091 * Math.sin(17 * i))
    g.box(top, [x, 0.762, z + 0.154 * i], [w, 0.086, 0.147], 0.008)
  }
  for (const k of signs) {
    g.box(m.frame, [x, 0.413, z + k * 0.917], [w - 0.406, 0.036, 0.39], 0.009)
    for (let i = -1; i <= 1; i++) {
      const plank = i ? timber : heartwood
      g.box(plank, [x, 0.462, z + k * 0.917 + i * 0.147], [w - 0.274, 0.068, 0.138], 0.008)
    }
  }
  lunch(s, x - 0.83, 0.805, z + 0.208)
  lunch(s, x + 1.416, 0.805, z - 0.198)
}

export function lodge(s: Yard) {
  rafters(s)
  s.w.heatedFloor(() => {
    feast(s)
    tea(s)
  })
}
