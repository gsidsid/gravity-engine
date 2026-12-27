import { type V, Y, Z, X } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { type Site, at, run, sweep, bronze, legs, pitch, soil, zinc } from './bank'

const down: V = [0, -1, 0]
const enamel = metal.ceramic(0xede4cd)
const lowE = metal.glass(0x456275)

// Hoods project from the same side of the bank as the tucked benches.
// Only the recessed reflector faces the path. Keep the top dark to
// avoid a string of white marks across the ground on approach.
function beacon(s: Site, x: number) {
  const { g, fine, m, ice, dry } = s
  const { f } = at(s, x)
  const root: V = [x, 0, f]
  const stock = dry ? bronze : ice ? m.panel : zinc
  const cut = fine ? 0.025 : 0
  g.loft(
    legs,
    [
      [0.656, 0.073, 0.087, cut, -0.129],
      [0.89, 0.058, 0.079, cut, -0.164],
      [1.413, 0.046, 0.059, cut, -0.211],
    ],
    root,
    [Y, Z, X],
  )
  g.loft(
    stock,
    [
      [1.397, 0.19, 0.139, cut, -0.057],
      [1.487, 0.236, 0.131, cut, -0.043],
      [1.524, 0.198, 0.117, cut, -0.07],
    ],
    root,
    [Y, Z, X],
  )
  const throat = 1.371
  const rim: V[] = [
    [x - 0.101, throat, f - 0.121],
    [x + 0.101, throat, f - 0.121],
    [x + 0.101, throat, f + 0.103],
    [x - 0.101, throat, f + 0.103],
  ]
  g.face(rim, m.glow, down)
  for (let k = 0; k < 4; k++) {
    const a = rim[k],
      b = rim[(k + 1) % 4]
    const rise = ([u, , v]: V): V => [u, 1.4, v]
    g.face([a, b, rise(b), rise(a)], pitch, [a[0] + b[0] - 2 * x, 0, a[2] + b[2] - 2 * f + 0.018])
  }
  if (!fine) return
  g.loft(
    m.frame,
    [
      [0.741, 0.137, 0.142, 0.026, -0.152],
      [0.784, 0.136, 0.14, 0.034, -0.152],
      [0.845, 0.089, 0.099, 0.037, -0.151],
    ],
    root,
    [Y, Z, X],
  )
  g.beam(m.trim, [x, 0.824, f - 0.069], [x, 1.391, f - 0.164], 0.034, 0.047)
  for (const k of [-1, 1]) {
    const u = x + 0.103 * k
    g.pipe(zinc, [u, 0.786, f - 0.074], [u, 0.786, f - 0.008], 0.015, 6)
    g.beam(legs, [u, 1.367, f + 0.017], [u, 1.448, f + 0.168], 0.018, 0.021)
  }
}

