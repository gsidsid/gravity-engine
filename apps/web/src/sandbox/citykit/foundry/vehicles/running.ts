import { strand } from './street.ts'
import {
  add,
  along,
  mul,
  sub,
  type V,
  type Axes,
  type Coating,
  type Shell,
  Y,
  Z,
  X,
} from '../../../vessel/geometry'
import { coordinate, lateral, skin, shade, sides, tau } from '../form.ts'
import { black, chrome, lead, iron, soot, broadside, fasten, type Fleet } from './coachwork.ts'

function circle(x: number, y: number, z: number, r: number, n: number): V[] {
  return Array.from({ length: n }, (_, k) => [
    x,
    y + r * Math.cos((k * tau) / n),
    z + r * Math.sin((k * tau) / n),
  ])
}

// A pair of directional tread blocks per pitch. Position the crown half a
// pitch away from the road so the centre rib bears at the exact datum.
function chevrons(g: Shell, p: Fleet, at: V, h: number, r: number) {
  const [x, y, z] = at,
    count = p.dust ? 30 : p.ice ? 48 : 38
  const width = p.dust ? 0.738 : 0.797,
    shoulder = p.dust ? 0.943 : 0.919
  for (let i = 0; i < count; i++)
    for (const s of sides) {
      const station = (u: number, rad: number, angle: number, size: number): V[] => {
        const a = ((i + angle) * tau) / count
        const point = (step: number, height: number): V => [
          x + h * u * s,
          y + height * r * Math.cos(a + (step * tau) / count),
          z + height * r * Math.sin(a + (step * tau) / count),
        ]
        const half = width * size * 0.5
        return [
          point(-half, rad - 0.043),
          point(-half, rad - 0.008),
          point(-half + 0.039, rad),
          point(half - 0.039, rad),
          point(half, rad - 0.008),
          point(half, rad - 0.043),
        ]
      }
      const rows = [
        station(0.061, 0.998, 0.271, 0.92),
        station(0.32, 0.994, 0.388, 1),
        station(0.64, 0.972, 0.536, 0.984),
        station(0.86, shoulder, 0.794, 0.82),
      ]
      const angle = (tau * (i + 0.49)) / count
      for (let j = 0; j <= 4; j++) {
        const m =
          j === 2 ? shade(p.film, 0.91 + Math.cos(i * 3.46) * 0.053) : j % 2 === 0 ? p.tyre : p.film
        // The row runs from the trailing edge up, over and down to the leading edge.
        skin(
          g,
          rows.map((row) => row.slice(j, j + 2)),
          m,
          false,
          s < 0,
        )
      }
      for (const e of [0, 3]) {
        const row = rows[e]
        const normal = mul(X, s * (e === 0 ? -1 : 1))
        g.face(row, p.tyre, normal)
      }
      if (p.ice && i % 3 === 0) {
        const axis: Axes = [
          [0, Math.cos(angle), Math.sin(angle)],
          X,
          [0, Math.sin(angle), -Math.cos(angle)],
        ]
        const stud: V = [
          x + h * 0.56 * s,
          y + 0.972 * r * Math.cos(angle),
          z + 0.972 * r * Math.sin(angle),
        ]
        g.turn(
          iron,
          stud,
          [
            [-r * 0.016, 0],
            [-r * 0.016, r * 0.022],
            [r * 0.016, r * 0.018],
            [r * 0.023, r * 0.013],
            [r * 0.023, 0],
          ],
          6,
          axis,
        )
      }
    }
}

