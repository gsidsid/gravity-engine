import { castText } from '../letterpress/cast'
import { metal, formedTube } from '../../port/metalwork'
import { X, Y, Z, mul, unit, type V, type Axes, type Coating } from '../../vessel/geometry'
import { coordinate, socketHead, tau } from '../foundry/form.ts'
import { type Shop, front, up, sides, bright, black } from './joinery.ts'

export const side: Axes = [X, Y, Z]
export const rear: Axes = [[0, 0, -1], [-1, 0, 0], Y]
export const dry = metal.elastic(0x282828)
export const tin = metal.satin(0x80807a)
export const copper = metal.satin(0xb3744a)
export const jade = metal.enamel(0x255652)
export const milk = metal.ceramic(0xd7c8a7)
export const ember = metal.optic(0xffb562)

// Shaped stampings in arbitrary orientations. Joint is a separate stock on the
// outer return. Long runs are straight without the bulge of an oval profile.
export function presswork(
  s: Shop,
  stock: Coating,
  center: V,
  axes: Axes,
  width: number,
  height: number,
  depth: number,
  radius: number,
  edge: number,
  trim?: Coating,
  facets = 3,
) {
  const { g, fine } = s
  const w = width / 2,
    h = height / 2,
    z = depth / 2,
    r = Math.min(radius, w * 0.97, h * 0.97)
  if (!fine) {
    g.loft(
      stock,
      [
        [-z, w, h, r],
        [z, w, h, r],
      ],
      center,
      axes,
    )
    return
  }
  const b = Math.min(edge, r * 0.86, z * 0.86),
    outline: [number, V][] = []
  for (let j = 0; j < 4; j++) {
    const x = (j === 0 || j === 3 ? 1 : -1) * (w - r)
    const y = (j < 2 ? 1 : -1) * (h - r)
    for (let k = 0; k <= facets; k++) {
      const a = (tau * (j + k / facets)) / 4
      outline.push([a, [x, y, 0]])
    }
  }
  const point = (d: number, t: number) =>
    outline.map(([a, [x, y]]) => coordinate(center, axes, d, x + t * Math.cos(a), y + t * Math.sin(a)))
  const n = outline.length
  const profile = b
    ? [
        [-z, r - b],
        [-z + b, r],
        [z - b, r],
        [z, r - b],
      ]
    : [
        [-z, r],
        [z, r],
      ]
  let p = point(-z, r - b)
  g.face(p, stock, mul(axes[0], -1))
  for (let j = 1; j < profile.length; j++) {
    const q = point(profile[j][0], profile[j][1])
    const first = g.pos.length / 3
    const finish = j === 2 && trim ? trim : stock
    for (let i = 0; i < n; i++) {
      const a = outline[i][0],
        normal = unit(coordinate([0, 0, 0], axes, b ? j - 2 : 0, Math.cos(a), Math.sin(a)))
      g.vertex(p[i], normal, finish)
      g.vertex(q[i], normal, finish)
      const u = first + i * 2,
        v = first + ((i + 1) % n) * 2
      g.idx.push(u, u + 1, v + 1, u, v + 1, v)
    }
    p = q
  }
  g.face(p, stock, axes[0])
}

// Distinguish a riveted seam from a removable bolted access cover.
export function rivet(s: Shop, center: V, axis: Axes, r = 0.009, paint = bright) {
  if (!s.fine) return
  s.g.turn(
    paint,
    center,
    [
      [-0.19 * r, 0.88 * r],
      [0.07 * r, r],
      [0.4 * r, 0.67 * r],
      [0.48 * r, 0],
    ],
    8,
    axis,
  )
}
export function cornerBolts(s: Shop, p: V, axes: Axes, pitch: number, rise: number, r = 0.009) {
  if (!s.fine) return
  for (const i of sides)
    for (const j of sides)
      socketHead(s.g, coordinate(p, axes, 0, (i * pitch) / 2, (j * rise) / 2), axes[0], r)
}

export function pull(
  s: Shop,
  at: V,
  span: number,
  radius = 0.011,
  reach = 0.056,
  axes = front,
  paint: Coating = tin,
) {
  const points: V[] = []
  for (const d of sides) {
    const point = (depth: number) => coordinate(at, axes, depth, (d * span) / 2, 0)
    const pair = [point(-0.006), point(reach)]
    points.push(...(d < 0 ? pair : pair.reverse()))
    if (s.fine) s.g.band(black, point(0), -0.002, 0.006, radius * 1.56, 0.88 * radius, 0.001, 10, axes)
  }
  const bend = Math.min(span * 0.29, reach * 0.69)
  if (s.fine) formedTube(s.g, paint, points, radius, bend, 10)
  else for (let i = 1; i < points.length; i++) s.g.beam(paint, points[i - 1], points[i], 2 * radius)
}

