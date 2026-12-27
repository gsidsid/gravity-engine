import { type V, unit } from '../../../vessel/geometry'
import { formedTube, metal } from '../../../port/metalwork'
import { slab, signs, vertical } from '../../../citykit/civic/fabrication'
import { bentRail, fold, tint } from '../../../citykit/civic/joinery'
import { type Yard, steel, timber, brass, heartwood } from './yard'
import { light, refill } from './service'

// Rain garden. A butterfly roof channels its two pitches into the narrow
// centre trough. The spigot below is isolated from this irrigation circuit.
function catchment(s: Yard) {
  const { g, m, fine, mid } = s
  const left = 2.417,
    width = 4.018,
    n = fine ? 18 : mid ? 6 : 2
  const y = (x: number) => 2.862 + 0.204 * (Math.sqrt(0.057 + (x - 4.426) ** 2) - 0.239)
  const rows = (lo: number, hi: number, drop: number) =>
    Array.from({ length: n + 1 }, (_, i) => {
      const x = left + (width * i) / n
      const h = y(x) - drop
      const tilt = (y(x - 0.01) - y(x + 0.01)) / 0.02
      return { a: [x, h, lo] as V, b: [x, h, hi] as V, n: unit([i > 0 && i < n ? tilt : 0, 1, 0]) }
    })
  const crown = s.ice ? m.panel : s.dry ? m.inlay : metal.enamel(0x416464)
  fold(g, crown, m.frame, rows(-2.692, 2.214, 0), 0.12)
  for (const a of [2.848, 5.931]) {
    const height = y(a) - (mid ? 0.237 : 0.063)
    if (!fine) {
      g.box(m.frame, [a, height * 0.5, -0.21], [0.208, height, 0.252])
    } else {
      slab(g, m.seam, [a, 0.072, -0.21], 0.447, 0.144, 0.46, 0.064)
      slab(g, brass, [a, 0.156, -0.21], 0.375, 0.079, 0.393, 0.061)
      g.loft(
        m.frame,
        [
          [0.161, 0.154, 0.147, 0.03],
          [0.54, 0.099, 0.111, 0.018],
          [1.935, 0.095, 0.09, 0.02],
          [height, 0.128, 0.141, 0.033],
        ],
        [a, 0, -0.21],
        vertical,
      )
      for (const side of signs) {
        const b = a + side * 0.108
        g.box(heartwood, [b, 1.173, -0.21], [0.061, 1.967, 0.121], 0.011)
      }
      g.pipe(brass, [a - 0.149, 1.908, -0.21], [a + 0.149, 1.908, -0.21], 0.045, 10)
    }
    if (!mid) continue
    g.box(m.frame, [a, y(a) - 0.176, -0.235], [0.148, 0.165, 4.792], fine ? 0.01 : 0)
    for (const k of signs) {
      const to: V = [a, y(a) - 0.188, -0.21 + 1.689 * k]
      const from: V = [a, 1.98, -0.21]
      if (!fine) g.beam(timber, from, to, 0.172, 0.122)
      else {
        const stations = Array.from({ length: 9 }, (_, i): [number, number] => {
          const u = i / 8
          return [
            from[1] + (to[1] - from[1]) * Math.sin(u * Math.PI * 0.5),
            from[2] + k * (u * 0.54 + u * u * 1.149),
          ]
        })
        if (k < 0) stations.reverse()
        for (const side of signs) {
          bentRail(g, timber, heartwood, a + side * 0.062, 0.067, stations, 0.137)
        }
        const tip = to[2] - k * 0.104
        g.pipe(brass, [a - 0.109, y(a) - 0.225, tip], [a + 0.109, y(a) - 0.225, tip], 0.036, 10)
      }
    }
  }
  if (!mid) return
  for (const z of [-1.469, 1.067]) {
    fold(g, m.trim, m.frame, rows(z - 0.083, z + 0.083, 0.105), 0.143)
    light(s, 4.411, 2.644, z, 1.664)
  }
  if (!fine) return
  for (const z of [-2.692, 2.214]) {
    fold(g, m.frame, m.trim, rows(z - 0.043, z + 0.043, -0.027), 0.174)
    fold(g, brass, brass, rows(z - 0.05, z + 0.05, -0.017), 0.017)
  }
  // Standing ribs flank the collector. Differentiate the steep-snow
  // overhangs from the open desert shade beneath the same structure.
  for (const k of signs) {
    const x = 4.426 + k * 0.118
    g.box(steel, [x, 2.894, -0.239], [0.037, 0.079, 4.871], 0.006)
    if (s.ice || s.dry) {
      const a = k < 0 ? 2.659 : 6.178
      for (let i = 0; i < (s.dry ? 8 : 3); i++) {
        const z = -2.336 + i * (s.dry ? 0.61 : 2.122)
        g.beam(m.trim, [a, y(a) - 0.117, z], [a, y(a) - 0.61, z - k * 0.147], 0.052, 0.294, 0.01)
      }
    }
  }
  g.pipe(steel, [4.426, 2.87, -2.308], [4.426, 2.59, -2.308], 0.064, 12)
  formedTube(
    g,
    steel,
    [
      [4.426, 2.62, -2.308],
      [4.426, 2.45, -2.308],
      [5.923, 2.45, -2.308],
      [5.923, 2.187, -2.308],
      [5.923, 0.163, -2.308],
    ],
    0.046,
    0.116,
    10,
  )
  g.pipe(m.frame, [5.923, 0, -2.308], [5.923, 0.238, -2.308], 0.092, 12)
  for (const h of [0.437, 1.69, 2.301])
    g.pipe(brass, [5.923, h, -2.308], [5.923, h + 0.054, -2.308], 0.059, 10)
}

