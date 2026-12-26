// Outlines of the wings and fins. The hull is drawn from them and the air
// model builds its parts from them, so both have the same shape.
import { mix, ramp, pressureBody, type HullShape } from './shape.ts'
import type { V } from './geometry'
import type { Skin } from './skin'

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

/** Straight line through a curved edge, by least squares: height at 0 and 1. */
function straight(edge: (t: number) => number): [number, number] {
  const n = 32
  let sum = 0,
    tilt = 0
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n
    sum += edge(t) / n
    tilt += (edge(t) * (t - 0.5) * 12) / n
  }
  return [sum - tilt / 2, sum + tilt / 2]
}

export type Hinge = readonly [V, V]
type Edge = { x: number; y: number; z: number; half: number }
/** A flat foil with straight edges that fits the drawn one: the same area, and
 * the same middle along the span. Each edge runs from the root to the tip, and
 * `half` is half the depth of the foil there. The flap has a span of its own. */
export type Foil = { lead: Edge[]; deep: Edge[]; rear: Edge[]; flap: Edge[][]; hinge: Hinge }

/** A foil with a moving part along its rear edge. */
type Cut = { up: Skin; lo: Skin; root: number; chord: number; span: readonly [number, number] }
const wingCut = (s: number, shape: HullShape): Cut => ({
  up: wing(s, 1, shape),
  lo: wing(s, -1, shape),
  root: (pressureBody(shape)(-2).width * 0.5 - 0.12 - 1.36) / (shape.span * 0.5 - 0.047 - 1.36),
  chord: 0.2,
  span: elevonSpan,
})
const finCut = (s: number): Cut => ({
  up: fin(s, 1),
  lo: fin(s, -1),
  root: 0,
  chord: 0.34,
  span: rudderSpan,
})
/** Part of the span, from the centre line of the ship or the foot of the fin. */
export const elevonSpan = [0.25, 0.849] as const
export const rudderSpan = [0, 0.887] as const

function halfway({ up, lo }: Cut, u: number, v: number): V {
  const a = up(u, v),
    b = lo(u, v)
  return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]
}
/** Station of the straight hinge line at a place along the span. */
function hingeX(cut: Cut) {
  const { root, chord } = cut
  const [a, b] = straight((t) => halfway(cut, chord, mix(root, 1, t))[0])
  return (v: number) => mix(a, b, (v - root) / (1 - root))
}
/** The same as a share of the chord, to draw the edge along it. */
function hingeShare(cut: Cut) {
  const x = hingeX(cut)
  return (v: number) => {
    const a = cut.up(0, v)[0],
      b = cut.up(1, v)[0]
    return (x(v) - a) / (b - a)
  }
}
function hingeLine(cut: Cut): Hinge {
  const share = hingeShare(cut)
  const at = (v: number) => halfway(cut, share(v), v)
  return [at(cut.span[0]), at(cut.span[1])]
}
export const elevonShare = (s: number, shape: HullShape) => hingeShare(wingCut(s, shape))
export const rudderShare = (s: number) => hingeShare(finCut(s))
/** Hinge lines of the left and right elevon, then of both rudders. */
export function hingeLines(shape: HullShape): Hinge[] {
  return [wingCut(-1, shape), wingCut(1, shape), finCut(-1), finCut(1)].map(hingeLine)
}

function fit(cut: Cut): Foil {
  const { up, lo, root, span } = cut
  // One plane for the foil and its flap. The bend at the end of the wing would
  // otherwise tilt the foil and leave the flap below it, in its own flow.
  const level = straight((t) => halfway(cut, 0.4, mix(root, 1, t))[1])
  const edge = (u: number, [v0, v1]: readonly [number, number]) => {
    const x = straight((t) => up(u, mix(v0, v1, t))[0])
    return [v0, v1].map((v, i) => {
      const z = halfway(cut, 0.4, v)[2]
      const y = mix(...level, (v - root) / (1 - root))
      const half = Math.hypot(...up(u, v).map((a, k) => a - lo(u, v)[k])) / 2
      return { x: x[i], y, z, half }
    })
  }
  const whole = [root, 1] as const
  const x = hingeX(cut)
  const along = (range: readonly [number, number]) =>
    edge(cut.chord, range).map((e, i) => ({ ...e, x: x(range[i]) }))
  const [a, b] = along(span)
  return {
    lead: edge(1, whole),
    deep: edge(0.45, whole),
    rear: along(whole),
    flap: [[a, b], edge(0, span)],
    hinge: [
      [a.x, a.y, a.z],
      [b.x, b.y, b.z],
    ],
  }
}
export const flatWing = (s: number, shape: HullShape) => fit(wingCut(s, shape))
export const flatFin = (s: number) => fit(finCut(s))
