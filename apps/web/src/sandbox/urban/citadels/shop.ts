import type { PortTheme } from '../../berths/reserve'
import { type Works, tile } from '../../port/kit'
import { metal, formedTube, gland, captive } from '../../port/metalwork'
import { facade } from '../../port/fabrication'
import { letters } from '../../frontage/sign'
import { type V, type Coating, along, sub, add, mul } from '../../vessel/geometry'
import { core, windows } from '../../headhouses/section'
import { stock, sweep } from '../terminal/profiles'
import sizes from '../citadels.json' with { type: 'json' }

export const sides = [-1, 1]
export const gasket = metal.elastic(0x151b1e),
  beam = metal.carbon(0x30383d),
  zinc = metal.satin(0x707778),
  steel = metal.satin(0x525a5e),
  edge = metal.turned(0xb0b2ac),
  brass = metal.satin(0xa77448),
  amber = metal.optic(0xffc26b),
  red = metal.optic(0xff4734),
  blue = metal.optic(0xa6ebff),
  night = metal.glass(0x19232b)

// Entrance level, public code, permanent enamel and guide lamp. The
// weather envelope is specified separately from the operating authority.
const codes = [
  [39, 'CA', 0x285769, 0xa3ecff],
  [31, 'F3', 0xa44226, 0xffc36b],
  [27, 'A2', 0x366968, 0x86efda],
  [46, 'R1', 0x513546, 0xf6b7ee],
  [23, 'IC', 0x29665c, 0xd0f0a0],
  [37, 'B1', 0xa65a24, 0xffda8e],
] as const

export function drawing(g: Works, theme: PortTheme, id: number, lod: number) {
  const [u, v, h] = sizes[id],
    [plinth, code, colour, light] = codes[id]
  const dry = theme === 'badlands',
    cold = theme === 'ice'
  return {
    g,
    t: g.g,
    u,
    v,
    h,
    plinth,
    code,
    id,
    theme,
    dry,
    cold,
    ...stock[theme],
    line: metal.enamel(colour),
    glow: metal.optic(light),
    shade: dry ? 3.1 : cold ? 0.84 : 1.74,
    mid: lod >= 1,
    close: lod >= 2,
  }
}
export type District = ReturnType<typeof drawing>

// Flush aperture insert on an upright plane. Only the rectangular glass
// enters the physical window survey. Angled reveals are separate solids.
export function pane(
  b: District,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  id: number,
  s = 1,
  side = false,
) {
  facade(b.g, id, [x, y, z], w, h, side ? 'x' : 'z', s)
}
export function strip(
  b: District,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  m: Coating,
  s = 1,
  side = false,
) {
  const a = w * 0.5,
    d = h * 0.5
  const p = (i: number, j: number): V => (side ? [x, y + j * d, z + i * a] : [x + i * a, y + j * d, z])
  b.t.face([p(-1, -1), p(-1, 1), p(1, 1), p(1, -1)], m, side ? [s, 0, 0] : [0, 0, s])
}
export function code(
  b: District,
  text: string,
  x: number,
  y: number,
  z: number,
  h: number,
  m = b.glow,
  s = 1,
) {
  letters(b.g, text, [x, y, z], [s, 0, 0], [0, -1, 0], h, m[0], m[2] === 70)
}

