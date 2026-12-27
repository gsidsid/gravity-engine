import { type Coating, type V, Z } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { inscription } from '../estates/front'
import { type Drawing, sides, zinc, seal } from './drawing'
import { type, type Cut } from './lettering'

const walnut = metal.grit(0x734429)
const bronze = metal.turned(0xb18752)
const pale = metal.ceramic(0xe2dbc5)
const wine = metal.enamel(0x6e2330)
const honey = metal.optic(0xad8350)
const ward = metal.optic(0x8faaa5)
const brass = metal.optic(0x9d784d)
const shadow = metal.enamel(0x282d34)
const shell = metal.grit(0xbdae97)
const milk = metal.optic(0x9c997e)
const navy = metal.enamel(0x182a3f)

type Style = 'grove' | 'museum' | 'transit' | 'theatre' | 'civic' | 'hotel'
type Sign = [
  style: Style,
  cut: Cut,
  face: Coating,
  ink: Coating,
  span: number,
  depth: number,
  cap: number,
  offset: number,
  tracking: number,
]
const signs: Sign[] = [
  ['grove', 'roman', metal.enamel(0x234a3c), milk, 17.8, 3.61, 0.611, 0.942, 3.8],
  ['museum', 'round', pale, wine, 19.5, 2.22, 0.677, -2.22, 2.4],
  ['transit', 'narrow', navy, ward, 20.13, 4.41, 0.813, -2.6, 2.75],
  ['civic', 'roman', metal.enamel(0x373633), brass, 19.68, 3.13, 0.614, 0.942, 4.11],
  ['grove', 'round', metal.enamel(0x1b5153), ward, 15.6, 3.09, 0.693, 1.26, 3.5],
  ['hotel', 'roman', metal.enamel(0x403445), honey, 19.81, 4.68, 0.657, 0, 4.04],
  ['theatre', 'roman', wine, milk, 18.66, 4.115, 0.78, 0.893, 4.16],
  ['transit', 'narrow', metal.enamel(0x985037), pale, 18.66, 3.88, 0.812, 2.217, 2.01],
  ['grove', 'round', metal.grit(0xc8ba98), shadow, 17.036, 3.65, 0.581, 1.217, 1.96],
  ['civic', 'roman', shell, navy, 20.27, 3.237, 0.718, 0.36, 5.36],
  ['museum', 'narrow', pale, shadow, 18.73, 2.95, 0.741, -1.913, 2.21],
  ['hotel', 'roman', navy, ward, 18.047, 4.206, 0.797, 0, 6.1],
]
export const styleOf = (d: Drawing) => signs[d.id][0]

// The same emblem reappears at hand height on the door and directory.
// Coordinates in the drawing are radii from the centre of the seal.
export function sealOf(
  d: Drawing,
  x: number,
  y: number,
  z: number,
  r: number,
  ink: Coating,
  field: Coating,
) {
  const { id, t } = d
  function stroke(m: Coating, layer: number, ...points: number[]) {
    const p: V[] = []
    for (let i = 0; i < points.length; i += 2)
      p.push([x + r * points[i], y + r * points[i + 1], z + layer * 0.0019])
    t.face(p, m, Z)
  }
  const ray = (m: Coating, k: number, q: number, s: number, u: number) => {
    const c = Math.cos(q),
      h = Math.sin(q)
    stroke(m, k, s * c + u * h, s * h - u * c, c, h, s * c - u * h, s * h + u * c)
  }
  if (id === 0 || id === 8) {
    for (let j = 0; j < 3; j++)
      for (const hand of sides) {
        const a = -0.7 + j * 0.443,
          w = 1 - 0.168 * j
        stroke(
          j === 1 ? field : ink,
          0,
          hand * 0.018,
          a,
          hand * 0.47 * w,
          a + 0.036,
          hand * w,
          a + 0.421,
          hand * 0.462 * w,
          a + 0.38,
        )
      }
    stroke(ink, 1, 0, 0.31, 0.184, 0.62, 0, 1, -0.184, 0.62)
  } else if (id === 1 || id === 2 || id === 7) {
    for (const i of [-1, 0, 1]) {
      const h = id === 2 ? 0.53 : 0.93 - 0.194 * (i + 1),
        q = 0.511 * i
      stroke(i === 0 ? field : ink, 0, q - 0.392, -h, q - 0.061, -h, q + 0.433, h, q + 0.099, h)
    }
  } else if (id === 9 || id === 3) {
    for (let j = -2; j <= 2; j++) {
      const q = 0.343 * j,
        h = 0.496 - 0.071 * Math.abs(j)
      stroke(ink, 0, q - 0.076, -0.47, q + 0.079, -0.47, q + 0.048, h, q - 0.043, h)
    }
    stroke(field, 0, -0.977, 0.424, 0, 0.944, 0, 0.624)
    stroke(field, 0, 0, 0.944, 0.977, 0.424, 0, 0.624)
    stroke(ink, 0, -0.864, -0.568, 0.864, -0.568, 0.997, -0.788, -0.997, -0.788)
  } else if (id === 6 || id === 4) {
    for (let i = -2; i <= 2; i++) {
      const q = i * 0.296,
        a = i * 0.434
      stroke(
        i === 0 ? field : ink,
        0,
        q - 0.068,
        -0.793,
        q + 0.066,
        -0.793,
        a + 0.079,
        0.51 + Math.abs(q) * 0.71,
        a - 0.063,
        0.49 + Math.abs(q) * 0.71,
      )
    }
  } else {
    const n = id === 10 ? 4 : 8
    for (let i = 0; i < n; i++)
      ray(i % 2 ? field : ink, 0, (Math.PI * 2 * i) / n, 0.213, n === 4 ? 0.211 : 0.083)
    stroke(field, 1, -0.179, 0, 0, 0.179, 0.179, 0, 0, -0.179)
  }
}

