import { castText } from '../../letterpress/cast'
import { metal, milled } from '../../../port/metalwork.ts'
import { Z, add, along, tilt, type Coating, type V } from '../../../vessel/geometry.ts'
import { black, bright, caution, enamel, front, rubber, sides, steel, type Plant } from './stock.ts'

export const ceramic = metal.ceramic(0xc9c5b6)
export const darkSteel = metal.satin(0x484e50)
export const zinc = metal.turned(0x89857a)
export const edge = metal.grit(0x716d60)
export const sand = metal.grit(0x948a72)
export const umber = metal.grit(0x985333)
export const paper = metal.grit(0xd5cdb6)
export const faded = metal.grit(0xb5b3a5)
export const ink = metal.grit(0x252a2a)
export const wire = metal.cord(0x242723)

/** Recessed bolts retain a sliver of gasket around the captive washer.
 * Bolt size here is across the opposite corners of the head. */
export function bolt(p: Plant, at: V, normal: V, size: number, washer = true) {
  const { g } = p,
    a = along(at, add(at, normal))
  if (washer)
    g.turn(
      darkSteel,
      at,
      [
        [0, size * 0.71],
        [size * 0.129, size * 0.69],
        [size * 0.153, size * 0.352],
      ],
      8,
      a,
    )
  g.turn(
    bright,
    at,
    [
      [-0.052 * size, 0.49 * size],
      [0.382 * size, 0.49 * size],
      [0.441 * size, 0.376 * size],
      [0.441 * size, 0],
    ],
    6,
    a,
    0,
    Math.PI * 2,
    true,
  )
}

export function fitting(p: Plant, at: V, axis: V, r: number) {
  const { g, n } = p,
    axes = along(at, add(at, axis))
  g.turn(
    rubber,
    at,
    [
      [-1.08 * r, 0.939 * r],
      [-1.08 * r, 1.16 * r],
      [1.06 * r, 1.16 * r],
      [1.06 * r, 0.943 * r],
    ],
    n,
    axes,
  )
  g.turn(
    bright,
    at,
    [
      [-0.487 * r, 1.08 * r],
      [-0.402 * r, 1.432 * r],
      [0.388 * r, 1.432 * r],
      [0.469 * r, 1.08 * r],
    ],
    8,
    axes,
    0,
    Math.PI * 2,
    true,
  )
  for (const s of sides)
    g.band(
      steel,
      at,
      s * 0.802 * r - 0.182 * r,
      s * 0.802 * r + 0.182 * r,
      1.238 * r,
      1.109 * r,
      0,
      n,
      axes,
    )
}

// Raised legends use real-depth overprinted foil. Edges terminate under
// their own backing, avoiding any reliance on a blinking depth bias.
export function strip(
  p: Plant,
  m: Coating,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  angle = 0,
) {
  const { g } = p,
    c = Math.cos(angle),
    s = Math.sin(angle)
  const a = (u: number, v: number, d: number): V => [
    x + u * w * c - v * h * s,
    y + u * w * s + v * h * c,
    z + d,
  ]
  const t = 0.00086
  const b = a(-0.5, -0.5, t),
    d = a(0.5, -0.5, t)
  g.face([b, d, a(0.5, 0.5, t), a(-0.5, 0.5, t)], m, Z)
  g.face([a(-0.5, -0.5, -0.0005), a(0.5, -0.5, -0.0005), d, b], m, [s, -c, 0])
}

const segments: Record<string, string> = {
  '0': 'abcdef',
  '1': 'bc',
  '2': 'abdeg',
  '3': 'abcdg',
  '4': 'bcfg',
  '5': 'acdfg',
  '6': 'acdefg',
  '7': 'abc',
  '8': 'abcdefg',
  '9': 'abcdfg',
  '-': 'g',
  A: 'abcefg',
  C: 'adef',
  F: 'aefg',
  H: 'bcefg',
  L: 'def',
  P: 'abefg',
  S: 'acdfg',
  U: 'bcdef',
}
const glyph: Record<string, [number, number, number, number]> = {
  a: [0, 0.444, 0.45, 0.105],
  b: [0.25, 0.227, 0.104, 0.319],
  c: [0.25, -0.227, 0.104, 0.319],
  d: [0, -0.444, 0.45, 0.105],
  e: [-0.25, -0.227, 0.104, 0.319],
  f: [-0.25, 0.227, 0.104, 0.319],
  g: [0, 0, 0.422, 0.102],
}

export function stencil(p: Plant, at: V, id: string, h: number, coating: Coating = paper) {
  const [x, y, z] = at
  if (coating[2] !== 70) {
    // Batch tags, caution foils and the printed dial graduations share
    // the plant's standard. The 0.86 mm lid clears the plate below.
    castText(p.g,p.theme,id,(.765*id.length-.161)*h,.993*h,coating,Z,
      (u,v,d)=>[x+u,y+v,z+.00086+d],.00136)
    return
  }
  // Actual optoelectronic readouts retain the cut, unbridged segments.
  for (let i = 0; i < id.length; i++) {
    const c = x + (i - (id.length - 1) / 2) * h * 0.765
    for (const segment of segments[id[i]]) {
      const [u, v, w, b] = glyph[segment]
      strip(p, coating, c + h * u, y + h * v, z, h * w, h * b)
    }
  }
}

