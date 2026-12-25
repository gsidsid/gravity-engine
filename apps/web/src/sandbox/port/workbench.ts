import { add, along, tau, type V } from '../vessel/geometry'
import { coat, tile, type Works, up, steel, aluminium, carbon, night, cream } from './kit'
import { slab, facade, course } from './fabrication'
import type { Terminal } from '../motorpool/index'

const sides = [-1, 1]
const blue = 0x537985,
  red = 0xa04a2e,
  green = 0x77c6ad,
  iron = 0x363c42,
  chrome = 0xabaca0
const forward = along([0, 0, 0], [0, 0, 1])

type Bay = {
  g: Works
  near: boolean
  k: number
  paint: number
  coat2: number
  site: Terminal
}

// Smooth deformed cable centreline. The intermediate controls carry a
// tangent through each coupling so a hose meets its plug squarely.
function flex(g: Works, shade: number, width: number, ...points: V[]) {
  let p = points[0]
  for (let j = 1; j < points.length; j++) {
    const a = points[Math.max(0, j - 2)],
      b = points[j - 1],
      c = points[j],
      d = points[Math.min(j + 1, points.length - 1)]
    for (let k = 1; k <= 4; k++) {
      const t = k * 0.25
      const q = b.map(
        (_, i) =>
          b[i] +
          0.5 *
            t *
            (c[i] -
              a[i] +
              t * (2 * a[i] - 5 * b[i] + 4 * c[i] - d[i] + t * (3 * b[i] - 3 * c[i] + d[i] - a[i]))),
      ) as V
      g.pipe(shade, p, q, width, 7)
      p = q
    }
  }
}

function receiver(g: Works, at: V, tint: number, variant: number) {
  // Small displays are actual etched plates under the bezel. Each station
  // carries a different combination of signal bars, traces or fault lamps.
  const q = (x: number, y: number, z: number) => add(at, [x, y, z])
  g.box(carbon, at, [0.711, 0.424, 0.083], 0.025)
  g.box(steel, q(0, 0, 0.037), [0.674, 0.377, 0.032], 0.013)
  g.box(0x13242b, q(-0.041, 0, 0.054), [0.538, 0.319, 0.018], 0.006)
  for (let i = 0; i < 5; i++) {
    const h = 0.109 - i * 0.054
    g.box(i === variant ? 0xff913c : night, q(0.277, h, 0.058), [0.057, 0.041, 0.021], 0.003)
    g.box(i === 0 ? green : tint, q(-0.199, h, 0.064), [0.176 - 0.011 * i, 0.008, 0.003])
    for (let s = 0; s < 2; s++)
      g.box(
        (i + s + variant) % 4 === 0 ? red : green,
        q(-0.214 + s * 0.073, h - 0.017, 0.065),
        [0.061, 0.006, 0.003],
      )
  }
  for (let i = 0; i < 21; i++) {
    const x = -0.08 + i * 0.013
    const h = 0.096 + 0.049 * Math.sin(i * 1.272 + variant) + 0.046 * Math.sin(i * 0.719)
    g.box(i < 4 + 3 * variant ? 0xefa45f : tint, q(x, -0.091 + h * 0.5, 0.067), [0.009, h, 0.005])
  }
  facade(g, tile.ice, q(0.044, 0.117, 0.067), 0.259, 0.013, 'z', 1)
  facade(g, tile.orange, q(0.283, 0.108, 0.072), 0.043, 0.01, 'z', 1)
}

function gas(g: Works, p: V, paint: number, r: number, h: number) {
  g.g.turn(
    coat(paint),
    p,
    [
      [0, 0],
      [0, 0.849 * r],
      [0.044 * h, r],
      [0.817 * h, r],
      [0.877 * h, 0.94 * r],
      [0.931 * h, 0.66 * r],
      [0.958 * h, 0.39 * r],
      [0.959 * h, 0],
    ],
    18,
    up,
  )
  for (const t of [0.11, 0.72, 0.762])
    g.g.band(coat(t === 0.11 ? steel : cream), p, h * t, h * t + 0.03, r * 1.022, r * 0.923, 0, 18, up)
  g.g.band(coat(iron), p, h * 0.921, h * 1.049, 0.433 * r, 0, 0.004, 16, up)
  g.pipe(steel, add(p, [-0.084, h * 0.992, 0]), add(p, [0.087, h * 0.992, 0]), 0.028, 8)
  g.g.band(coat(red), p, h * 1.035, h * 1.053, r * 0.609, 0.467 * r, 0.003, 17, up)
}