// A single shoulder and formed brake dish replace the separated rotor,
// balance blocks, and individual tread castings in the street pass.
function streetWheel(g: Shell, p: Fleet, x: number, z: number, r: number, h: number) {
  const at: V = [x, r, z],
    n = 16
  const profiles = [
    [-0.974, 0.677],
    [-1, 0.842],
    [-0.706, 0.963],
    [-0.35, 1],
    [0.35, 1],
    [0.706, 0.963],
    [1, 0.842],
    [0.974, 0.677],
  ]
  skin(
    g,
    profiles.map(([u, v]) => circle(x + h * u, r, z, r * v, n)),
    p.tyre,
    true,
  )
  g.turn(
    lead,
    at,
    [
      [-h, 0],
      [-h, r * 0.695],
      [h, r * 0.695],
      [h, 0],
    ],
    n,
  )
  for (const s of sides) {
    if (x !== 0 && Math.sign(x) !== s) continue
    const f = broadside(s)
    g.turn(
      p.cast,
      at,
      [
        [0.96 * h, 0.722 * r],
        [1.08 * h, 0.69 * r],
        [1.08 * h, 0.61 * r],
        [0.982 * h, 0.564 * r],
      ],
      n,
      f,
    )
    g.turn(
      p.blade,
      at,
      [
        [1.07 * h, 0.663 * r],
        [1.094 * h, 0.652 * r],
        [1.084 * h, 0.623 * r],
      ],
      n,
      f,
    )
    g.turn(
      iron,
      at,
      [
        [0.98 * h, 0.332 * r],
        [1.195 * h, 0.276 * r],
        [1.218 * h, 0],
      ],
      10,
      f,
    )
    g.turn(
      chrome,
      at,
      [
        [1.2 * h, 0.172 * r],
        [1.334 * h, 0.123 * r],
        [1.334 * h, 0],
      ],
      8,
      f,
    )
    const count = p.dust ? 6 : 7
    for (let j = 0; j < count; j++) {
      const a = (j * tau) / count
      const spoke = (t: number, l: number) =>
        coordinate(at, f, h * 1.029, r * t * Math.cos(a + l), r * t * Math.sin(a + l))
      g.beam(p.cast, spoke(0.256, 0), spoke(0.615, 0.173), 0.109 * r, 0.08 * r)
    }
  }
}

/** Split rim, crowned tyre, inward-dished cast spokes and a brake rotor.
 * The axle exits along X. On the inboard face leave the motor housing free
 * to meet the steering knuckle. */