/** Machine ID, batch barcode, warning rail and the pair of press studs. */
export function tag(p: Plant, at: V, width: number, id: string) {
  const { g } = p,
    [x, y, z] = at
  const h = 0.376 * width
  milled(g, ink, [x, y, z], width, h, 0.019, 0.009, 0.004, 2)
  const d = z + 0.0095
  strip(p, caution, x, y + h * 0.338, d, 0.881 * width, 0.099 * h)
  stencil(p, [x - 0.153 * width, y - 0.019 * width, d], id, h * 0.394, ceramic)
  let pen = 0.151
  for (let i = 0; i < 12; i++) {
    const sw = (i * 3) % 5 === 0 ? 0.016 : i % 2 ? 0.008 : 0.012
    strip(
      p,
      paper,
      x + (pen + sw / 2) * width,
      y - 0.023 * width,
      d,
      width * sw,
      h * (i % 3 ? 0.424 : 0.491),
    )
    pen += sw + 0.008
  }
  for (const s of sides) bolt(p, [x + s * 0.453 * width, y - 0.008 * width, d], Z, width * 0.034, false)
}

export function dial(p: Plant, at: V, r: number, position: number) {
  const { g, frame } = p,
    [x, y, z] = at
  g.turn(
    frame,
    at,
    [
      [-0.053, 0],
      [-0.053, 0.793 * r],
      [-0.038, r],
      [0.008, r],
      [0.011, 0.89 * r],
      [0.011, 0],
    ],
    40,
    front,
  )
  g.band(bright, at, 0.004, 0.024, 1.027 * r, 0.879 * r, 0.004, 40, front)
  g.band(rubber, at, 0.009, 0.021, 0.898 * r, 0.817 * r, 0, 40, front)
  g.band(paper, at, 0.006, 0.016, 0.847 * r, 0, 0, 40, front)
  for (let i = 0; i <= 16; i++) {
    const a = -Math.PI * 0.73 + (Math.PI * 1.46 * i) / 16
    const length = i % 4 ? 0.091 : 0.171,
      b = (0.777 - 0.5 * length) * r
    strip(
      p,
      i > 13 ? enamel : ink,
      x + Math.sin(a) * b,
      y + Math.cos(a) * b,
      z + 0.016,
      r * (i % 4 ? 0.027 : 0.052),
      r * length,
      -a,
    )
  }
  const a = (position - 0.5) * 1.46 * Math.PI
  g.box(
    enamel,
    [x + 0.229 * r * Math.sin(a), y + 0.229 * r * Math.cos(a), z + 0.0165],
    [0.058 * r, 0.757 * r, 0.003],
    0,
    tilt(-a),
  )
  g.band(black, at, 0.014, 0.021, 0.134 * r, 0, 0, 10, front)
  // Five major pressure values, four quarter steps per bar. Leave the
  // pointer pivot and its counterweight clear of the unit legend.
  for (let i = 0; i <= 4; i++) {
    const q = (i / 4 - 0.5) * 1.46 * Math.PI
    stencil(
      p,
      [x + Math.sin(q) * 0.491 * r, y + Math.cos(q) * 0.491 * r, z + 0.016],
      String(i),
      r * 0.155,
      ink,
    )
  }
  const height = 0.163 * r
  const print = (u: number, v: number, w: number, h: number) =>
    strip(p, ink, x + u * height, y - 0.396 * r + v * height, z + 0.016, w * height, h * height)
  // Lower-case bar on the dial face, aligned with the zero stop.
  print(-1.03, 0.06, 0.119, 1.02)
  print(-0.739, 0.191, 0.399, 0.115)
  print(-0.739, -0.387, 0.399, 0.115)
  print(-0.483, -0.096, 0.105, 0.49)
  print(0.002, 0.191, 0.441, 0.115)
  print(0.002, -0.387, 0.446, 0.115)
  print(0.002, -0.04, 0.412, 0.095)
  print(0.29, -0.099, 0.112, 0.682)
  print(-0.286, -0.231, 0.105, 0.266)
  print(0.594, -0.103, 0.113, 0.675)
  print(0.846, 0.191, 0.332, 0.115)
}

// Small lipped front panels use an elastomer seal and ground strap rather
// than one solid cuboid. Depth datum is the mounting surface.
export function hatch(p: Plant, at: V, w: number, h: number, stock: Coating) {
  const { g } = p,
    [x, y, z] = at
  milled(g, rubber, [x, y, z - 0.002], w, h, 0.029, 0.036, 0.007, 2)
  milled(g, stock, [x, y, z + 0.011], w - 0.027, h - 0.029, 0.028, 0.029, 0.006, 2)
  for (const s of sides)
    for (const q of sides)
      bolt(p, [x + s * (w / 2 - 0.041), y + q * (h / 2 - 0.042), z + 0.025], Z, 0.017, false)
}

// Chipping and discolouration at the kick edge, biased toward the latch
// end. Each scar follows the actual panel and exposes a different stock.
export function rub(p: Plant, at: V, w: number) {
  const [x, y, z] = at
  for (let j = 0; j < 9; j++) {
    const u = ((j * 7) % 11) / 11 - 0.45,
      dx = w * (j % 3 ? 0.018 : 0.069)
    strip(
      p,
      [edge, sand, zinc, umber][j % 4],
      x + u * w,
      y + 0.004 * (j % 3),
      z,
      dx,
      j % 2 ? 0.002 : 0.004,
      ((j % 3) - 1) * 0.079,
    )
  }
}
