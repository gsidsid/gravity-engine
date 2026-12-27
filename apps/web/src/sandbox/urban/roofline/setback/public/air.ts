import type { Terrace } from '../lot'
import { bronze, cool, level, milk, oak, seal, signs, zinc, Y } from '../../../commons/district'
import { metal, formedTube } from '../../../../port/metalwork'
import { type V, along } from '../../../../vessel/geometry'
import { sweep } from '../../../terminal/profiles'
import {
  amber,
  ash,
  blade,
  brass,
  cheek,
  cinnabar,
  hood,
  placard,
  settle,
  slab,
  slate,
  verdigris,
  vertical,
} from './fittings'
import { tree } from './grove'

const cork = metal.elastic(0x98573e)
const tread = metal.elastic(0x43565a)
const linen = metal.grit(0xd8c9a2)
const fluorite = metal.glass(0x22414a)

// A measured walking course. Its two open ends leave room to approach
// along the deck. The rail is one continuous bend at each grip height.
// The narrow canopy covers the pause station on the shaded side.
export function walk(s: Terrace) {
  const { d, a, r } = s,
    { t, box, fine } = d
  const q = a - 1.034,
    z = Math.min(0.484, r - 1.02)
  const rear = -Math.min(2.044, r - 0.249)
  const top = d.ice ? 3.17 : 2.977
  const shade = Math.min(a - 0.29, 10.66)
  const l = -a + 0.264,
    right = l + shade + 0.687
  const end = z + 0.961
  const floor = d.dry ? cork : tread
  const room = a - right
  const radius = Math.min(1.15, (r + z - 1.086) / 2)
  const bed = z - 0.986 - radius
  // Keep the turn and the measured lane unobstructed. On a longer
  // walk a second tree shelters a recovery seat at the opposite end.
  if (radius > 0.58 && room > 4.36) {
    tree(s, a - 0.224 - radius, bed, radius, 2.343)
    if (room > 8.113) tree(s, right + radius + 0.192, bed, radius, -0.664)
  }
  blade(
    s,
    d.dry ? linen : d.p.rib,
    [
      [l, top - 0.216, rear - 0.154, end - 0.27],
      [l + 0.671, top, rear - 0.167, end],
      [right - 0.695, top, rear - 0.167, end],
      [right, top + 0.417, rear - 0.137, end - 0.208],
    ],
    0.132,
    oak,
  )
  for (const x of [l + 0.744, right - 0.767]) cheek(s, d.p.frame, x, top + 0.021, rear, 0.278)
  if (!d.mid) {
    t.face(level(-q - 0.166, q + 0.166, 0.017, z - 0.811, z + 0.811), floor, Y)
    for (const hand of signs) d.flat(oak, 0, 0.936, z + 0.648 * hand, 2 * q, 0.084)
    return
  }
  box(floor, 0, 0.012, z, 2 * q + 0.303, 0.036, 1.719)
  if (fine) {
    for (let j = Math.ceil(-q); j < q; j++) {
      const m = j % 5 === 0
      for (const hand of signs)
        t.face(
          level(j - 0.028, j + 0.028, 0.036, z + hand * 0.489, z + hand * (m ? 0.148 : 0.36)),
          m ? milk : linen,
          Y,
        )
    }
    // Thin waxed shoulders of the bonded rubber. The runner is flush
    // with the walking deck except for the low resilient tread.
    for (const hand of signs) box(seal, 0, 0.008, z + hand * 0.881, 2 * q + 0.326, 0.02, 0.042)
  }
  const posts = Math.ceil((2 * q) / 2.43)
  for (const hand of signs) {
    const line = z + hand * 0.648
    if (fine) {
      formedTube(
        t,
        oak,
        [
          [-q, 0.072, line],
          [-q, 0.947, line],
          [q, 0.947, line],
          [q, 0.072, line],
        ],
        0.034,
        0.164,
        10,
      )
      t.pipe(zinc, [-q, 0.749, line], [q, 0.749, line], 0.024, 9)
    } else box(oak, 0, 0.947, line, 2 * q, 0.069, 0.069)
    for (let i = 0; i <= posts; i++) {
      const x = q * ((2 * i) / posts - 1)
      if (!fine || (i && i < posts)) box(d.iron, x, 0.483, line, 0.062, 0.903, 0.067)
      if (fine) {
        t.band(zinc, [x, 0, line], 0.025, 0.094, 0.106, 0, 0.01, 8, vertical)
        // End stanchions bend into the upper grip; keep both collars on the straight.
        for (const y of i === 0 || i === posts ? [0.647, 0.732] : [0.732, 0.887])
          t.pipe(d.p.trim, [x - 0.04, y, line], [x + 0.04, y, line], 0.052, 6)
      }
    }
  }
  for (const x of [l + 0.744, right - 0.767]) {
    t.beam(d.iron, [x, top - 0.059, rear], [x, top - 0.059, end - 0.06], 0.14, 0.127)
    t.beam(d.accent, [x, top - 1.067, rear], [x, top - 0.081, z - 0.667], 0.112, 0.115)
    if (fine) {
      t.beam(zinc, [x - 0.137, top - 0.912, rear], [x + 0.141, top - 0.912, rear], 0.092, 0.064)
      t.pipe(bronze, [x, top - 0.095, end - 0.145], [x, top + 0.176, end - 0.145], 0.048, 9)
    }
  }
  const center = 0.5 * (l + right)
  hood(s, center, top, end - 0.223, Math.min(2.88, shade * 0.49))
  if (r > 2.82) settle(s, center, rear + 0.347, Math.min(3.47, shade - 0.961))
  if (r > 2 && room > 4.36) {
    const near = right + (room > 8.113 ? 2 * radius + 0.45 : 0.377)
    const far = a - 2 * radius - 0.469
    if (far - near > 1.382) settle(s, (near + far) / 2, bed - 0.189, Math.min(3.57, far - near))
  }
  if (!fine) return
  const start = l + 0.744,
    finish = right - 0.767
  for (let i = 0; i <= 6; i++) {
    const at = rear + 0.084 + (i * (end - rear - 0.245)) / 6
    box(d.trellis, center, top + 0.142, at, finish - start + 0.593, 0.044, 0.092, 0.01)
  }
  t.pipe(zinc, [start, top - 0.071, rear - 0.093], [finish, top - 0.071, rear - 0.093], 0.073, 10)
  t.pipe(
    d.p.frame,
    [finish + 0.112, 0.098, rear - 0.083],
    [finish + 0.112, top, rear - 0.083],
    0.057,
    9,
  )
  box(brass, finish + 0.111, 0.104, rear - 0.084, 0.136, 0.194, 0.166)
  // Companion call point with an inset, protected switch and a low
  // handhold. Its controls remain reachable from the adjacent seat.
  const call = finish - 0.024
  slab(s, d.p.rib, call, 1.137, rear + 0.203, 0.447, 0.526, 0.184, 0.076)
  placard(s, 'CALL', call, 1.243, rear + 0.302, 0.371, amber)
  t.pipe(slate, [call, 1.012, rear + 0.285], [call, 1.012, rear + 0.322], 0.086, 14)
  t.pipe(cinnabar, [call, 1.012, rear + 0.315], [call, 1.012, rear + 0.341], 0.065, 14)
  for (const hand of signs) {
    const x = call + hand * 0.156
    t.beam(brass, [x, 0.915, rear + 0.262], [x, 0.844, rear + 0.38], 0.029, 0.033)
  }
  t.pipe(slate, [call - 0.167, 0.844, rear + 0.38], [call + 0.167, 0.844, rear + 0.38], 0.021, 8)
  box(d.p.flank, start, 1.537, rear + 0.142, 0.399, 0.586, 0.112, 0.02)
  placard(s, 'PACE', start, 1.642, rear + 0.211, 0.372, amber)
  for (let k = 0; k < 3; k++)
    t.pipe(
      k === 1 ? cinnabar : seal,
      [start - 0.098 + 0.099 * k, 1.417, rear + 0.181],
      [start - 0.098 + 0.099 * k, 1.417, rear + 0.218],
      0.036,
      9,
    )
}