function welder({ g, near, paint, coat2, k }: Bay, x: number) {
  const p: V = [x, 0, 2.624]
  const q = (u: number, h: number, v: number) => add(p, [u, h, v])
  const end = k % 2 === 1
  const high = end ? 0.809 : 0.713
  // A removable power cassette on a low transport cradle. The other
  // carriage takes the two gas bottles and a dual circuit regulator.
  course(
    g,
    iron,
    p,
    [0.191, 0.46, 0.617, 0.133],
    [0.342, 0.574, 0.721, 0.124],
    [0.438, 0.527, 0.708, 0.102],
  )
  course(
    g,
    coat2,
    p,
    [0.423, 0.529, 0.642, 0.111],
    [high, 0.531, 0.592, 0.154],
    [high + 0.119, 0.438, 0.523, 0.123],
  )
  for (const s of sides) {
    for (const d of sides) {
      const hub = q(0.557 * s, 0.209, 0.413 * d)
      if (near) {
        g.g.band(coat(0x172127), hub, -0.089, 0.089, 0.209, 0.097, 0.019, 21)
        g.g.band(coat(steel), hub, -0.093, 0.093, 0.131, 0, 0.014, 21)
        g.g.band(coat(paint), hub, -0.103, 0.103, 0.087, 0, 0.005, 21)
        g.box(carbon, add(hub, [-0.063 * s, 0.196, 0]), [0.091, 0.166, 0.211], 0.018)
        for (let j = 0; j < 7; j++) {
          const t = (tau * j) / 7
          const a = add(hub, [0.103 * s, 0.061 * Math.cos(t), 0.061 * Math.sin(t)])
          g.pipe(chrome, a, add(a, [0.009 * s, 0, 0]), 0.012, 6)
        }
      } else g.pipe(night, add(hub, [-0.086, 0, 0]), add(hub, [0.086, 0, 0]), 0.211, 6)
    }
    if (near) {
      g.face(tile.vent, x + 0.543 * s, 0.611, 2.637, 0.857, 0.191, s)
      for (const depth of [-0.346, 0.241]) {
        const a = q(0.524 * s, high - 0.076, depth),
          b = q(0.495 * s, high + 0.179, depth)
        g.beam(paint, a, b, 0.044, 0.144)
        g.beam(paint, b, q(0.127 * s, high + 0.34, depth), 0.057, 0.137)
      }
      g.pipe(steel, q(s * 0.429, 0.427, 0.592), q(s * 0.411, 1.042, 0.779), 0.034, 10)
      g.pipe(chrome, q(s * 0.411, 1.042, 0.779), q(s * 0.305, 1.108, 0.842), 0.034, 10)
      g.box(steel, q(s * 0.439, 0.359, 0.662), [0.163, 0.131, 0.152], 0.018)
    }
  }
  if (!near) {
    if (!end)
      for (const s of sides)
        g.pipe(s === 1 ? red : blue, q(0.201 * s, 0.531, -0.326), q(0.201 * s, 1.341, -0.326), 0.143, 6)
    else slab(g, carbon, q(0, high + 0.218, 0), [0.497, 0.402, 0.749], 0.108)
    return
  }
  g.pipe(night, q(-0.322, 1.107, 0.84), q(0.322, 1.107, 0.84), 0.044, 12)
  g.box(carbon, q(0, 0.553, 0.622), [0.627, 0.197, 0.139], 0.036)
  facade(g, tile.orange, q(-0.187, 0.557, 0.695), 0.139, 0.034, 'z', 1)
  for (let i = 0; i < 4; i++) {
    const a = q(0.023 + i * 0.083, 0.554, 0.697)
    g.pipe(i === 2 ? red : aluminium, a, add(a, [0, 0, 0.023]), 0.026, 10)
  }
  if (end) {
    // Cable spool parked over the battery drive. An open yoke leaves
    // enough room to swap the core without disconnecting the controller.
    const spool = q(0.073, high + 0.301, 0.084)
    for (const s of sides) {
      g.g.band(coat(steel), spool, s * 0.24 - 0.014, s * 0.24 + 0.014, 0.314, 0.176, 0.007, 26)
      g.pipe(aluminium, spool, add(spool, [0.31 * s, 0, 0]), 0.053, 10)
      g.beam(iron, q(0.282 * s + 0.073, 0.604, 0.064), add(spool, [0.282 * s, 0, 0]), 0.074)
    }
    for (let i = 0; i < 12; i++)
      g.g.band(
        coat(i % 3 === 0 ? paint : night),
        spool,
        i * 0.036 - 0.221,
        i * 0.036 - 0.187,
        0.252,
        0.221,
        0.009,
        24,
      )
  } else {
    for (const s of sides) gas(g, q(s * 0.192, 0.699, -0.339), s === 1 ? red : blue, 0.143, 0.713)
    g.box(iron, q(0, 0.907, 0), [0.381, 0.191, 0.195], 0.017)
    for (const s of sides) {
      const a = q(0.081 * s, 0.995, 0.047)
      g.g.band(coat(cream), a, 0.019, 0.043, 0.061, 0, 0.007, 17, forward)
      g.g.band(coat(night), a, 0, 0.058, 0.069, 0.059, 0.004, 17, forward)
      g.beam(night, add(a, [-0.021, 0.036, 0.045]), add(a, [0.013, -0.01, 0.045]), 0.006)
      flex(
        g,
        night,
        0.017,
        q(0.192 * s, 1.407, -0.372),
        q(0.321 * s, 1.396, -0.264),
        q(0.306 * s, 1.077, -0.091),
        q(0.171 * s, 0.901, 0),
      )
    }
  }
  for (const s of sides) {
    const u = x + s * 0.156
    const bayX = x * 0.673 + 0.083 * s
    const a = q(0.156 * s, 0.467, -0.617)
    flex(
      g,
      s === 1 ? night : paint,
      0.026,
      a,
      [u, 0.346, 1.899],
      [u + 0.091, 0.092, 1.793],
      [u + 0.238, 0.063, 1.563],
      [u + 0.209, 0.233, 1.268],
      [u + 0.076, 0.397, 1.121],
      [u - 0.077, 0.407, 0.349],
      [bayX + 0.17, 0.405, -0.773],
      [bayX, 0.459, -1.451],
      [bayX, 0.632, -1.712],
    )
    g.pipe(steel, [bayX, 0.628, -1.697], [bayX, 0.628, -1.871], 0.068, 11)
  }
}