// A split wind fence on the lee side of the ice plots. Trace heaters
// live inside the shoe. The outer lip sheds meltwater behind the glass.
function screen(s: Site, a: number, b: number) {
  const rows = run(s, a, b)
  const { fine, mid, m, g } = s
  if (!mid) {
    for (let i = 1; i < rows.length; i++) {
      const u = rows[i - 1],
        v = rows[i]
      const pane: V[] = [
        [u.x, 0.703, u.b + 0.131],
        [v.x, 0.703, v.b + 0.131],
        [v.x, 1.741, v.b],
        [u.x, 1.741, u.b],
      ]
      g.face(pane, lowE, Z)
      g.face(pane, lowE, [0, 0, -1])
    }
    return
  }
  sweep(
    s,
    rows,
    [
      [0.192, 0.713, lowE, 1],
      [0.057, 1.746, m.frame, 1],
      [-0.027, 1.748, lowE, 1],
      [0.114, 0.717, m.frame, 1],
    ],
    lowE,
  )
  sweep(
    s,
    run(s, a - 0.054, b + 0.054),
    [
      [0.223, 1.729, m.panel, 1],
      [0.154, 1.815, m.panel, 1],
      [-0.081, 1.84, m.panel, 1],
      [-0.119, 1.761, m.frame, 1],
    ],
    m.panel,
  )
  if (fine) {
    sweep(
      s,
      run(s, a - 0.026, b + 0.026),
      [
        [0.256, 0.737, m.frame, 1],
        [0.247, 0.81, m.glow, 1],
        [0.23, 0.854, m.panel, 1],
        [0.209, 0.894, m.frame, 1],
        [0.063, 0.89, m.frame, 1],
        [0.046, 0.746, m.frame, 1],
      ],
      legs,
    )
    sweep(
      s,
      run(s, a + 0.142, b - 0.142),
      [
        [0.174, 1.724, m.trim, 1],
        [0.162, 1.758, legs, 1],
        [0.079, 1.79, legs, 1],
        [0.088, 1.735, m.glow, 1],
      ],
      legs,
    )
  }
  const n = Math.ceil((b - a) / 1.467)
  for (let i = 0; i <= n; i++) {
    const x = a + 0.056 + ((b - a - 0.112) * i) / n
    const z = at(s, x).b
    g.beam(zinc, [x, 0.721, z + 0.159], [x, 1.777, z + 0.029], 0.148, 0.09)
    if (!fine) continue
    g.beam(m.panel, [x, 0.738, z + 0.095], [x, 1.754, z - 0.063], 0.102, 0.126, 0.021)
    g.beam(legs, [x, 1.519, z + 0.077], [x, 1.758, z + 0.181], 0.056, 0.079)
    g.box(m.trim, [x, 0.872, z + 0.219], [0.13, 0.077, 0.057], 0.013)
  }
}

// The filtered main follows the retaining wall. Short buried loops
// feed the planting rather than a grid of jets across the walk.
function main(s: Site) {
  const { g, rows, ice, m } = s
  const start = rows[0].x + 0.326,
    stop = rows[rows.length - 1].x - 0.357
  const line = run(s, start, stop)
  const h = soil + 0.052
  const z = 0.331
  const sleeve = ice ? zinc : bronze
  const ring = Array.from({ length: 7 }, (_, i): [number, number, undefined, number] => {
    const a = (i * 2 * Math.PI) / 7
    return [z + 0.037 * Math.cos(a), h + 0.037 * Math.sin(a), undefined, 1]
  })
  sweep(s, line, ring, ice ? m.frame : sleeve)
  const n = Math.ceil((stop - start) / 1.533)
  for (let i = 1; i < n; i++) {
    const x = start + ((stop - start) * i) / n,
      r = at(s, x).b + z
    g.box(m.frame, [x, 0.772, r], [0.086, 0.084, 0.119])
    if (i % 2 === 1) g.pipe(pitch, [x, h, r], [x + 0.081, 0.713, r + 0.301], 0.021, 6)
  }
  for (const x of [start, stop]) {
    const r = at(s, x).b + z
    g.turn(
      m.frame,
      [x, 0, r],
      [
        [0.711, 0.123],
        [0.813, 0.101],
        [0.847, 0.093],
        [0.874, 0.079],
        [0.879, 0],
      ],
      10,
      [Y, Z, X],
    )
    g.pipe(sleeve, [x, 0.832, r], [x, 0.856, r], 0.108, 10)
    if (x !== start) continue
    g.pipe(legs, [x, 0.855, r], [x, 0.933, r], 0.062, 10)
    g.pipe(sleeve, [x, 0.942, r - 0.043], [x, 0.942, r + 0.042], 0.119, 12)
    g.pipe(enamel, [x, 0.942, r + 0.039], [x, 0.942, r + 0.049], 0.095, 12)
    g.beam(m.accent, [x, 0.924, r + 0.052], [x + 0.061, 0.977, r + 0.052], 0.011, 0.013)
  }
}

export function services(s: Site) {
  if (s.ice) for (const [a, b] of s.p.shelter) screen(s, a, b)
  if (s.mid) for (const x of s.p.lamps) beacon(s, x)
  if (s.fine) main(s)
}