export function roadwheel(g: Shell, p: Fleet, x: number, z: number, r: number, width: number) {
  if (!p.fine) return streetWheel(g, p, x, z, r, width * 0.5)
  const at: V = [x, r, z],
    h = width * 0.5,
    n = 48
  const profile = [
    [-0.94, 0.669],
    [-1, 0.743],
    [-1.01, 0.808],
    [-0.968, 0.873],
    [-0.828, 0.91],
    [-0.589, 0.945],
    [-0.217, 0.966],
    [-0.052, 0.969],
    [-0.048, 1],
    [0.048, 1],
    [0.052, 0.969],
    [0.217, 0.966],
    [0.589, 0.945],
    [0.828, 0.91],
    [0.968, 0.873],
    [1.01, 0.808],
    [1, 0.743],
    [0.94, 0.669],
  ]
  const rows = profile.map(([u, v]) => circle(x + h * u, r, z, r * v, n))
  skin(
    g,
    rows,
    (i, k) =>
      shade(
        p.tyre,
        1 + Math.sin(((k * tau) / n) * 7) * 0.042 + Math.min(1, Math.abs(i - 8.5) / 6) * 0.056,
      ),
    true,
  )
  chevrons(g, p, at, h, r)
  g.turn(
    lead,
    at,
    [
      [-0.937 * h, 0.61 * r],
      [-0.937 * h, 0.704 * r],
      [0.937 * h, 0.704 * r],
      [0.937 * h, 0.61 * r],
      [-0.937 * h, 0.61 * r],
    ],
    n,
  )
  // The brake is inboard about the disc centre. Slots are cut all the
  // way through, with a continuous inner and outer friction surface.
  const rotor: Axes = x < 0 ? [[-1, 0, 0], Y, [0, 0, -1]] : lateral
  g.band(soot, at, -0.61 * h, 0.295 * h, 0.352 * r, 0, r * 0.019, n, rotor)
  g.band(iron, at, -0.044 * h, 0.125 * h, 0.429 * r, 0.341 * r, r * 0.009, n, rotor)
  {
    g.band(chrome, at, -0.066 * h, 0.139 * h, 0.567 * r, 0.475 * r, r * 0.005, n, rotor)
    for (let j = 0; j < 16; j++) {
      const a = (j * tau) / 16
      g.turn(
        iron,
        at,
        [
          [-0.013 * h, 0.422 * r],
          [-0.013 * h, 0.49 * r],
          [0.083 * h, 0.49 * r],
          [0.083 * h, 0.422 * r],
        ],
        2,
        rotor,
        a,
        a + 0.191,
      )
    }
    // Cast caliper straddles the rear quadrant of the rotor.
    g.turn(
      p.blade,
      at,
      [
        [-0.21 * h, 0.381 * r],
        [-0.21 * h, 0.562 * r],
        [0.3 * h, 0.562 * r],
        [0.3 * h, 0.381 * r],
      ],
      8,
      rotor,
      0.65,
      1.38,
    )
  }

  for (const s of sides) {
    const f: Axes = [mul(X, s), Y, mul(Z, s)]
    const turn = (m: Coating, profile: [number, number][], count = n) =>
      g.turn(
        m,
        at,
        profile.map(([u, v]) => [h * u, r * v]),
        count,
        f,
      )
    turn(p.cast, [
      [0.714, 0.609],
      [0.792, 0.72],
      [0.973, 0.725],
      [1.037, 0.701],
      [1.071, 0.676],
      [1.064, 0.623],
      [0.922, 0.588],
      [0.719, 0.603],
    ])
    turn(chrome, [
      [1.013, 0.712],
      [1.075, 0.707],
      [1.097, 0.673],
      [1.053, 0.662],
    ])
    if (x !== 0 && Math.sign(x) !== s) {
      turn(
        lead,
        [
          [0.264, 0],
          [0.264, 0.32],
          [0.882, 0.324],
          [1.109, 0.266],
          [1.18, 0.122],
          [1.18, 0],
        ],
        p.round,
      )
      continue
    }
    turn(p.blade, [
      [1.056, 0.661],
      [1.078, 0.652],
      [1.082, 0.631],
      [1.052, 0.627],
    ])
    {
      turn(p.tyre, [
        [0.984, 0.73],
        [1.013, 0.74],
        [1.024, 0.751],
        [0.987, 0.761],
      ])
      turn(p.film, [
        [0.998, 0.8],
        [1.022, 0.816],
        [1, 0.827],
        [0.987, 0.84],
      ])
      // Small raised balance blocks and the inflation valve.
      for (let j = 0; j < 9; j++) {
        const a = 3.58 + j * 0.058
        g.turn(
          j === 3 ? iron : p.film,
          at,
          [
            [h, 0.765 * r],
            [h, 0.792 * r],
            [1.019 * h, 0.796 * r],
            [1.019 * h, 0.769 * r],
          ],
          2,
          f,
          a,
          a + 0.036,
        )
      }
      const valve = coordinate(at, f, 0.96 * h, 0.622 * r * Math.cos(0.46), 0.622 * r * Math.sin(0.46))
      g.band(black, valve, -0.022 * r, 0.081 * r, 0.018 * r, 0, 0.004 * r, 10, f)
      g.band(chrome, valve, 0.071 * r, 0.096 * r, 0.021 * r, 0, 0.003 * r, 8, f)
    }
    const count = p.dust ? 6 : 7
    for (let j = 0; j < count; j++) {
      const a = (j * tau) / count
      const v: V = [0, Math.cos(a), s * Math.sin(a)]
      const u: V = [0, -Math.sin(a), s * Math.cos(a)]
      const spoke = (q: number, t: number, l: number) =>
        add(at, add(mul(f[0], q * h), add(mul(v, r * t), mul(u, r * l))))
      g.beam(
        p.cast,
        spoke(0.897, 0.238, 0),
        spoke(0.875, 0.619, 0.117),
        0.116 * r,
        0.103 * r,
        0.021 * r,
      )
      {
        g.beam(
          iron,
          spoke(0.743, 0.337, 0.032),
          spoke(0.794, 0.612, -0.057),
          r * 0.05,
          r * 0.067,
          r * 0.012,
        )
        g.beam(
          chrome,
          spoke(1.027, 0.305, 0.016),
          spoke(1.026, 0.584, 0.105),
          0.039 * r,
          0.031 * r,
          0.007 * r,
        )
      }
    }
    turn(
      lead,
      [
        [0.241, 0],
        [0.241, 0.208],
        [0.571, 0.285],
        [0.944, 0.332],
        [1.083, 0.317],
        [1.207, 0.24],
        [1.207, 0],
      ],
      p.round,
    )
    turn(
      p.cast,
      [
        [1.15, 0.246],
        [1.243, 0.232],
        [1.269, 0.205],
        [1.269, 0.129],
        [1.164, 0.128],
      ],
      p.round,
    )
    turn(
      iron,
      [
        [1.177, 0],
        [1.177, 0.131],
        [1.269, 0.137],
        [1.312, 0.124],
        [1.324, 0],
      ],
      p.round,
    )
    turn(
      p.blade,
      [
        [1.313, 0.077],
        [1.325, 0.079],
        [1.335, 0.062],
        [1.336, 0],
      ],
      p.nut,
    )
    for (let j = 0; j < 5; j++) {
      const a = ((j + 0.5) * tau) / 5
      fasten(
        g,
        p,
        coordinate(at, f, 1.264 * h, Math.cos(a) * r * 0.177, Math.sin(a) * r * 0.177),
        f,
        0.035 * r,
      )
    }
  }
}

