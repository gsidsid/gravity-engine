import { type V, type Shell, type Coating, add, mul } from './geometry'
import { flightPaint as p } from './finish'
import { clamp, mix, ramp, pressureBody, type HullShape } from './shape'
import { type Skin, region, skin, trace } from './skin'

/** Smooth spanwise transition from blended wing root to a reflexed,
 * slightly washed-out wingtip. u increases from hinge to leading edge. */
export function wing(s: number, face: number, shape: HullShape): Skin {
  const body = pressureBody(shape)
  return (u, v, depth = 0) => {
    const sweep = shape.wingSweep
    const z = mix(1.36, shape.span * 0.5 - 0.047, v)
    const trailing =
      -8.56 - 0.68 * Math.exp(-(((z - 4.211) / 1.332) ** 2)) + 0.33 * v + 0.54 * (0.56 - sweep) * v ** 2
    const tip = -3.631 - 3.384 * sweep
    const leading =
      mix(8.843, tip, 0.71 * v + 0.29 * (1 - (1 - v) ** 1.931)) - 0.764 * Math.sin(v * Math.PI) * sweep
    const x = mix(trailing, leading, u)
    const center = 0.024 - 0.348 * Math.sin(v * 2.271) + 0.483 * ramp(0.872, 1, v)
    const chord = mix(0.109, 1.671, (1 - v) ** 1.897)
    const arc = Math.sin(Math.PI * u ** 1.382) ** 0.51
    const thick = chord * (0.063 + 0.937 * arc) + 0.033
    const wash = (u - 0.5) * (0.281 - 0.49 * v) + 0.146 * arc
    let y = center + wash + face * (thick + depth)
    if (z < 2.684) {
      // Drive the entire root *inside* its mating section. Without this
      // constraint a short, narrow pressure shell could expose an open rib.
      const q = body(x)
      const a = Math.min(1, (2 * 1.36) / q.width)
      const room = 0.5 * q.height * (1 - a ** q.curvature) ** (1 / q.curvature)
      const buried = q.center + face * Math.min(thick, 0.742 * room)
      y = mix(buried, y, ramp(1.36, 2.684, z))
    }
    return [x, y, s * z]
  }
}

function swept(g: Shell, s: number, shape: HullShape) {
  const up = wing(s, 1, shape),
    lo = wing(s, -1, shape)
  const lines = [0, 0.217, 0.414, 0.613, 0.849, 0.963, 1]
  for (let j = 1; j < lines.length; j++) {
    const a = lines[j - 1],
      b = lines[j]
    const slices = Math.ceil((b - a) * 29)
    for (const face of [-1, 1]) {
      const fn = face > 0 ? up : lo
      const out: V = [0, face, 0.28 * s]
      const section = (mat: Coating, x: number, y: number, n: number, seam = true) => {
        const f = region(fn, [x, y, a, b])
        skin(g, mat, f, out, n, slices, { seam })
        return f
      }
      const panel = section(j === 6 ? p.tungsten : p.darkTile, 0, 0.147, 4)
      section(p.carbon, 0.147, 0.166, 1, false)
      section(p.steel, 0.166, 0.176, 1, false)
      const stripe = section(
        face < 0 ? p.shield : j === 6 ? p.darkTile : j === 5 ? p.grey : p.tile,
        0.176,
        0.411,
        6,
      )
      section(
        face < 0 ? p.darkTile : j === 4 ? p.newTile : j === 6 ? p.graphite : p.tile,
        0.411,
        0.774,
        9,
      )
      section(face < 0 ? p.shield : p.grey, 0.774, 0.864, 4)
      section(j === 5 ? p.vermilion : p.graphite, 0.864, 0.876, 1, false)
      section(p.darkTile, 0.876, 0.951, 4)
      section(p.shield, 0.951, 1, 7, false)
      if (j === 4 || j === 5) {
        const rib = region(panel, [0.09, 0.91, 0.027, 0.97])
        skin(g, p.tungsten, rib, out, 4, slices, { depth: 0.016, seam: true })
        skin(g, p.graphite, region(panel, [0, 0.982, 0.04, 0.131]), out, 4, 1, { depth: 0.023 })
        // Recessed ceramic hinges only occupy the outer trailing edge.
        for (const t of [0.16, 0.825]) {
          const f = (u: number) => fn(mix(0.095, 0.233, u), mix(a, b, t), 0.014)
          trace(g, p.tungsten, f, 0.05, 5)
          trace(g, p.polished, (u) => f(mix(0.531, 0.742, u)), 0.057, 2)
        }
        if (j === 4 && face > 0) {
          const flag = region(stripe, [0.294, 0.839, 0.232, 0.315])
          skin(g, p.vermilion, flag, out, 4, 2, { depth: 0.037 })
        }
      }
    }
    for (const u of [0, 1])
      skin(
        g,
        p.graphite,
        (q, r) => {
          const v = mix(a, b, q),
            x = up(u, v),
            y = lo(u, v)
          return [x[0], mix(x[1], y[1], r), x[2]]
        },
        [u ? 1 : -1, 0, s * 0.6],
        slices,
        1,
      )
  }
  const end: V = [0, 0, s]
  skin(
    g,
    p.graphite,
    (u, v) => {
      const a = up(u, 1),
        b = lo(u, 1)
      return [a[0], mix(a[1], b[1], v), a[2]]
    },
    end,
    28,
    2,
  )
  trace(g, p.steel, (u) => up(mix(0.229, 0.815, u), 1), 0.032, 11)
  trace(g, p.lamp, (u) => up(mix(0.492, 0.621, u), 1, 0.011), 0.019, 5)
  const lamp = up(0.142, 1)
  g.pipe(s > 0 ? p.aqua : p.nav, add(lamp, [-0.08, 0, 0]), add(lamp, [0.075, 0, 0]), 0.047, 12)
  // A white fuselage legend follows the wing's planform and camber.
  const flag = region(up, [0.343, 0.696, 0.848, 0.943])
  skin(g, p.grey, (u, v, d) => flag(u, s > 0 ? v : 1 - v, d), [0, 1, 0], 10, 4, {
    mark: { row: 2 },
    depth: 0.038,
  })
}

