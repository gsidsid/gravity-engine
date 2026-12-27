import type { PortTheme } from '../../../berths/reserve'
import { metal } from '../../../port/metalwork'
import { add, mul, type V, type Axes, type Shell, type Coating, Y } from '../../../vessel/geometry'
import { streetDetail } from './street.ts'
import { palette } from '../../asset.ts'
import { stamp } from '../../civic/joinery.ts'
import { coordinate, shade, skin, socketHead, tau, sides } from '../form.ts'

export const stern: Axes = [[0, 0, -1], [-1, 0, 0], Y]
export const broadside = (s: number): Axes => [[s, 0, 0], [0, 0, -s], Y]
export const bronze = metal.turned(0x8a6d50)
export const chrome = metal.turned(0x8c8e8b)
export const iron = metal.satin(0x515956)
export const lead = metal.satin(0x303837)
export const soot = metal.carbon(0x191e22)
export const ash = metal.ceramic(0xb2ad98)
export const lamp = metal.optic(0xe5d2af)
export const stop = metal.optic(0xd53523)
export const signal = metal.amber(0xc76d28)
export const tread = metal.elastic(0x2f3131)
export const loom = metal.cord(0x282c2c)
export const black = metal.elastic(0x111516)

// A concession paint specification. Accents are deliberately confined to
// removable service panels, wear strips and emergency releases.
export function fleet(theme: PortTheme, fine: boolean) {
  const p = palette(theme)
  const alpine = theme === 'alpine',
    ice = theme === 'ice'
  return {
    ...p,
    trim: alpine ? metal.satin(0x797464) : ice ? metal.satin(0x637379) : metal.satin(0x78624a),
    signal: alpine ? metal.optic(0x92bfac) : ice ? metal.optic(0x89bec2) : metal.optic(0xd39355),
    theme,
    fine,
    alpine,
    ice,
    dust: theme === 'badlands',
    shell: alpine ? metal.enamel(0x404e49) : ice ? metal.ceramic(0x929c9d) : metal.enamel(0x875233),
    crown: alpine ? metal.ceramic(0x878475) : ice ? metal.enamel(0x455662) : metal.ceramic(0x8a7358),
    flank: alpine ? metal.enamel(0x252e2d) : ice ? metal.enamel(0x222d35) : metal.carbon(0x343435),
    pad: alpine ? metal.grit(0x483c35) : ice ? metal.grit(0x394045) : metal.grit(0x514238),
    piping: alpine ? metal.grit(0x896c54) : ice ? metal.grit(0x78848b) : metal.grit(0x956a47),
    blade: alpine ? metal.enamel(0x934329) : ice ? metal.amber(0xc87127) : metal.enamel(0xc28a40),
    cast: alpine ? metal.satin(0x6d7068) : ice ? metal.satin(0x707f81) : metal.satin(0x786250),
    // Sidewall rubber retains a different road film from the shoulder.
    tyre: ice ? metal.elastic(0x282d31) : alpine ? metal.elastic(0x232627) : metal.elastic(0x383534),
    film: ice ? metal.grit(0x424a50) : alpine ? metal.grit(0x363938) : metal.grit(0x645245),
    detail: fine ? 5 : 2,
    round: fine ? 24 : 8,
    nut: fine ? 10 : 6,
  }
}
export type Fleet = ReturnType<typeof fleet>

// A shallow draw die in the requested plane. The last point in a section
// lies on the parting line. The tangent points keep the longer straight runs flat.
function contour(
  at: V,
  frame: Axes,
  w: number,
  h: number,
  r: number,
  steps: number,
  d: number,
  inset: number,
) {
  const points: V[] = []
  for (let k = 0; k < 4; k++) {
    const x = (k === 0 || k === 3 ? 1 : -1) * (w * 0.5 - r),
      y = (k < 2 ? 1 : -1) * (h * 0.5 - r)
    for (let j = 0; j <= steps; j++) {
      const angle = ((k + j / steps) * Math.PI) / 2
      points.push(
        coordinate(at, frame, d, x + (r - inset) * Math.cos(angle), y + (r - inset) * Math.sin(angle)),
      )
    }
  }
  return points
}