/** Progressive coil on a telescopic strut. End turns close up against the
 * spring seats, keeping the coil captive and exposing the polished rod. */
export function strut(g: Shell, p: Fleet, a: V, b: V, r: number, turns = 7) {
  const f = along(a, b),
    length = Math.hypot(...sub(b, a)),
    n = p.fine ? 18 : 6
  if (!p.fine) {
    g.pipe(iron, a, b, r * 0.893, 6, r * 0.53)
    for (const t of [0.159, 0.844])
      g.band(black, a, (t - 0.058) * length, (t + 0.053) * length, r * 1.42, 0, 0, 6, f)
    const line = Array.from({ length: 21 }, (_, j) => {
      const angle = (tau * j) / 5
      return coordinate(
        a,
        f,
        length * (0.17 + (0.67 * j) / 20),
        r * 1.116 * Math.cos(angle),
        r * 1.116 * Math.sin(angle),
      )
    })
    strand(g, p.blade, line, r * 0.215, 4)
    return
  }
  const turn = (m: Coating, profile: [number, number][]) =>
    g.turn(
      m,
      a,
      profile.map(([u, v]) => [u * length, v * r]),
      n,
      f,
    )
  turn(iron, [
    [0, 0],
    [0, 0.8],
    [0.072, 0.948],
    [0.186, 0.948],
    [0.235, 0.711],
    [0.637, 0.711],
    [0.656, 0.529],
    [0.656, 0],
  ])
  turn(chrome, [
    [0.61, 0],
    [0.61, 0.47],
    [0.916, 0.47],
    [0.94, 0.39],
    [0.94, 0],
  ])
  turn(lead, [
    [0.834, 0],
    [0.834, 0.712],
    [0.867, 0.927],
    [0.948, 0.927],
    [1, 0.722],
    [1, 0],
  ])
  for (const t of [0.166, 0.837]) {
    turn(black, [
      [t - 0.047, 0.59],
      [t - 0.047, 1],
      [t - 0.027, 1.42],
      [t + 0.021, 1.42],
      [t + 0.03, 1.074],
      [t + 0.03, 0.6],
    ])
  }
  const steps = 16 * turns
  const path = Array.from({ length: steps + 1 }, (_, j) => {
    const t = j / steps,
      angle = t * turns * tau
    return coordinate(
      a,
      f,
      length * (0.18 + 0.64 * t - 0.026 * Math.sin(t * tau)),
      r * 1.115 * Math.cos(angle),
      r * 1.115 * Math.sin(angle),
    )
  })
  strand(g, p.blade, path, r * 0.178, p.fine ? 8 : 4)
}