export function marquee(d: Drawing, name: string, z: number) {
  const { t, g, box, fine, accent, p, id } = d
  const [style, cut, face, ink, span, depth, cap, offset, tracking] = signs[id]
  const hotel = style === 'hotel',
    museum = style === 'museum',
    transit = style === 'transit'
  const grove = style === 'grove',
    civic = style === 'civic'
  const upper = hotel ? 5.022 : civic ? 5.648 : transit ? 5.182 : museum ? 5.031 : 4.865
  const rise = civic ? 1.291 : hotel ? 1.063 : museum ? 1.318 : 1.176
  const y = upper - rise * 0.5,
    end = z + depth
  const trim = hotel || civic ? bronze : grove ? walnut : museum ? accent : zinc
  // The roof of the porte cochere is one continuous casting, supporting
  // recessed light wells and a narrow drip return over the pavement.
  box(p.frame, 0, upper - 0.246, z + depth * 0.5 - 0.162, span - 0.172, 0.523, depth + 0.106)
  box(face, 0, y, end - 0.147, span, rise, 0.372, hotel && fine ? 0.093 : 0)
  box(trim, 0, upper + 0.062, end - 0.173, span + 0.126, 0.142, 0.515)
  box(p.dark, 0, upper - rise + 0.046, end - 0.183, span + 0.022, 0.115, 0.479)
  const line = end + 0.047
  const badge = ink === pale || ink === navy || ink === shadow || ink === wine ? accent : brass
  if (hotel) {
    sealOf(d, 0, upper + 0.551, z + 0.522, 0.442, honey, bronze)
    box(face, 0, upper + 0.548, z + 0.397, 1.141, 1.086, 0.24, 0.09)
  } else {
    const signX =
      museum || transit
        ? (offset < 0 ? 1 : -1) * (span * 0.5 - 1.353)
        : offset - (name.length * (tracking + 7.9) * 0.05 * cap + 1.136)
    sealOf(d, signX, y, line, 0.463, badge, ink)
  }
  if (fine) type(d, name, offset, y, line, cap, ink, cut, tracking)
  else inscription(g, name, [offset, y, line], span * 0.72, cap * 1.24, ink, false, transit)
  if (museum || transit) {
    const side = offset < 0 ? 1 : -1
    box(accent, side * (span * 0.5 - 0.193), y, line - 0.044, 0.389, rise - 0.136, 0.193)
    box(trim, side * (span * 0.5 - 2.448), y, line - 0.003, 0.061, rise - 0.121, 0.104)
  }
  const n = hotel ? 7 : grove ? 13 : 5
  if (fine) {
    for (let j = 0; j < n; j++) {
      const x = span * 0.909 * ((j + 0.5) / n - 0.5)
      const beam = grove ? walnut : hotel ? bronze : p.rib
      box(beam, x, upper - 0.554, z + depth * 0.5, 0.176, 0.201, depth - 0.472)
      if (grove && j % 2) continue
      box(seal, x, upper - 0.668, z + depth * 0.467, 0.152, 0.051, depth * 0.612)
      box(hotel ? honey : d.signal, x, upper - 0.703, z + depth * 0.469, 0.089, 0.029, depth * 0.58)
    }
    if (civic)
      for (const s of sides)
        for (let k = 0; k < 5; k++)
          box(bronze, s * (span * 0.5 - 0.344 - k * 0.202), y, end + 0.029, 0.106, rise - 0.282, 0.119)
    if (grove || hotel || style === 'theatre') {
      for (const s of sides) box(p.frame, s * 7.443, upper + 0.059, z + 0.306, 0.177, 1.061, 0.394)
      for (let k = 0; k < 5; k++)
        box(trim, 0, upper - 0.255 + k * 0.163, z + 0.467, 16.931, 0.074, 0.13)
    }
  }
  for (const sign of sides) {
    const x = sign * (span / 2 - 0.467)
    t.beam(trim, [sign * 9.83, 2.647, z + 0.951], [x, upper - 0.331, end - 0.319], 0.257, 0.226)
    if (!fine) continue
    // Hanging glass lamps on the hotel arcade. The hotel fascia hides
    // their chain tracks from passing traffic.
    if (hotel || style === 'theatre') {
      for (let k = 0; k < 3; k++) {
        const u = sign * (6.21 + k * 0.744)
        const v = end - 0.691,
          drop = 3.347 + k * 0.157
        t.pipe(bronze, [u, drop, v], [u, upper - 0.459, v], 0.031, 5)
        t.pipe(honey, [u, drop - 0.291, v], [u, drop + 0.138, v], 0.127, 7, 0.099)
        t.pipe(bronze, [u, drop + 0.117, v], [u, drop + 0.203, v], 0.147, 7, 0.066)
      }
    }
    g.lamp([sign * 5.317, upper - 0.743, z + depth * 0.68], hotel ? 0xffcd8d : 0xffe3bc, 2.14, -1)
  }
}