function cap(g: Shell, m: Coating, points: V[], at: V, n: V, back = false) {
  const center = g.vertex(at, n, m)
  for (const v of points) g.vertex(v, n, m)
  for (let k = 0; k < points.length; k++) {
    const a = center + 1 + k,
      b = center + 1 + ((k + 1) % points.length)
    if (back) g.idx.push(center, a, b)
    else g.idx.push(center, b, a)
  }
}

/** at = exposed plane centre, depth runs inwards. Roll both shoulders of
 * each stamping. The broad face is flat for stencils and hardware. */
export function panel(
  g: Shell,
  m: Coating,
  at: V,
  frame: Axes,
  w: number,
  h: number,
  d: number,
  corner: number,
  steps: number,
  edge = 0.003,
) {
  const r = Math.min(corner, 0.486 * w, 0.486 * h),
    b = Math.min(edge, r * 0.71, d * 0.46)
  if (streetDetail(g)) {
    const k = r > 0.016 && Math.min(w, h) > 0.059 ? r * 0.79 : 0
    g.loft(
      m,
      [
        [-d, w * 0.5, h * 0.5, k],
        [0, w * 0.5, h * 0.5, k],
      ],
      at,
      frame,
    )
    return
  }
  steps = steps <= 2 ? (r < 0.022 ? 1 : 2) : Math.min(steps, r < 0.016 ? 2 : r < 0.05 ? 3 : 5)
  const profiles =
    steps === 1
      ? [
          [-d, 0],
          [0, 0],
        ]
      : steps > 3
        ? [
            [-d, b],
            [-d + b * 0.307, b * 0.18],
            [-d + b, 0],
            [-b, 0],
            [-b * 0.307, b * 0.18],
            [0, b],
          ]
        : [
            [-d, b],
            [-d + b, 0],
            [-b, 0],
            [0, b],
          ]
  const rows = profiles.map(([z, c]) => contour(at, frame, w, h, r, steps, z, c))
  skin(g, rows, (i) => (i === 0 ? shade(m, 0.72) : m), true)
  cap(g, m, rows[0], add(at, mul(frame[0], -d)), mul(frame[0], -1), true)
  cap(g, m, rows[rows.length - 1], at, frame[0])
}

/** Gaskets and window beads wrap the opening with a real inner return. */
export function bead(
  g: Shell,
  m: Coating,
  at: V,
  frame: Axes,
  w: number,
  h: number,
  d: number,
  corner: number,
  width: number,
  steps: number,
) {
  const r = Math.min(corner, 0.485 * w, 0.485 * h),
    t = Math.min(width, 0.88 * r),
    b = Math.min(0.31 * d, t * 0.34)
  if (streetDetail(g)) steps = 1
  const profile =
    steps < 3
      ? [
          [-d, 0],
          [0, 0],
          [0, t],
          [-d, t],
        ]
      : [
          [-d, 0],
          [-b, 0],
          [0, b],
          [0, t - b],
          [-b, t],
          [-d, t],
        ]
  const rows = profile.map(([z, c]) => contour(at, frame, w, h, r, steps, z, c))
  skin(g, rows, (i) => (i === 0 || i === rows.length - 1 ? shade(m, 0.73) : m), true)
  skin(g, [rows[rows.length - 1], rows[0]], shade(m, 0.71), true)
}

/** Centred characters from the flightline face. Use the real thickness of
 * the printed resin. The last row of the print lands on its carrier. */
export function print(g: Shell, m: Coating, at: V, frame: Axes, label: string, h: number) {
  stamp(g, label, at, h, m, frame[1], frame[2], Math.min(0.0013, 0.023 * h))
}

export function fasten(g: Shell, p: Fleet, at: V, frame: Axes, r = 0.007, cap: Coating = chrome) {
  if (p.fine) socketHead(g, at, frame[0], r, cap)
  else if (r >= 0.008)
    g.turn(
      cap,
      at,
      [
        [-r * 0.19, r],
        [r * 0.49, r * 0.86],
        [r * 0.49, 0],
      ],
      5,
      frame,
    )
}

/** Sealed gimbal lamp with a separate locking rim, optical barrel, cutoff
 * mask, hot emitter and an annular light guide. */