export function fin(s: number, face: number): Skin {
  return (u, v, d = 0) => {
    const start = -8.205 - 1.583 * v
    const end = -2.81 - 5.17 * v - 0.166 * Math.sin(v * Math.PI)
    const x = mix(start, end, u)
    const y = 1.012 + 3.312 * v + 0.092 * u
    // Rise inboard of the roll thrusters before canting out to starboard.
    const z = 4.697 + 1.379 * v + 0.26 * v * v
    const r = (0.334 - 0.278 * v) * (0.21 + 0.79 * Math.sin(Math.PI * u ** 1.3) ** 0.566) + 0.013
    return [x, y, s * (z + face * (r + d))]
  }
}
function rudder(g: Shell, s: number) {
  const outer = fin(s, 1),
    inner = fin(s, -1)
  const levels = [0, 0.417, 0.542, 0.887, 0.945, 1]
  for (const face of [1, -1]) {
    const fn = face > 0 ? outer : inner
    const normal: V = [0, -0.5 * face, s * face]
    for (let i = 1; i < levels.length; i++) {
      const a = levels[i - 1],
        b = levels[i],
        k = Math.ceil((b - a) * 17)
      const strip = (m: Coating, x: number, y: number, n: number, seam = true) => {
        const panel = region(fn, [x, y, a, b])
        skin(g, m, panel, normal, n, k, { seam })
      }
      strip(i >= 4 ? p.graphite : p.darkTile, 0, 0.155, 4)
      strip(p.shadow, 0.155, 0.173, 1, false)
      strip(i < 2 ? p.darkTile : i === 4 ? p.vermilion : i === 5 ? p.tungsten : p.ice, 0.173, 0.758, 8)
      strip(i === 4 ? p.vermilion : i === 3 ? p.grey : p.graphite, 0.758, 0.88, 3)
      strip(p.shield, 0.88, 1, 6, false)
    }
    if (face > 0) {
      // The emblem is mirrored between port and starboard so both read aft to bow.
      const seal = region(fn, [0.224, 0.686, 0.809, 0.671])
      skin(g, p.ice, seal, normal, 9, 4, { depth: 0.026, mark: { row: 2, reverse: s < 0 } })
      skin(g, p.steel, region(fn, [0.204, 0.632, 0.851, 0.865]), normal, 7, 1, { depth: 0.02 })
      trace(g, p.graphite, (t) => fn(0.166, mix(0.28, 0.41, t), 0.026), 0.053, 5)
      trace(g, p.nickel, (t) => fn(0.166, mix(0.312, 0.352, t), 0.069), 0.02, 3)
    }
  }
  const inset = (u: number, v: number, w: number) => {
    const a = outer(u, v),
      b = inner(u, v)
    return add(mul(a, 1 - w), mul(b, w))
  }
  for (const u of [0, 1]) skin(g, p.graphite, (v, w) => inset(u, v, w), [u ? 1 : -1, 0, 0], 21, 1)
  skin(g, p.nickel, (u, w) => inset(u, 1, w), [0, 1, 0], 19, 1)
  trace(g, s > 0 ? p.aqua : p.nav, (t) => outer(mix(0.024, 0.155, t), 1), 0.043, 6)
  const edge = (u: number) => outer(mix(0.193, 0.289, clamp(u)), 0.469, 0.084)
  trace(g, p.graphite, edge, 0.087, 5)
  trace(g, p.warm, (t) => add(edge(t), [0, 0.063, 0.031 * s]), 0.027, 5)
}

export function aerofoils(g: Shell, s: number, shape: HullShape) {
  swept(g, s, shape)
  rudder(g, s)
}
