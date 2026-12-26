import { type V, type Shell, type Coating, add, mul } from './geometry'
import { flightPaint as p } from './finish'
import { elevonShare, elevonSpan, fin, rudderShare, rudderSpan, wing } from './foils'
import { clamp, mix, type HullShape } from './shape'
import { type Skin, region, skin, trace } from './skin'

/** Shells for the parts that turn. They stay in the axes of the ship. */
export type Moving = { elevon: Shell; rudder: Shell }
type Span = readonly [number, number]

/** Place along the chord, the same everywhere or by the place along the span. */
type Place = number | ((v: number) => number)
/** Piece of a foil between two places on the chord and two along the span. */
function piece(fn: Skin, x: Place, y: Place, a: number, b: number): Skin {
  const at = (u: Place, v: number) => (typeof u === 'number' ? u : u(v))
  return (u, t, d) => {
    const v = mix(a, b, t)
    return fn(mix(at(x, v), at(y, v), u), v, d)
  }
}

/** Rounded nose of a moving part and the hollow that it turns in, around the
 * hinge line, with walls at both ends of the cut. */
function joint(
  fixed: Shell,
  moving: Shell,
  up: Skin,
  lo: Skin,
  share: (v: number) => number,
  span: Span,
  slices: number,
) {
  const barrel =
    (size: number): Skin =>
    (u, t) => {
      const v = mix(span[0], span[1], t),
        h = share(v)
      const a = up(h, v),
        b = lo(h, v)
      const turn = Math.PI * u
      const half = mul(add(a, mul(b, -1)), 0.5 * size)
      const deep = Math.hypot(...half)
      const c = add(mul(add(a, b), 0.5), mul(half, Math.cos(turn)))
      return [c[0] + deep * Math.sin(turn), c[1], c[2]]
    }
  const round = (u: number): V => [Math.sin(Math.PI * u), Math.cos(Math.PI * u), 0]
  skin(moving, p.graphite, barrel(0.985), (u) => round(u), 8, slices)
  skin(fixed, p.shadow, barrel(1), (u) => mul(round(u), -1), 8, slices)
  const across = add(up(0, span[1]), mul(up(0, span[0]), -1))
  for (const [i, v] of span.entries()) {
    const wall: Skin = (u, w) => {
      const a = up(u * share(v), v),
        b = lo(u * share(v), v)
      return add(mul(a, 1 - w), mul(b, w))
    }
    const out = mul(across, i ? 1 : -1)
    skin(moving, p.graphite, wall, out, 8, 1)
    skin(fixed, p.graphite, wall, mul(out, -1), 8, 1)
  }
}