// Removable rear feed. The cap is entirely behind the rear plane except
// its machined datum face. Its compression fitting sits against the wall.
export function feed(s: Shop, depth: number, mount: number, r = 0.098) {
  const { g, m, fine } = s
  const c: V = [0, 0.49, -depth / 2],
    count = fine ? 24 : 10
  g.turn(
    tin,
    c,
    [
      [-mount - 0.01, r * 1.35],
      [-mount + 0.017, r * 1.35],
      [-mount + 0.031, r * 0.91],
      [-0.034, r * 0.91],
      [-0.026, r],
      [-0.017, r],
    ],
    count,
    rear,
  )
  g.turn(
    m.seam,
    c,
    [
      [-0.036, r * 0.84],
      [-0.026, r * 1.045],
      [-0.013, r * 1.045],
      [-0.005, r * 0.98],
      [-0.005, r * 0.76],
    ],
    count,
    rear,
  )
  g.turn(
    m.trim,
    c,
    [
      [-0.011, r * 0.84],
      [-0.002, r * 0.84],
      [0, r * 0.78],
      [0, 0],
    ],
    count,
    rear,
  )
  if (!fine) return
  for (let k = 0; k < 8; k++) {
    const a = (tau * k) / 8
    socketHead(
      g,
      coordinate(c, rear, -mount + 0.017, Math.sin(a) * r * 1.16, Math.cos(a) * r * 1.16),
      rear[0],
      r * 0.08,
    )
  }
  g.band(m.accent, c, -0.049, -0.04, r * 0.95, r * 0.893, 0.001, count, rear)
}

// Keep the powered seven-segment displays on terminals, prices and scales.
// The shallow gap between strokes prevents the thin end faces from fighting.
const digits = [63, 6, 91, 79, 102, 109, 125, 7, 127, 111]
export function numerals(s: Shop, text: string, center: V, size: number, stock = ember, axes = front) {
  if (!s.fine) return
  if (stock[2] !== 70) {
    // Pressed serials on enamel drawers, labels and retaining tags. Keep
    // the existing impression depth and 0.5 mm bite into the backing.
    castText(s.g,s.theme,text,(text.length*.759-.107)*size,1.09*size,stock,
      axes[0],(u,v,d)=>coordinate(center,axes,.0027+d,u,v),.0032)
    return
  }
  for (let i = 0; i < text.length; i++) {
    const bits = digits[Number(text[i])]
    const x = 0.759 * (i - (text.length - 1) / 2)
    for (let k = 0; k < 7; k++) {
      if (!(bits & (1 << k))) continue
      const horizontal = k % 3 === 0
      const u = x + (horizontal ? 0 : k <= 2 ? 0.276 : -0.276)
      const v = horizontal
        ? k === 0
          ? 0.498
          : k === 3
            ? -0.498
            : 0
        : k === 1 || k === 5
          ? 0.249
          : -0.249
      const c = coordinate(center, axes, 0.0011, size * u, size * v)
      s.g.box(
        stock,
        c,
        [0.0032, size * (horizontal ? 0.45 : 0.1), size * (horizontal ? 0.094 : 0.37)],
        0,
        axes,
      )
    }
  }
}

export function orderPad(s: Shop, x: number, y: number, z: number) {
  const { g, m, fine } = s
  const c: V = [x, y, z]
  g.turn(
    black,
    c,
    [
      [-0.003, 0.093],
      [0.016, 0.093],
      [0.023, 0.074],
      [0.03, 0.036],
      [0.143, 0.036],
    ],
    fine ? 18 : 8,
    up,
  )
  const angle = 0.41
  const facing: Axes = [
    [0, Math.sin(angle), Math.cos(angle)],
    X,
    [0, Math.cos(angle), -Math.sin(angle)],
  ]
  const point = (d: number, u = 0, v = 0) => coordinate([x, y + 0.172, z], facing, d, u, v)
  presswork(s, m.frame, point(0), facing, 0.243, 0.16, 0.068, 0.024, 0.009, tin)
  presswork(s, m.glass, point(0.034), facing, 0.224, 0.142, 0.012, 0.017, 0.004)
  if (fine) {
    numerals(s, '042', point(0.0401, 0.034, 0.025), 0.033, m.signal, facing)
    for (let j = 0; j < 3; j++) {
      g.box(
        j === 2 ? m.glow : tin,
        point(0.0406, -0.063 + j * 0.063, -0.032),
        [0.002, 0.052, 0.022],
        0,
        facing,
      )
      g.box(black, point(0.0416, -0.068 + j * 0.063, -0.032), [0.0012, 0.023, 0.004], 0, facing)
    }
    for (let j = 0; j < 3; j++) {
      g.turn(
        m.signal,
        point(0.0397, -0.063, 0.021),
        [
          [0, 0.008 + 0.009 * j],
          [0.002, 0.008 + 0.009 * j],
          [0.002, 0.005 + 0.009 * j],
          [0, 0.005 + 0.009 * j],
        ],
        9,
        facing,
        -1.27,
        1.27,
      )
    }
    for (const i of sides)
      g.turn(
        tin,
        point(-0.021, 0.117 * i),
        [
          [-0.007, 0.013],
          [0.01, 0.013],
          [0.014, 0.01],
          [0.014, 0],
        ],
        12,
        [mul(X, i), facing[2], mul(facing[0], i)],
      )
  } else g.box(m.signal, point(0.04, 0.026, 0.024), [0.003, 0.092, 0.021], 0, facing)
}