/** Rolled front fender. Radius varies across the crown and carries a
 * brake-formed return, coloured piping and a sacrificial inner liner. */
export function fender(
  g: Shell,
  p: Fleet,
  x: number,
  z: number,
  r: number,
  h: number,
  back: number,
  front: number,
) {
  const n = p.fine ? 32 : 8
  const row = (f: number, d: number, a = -back, b = front) =>
    Array.from({ length: n + 1 }, (_, i): V => {
      const angle = a + ((b - a) * i) / n
      return [x + f * h, r + (r + d) * Math.cos(angle), z + (r + d) * Math.sin(angle)]
    })
  const profile = [
    [-1, 0.021],
    [-1, 0.032],
    [-0.97, 0.038],
    [-0.9, 0.0415],
    [-0.69, 0.045],
    [-0.29, 0.0498],
    [0.05, 0.05],
    [0.29, 0.0498],
    [0.69, 0.045],
    [0.9, 0.0415],
    [0.97, 0.038],
    [1, 0.032],
    [1, 0.021],
  ]
  if (!p.fine) {
    const crown = [row(-1, 0.022), row(-0.883, 0.042), row(0, 0.05), row(0.883, 0.042), row(1, 0.022)]
    skin(g, crown, p.shell)
    const underside = [crown[0], row(0, 0.032), crown[4]]
    skin(g, underside, black, false, true)
    for (const i of [0, n]) {
      const t = i === 0 ? -back : front
      const hint = mul([0, -Math.sin(t), Math.cos(t)], i === 0 ? -1 : 1)
      for (const j of [0, 2]) {
        const mid = underside[1][i]
        const v = [crown[j][i], crown[j + 1][i], crown[j + 2][i], mid]
        if (j === 2) v.reverse()
        g.face(v, p.cast, hint)
      }
    }
    return
  }
  const outer = profile.map(([u, v]) => row(u, v)),
    inner = profile.slice(1, -1).map(([u]) => row(u, 0.021 + 0.015 * (1 - u * u)))
  skin(g, outer, (i, k) =>
    shade(p.shell, 0.85 + 0.155 * Math.sin((i * Math.PI) / 12) + 0.028 * Math.cos(k * 0.593)),
  )
  skin(g, inner, black, false, true)
  for (const end of [0, n]) {
    const angle = end === 0 ? -back : front
    const normal = mul([0, -Math.sin(angle), Math.cos(angle)], end === 0 ? -1 : 1)
    const lower = [outer[0], ...inner, outer[12]].map((a) => a[end])
    // Close the curved end with a constant inner fillet.
    for (let j = 1; j < outer.length - 2; j++) {
      const points = [outer[j][end], outer[j + 1][end], lower[j + 1], lower[j]]
      if (j === 1) points.pop()
      if (j === outer.length - 3) points.splice(2, 1)
      g.face(points, iron, normal)
    }
  }
  for (const s of sides) {
    skin(
      g,
      [row(s * 0.754, 0.041), row(s * 0.771, 0.0458), row(s * 0.866, 0.044), row(s * 0.889, 0.04)],
      p.blade,
      false,
      s < 0,
    )
    strand(g, lead, row(s, 0.025), 0.0037, 7)
    const surface: V = [x + h * s, r + (r + 0.028) * Math.cos(-0.35), z + (r + 0.028) * Math.sin(-0.35)]
    fasten(g, p, surface, broadside(s), 0.0058)
  }
}