function swept(g: Shell, flap: Shell, s: number, shape: HullShape) {
  const up = wing(s, 1, shape),
    lo = wing(s, -1, shape)
  const [root, end] = elevonSpan
  const lines = [0, root, 0.414, 0.613, end, 0.963, 1]
  const share = elevonShare(s, shape)
  for (let j = 1; j < lines.length; j++) {
    const a = lines[j - 1],
      b = lines[j]
    const slices = Math.ceil((b - a) * 29)
    for (const face of [-1, 1]) {
      const fn = face > 0 ? up : lo
      const out: V = [0, face, 0.28 * s]
      // Everything behind the hinge line turns, from the root to the tip bays.
      const turns = a >= root && b <= end
      const section = (mat: Coating, x: Place, y: Place, n: number, seam = true, shell = g) => {
        const f = piece(fn, x, y, a, b)
        skin(shell, mat, f, out, n, slices, { seam })
        return f
      }
      const behind = turns ? flap : g
      const past = (d: number) => (v: number) => share(v) + d
      const panel = section(j === 6 ? p.tungsten : p.darkTile, 0, share, 4, true, behind)
      section(p.carbon, share, past(0.013), 1, false)
      section(p.steel, past(0.013), past(0.02), 1, false)
      const stripe = section(
        face < 0 ? p.shield : j === 6 ? p.darkTile : j === 5 ? p.grey : p.tile,
        past(0.02),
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
      if (j === 3 || j === 4) {
        const rib = region(panel, [0.09, 0.91, 0.027, 0.97])
        skin(flap, p.tungsten, rib, out, 4, slices, { depth: 0.016, seam: true })
        skin(flap, p.graphite, region(panel, [0, 0.982, 0.04, 0.131]), out, 4, 1, { depth: 0.023 })
        // Ceramic hinge fairings end where the elevon begins.
        for (const t of [0.16, 0.825]) {
          const v = mix(a, b, t),
            h = share(v)
          const f = (u: number) => fn(mix(h + 0.006, h + 0.1, u), v, 0.014)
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
        u === 0 && a >= root && b <= end ? flap : g,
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
  joint(g, flap, up, lo, share, elevonSpan, 24)
  const tip: V = [0, 0, s]
  skin(
    g,
    p.graphite,
    (u, v) => {
      const a = up(u, 1),
        b = lo(u, 1)
      return [a[0], mix(a[1], b[1], v), a[2]]
    },
    tip,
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

function rudder(g: Shell, flap: Shell, s: number) {
  const outer = fin(s, 1),
    inner = fin(s, -1)
  const levels = [0, 0.417, 0.542, rudderSpan[1], 0.945, 1]
  const share = rudderShare(s)
  for (const face of [1, -1]) {
    const fn = face > 0 ? outer : inner
    const normal: V = [0, -0.5 * face, s * face]
    for (let i = 1; i < levels.length; i++) {
      const a = levels[i - 1],
        b = levels[i],
        k = Math.ceil((b - a) * 17)
      const strip = (m: Coating, x: Place, y: Place, n: number, seam = true, shell = g) =>
        skin(shell, m, piece(fn, x, y, a, b), normal, n, k, { seam })
      const past = (d: number) => (v: number) => share(v) + d
      strip(i >= 4 ? p.graphite : p.darkTile, 0, share, 5, true, i < 4 ? flap : g)
      strip(p.shadow, share, past(0.018), 1, false)
      const m = i < 2 ? p.darkTile : i === 4 ? p.vermilion : i === 5 ? p.tungsten : p.ice
      strip(m, past(0.018), 0.758, 6)
      strip(i === 4 ? p.vermilion : i === 3 ? p.grey : p.graphite, 0.758, 0.88, 3)
      strip(p.shield, 0.88, 1, 6, false)
    }
    if (face > 0) {
      // The emblem is mirrored between port and starboard so both read aft to bow.
      const seal = region(fn, [0.38, 0.78, 0.809, 0.671])
      skin(g, p.ice, seal, normal, 9, 4, { depth: 0.026, mark: { row: 2, reverse: s < 0 } })
      skin(g, p.steel, region(fn, [0.38, 0.73, 0.851, 0.865]), normal, 7, 1, { depth: 0.02 })
      trace(g, p.graphite, (t) => fn(0.372, mix(0.28, 0.41, t), 0.026), 0.053, 5)
      trace(g, p.nickel, (t) => fn(0.372, mix(0.312, 0.352, t), 0.069), 0.02, 3)
    }
  }
  const inset = (u: number, v: number, w: number) => {
    const a = outer(u, v),
      b = inner(u, v)
    return add(mul(a, 1 - w), mul(b, w))
  }
  const [foot, top] = rudderSpan
  for (const [u, a, b, shell] of [
    [1, 0, 1, g],
    [0, foot, top, flap],
    [0, top, 1, g],
  ] as const)
    skin(shell, p.graphite, (v, w) => inset(u, mix(a, b, v), w), [u ? 1 : -1, 0, 0], 21, 1)
  joint(g, flap, outer, inner, share, rudderSpan, 18)
  skin(g, p.nickel, (u, w) => inset(u, 1, w), [0, 1, 0], 19, 1)
  trace(g, s > 0 ? p.aqua : p.nav, (t) => outer(mix(0.024, 0.155, t), 1), 0.043, 6)
  const edge = (u: number) => outer(mix(0.42, 0.516, clamp(u)), 0.469, 0.084)
  trace(g, p.graphite, edge, 0.087, 5)
  trace(g, p.warm, (t) => add(edge(t), [0, 0.063, 0.031 * s]), 0.027, 5)
}

/** Without `moving` the elevons and rudders become part of the hull. */
export function aerofoils(g: Shell, s: number, shape: HullShape, moving?: Moving) {
  swept(g, moving?.elevon ?? g, s, shape)
  rudder(g, moving?.rudder ?? g, s)
}
