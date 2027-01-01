/** Section dimensions are full metres. Curvature is the superellipse
 * exponent. 2 produces an ellipse, larger values broaden the chines. */
export type HullSection = {
  x: number
  center: number
  width: number
  height: number
  curvature: number
}
export type HullShape = {
  sections: readonly HullSection[]
  wingSweep: number
  span: number
  fairingWidth: number
  crown: number
  manifold: boolean
}

function stations(list: number[][]): HullSection[] {
  return list.map(([x, center, width, height, curvature]) => ({ x, center, width, height, curvature }))
}
// Wings break outside their engines. Elastic bending starts a little
// inboard of the break. Rendering and the skin shader share this limit.
export const wingStump = 6.75
export const wingSpring = wingStump - 0.25
export const finStump = 2.05

export const defaultHull: HullShape = {
  wingSweep: 0.68,
  span: 19.9,
  fairingWidth: 1,
  crown: 1,
  manifold: true,
  sections: stations([
    [-9.32, 0, 3.96, 2.42, 2.15],
    [-8.5, 0.008, 5.91, 2.91, 2.36],
    [-6.11, 0.023, 6.81, 3.37, 2.48],
    [-3.49, 0.068, 6.93, 3.94, 2.34],
    [0.37, 0.112, 6.72, 4.41, 2.23],
    [3.72, 0.239, 5.95, 4.84, 2.24],
    [6.38, 0.352, 5.41, 5.06, 2.18],
    [7.78, 0.316, 5.146, 4.86, 2.31],
    [9.045, 0.243, 4.85, 4.25, 2.5],
    [9.42, 0.218, 4.68, 4.11, 2.5],
    [10.53, 0.061, 3.83, 3.16, 2.416],
    [11.394, -0.031, 2.98, 2.559, 2.21],
    [11.883, 0, 2.13, 2.04, 2],
  ]),
}

export function clamp(x: number, a = 0, b = 1) {
  return Math.min(b, Math.max(a, x))
}
export function mix(a: number, b: number, t: number) {
  return a + (b - a) * t
}
export function ramp(a: number, b: number, x: number) {
  const t = clamp((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}
function value(v: number | undefined, fallback: number, a: number, b: number) {
  return typeof v === 'number' && Number.isFinite(v) ? clamp(v, a, b) : fallback
}

/** Normalize plain JSON from the yard without mutating the source profile.
 * A near-duplicate station would create a near-zero length patch. */
export function resolveHull(input: Partial<HullShape> = {}): HullShape {
  const proposed: HullSection[] = []
  if (Array.isArray(input?.sections))
    for (const q of input.sections.slice(0, 64)) {
      if (!q || !Number.isFinite(q.x)) continue
      proposed.push({
        x: clamp(q.x, -9.32, 11.883),
        center: value(q.center, 0, -0.66, 0.86),
        width: value(q.width, 5, 1.8, 8.4),
        height: value(q.height, 4, 1.93, 6.12),
        curvature: value(q.curvature, 2.22, 1.63, 3.43),
      })
    }
  proposed.sort((a, b) => a.x - b.x)
  const sections: HullSection[] = []
  for (const q of proposed) {
    if (sections.length && q.x - sections[sections.length - 1].x < 0.09) continue
    sections.push(q)
  }
  return {
    sections: sections.length >= 2 ? sections : defaultHull.sections.map((q) => ({ ...q })),
    wingSweep: value(input?.wingSweep, defaultHull.wingSweep, 0, 1),
    span: value(input?.span, defaultHull.span, 15, 22),
    fairingWidth: value(input?.fairingWidth, 1, 0.8, 1.25),
    crown: value(input?.crown, 1, 0.8, 1.25),
    manifold: typeof input?.manifold === 'boolean' ? input.manifold : defaultHull.manifold,
  }
}

// Shape-preserving cubic Hermite interpolation. The harmonic mean limits
// slopes across short stations, especially on the underside of a bow.
export function profile(section: readonly HullSection[]) {
  function cubic(field: Exclude<keyof HullSection, 'x'>) {
    const slope = (i: number) =>
      (section[i + 1][field] - section[i][field]) / (section[i + 1].x - section[i].x)
    const d = section.map((_, i) => {
      if (!i) return slope(0)
      if (i === section.length - 1) return slope(i - 1)
      const a = slope(i - 1),
        b = slope(i)
      if (a * b <= 0) return 0
      const l = section[i].x - section[i - 1].x,
        r = section[i + 1].x - section[i].x
      return (3 * (l + r) * a * b) / ((2 * l + r) * a + (l + 2 * r) * b)
    })
    return (i: number, t: number, span: number) =>
      mix(section[i][field], section[i + 1][field], t * t * (3 - 2 * t)) +
      t * (1 - t) * span * mix(d[i], -d[i + 1], t)
  }
  const center = cubic('center'),
    width = cubic('width'),
    height = cubic('height'),
    curvature = cubic('curvature')
  return (x: number): HullSection => {
    let i = 0
    while (i < section.length - 2 && section[i + 1].x < x) i++
    const span = section[i + 1].x - section[i].x,
      t = clamp((x - section[i].x) / span)
    return {
      x,
      center: center(i, t, span),
      width: width(i, t, span),
      height: height(i, t, span),
      curvature: curvature(i, t, span),
    }
  }
}

const sockets = profile(defaultHull.sections)
/** Retain physical mating regions at the drive bulkhead, reaction
 * thrusters and pressure collar, blending back into the edited loft. */
export function pressureBody(shape: HullShape) {
  const custom = profile(shape.sections)
  return (x: number) => {
    const a = sockets(x),
      b = custom(x)
    const free = ramp(-8.89, -5.96, x) * ramp(8.92, 6.94, x)
    const aft = ramp(-8.85, -4.9, x) * ramp(4.1, 0.1, x)
    return {
      x,
      center: mix(a.center, clamp(b.center, a.center - 0.417, a.center + 0.417), free),
      width: mix(
        a.width,
        clamp(b.width * (1 + (shape.fairingWidth - 1) * aft), a.width * 0.696, a.width * 1.29),
        free,
      ),
      height: mix(a.height, clamp(b.height * shape.crown, a.height * 0.711, a.height * 1.289), free),
      curvature: mix(a.curvature, b.curvature, free),
    }
  }
}