// The louvers guard against wind behind the reading seat. Individual
// timber blades run continuously between the two supporting standards.
function settle(s: Yard) {
  const { g, m, fine, mid } = s
  const x = 4.106,
    w = 3.217
  if (!mid) {
    g.box(heartwood, [x, 0.713, -2.158], [w, 1.426, 0.257])
    return
  }
  if (!fine) {
    g.box(m.frame, [x, 0.821, -2.118], [w, 1.642, 0.157])
    g.box(heartwood, [x, 0.451, -1.794], [w, 0.131, 0.569])
    g.box(timber, [x, 1.164, -2.009], [2.889, 0.886, 0.074])
    return
  }
  for (const a of [x - 1.422, x + 1.422]) {
    slab(g, m.frame, [a, 0.068, -1.888], 0.198, 0.135, 0.698, 0.029)
    g.box(m.frame, [a, 1.196, -2.118], [0.091, 2.289, 0.126], 0.011)
    g.beam(m.trim, [a, 0.084, -1.594], [a, 0.428, -1.937], 0.085, 0.065, 0.006)
    g.box(m.frame, [a, 0.401, -1.804], [0.103, 0.112, 0.574], 0.012)
    g.box(brass, [a, 2.343, -2.118], [0.102, 0.036, 0.134], 0.008)
  }
  for (let i = 0; i < 13; i++) {
    const y = 0.699 + 0.123 * i
    const blade = tint(i < 4 ? timber : heartwood, 0.874 + 0.093 * Math.sin(i * 3.64))
    g.beam(blade, [x - w / 2, y, -2.033], [x + w / 2, y, -2.033], 0.088, 0.063, 0.006)
  }
  const run: [number, number][] = [
    [0.481, -2.006],
    [0.499, -1.849],
    [0.51, -1.558],
    [0.485, -1.503],
    [0.419, -1.494],
  ]
  for (let i = 0; i < 15; i++) {
    const a = x + (i - 7) * 0.214
    bentRail(g, tint(timber, 1 + 0.074 * Math.cos(i * 1.93)), heartwood, a, 0.203, run, 0.046)
    bentRail(
      g,
      heartwood,
      m.frame,
      a,
      0.203,
      [
        [0.913, -1.987],
        [0.858, -1.968],
        [0.546, -1.911],
        [0.486, -1.873],
      ],
      0.049,
    )
  }
  for (const z of [-1.926, -1.581]) g.box(m.frame, [x, 0.437, z], [w - 0.088, 0.07, 0.066], 0.006)
  g.box(steel, [x, 0.744, -1.978], [w - 0.091, 0.072, 0.064], 0.007)
  for (const k of signs) {
    const a = x + k * 1.446
    formedTube(
      g,
      m.trim,
      [
        [a, 0.769, -2.025],
        [a, 0.769, -1.573],
        [a, 0.459, -1.573],
      ],
      0.023,
      0.066,
      9,
    )
    g.box(timber, [a, 0.773, -1.793], [0.069, 0.062, 0.29], 0.01)
  }
}

export function arbor(s: Yard) {
  catchment(s)
  s.w.heatedFloor(() => {
    settle(s)
    refill(s)
  })
}
