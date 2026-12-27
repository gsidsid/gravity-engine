import { formedTube, metal, press } from '../../../../port/metalwork'
import { tilt, type V } from '../../../../vessel/geometry'
import { bronze, milk, seal, signs, X, Y, Z, zinc } from '../../../commons/district'
import { controls, graphite, lacquer, lamp, section, wire, type Station } from './fabric'
import { skid } from './shipment'

const primer = metal.enamel(0x954d35)
const spar = metal.satin(0x5e6a69)
const hoist = metal.amber(0xbc783b)

// A travelling bridge with two flanged end trucks. On a shallow gallery it
// straddles one load. A deeper deck extends the rails over the dispatch row.
export function gantry({ d, u, front }: Station) {
  const { box, t, fine } = d
  const half = u - 0.433,
    stroke = front + 1,
    z = -0.891 + (stroke - 0.26) * 0.415
  const rise = Math.min(0.748, 0.401 + u * 0.023),
    top = 3.724,
    base = top - rise
  const lift = -0.309 * u
  if (!d.mid) {
    box(d.accent, 0, top - rise * 0.5, z, 2 * half + 0.153, rise, 0.72)
    for (const s of signs)
      for (const dir of signs) {
        const a = half * s,
          b = dir === -1 ? -0.814 : front - 0.193
        const foot: V[] = [
          [a - 0.157, 0, b],
          [a + 0.157, 0, b],
          [a, 0, b - dir * 0.268],
        ]
        for (let j = 0; j < 3; j++) {
          const m = foot[j],
            n = foot[(j + 1) % 3]
          t.face([m, n, [a, base + 0.147, z + 0.098 * dir]], d.iron, [
            m[0] + n[0] - 2 * a,
            0,
            m[2] + n[2] - 2 * b + dir * 0.178,
          ])
        }
      }
    return
  }
  for (const s of signs) {
    const x = half * s
    box(d.iron, x, 0.076, front * 0.5 - 0.5, 0.36, 0.152, stroke - 0.103)
    box(zinc, x, 0.164, front * 0.5 - 0.5, 0.137, 0.037, stroke - 0.114)
    for (const dir of signs) {
      const a = dir === -1 ? -0.69 : front - 0.318
      const b = z + 0.164 * dir
      box(d.accent, x, 0.306, a, 0.523, 0.269, 0.586, fine ? 0.054 : 0)
      t.beam(d.iron, [x, 0.357, a], [x, base + 0.097, b], 0.182, 0.233, fine ? 0.021 : 0)
      if (!fine) continue
      for (const m of signs) {
        t.pipe(zinc, [x - 0.177, 0.27, a + 0.169 * m], [x + 0.177, 0.27, a + 0.169 * m], 0.113, 12)
        box(lacquer, x + 0.202 * m, 0.34, a, 0.084, 0.223, 0.453, 0.018)
      }
      box(zinc, x, base + 0.074, b, 0.384, 0.262, 0.284, 0.025)
      // Tapered shoe at the truck, with a visible pin outside the fork.
      const point = (f: number): V => [x, 0.357 + (base - 0.26) * f, a + (b - a) * f]
      const dy = point(0.124)[1]
      const join = point(0.124)[2]
      t.loft(
        spar,
        [
          [0.328, 0.268, 0.187, 0.028, a],
          [dy, 0.176, 0.138, 0.029, join],
          [point(0.268)[1], 0.113, 0.123, 0.023, point(0.268)[2]],
        ],
        [x, 0, 0],
        [Y, Z, X],
      )
      t.pipe(zinc, [x - 0.192, dy, join], [x + 0.192, dy, join], 0.098, 10)
      const upper = point(0.864)
      t.beam(hoist, upper, [x, base + 0.254, z], 0.176, 0.276)
      t.beam(spar, point(0.742), [x - s * 0.934, base + 0.066, z + dir * 0.227], 0.122, 0.092)
    }
    box(d.accent, x, base + 0.248, z, 0.51, 0.516, 0.843, fine ? 0.054 : 0)
    if (fine) {
      box(graphite, x, 0.473, (front - 1) * 0.5, 0.174, 0.106, stroke - 0.586)
      t.beam(
        zinc,
        [x, 0.61, -0.69 + (z + 0.69 - 0.164) * 0.082],
        [x, 0.61, front - 0.318 - (front - 0.318 - z - 0.164) * 0.082],
        0.056,
      )
    }
  }
  // Open, paired Warren webs carry the trolley. Each diagonal lands on
  // the welded flange. Preserve the clear bays on the medium mesh too.
  const bays = Math.ceil((half - 0.217) / 1.053)
  const dx = (half - 0.217) / bays
  for (const y of [top, base]) box(d.iron, 0, y, z, 2 * half - 0.305, 0.116, 0.773)
  for (const side of signs) {
    const fl = z + side * 0.277
    for (let i = -bays; i < bays; i++) {
      const x = i * dx
      const y = i % 2 ? base + 0.03 : top - 0.03
      const h = top + base - y
      const web = d.ice ? zinc : primer
      if (!fine) {
        t.face(
          [
            [x - 0.086, y, fl],
            [x + 0.086, y, fl],
            [x + dx + 0.086, h, fl],
            [x + dx - 0.086, h, fl],
          ],
          web,
          [0, 0, side],
        )
        continue
      }
      t.beam(web, [x, y, fl], [x + dx, h, fl], 0.108, 0.118)
      if (i > -bays) {
        const p = fl + side * 0.063
        t.face(
          [
            [x - 0.237, y, p],
            [x + 0.237, y, p],
            [x, y + (i % 2 ? 0.172 : -0.172), p],
          ],
          spar,
          [0, 0, side],
        )
      }
    }
    if (fine) {
      box(hoist, 0, top - 0.072, fl, 2 * half - 0.393, 0.079, 0.171)
      box(zinc, 0, base + 0.057, fl, 2 * half - 0.388, 0.056, 0.166)
    }
  }
  box(zinc, lift, base + 0.011, z, 1.81, 0.288, 0.989, fine ? 0.056 : 0)
  box(d.accent, lift, base - 0.223, z, 1.417, 0.349, 0.746, fine ? 0.053 : 0)
  lamp(d, lift + 1.833, base - 0.05, z, 1.341)
  // Hoist cables meet four anchor points on the spreader. Taut slings
  // wrap under the crate, keeping the lifting points above its centre.
  const h = 1.417
  for (const s of signs) {
    for (const k of signs) {
      const a = lift + 0.893 * s,
        b = z + 0.381 * k
      t.beam(wire, [lift + 0.494 * s, base - 0.382, z + 0.248 * k], [a, h, b], 0.031)
      if (fine) {
        t.pipe(zinc, [a, h - 0.049, b], [a, h + 0.118, b], 0.046, 10)
        t.pipe(
          d.iron,
          [lift + 0.492 * s - 0.074, base - 0.384, z + 0.247 * k],
          [lift + 0.492 * s + 0.074, base - 0.384, z + 0.247 * k],
          0.091,
          14,
        )
      }
    }
    box(d.iron, lift + 0.896 * s, h, z, 0.103, 0.112, 1.161)
    box(lacquer, lift + 0.896 * s, h - 0.528, z, 0.101, 0.089, 1.167)
    for (const k of signs) box(lacquer, lift + 0.896 * s, h - 0.247, z + 0.552 * k, 0.096, 0.587, 0.051)
  }
  // Pair of rolled, strapped rails on the travelling cradle. The formed
  // channel faces stay visible through the gaps between the two slings.
  for (const dir of signs) {
    const v = z + 0.241 * dir
    for (const y of [h - 0.478, h - 0.068]) box(spar, lift, y, v, 2.578, 0.051, 0.439)
    box(d.iron, lift, h - 0.275, v, 2.574, 0.383, 0.067)
    if (fine)
      for (const x of [lift - 1.003, lift + 1.003]) {
        box(hoist, x, h - 0.273, v + dir * 0.086, 0.07, 0.368, 0.128)
        box(zinc, x, h - 0.273, v + dir * 0.159, 0.124, 0.063, 0.044)
      }
  }
  box(d.iron, lift, h, z, 1.861, 0.109, 0.195)
  if (u > 6.28) skid(d, 0.467 * u, z, Math.min(0.57 * u, 5.148), 0.937, 'beam')
  if (front > 3.911) skid(d, lift, front - 0.89, 3.149, 0.642, 'billet')
  if (front > 5.91 && u > 7.2) skid(d, 0.331 * u, front - 1.401, 5.46, 0.948, 'receiver')
  if (!fine) return
  // A short festoon of insulated cable travels along the inboard rail.
  // Every sag ends on a hanger. Keep the loom behind the working ropes.
  const start = lift + 0.568
  const spans = Math.ceil((half - 0.164 - start) / 2.561)
  const run = (half - 0.164 - start) / spans
  for (let i = 0; i < spans; i++) {
    const x = start + run * i
    const point = (f: number): V => [x + run * f, base - 0.073 - 1.274 * f * (1 - f), z - 0.419]
    for (let j = 0; j < 4; j++) t.beam(wire, point(j / 4), point((j + 1) / 4), 0.032, 0.049)
    box(spar, x, base - 0.046, z - 0.387, 0.114, 0.139, 0.168)
  }
  box(spar, half - 0.169, base - 0.018, z - 0.362, 0.263, 0.22, 0.203)
  for (const s of signs) {
    // The wheels are captured between a lower keeper and both sides
    // of the flange. A stub shaft connects each to the trolley frame.
    const x = lift + 0.798 * s
    t.pipe(d.iron, [x, base + 0.167, z + 0.323], [x, base + 0.167, z + 0.418], 0.111, 12)
    t.pipe(zinc, [x, base + 0.167, z + 0.39], [x, base + 0.167, z + 0.524], 0.044, 9)
    box(spar, x, base + 0.067, z + 0.476, 0.139, 0.306, 0.061)
    box(d.iron, x, base + 0.12, z - 0.364, 0.189, 0.194, 0.153)
    t.beam(zinc, [x, base - 0.183, z + 0.219], [x - s * 0.121, base + 0.128, z + 0.446], 0.064)
  }
  const winding = z + 0.59
  t.pipe(
    graphite,
    [lift - 0.55, base + 0.202, winding],
    [lift + 0.55, base + 0.202, winding],
    0.223,
    20,
  )
  for (const side of signs) {
    box(d.iron, lift + 0.651 * side, base + 0.098, z + 0.499, 0.139, 0.331, 0.378, 0.024)
    t.pipe(
      zinc,
      [lift + 0.517 * side, base + 0.202, winding],
      [lift + 0.577 * side, base + 0.202, winding],
      0.261,
      20,
    )
    t.pipe(
      lacquer,
      [lift + 0.566 * side, base + 0.202, winding],
      [lift + 0.729 * side, base + 0.202, winding],
      0.113,
      16,
    )
    t.pipe(
      wire,
      [lift + 0.399 * side, base + 0.164, winding + 0.211],
      [lift + 0.49 * side, base - 0.379, z + 0.256],
      0.022,
      6,
    )
  }
  for (let j = -5; j <= 5; j++) {
    const a = j * 0.091
    t.turn(
      spar,
      [lift, base + 0.202, winding],
      [
        [a - 0.02, 0.221],
        [a, 0.234],
        [a + 0.02, 0.221],
      ],
      11,
    )
  }
  // Control box, radio whip and cable drop travel with the end truck.
  box(d.iron, half - 0.323, 0.926, front - 0.341, 0.677, 1.188, 0.435, 0.054)
  box(spar, half - 0.226, 0.309, front - 0.34, 0.921, 0.128, 0.526)
  controls(d, half - 0.347, 1.297, front - 0.12)
  t.pipe(zinc, [half - 0.482, 1.469, front - 0.363], [half - 0.482, 2.135, front - 0.363], 0.013, 8)
  for (let i = 0; i < 4; i++)
    box(graphite, half - 0.28, 0.523 + 0.078 * i, front - 0.11, 0.49, 0.028, 0.092)
}