export function projector(g: Shell, p: Fleet, at: V, f: Axes, r: number, light: Coating = lamp) {
  const n = p.fine ? 28 : 10
  const ring = (m: Coating, profile: [number, number][]) =>
    g.turn(
      m,
      at,
      profile.map(([d, b]) => [d * r, b * r]),
      n,
      f,
    )
  if (!p.fine) {
    ring(black, [
      [-0.31, 1.02],
      [0.11, 0.942],
      [0.142, 0],
    ])
    ring(iron, [
      [0.08, 0.921],
      [0.202, 0.781],
      [0.207, 0.649],
      [0.1, 0.662],
    ])
    ring(light, [
      [0.078, 0.58],
      [0.254, 0.548],
      [0.254, 0.455],
      [0.11, 0.454],
    ])
    ring(p.glass, [
      [0.078, 0.443],
      [0.302, 0.375],
      [0.36, 0],
    ])
    ring(light, [
      [0.321, 0.21],
      [0.382, 0.194],
      [0.39, 0],
    ])
    return
  }
  ring(black, [
    [-0.31, 0],
    [-0.31, 0.98],
    [-0.24, 1.02],
    [0.02, 1],
    [0.094, 0.918],
    [0.094, 0.71],
    [0.05, 0],
  ])
  ring(iron, [
    [0.062, 0.912],
    [0.13, 0.93],
    [0.18, 0.891],
    [0.18, 0.772],
    [0.132, 0.744],
    [0.077, 0.74],
  ])
  ring(soot, [
    [0.069, 0.753],
    [0.109, 0.755],
    [0.147, 0.72],
    [0.147, 0],
  ])
  ring(p.cast, [
    [0.136, 0.651],
    [0.18, 0.645],
    [0.214, 0.6],
    [0.217, 0.477],
    [0.17, 0.382],
    [0.133, 0.36],
  ])
  ring(p.glass, [
    [0.134, 0.364],
    [0.181, 0.425],
    [0.277, 0.406],
    [0.332, 0.31],
    [0.36, 0.12],
    [0.36, 0],
  ])
  ring(light, [
    [0.198, 0.564],
    [0.242, 0.553],
    [0.254, 0.505],
    [0.241, 0.476],
    [0.2, 0.47],
  ])
  ring(light, [
    [0.329, 0.226],
    [0.371, 0.214],
    [0.386, 0.141],
    [0.39, 0],
  ])
  for (let k = 0; k < 8; k++) {
    const a = (k * tau) / 8
    const q = coordinate(at, f, 0.178 * r, Math.cos(a) * r * 0.828, Math.sin(a) * r * 0.828)
    if (k % 2 === 0) socketHead(g, q, f[0], r * 0.051, lead)
    else g.band(chrome, q, -0.015 * r, 0.049 * r, 0.046 * r, 0, 0.01 * r, 8, f)
  }
}

/** Slim sequential lens. Individual prisms return into the translucent
 * carrier, with a darker leading edge on the flashed side. */
export function marker(
  g: Shell,
  p: Fleet,
  at: V,
  f: Axes,
  w: number,
  h: number,
  light: Coating,
  count = 6,
) {
  panel(g, black, at, f, w, h, h * 0.44, h * 0.36, p.detail, h * 0.071)
  const local = (d: number, x = 0, y = 0) => coordinate(at, f, d, x, y)
  panel(
    g,
    light === stop ? metal.enamel(0x9d2830) : signal,
    local(h * 0.106),
    f,
    w - h * 0.23,
    h * 0.76,
    h * 0.193,
    h * 0.264,
    p.fine ? 3 : 1,
  )
  const span = w - h * 0.53
  const n = p.fine ? count : 1
  for (let i = 0; i < n; i++) {
    const x = span * ((i + 0.5) / n - 0.5)
    panel(
      g,
      light,
      local(h * 0.192, x),
      f,
      (span / n) * (p.fine ? 0.87 : 0.99),
      h * 0.465,
      h * 0.13,
      h * 0.133,
      p.fine ? 2 : 1,
    )
  }
  if (p.fine)
    for (const s of sides) fasten(g, p, local(0, s * (w * 0.5 - h * 0.08)), f, h * 0.047, lead)
}