// A hierarchy of cuts through the inhabited slab. The overhang is a
// pressure gutter on the ice, a deep fixed visor above the desert sunside.
// Split the long spans on the window datum, not on a random metre pitch.
export function gallery(
  b: District,
  x: number,
  z: number,
  u: number,
  v: number,
  y: number,
  top: number,
  m = b.shell,
  id = tile.glazing,
) {
  const { g, t, mid, close, shade } = b
  const k = Math.min(6.71, v * 0.34, u * 0.23)
  const q = Math.min(v * 0.166, shade)
  const d = Math.min(2.68, (top - y) * 0.161)
  core(g, x, z, [
    [y, u - 1, v - 1, k, b.dark],
    [y + d * 0.37, u, v, k, b.frame],
    [y + d, u, v, k, m],
    [y + d + 0.254, u - q, v - q, k, gasket],
    [top - d - 0.58, u - q, v - q, k, windows(id, tile.glazing, id, b.frame)],
    [top - d, u, v, k, b.dark],
    [top - 0.49, u, v, k, m],
    [top, u - 0.71, v - 0.71, k, steel],
  ])
  // The cornice bears on continuous box posts. Even a distant gallery has
  // a legible frame and a plumb corner from its bed to the upper flashing.
  for (const s of sides) for(const e of sides) {
    const a=x+s*(u-k-1.13), face=z+e*(v-.89)
    t.beam(m,[a,y+.12,face],[a,top-.17,face],1.93,2.07)
    t.beam(b.frame,[x+s*(u-.94),y+.18,z+e*(v-k-1.13)],
      [x+s*(u-.94),top-.17,z+e*(v-k-1.13)],2.12,1.99)
    if(mid)t.beam(edge,[a,y+d,face+e*.998],[a,top-d,face+e*.998],.194,.362)
  }
  for (const s of sides) {
    const w = u - q - k,
      face = z + s * (v - q)
    strip(b, x, y + d * 0.65, z + s * (v + 0.052), 2 * w * 0.73, 0.234, b.glow, s)
    if (!mid) continue
    const n = Math.max(1, Math.round((2 * w) / (b.dry ? 7.97 : 12.01)))
    for (let j = 0; j <= n; j++) {
      const a = x - w + (2 * w * j) / n
      t.beam(
        j % 3 ? b.frame : m,
        [a, y + d * 0.84, face + s * 0.347],
        [a, top - d + 0.09, face + s * 0.347],
        1.03,
        0.47,
      )
      if (close) {
        t.beam(edge, [a, y + d, face + s * 0.899], [a, top - d + 0.1, face + s * 0.899], 0.113, 0.117)
        if (b.dry && j < n) {
          const c = x - w + (2 * w * (j + 1)) / n
          for (const r of [0.38, 0.71])
            t.beam(
              b.trim,
              [a, y + (top - y) * r, face + s * 0.978],
              [c, y + (top - y) * r, face + s * 0.978],
              0.27,
              1.4,
            )
        }
      }
    }
    const rows = Math.floor((top - y - 2 * d) / 3.96)
    for (let j = 1; j < rows; j++) {
      const level = y + d + ((top - y - 2 * d) * j) / rows
      t.beam(b.frame, [x - w + .134, level, face], [x + w - .134, level, face], 0.42, 1.14)
    }
    if (close) {
      t.beam(gasket, [x - w, top - d - 0.36, face], [x + w, top - d - 0.36, face], 0.28, 1.45)
      t.beam(
        b.glow,
        [x - w + .186, top - d - 0.52, face + s * 0.31],
        [x + w - .186, top - d - 0.52, face + s * 0.31],
        0.078,
        0.142,
      )
    }
  }
}

// A transfer from one measured seat to another. Cross sections remain
// plumb on a grade. Rails, walls and curbs terminate inside both sockets.
export function passage(b: District, a: V, d: V, w: number, roof = true, m = b.line) {
  const { t, g, mid, close, cold } = b
  const delta = sub(d, a),
    span = Math.hypot(delta[0], delta[2])
  const across: V = [-delta[2] / span, 0, delta[0] / span]
  const p = (f: number, h: number, q: number) => add(add(a, mul(delta, f)), add(mul(across, q), [0, h, 0]))
  const slab = (f: number) => [
    p(f, -2, -w + 1.67),
    p(f, -0.74, -w),
    p(f, 0, -w),
    p(f, 0, w),
    p(f, -0.74, w),
    p(f, -2, w - 1.67),
  ]
  sweep(g, [slab(0), slab(1)], [b.frame, m, steel, m, b.frame, b.dark], beam)
  const n = Math.ceil(span / 10.37)
  for (const s of sides) {
    const v = s * (w - 0.48)
    t.beam(m, p(0, 0.59, v), p(1, 0.59, v), 1.18, 0.62)
    if (roof) {
      const p0 = p(0, 5.39, v),
        p1 = p(1, 5.39, v)
      t.face([p(0, 1.17, v), p0, p1, p(1, 1.17, v)], b.glass, mul(across, s))
      t.beam(b.glow, p(0, 4.98, v + s * 0.087), p(1, 4.98, v + s * 0.087), 0.162, 0.21)
    } else {
      t.beam(edge, p(0, 1.21, v), p(1, 1.21, v), 0.16, 0.18)
    }
    if (!mid) continue
    for (let j = 0; j < n; j++) {
      const f = j / n,
        k = (j + 1) / n
      if (roof) t.beam(cold ? b.trim : steel, p(f, 0.89, v), p(f, 5.78, v), 0.361, 0.82)
      t.beam(b.frame, p(f, -1.58, v - s * 1.73), p(f, -0.06, v), 0.43, 0.42)
      if (!roof)
        t.beam(b.glow, p(f + 0.27 / n, 1.16, v - s * 0.26), p(k - 0.27 / n, 1.16, v - s * 0.26), 0.131, 0.16)
      if (close) {
        t.beam(steel, p(f, -1.81, v), p(k, -1.81, v), 0.46, 0.63)
        t.pipe(brass, p(f, -2.17, v), p(k, -2.17, v), 0.136, 9)
        if (roof) t.beam(steel, p(f, 0.98, v + s * 0.15), p(k, 5.41, v + s * 0.15), 0.19, 0.18)
      }
    }
  }
  if (roof) {
    const sheet = (f: number) => [
      p(f, 5.31, -w - 0.39),
      p(f, 6.31, -w + 0.49),
      p(f, 6.31, w - 0.49),
      p(f, 5.31, w + 0.39),
    ]
    sweep(g, [sheet(0), sheet(1)], [m, b.shell, m, b.dark], steel)
  }
}