// Open loading face on an additive repair cell. A knuckle boom works
// over a revolving die, fed from a removable reel behind the elbow.
export function foundry({ d, u, front }: Station) {
  const { t, box, fine } = d
  const reach = Math.min(front, 2.647),
    x = 3.031 - u
  const span = 2 * u - 6.391,
    cx = u - 0.127 - span / 2
  const h = d.ice ? 3.622 : d.dry ? 3.221 : 3.422
  section(d, d.ice ? d.clay : d.accent, x, 5.936, [
    [-0.976, h],
    [reach, 3.381],
    [reach, 3.149],
    [-0.976, h - 0.215],
  ])
  if (!d.mid) {
    box(d.iron, x, (h - 0.19) * 0.5, -0.743, 5.646, h - 0.19, 0.251)
    return
  }
  box(d.iron, x, (h - 0.191) * 0.5, -0.763, 5.643, h - 0.191, 0.271)
  for (const s of signs) {
    const a = x + s * 2.735
    box(d.shadow, a, 1.579, reach - 0.174, 0.18, 3.158, 0.247)
    t.beam(zinc, [a, h - 0.274, -0.741], [a, 3.091, reach - 0.17], 0.158, 0.194)
    t.beam(d.iron, [a, 2.446, reach - 0.141], [a, 3.065, reach - 0.827], 0.103)
    if (fine) {
      box(lacquer, a, 0.113, reach - 0.174, 0.299, 0.226, 0.32, 0.032)
      box(zinc, a, 2.307, reach - 0.174, 0.249, 0.058, 0.269, 0.013)
    }
  }
  box(graphite, x, 3.064, reach - 0.239, 5.411, 0.202, 0.246)
  lamp(d, x, 2.969, reach - 0.239, 3.74)
  // Low pressure extraction over the working head discharges behind
  // the parapet. The intake sits inside the sloping hood in all climates.
  section(d, d.iron, x + 1.107, 1.483, [
    [-0.429, 3.18],
    [0.586, 3.18],
    [0.586, 3.521],
    [0.166, 3.704],
    [-0.429, 3.704],
  ])
  if (fine) {
    for (let j = 0; j < 5; j++) box(zinc, x + 0.601 + j * 0.253, 3.699, -0.118, 0.091, 0.046, 0.491)
    box(d.clay, x + 1.107, 3.711, -0.437, 1.614, 0.094, 0.079)
  }
  box(d.accent, x - 0.116, 0.351, 0.023, 4.411, 0.702, 1.148, fine ? 0.09 : 0)
  const hub: V = [x - 1.353, 1.056, 0.024],
    elbow: V = [x - 0.831, 2.571, 0.024]
  const head: V = [x + 1.107, 2.064, 0.024]
  t.pipe(d.iron, [hub[0], 0.698, 0.024], hub, 0.457, fine ? 18 : 7, 0.326)
  for (const [a, b] of [
    [hub, elbow],
    [elbow, head],
  ]) {
    t.beam(milk, a, b, 0.316, 0.399, fine ? 0.062 : 0)
    if (fine) {
      t.beam(graphite, [a[0], a[1], 0.211], [b[0], b[1], 0.211], 0.158, 0.112, 0.023)
      t.beam(d.accent, [a[0], a[1], 0.278], [b[0], b[1], 0.278], 0.065, 0.044, 0.012)
    }
  }
  for (const [a, b] of [hub, elbow, head]) {
    t.pipe(lacquer, [a, b, -0.309], [a, b, 0.352], 0.265, fine ? 20 : 6)
    if (fine) {
      t.turn(
        d.iron,
        [a, b, 0.352],
        [
          [0, 0.221],
          [0.017, 0.236],
          [0.05, 0.208],
          [0.05, 0.091],
          [0.021, 0.091],
          [0.021, 0],
        ],
        14,
        [Z, X, Y],
      )
      t.pipe(zinc, [a, b, 0.365], [a, b, 0.401], 0.067, 8)
      for (let i = 0; i < 6; i++) {
        const angle = (i * Math.PI) / 3
        const e = a + Math.cos(angle) * 0.156,
          n = b + Math.sin(angle) * 0.156
        t.pipe(zinc, [e, n, 0.396], [e, n, 0.424], 0.019, 6)
      }
    }
  }
  t.pipe(d.iron, head, [head[0], 1.131, 0.024], 0.154, 10, 0.052)
  t.pipe(zinc, [head[0], 0.697, 0.024], [head[0], 0.874, 0.024], 0.509, fine ? 22 : 8)
  t.pipe(bronze, [head[0], 0.869, 0.024], [head[0], 1.073, 0.024], 0.343, fine ? 22 : 8, 0.306)
  controls(d, x + 0.317, 0.458, 0.598)
  // Independent store for returnable wire spools. The shallow end is
  // covered by a storm shutter and the open side has a captive spindle.
  box(d.shadow, cx, 0.265, -0.105, span, 0.53, 1.412)
  box(d.iron, cx, 1.396, -0.658, span, 1.784, 0.348)
  section(d, d.clay, cx, span + 0.158, [
    [-0.946, 2.193],
    [-0.946, 2.43],
    [0.73, 2.253],
    [0.73, 2.101],
  ])
  const slots = Math.max(1, Math.min(5, Math.floor(span / 2.217)))
  const pitch = span / slots
  const wireRack = cx - span * 0.5
  box(spar, cx, 2.114, 0.668, span + 0.177, 0.114, 0.187)
  // Set a separate extraction cap over each straightening head. Air
  // can enter the dark slot beneath the turned-down leading edge.
  for (let j = 0; j < slots; j++) {
    const q = wireRack + (j + 0.5) * pitch
    const width = Math.min(1.781, pitch - 0.522)
    if (j % 2 === 0) {
      section(d, d.iron, q, width, [
        [-0.674, 2.335],
        [-0.674, 2.5],
        [0.318, 2.808],
        [0.318, 2.259],
      ])
      t.beam(d.dry ? milk : zinc, [q, 2.493, -0.749], [q, 2.862, 0.455], 0.064, width + 0.186)
      if (fine) {
        for (let l = 0; l < 4; l++) box(spar, q, 2.427 + 0.087 * l, 0.334, width - 0.109, 0.035, 0.093)
      }
    }
    if (!fine) {
      t.pipe(
        j % 2 ? zinc : bronze,
        [q - width / 2, 1.247, 0.112],
        [q + width / 2, 1.247, 0.112],
        0.586,
        8,
      )
      box(d.iron, q, 0.677, 0.056, width + 0.077, 0.437, 0.327)
    }
    const pier = wireRack + pitch * j + 0.038
    box(spar, pier, 1.303, 0.528, 0.101, 1.644, 0.124)
    if (fine) {
      t.beam(primer, [pier, 1.568, 0.52], [pier, 2.142, -0.251], 0.081, 0.075)
      box(hoist, pier, 0.609, 0.553, 0.117, 0.319, 0.149)
      t.face(
        [
          [q - width * 0.33, 2.054, 0.629],
          [q + width * 0.33, 2.054, 0.629],
          [q + width * 0.33, 2.054, 0.701],
          [q - width * 0.33, 2.054, 0.701],
        ],
        d.signal,
        [0, -1, 0],
      )
    }
  }
  box(spar, cx + span * 0.5 - 0.038, 1.303, 0.528, 0.101, 1.644, 0.124)
  if (front > 3.812) skid(d, cx, front - 0.797, Math.min(3.617, span - 0.087), 0.918, 'wire')
  if (front > 5.645 && u > 6.177) skid(d, x, front - 1.45, 3.768, 0.864, 'billet')
  if (!fine) return
  for (let i = 0; i < slots; i++) {
    const a = cx - span / 2 + (i + 0.5) * pitch
    const w = Math.min(1.561, pitch - 0.31)
    const spool: V = [a, 1.246, 0.132]
    t.turn(
      i % 2 === 0 ? bronze : zinc,
      spool,
      [
        [-w * 0.5, 0.132],
        [-w * 0.5, 0.48],
        [w * 0.5, 0.48],
        [w * 0.5, 0.132],
      ],
      14,
    )
    for (const s of signs) {
      const u = a + s * (w * 0.5 + 0.084)
      t.turn(
        i % 2 ? primer : spar,
        spool,
        [
          [w * 0.5 - 0.034, 0.113],
          [w * 0.5 - 0.034, 0.571],
          [w * 0.5 - 0.012, 0.611],
          [w * 0.5 + 0.042, 0.611],
          [w * 0.5 + 0.026, 0.113],
        ],
        13,
        [[s, 0, 0], Y, [0, 0, s]],
      )
      t.loft(
        d.iron,
        [
          [0.512, 0.333, 0.048, 0],
          [1.246, 0.076, 0.039, 0],
        ],
        [u, 0, 0.132],
        [Y, Z, X],
      )
      t.pipe(zinc, [u - 0.049, 1.246, 0.132], [u + 0.049, 1.246, 0.132], 0.149, 9)
    }
    for (let k = -1; k <= 1; k++) {
      const p = k * w * 0.24
      t.turn(
        spar,
        spool,
        [
          [p - 0.018, 0.486],
          [p + 0.018, 0.486],
        ],
        14,
      )
    }
    t.pipe(zinc, [a - w * 0.5 - 0.131, 1.246, 0.132], [a + w * 0.5 + 0.131, 1.246, 0.132], 0.105, 10)
    if (pitch > 3.584)
      for (const s of signs) {
        const q = a + s * (pitch * 0.5 - 0.449)
        section(d, d.shadow, q, 0.674, [
          [-0.6, 0.524],
          [0.447, 0.524],
          [0.447, 1.572],
          [0.083, 2.137],
          [-0.6, 2.137],
        ])
        box(graphite, q, 1.304, 0.45, 0.553, 0.408, 0.051)
        box(zinc, q, 0.911, 0.451, 0.455, 0.042, 0.093)
      }
  }
  box(seal, x, 0.12, 0.602, 3.941, 0.147, 0.04, 0.011)
  press(
    t,
    d.iron,
    [x - 0.822, 1.712, -0.633],
    [
      [-0.011, 3.992, 1.74, 0.286],
      [0.052, 3.992, 1.74, 0.286],
      [0.098, 3.9, 1.633, 0.23, zinc],
      [0.098, 3.703, 1.418, 0.157, seal],
      [0.047, 3.686, 1.406, 0.149, metal.glass(0x243a3c)],
    ],
    4,
    true,
  )
  formedTube(
    t,
    wire,
    [
      [x - 1.828, 0.597, -0.154],
      [x - 1.828, 1.594, -0.154],
      [x - 0.958, 2.654, -0.154],
      [x - 0.249, 2.82, -0.154],
      [x + 0.656, 2.614, -0.154],
      [x + 1.107, 2.218, -0.154],
    ],
    0.045,
    0.178,
    9,
  )
  for (let j = 0; j < 5; j++) {
    const y = 1.418 + j * 0.067
    t.pipe(zinc, [head[0], y, 0.024], [head[0], y + 0.031, 0.024], 0.142, 12)
  }
  const side = x + 2.23
  box(d.iron, side, 1.18, -0.529, 0.631, 1.381, 0.273, 0.043)
  controls(d, side, 1.476, -0.391)
  for (let j = 0; j < 4; j++)
    t.box(zinc, [side, 0.752 + j * 0.094, -0.363], [0.458, 0.036, 0.062], 0, tilt(-0.11))
}