function glass(s: Terrace, x: number, z: number, h: number) {
  const { d } = s,
    { t, box, fine } = d
  if (!fine) {
    box(slate, x, h * 0.5, z, 0.176, h, 0.203)
    box(d.p.rib, x, h, z, 0.415, 0.276, 0.683)
    return
  }
  t.turn(
    d.iron,
    [x, 0, z],
    [
      [0, 0],
      [0, 0.289],
      [0.066, 0.266],
      [0.161, 0.144],
      [0.371, 0.129],
      [h - 0.213, 0.088],
      [h - 0.184, 0.142],
      [h - 0.06, 0.149],
      [h - 0.06, 0],
    ],
    12,
    vertical,
  )
  t.band(bronze, [x, 0, z], h - 0.304, h - 0.212, 0.113, 0, 0.01, 10, vertical)
  t.pipe(zinc, [x - 0.19, h, z], [x + 0.19, h, z], 0.059, 12)
  for (const k of signs) {
    const a = x + k * 0.178
    box(verdigris, a, h - 0.077, z, 0.082, 0.341, 0.199, 0.016)
    t.pipe(bronze, [a, h, z], [a + k * 0.062, h, z], 0.057, 9)
    t.pipe(seal, [a + k * 0.031, h - 0.059, z - 0.037], [a + k * 0.031, h - 0.18, z - 0.204], 0.044, 8)
    const v = x + k * 0.04
    const b: V = [v, h - 0.021, z - 0.341],
      c: V = [x + 0.096 * k, h + 0.067, z + 0.324]
    const axis = along(b, c)
    t.turn(
      d.p.flank,
      b,
      [
        [0, 0],
        [0, 0.033],
        [0.159, 0.042],
        [0.233, 0.056],
        [0.421, 0.061],
        [0.532, 0.077],
        [0.663, 0.081],
        [0.663, 0],
      ],
      12,
      axis,
    )
    t.turn(
      slate,
      b,
      [
        [0.624, 0.083],
        [0.706, 0.083],
        [0.706, 0.071],
        [0.655, 0.071],
      ],
      12,
      axis,
    )
    t.turn(
      fluorite,
      b,
      [
        [0.665, 0.074],
        [0.678, 0],
      ],
      14,
      axis,
    )
    t.turn(
      seal,
      b,
      [
        [-0.008, 0.025],
        [-0.049, 0.029],
        [-0.048, 0.037],
        [0.012, 0.034],
      ],
      9,
      axis,
    )
    t.turn(
      fluorite,
      b,
      [
        [-0.01, 0],
        [-0.008, 0.026],
      ],
      9,
      axis,
    )
  }
}