// Matched working and standby feeds. No straight segment extends past
// its elbow or ends above a mounting flange.
export function pipe(b: District, path: V[], radius: number, m: Coating, elbow = radius * 2.21) {
  formedTube(b.t, m, path, radius, elbow, b.close ? 14 : b.mid ? 9 : 6)
  if (!b.mid) return
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1],
      d = path[i],
      axis = along(a, d)[0]
    const len = Math.hypot(...sub(d, a))
    const n = 1 + Math.floor(len / 48)
    for (let j = 1; j <= n; j++) {
      const distance = (len * j) / (n + 1)
      if (Math.min(distance, len - distance) < elbow + radius * 1.45) continue
      const c = add(a, mul(axis, distance))
      if (b.close && j === 1) gland(b.t, c, axis, radius, 12)
      else
        b.t.turn(
          steel,
          c,
          [
            [-radius * 0.31, radius * 0.99],
            [-radius * 0.21, radius * 1.19],
            [radius * 0.21, radius * 1.19],
            [radius * 0.31, radius * 0.99],
          ],
          8,
          along(a, d),
        )
    }
  }
}

export function rail(b: District, a: V, d: V) {
  const { t, close } = b
  const span = Math.hypot(...sub(d, a))
  const n = Math.ceil(span / (close ? 3.7 : 10.8))
  const p = (f: number, y: number) => add(add(a, mul(sub(d, a), f)), [0, y, 0])
  t.beam(steel, p(0, 0.29), p(1, 0.29), 0.58, 0.198)
  t.beam(edge, p(0, 1.192), p(1, 1.192), 0.125, 0.133)
  if (close) t.pipe(zinc, p(0, 0.845), p(1, 0.845), 0.042, 6)
  for (let i = 0; i <= n; i++) t.beam(steel, p(i / n, -0.007), p(i / n, 1.244), 0.143, 0.143)
}

// Ventilation cassettes have a recessed opening in the front cover. The
// backing is the existing concrete/metal wall. Rust runoff concentrates
// at the ends of the rain sill, below the two real outlets.
export function intake(
  b: District,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  s = 1,
  m = b.frame,
) {
  const { t, mid, close } = b
  const t0 = Math.min(0.81, 0.131 * h)
  pane(b, x, y, z + s * 0.072, w, h, tile.vent, s)
  const a = w * 0.5,
    d = h * 0.5,
    depth = b.dry ? 2.14 : b.cold ? 1.12 : 1.65
  const stain = b.dry ? metal.grit(0x644331) : metal.grit(0x454b4c)
  for (const k of sides) {
    const xc = x + k * (a - 0.62)
    t.beam(m, [x - a - 0.3, y + k * d, z + s * 0.51], [x + a + 0.3, y + k * d, z + s * 0.51], t0, 1.36)
    if (!mid) continue
    t.beam(steel, [x + k * a, y - d, z + s * 0.39], [x + k * a, y + d, z + s * 0.39], 1.21, 0.47)
    const length = Math.min(y - d - 0.16, k < 0 ? 4.14 : 2.65, h * 0.42)
    if (length > 0.34) {
      const a = y - d
      t.face(
        [
          [xc - 0.41, a, z + s * 0.044],
          [xc + 0.51, a, z + s * 0.044],
          [xc + 0.11, a - length, z + s * 0.044],
          [xc - 0.09, a - length * 0.87, z + s * 0.044],
        ],
        stain,
        [0, 0, s],
      )
    }
  }
  if (!mid) return
  const count = Math.max(2, Math.floor(h / 1.95))
  for (let k = 1; k < count; k++) {
    const h0 = y - d + (k * h) / count
    t.beam(zinc, [x - a, h0, z + s * 0.58], [x + a, h0, z + s * 0.58], 0.28, depth)
  }
  if (close) {
    const n = Math.ceil(w / 4.36)
    for (let j = 1; j < n; j++) {
      const X = x - a + (w * j) / n
      t.beam(beam, [X, y - d, z + s * 0.699], [X, y + d, z + s * 0.699], 0.97, 0.22)
      if (s === 1) captive(t, [X, y + d, z + 1.194], 0.117, false)
    }
  }
}

export function beacons(b: District, x: number, y: number, z: number, w: number) {
  for (const s of sides) {
    const p = x + s * w
    b.t.pipe(steel, [p, y - 2.27, z], [p, y - 0.69, z], 0.54, 8, 0.28)
    b.t.pipe(red, [p, y - 0.69, z], [p, y, z], 0.32, 8)
    b.g.lamp([p, y - 0.39, z], red[0], 5.76, 1)
  }
}