function drawer(g: Works, u: number, y: number, w: number, h: number, paint: number) {
  g.box(paint, [u, y, -1.901], [w - 0.019, h - 0.017, 0.07], 0.011)
  g.box(night, [u, y + 0.12 * h, -1.861], [w * 0.723, 0.034, 0.012])
  g.box(chrome, [u, y + 0.15 * h, -1.851], [w * 0.718, 0.016, 0.011])
  g.box(cream, [u - w * 0.414, y - 0.21 * h, -1.864], [0.071, 0.023, 0.011])
}

function bench({ g, near, paint, coat2, k }: Bay) {
  // Finished height is 0.925 m above the grating. Welding and battery
  // test stations use different tool and instrument positions.
  slab(g, iron, [0, 0.807, -2.498], [6.119, 0.841, 1.197], 0.095)
  slab(g, paint, [0, 1.227, -2.51], [6.204, 0.139, 1.299], 0.088)
  for (let i = 0; i < 3; i++) {
    const u = i * 1.988 - 1.988
    const tint = i === 1 ? coat2 : paint
    if (!near) {
      if (i === 1) g.box(carbon, [u, 1.649, -2.531], [1.119, 0.62, 0.198])
      facade(g, i === 1 ? tile.vent : tile.equipment, [u, 0.791, -1.877], 1.859, 0.702, 'z', 1)
      continue
    }
    slab(g, steel, [u, 1.289, -2.49], [1.954, 0.08, 1.39], 0.026)
    g.box(0x676963, [u, 1.329, -2.503], [1.853, 0.014, 1.269])
    g.box(aluminium, [u, 1.31, -1.798], [1.91, 0.017, 0.029])
    g.box(carbon, [u - 1, 0.792, -1.881], [0.067, 0.821, 0.122], 0.014)
    for (const s of sides) {
      const x = u + 0.467 * s
      if ((i === 1 && s === 1) || (i === k && s === -1)) {
        g.box(steel, [x, 0.783, -1.907], [0.907, 0.701, 0.114], 0.017)
        facade(g, tile.vent, [x, 0.749, -1.841], 0.729, 0.513, 'z', 1)
        facade(g, tile.checker, [x, 1.079, -1.84], 0.562, 0.051, 'z', 1)
      } else {
        const count = s < 0 ? 3 : 5
        for (let j = 0; j < count; j++)
          drawer(
            g,
            x,
            0.427 + ((j + 0.5) * 0.731) / count,
            0.918,
            0.731 / count,
            j === 0 ? steel : tint,
          )
      }
    }
    if (i === 1) {
      g.pipe(carbon, [u, 1.331, -2.716], [u, 2.104, -2.719], 0.048, 12)
      for (const side of sides) {
        g.beam(steel, [u, 1.713, -2.701], [u + 0.42 * side, 1.777, -2.391], 0.067)
        receiver(g, [u + 0.412 * side, 1.777, -2.391], side === -1 ? 0x5fcfc5 : 0xec995d, k + side)
      }
      g.box(carbon, [u, 1.356, -1.984], [0.76, 0.042, 0.241], 0.014)
      for (let j = 0; j < 5; j++) g.box(0x596362, [u, 1.379, -2.057 + j * 0.036], [0.674, 0.013, 0.026])
    } else if ((k + i) % 4 < 2) {
      // Shielded tool rack and labelled spare breaker cassettes.
      g.box(steel, [u, 1.733, -2.918], [1.784, 0.79, 0.078], 0.021)
      for (let j = 0; j < 19; j++) {
        const q: V = [u - 0.783 + j * 0.087, 1.936, -2.846]
        const r = add(q, [0, -0.138 - 0.251 * (j % 5) * 0.25, 0])
        g.pipe(j % 5 === 0 ? tint : aluminium, q, r, 0.019, 6)
        g.pipe(carbon, r, add(r, [0, 0.094, 0]), 0.033, 9)
        g.pipe(steel, add(q, [0, 0, -0.036]), add(q, [0, 0, 0.021]), 0.03, 7)
      }
      for (let j = 0; j < 4; j++) {
        const size = 0.097 + 0.056 * ((k + j) % 3)
        g.box(
          j % 2 ? coat2 : night,
          [u - 0.592 + j * 0.372, 1.334 + size * 0.5, -2.243],
          [0.341, size, 0.542],
          0.031,
        )
        g.box(steel, [u - 0.592 + j * 0.372, 1.345 + size, -2.243], [0.181, 0.021, 0.093], 0.004)
      }
    } else {
      // Injector and feed collars on machinist's blocks.
      g.box(night, [u, 1.398, -2.52], [1.392, 0.122, 0.447], 0.027)
      g.g.turn(
        coat(aluminium),
        [u, 1.631, -2.521],
        [
          [-0.75, 0.34],
          [-0.477, 0.146],
          [-0.39, 0.117],
          [0.282, 0.167],
          [0.512, 0.241],
          [0.682, 0.244],
          [0.682, 0],
        ],
        22,
      )
      for (let j = 0; j < 9; j++) {
        const h = 0.192 + 0.011 * j
        const v = -0.277 + j * 0.102
        g.g.band(coat(j % 3 ? steel : paint), [u, 1.631, -2.52], v, v + 0.038, h, 0.149, 0.009, 19)
      }
      for (const s of sides) g.box(iron, [u + 0.348 * s, 1.532, -2.521], [0.095, 0.214, 0.576], 0.011)
    }
  }
}