// A projecting observation gallery, with the parapet outside its lot.
// Each optical bench has a low viewer for seated visitors.
export function observatory(s: Terrace) {
  const { d, a, r } = s,
    { t, box, fine } = d
  const reach = Math.min(3, a * 0.416)
  const rear = -Math.min(2.833, r - 0.272),
    lip = Math.min(2.713, r - 0.244)
  const left = -a + 0.406,
    right = a - 0.408
  const bays = a < 7.57 ? 2 : 3
  const span = (right - left) / bays
  const rise = d.ice ? 0.447 : 0.673
  const y = 2.837
  const frame = d.dry ? bronze : verdigris
  const rail = lip - 0.577
  const profile = [
    [rear - 0.17, y + 0.287, left + 0.317, right - 0.317],
    [rear + 0.161, y, left, right],
    [lip - 0.58, y + 0.074, left, right],
    [lip, y + rise, left + 0.606, right - 0.606],
  ] as const
  if (!d.mid) {
    for (let j = 1; j < profile.length; j++) {
      const [z0, h0, l0, r0] = profile[j - 1],
        [z1, h1, l1, r1] = profile[j]
      t.face(
        [
          [l0, h0, z0],
          [r0, h0, z0],
          [r1, h1, z1],
          [l1, h1, z1],
        ],
        j === 3 ? frame : d.p.shell,
        Y,
      )
    }
    for (const x of [left + 0.563, right - 0.563]) cheek(s, d.iron, x, y + 0.143, rear, 0.354)
    d.flat(frame, 0, 1.01, rail, right - left, 0.201)
    return
  }
  sweep(
    d.g,
    profile.map(([z, h, l, c]) => [
      [l, h, z],
      [c, h, z],
      [c, h + 0.142, z],
      [l, h + 0.142, z],
    ]),
    [d.p.rib, frame, d.p.shell, frame],
    d.iron,
  )
  const col = span - 0.915
  for (let j = 0; j <= bays; j++) {
    const x = j === bays ? right - 0.63 : j === 0 ? left + 0.63 : left + span * j
    cheek(s, d.p.frame, x, y + 0.214, rear, 0.361, 0.267)
    t.beam(frame, [x, y - 0.107, rear], [x, y - 0.015, lip - 0.503], 0.202, 0.141)
    t.beam(d.p.frame, [x, y - 1.055, rear], [x, y - 0.054, lip - 0.985], 0.132, 0.094)
    if (fine) {
      box(bronze, x, 1.517, rear, 0.294, 0.096, 0.402, 0.02)
      box(d.p.frame, x, 0.753, rear + 0.201, 0.089, 1.282, 0.093, 0.011)
      t.beam(zinc, [x, y - 0.071, lip - 0.61], [x, y + rise - 0.032, lip - 0.084], 0.068, 0.082)
    }
    if (j === bays) continue
    const mid = left + span * (j + 0.5)
    hood(s, mid, y + 0.019, rear + 0.457, Math.min(2.183, col * 0.385), cool)
    const p = mid + 0.287
    glass(s, p, rail, j === 0 ? 1.156 : 1.49)
    if (fine && col > 3.8 && j === 0) glass(s, mid - 1.042, rail, 1.49)
    const run = Math.min(col - 1.07, reach)
    const at = rail + 0.414
    slab(s, d.iron, mid, 0.857, at, run, 0.089, 0.213, 0.082, 0.378)
    for (const k of signs) {
      const u = mid + run * k * 0.399
      t.beam(frame, [u, 0.011, at], [u, 0.869, at + 0.026], 0.07, 0.073)
      if (fine) t.pipe(brass, [u, 0, at], [u, 0.061, at], 0.106, 8, 0.073)
    }
    if (!fine) continue
    // The etched sky rail is read standing behind the instrument.
    slab(s, ash, mid, 0.912, at, run - 0.052, 0.033, 0.194, 0.075, 0.378)
    const steps = Math.round(run / 0.103)
    for (let i = 1; i < steps; i++) {
      const x0 = mid + run * (i / steps - 0.5)
      const p = i % 5 ? 0.022 : 0.067
      t.face(
        [
          [x0, 0.915, at - 0.044],
          [x0 + 0.011, 0.915, at - 0.044],
          [x0 + 0.011, 0.915 + 0.378 * p, at - 0.044 + p],
          [x0, 0.915 + 0.378 * p, at - 0.044 + p],
        ],
        milk,
        Y,
      )
    }
    placard(s, ['EAST', 'RIDGE', 'DELTA'][j], mid, 0.848, at + 0.116, 0.64, amber)
  }
  if (r > 1.91 && span > 4.3) settle(s, left + span * 1.5, rear + 0.373, Math.min(2.276, span - 1.244))
  if (!fine) return
  for (const x of [left + 0.63, right - 0.63])
    box(d.p.glass, x, 1.514, rear + 0.582, 0.058, 2.233, 0.883)
  // Standing seams carry the upturned leading edge into the rear gutter.
  const n = Math.min(15, Math.ceil((right - left) / 1.509))
  for (let i = 1; i < n; i++) {
    const a = left + 0.643 + ((right - left - 1.286) * i) / n
    for (let j = 1; j < profile.length; j++) {
      const [z0, h0] = profile[j - 1],
        [z1, h1] = profile[j]
      t.beam(zinc, [a, h0 + 0.147, z0], [a, h1 + 0.147, z1], 0.039, 0.061)
    }
  }
}