// Original folding service unit. The canopy follows a laminated curved
// profile, with aluminium outriggers and a serviceable plenum underneath.
export function work(kit: Bay) {
  const { g, near, paint, site, k } = kit
  slab(g, carbon, [0, 0.183, -1], [6.331, 0.362, 4.532], 0.173)
  const high = 3.051 + 0.242 * k
  const top = (v: number) => high - (v + 2.843) * 0.093
  for (const s of sides) {
    const x = 3 * s
    const a: V = [x, top(-2.85), -2.85],
      b: V = [x, top(1.251), 1.251]
    g.beam(steel, [x, 0.317, -2.85], a, 0.168, 0.161)
    g.beam(iron, a, b, 0.174, 0.112)
    g.beam(iron, [x, 1.421, -2.85], [x, top(-0.691), -0.691], 0.161, 0.09)
    g.lamp([2.71 * s, top(0.913) - 0.184, 0.913], site === 'frost' ? 0xffbc7b : 0xb1d9e9, 1.372)
    if (near) {
      g.face(tile.checker, x + s * 0.112, 1.993, -2.857, 0.157, 0.718, s)
      g.face(tile.vent, 3.067 * s, 0.806, -2.478, 0.836, 0.613, s)
      g.pipe(chrome, [x, 1.117, -2.726], [x, top(-1.47) - 0.128, -1.47], 0.036, 10)
      g.pipe(carbon, [x, 1.117, -2.726], [x, 2.266, -2.119], 0.066, 10)
      for (let j = 0; j < 5; j++) {
        const v = 0.463 - j * 0.759
        const q: V = [x, top(v), v]
        g.g.band(coat(paint), q, -0.137, 0.137, 0.126, 0, 0.014, 16)
        for (const side of sides)
          g.g.band(coat(steel), add(q, [0.137 * side, 0, 0]), -0.013, 0.013, 0.076, 0, 0.011, 16)
      }
      g.box(steel, [x, 0.364, -0.322], [0.147, 0.098, 2.898], 0.021)
      g.face(tile.checker, x + s * 0.17, 0.248, -0.317, 2.677, 0.118, s)
      const q: V = [x * 0.894, top(0.92) - 0.169, 0.92]
      g.box(carbon, q, [0.69, 0.196, 0.185], 0.037)
      facade(g, tile.light, add(q, [0, 0, 0.106]), 0.59, 0.102, 'z', 1)
      g.sheet(
        tile.ice,
        0xadc8cd,
        [
          add(q, [-0.292, -0.101, -0.049]),
          add(q, [0.292, -0.101, -0.049]),
          add(q, [0.292, -0.101, 0.049]),
          add(q, [-0.292, -0.101, 0.049]),
        ],
        [0, -1, 0],
      )
      flex(
        g,
        night,
        0.026,
        add(a, [0, -0.092, 0.014]),
        [x * 0.933, top(-1) - 0.193, -1],
        add(q, [0, 0, -0.041]),
      )
    }
  }
  if (near) {
    for (let i = -2; i <= 2; i++) {
      const x = i * 1.169
      g.box(night, [x, 0.364, -0.349], [1.139, 0.011, 2.93])
      for (let j = 0; j < 34; j++) {
        const v = -1.769 + j * 0.086
        g.box(j % 8 === 0 ? aluminium : steel, [x, 0.369, v], [1.103, 0.017, 0.058])
      }
      g.beam(iron, [x + 0.581, 0.372, -1.802], [x + 0.581, 0.372, 1.161], 0.029, 0.04)
    }
    for (let i = -6; i <= 6; i++) {
      g.box(steel, [0.461 * i, 0.268, 1.241], [0.437, 0.216, 0.069], 0.025)
      if (i % 2 === 0) facade(g, tile.checker, [0.461 * i, 0.253, 1.279], 0.439, 0.094, 'z', 1)
    }
    for (let j = 0; j < 3; j++) {
      const x = (k % 2 ? -1 : 1) * (0.893 + j * 0.321)
      slab(g, steel, [x, 0.258, 1.491], [0.31, 0.167, 0.528], 0.043)
      slab(g, carbon, [x, 0.137, 1.843], [0.311, 0.148, 0.412], 0.027)
    }
    // Roof laminates, recessed luminaires and cooling slots.
    for (let i = 0; i < 8; i++) {
      const v = -2.814 + i * 0.514
      const a: V = [0, top(v), v],
        b: V = [0, top(v + 0.497), v + 0.497]
      g.beam(i === 1 || i === 7 ? paint : steel, a, b, 0.112, 6.127)
      g.box(iron, [0, top(v) - 0.086, v], [6.263, 0.086, 0.088], 0.016)
      if (i % 3 === 1)
        g.sheet(
          tile.ice,
          0xabcccc,
          [
            add(a, [-1.317, -0.061, 0.123]),
            add(a, [1.317, -0.061, 0.123]),
            add(b, [1.317, -0.062, -0.123]),
            add(b, [-1.317, -0.062, -0.123]),
          ],
          [0, -1, 0],
        )
    }
  } else g.beam(paint, [0, high, -2.941], [0, top(1.42), 1.42], 0.127, 6.213)
  g.box(paint, [0, top(1.31) - 0.037, 1.311], [6.28, 0.197, 0.214], near ? 0.041 : 0)
  for (let i = -2; i <= 2; i++)
    facade(
      g,
      i === 0 ? tile.orange : tile.ice,
      [i * 1.205, top(1.31) - 0.063, 1.423],
      i === 0 ? 0.477 : 0.879,
      0.047,
      'z',
      1,
    )
  bench(kit)
  welder(kit, k % 2 ? 1.711 : -1.711)
}
