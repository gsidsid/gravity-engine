// Close-range fittings shared by the shop counter and its adjoining
// display window. The owner, rather than the style of the roof, decides
// what stands in the window. Counter heights include the existing sill.
import type { Drawing } from '../front'
import { metal } from '../../../port/metalwork'
import { X, Y, Z, type V } from '../../../vessel/geometry'

const clay = metal.ceramic(0xb36244),
  straw = metal.grit(0xae945d)
const pearl = metal.ceramic(0xd1cdb7),
  jade = metal.enamel(0x436257)
const pewter = metal.turned(0xb5ac9b),
  leather = metal.cord(0x91563a)
const wool = metal.cord(0x415768),
  reed = metal.cord(0xa9a478)
const scale = metal.glass(0x274252),
  rubber = metal.elastic(0x292b2b)

export function trade(word: string) {
  if (/^(POTS|PLATES|SALT|BATHS|OPAL|SILO|GILT|COVE)$/.test(word)) return 'ceramic'
  if (/^(BAGS|HIDES|VEIL|WOOL|SPINDLE|NEEDLE|WARP|TAIL|KNOT|FELT|WEAVE|RIG|SPOOL)$/.test(word))
    return 'cloth'
  if (/^(AUDIO|MUSIC|DECIBEL|MIX|ELECTRO|EMF|OHM|ARC|GRID|PHASE|RELAY|STAGE)$/.test(word))
    return 'sound'
  if (/^(LENS|LOUPE|COMPASS|TIME|GEO|VANE|PROOF|SCRIBE|LARK|GUIDES|MISSION)$/.test(word))
    return 'instruments'
}

function stoneware(b: Drawing, x: number, u: number, base: number, z: number, shop: boolean) {
  const { g, face, member, lamp, lining, trim } = b
  const count = shop ? 6 : 3
  const width = u / count
  const shelf = base + (shop ? 0.915 : 0.977)
  member(lining, x, shelf, 0.731, u + 0.082, 0.093, 0.671)
  member(lamp, x, shelf - 0.053, 0.989, u - 0.109, 0.031, 0.037)
  // Hollow lips and a waist turn on the same spindle. On the upper
  // shelf smaller bowls stack rim-up under the reflector.
  const glazes = [jade, clay, pewter, pearl, trim]
  for (let i = 0; i < count; i++) {
    const a = x + (i + 0.5 - count * 0.5) * width
    const r = Math.min(0.244, width * 0.338)
    const h = 0.47 + 0.151 * (i % 3)
    const m = glazes[(i + (b.hot ? 1 : b.cold ? 2 : 0)) % glazes.length]
    const mouth = i % 2 ? 0.48 : 0.782
    g.g.turn(
      m,
      [a, base, z],
      [
        [0, r * 0.68],
        [h * 0.12, r * 0.721],
        [h * 0.539, r],
        [h * 0.813, r * mouth],
        [h * 0.949, r * mouth],
        [h, r * (mouth + 0.067)],
        [h, r * (mouth - 0.069)],
        [h * 0.85, r * (mouth - 0.103)],
      ],
      9,
      [Y, Z, X],
    )
    g.g.turn(
      i % 2 ? pearl : straw,
      [a, shelf + 0.044, z - 0.064],
      [
        [0, r * 0.372],
        [0.113, r * 0.561],
        [0.231, r],
        [0.231, r * 0.897],
        [0.076, r * 0.37],
        [0.076, 0],
      ],
      8,
      [Y, Z, X],
    )
    b.pane(pearl, a, shelf, 1.075, 0.119, 0.056)
    if (shop) member(i % 2 ? trim : jade, a, base + 0.166, z - face + r * 0.81, 0.126, 0.065, 0.052)
  }
  if (shop) g.lamp([x, 2.667, face + 0.949], lamp[0], 1.764, -1)
}

function coats(b: Drawing, x: number, w: number, base: number, z: number, shop: boolean) {
  const { g, member, frame } = b
  const n = shop ? 6 : 3,
    width = w / n
  const bar = base + 1.803
  g.g.pipe(pewter, [x - w / 2 - 0.048, bar, z], [x + w / 2 + 0.048, bar, z], 0.036, 7)
  const colors = [reed, leather, wool, straw, jade, clay]
  for (let k = 0; k < n; k++) {
    const a = x + (k + 0.5 - n * 0.5) * width,
      q = width * 0.431
    const top = bar - 0.211
    const y = base + 0.102 + ((k * 3) % 4) * 0.117
    const m = colors[(k + (b.hot ? 2 : 0)) % colors.length]
    const pt = (i: number, h: number): V => [a + i * q, h, z + 0.074 * Math.cos(i * 5 + k * 0.41)]
    g.g.beam(pewter, [a, bar, z], [a, top - 0.026, z], 0.029, 0.038)
    for (const s of [-1, 1]) g.g.beam(leather, [a, top, z], pt(0.887 * s, top - 0.153), 0.047, 0.088)
    // Folded panels face the pavement. The kick of the lower hem
    // catches the light and breaks the straight rhythm of the rail.
    for (let j = 0; j < 6; j++) {
      const t = j / 3 - 1,
        r = t + 1 / 3
      const hem = (i: number): V => pt(i * 0.887, y + 0.047 * Math.sin(k + i * 4.7))
      const seam = (i: number): V => pt(i, top - 0.161 * Math.abs(i))
      g.g.face([seam(t), seam(r), hem(r), hem(t)], j === 2 && k % 2 ? reed : m, Z)
    }
    member(k % 3 === 2 ? leather : frame, a, y + 0.437, z - b.face + 0.085, 0.079, 0.136, 0.057)
  }
}

function sound(b: Drawing, x: number, w: number, base: number, z: number, shop: boolean) {
  const { member, g, face, trim, lamp, frame, rib } = b
  const u = w * 0.5
  const span = Math.min(w * 0.27, 0.839)
  const axis = z - face
  const center = x
  const height = shop ? 1.563 : 1.887
  for (const s of [-1, 1]) {
    const a = x + s * (u - span * 0.556)
    member(s < 0 ? frame : trim, a, base + height * 0.5, axis, span, height, 0.476)
    member(rubber, a, base + height * 0.51, axis + 0.23, span - 0.066, height - 0.113, 0.074)
    for (const [h, ratio] of [
      [0.321, 0.396],
      [0.761, 0.261],
    ]) {
      const radius = span * ratio
      const at: V = [a, base + height * h, z + 0.252]
      g.g.turn(
        pewter,
        at,
        [
          [0, radius],
          [0.047, radius],
          [0.064, radius * 0.87],
        ],
        12,
        [Z, X, Y],
      )
      g.g.turn(
        scale,
        at,
        [
          [0.062, radius * 0.891],
          [0.039, radius * 0.432],
          [0.082, radius * 0.368],
          [0.078, 0],
        ],
        12,
        [Z, X, Y],
      )
    }
  }
  const width = w - span * 2.286
  const mid = base + 0.873
  member(rib, center, base + 0.394, axis, width, 0.783, 0.563)
  member(scale, center, mid + 0.132, axis + 0.169, width, 0.531, 0.086)
  member(frame, center, mid + 0.123, axis, width + 0.048, 0.614, 0.318)
  const marks = shop ? 15 : 9
  for (let j = 0; j < marks; j++) {
    const h = 0.074 + 0.19 * (0.5 + 0.5 * Math.sin(j * 1.56))
    b.pane(
      j > marks * 0.66 ? lamp : pearl,
      x + ((j - (marks - 1) / 2) * width * 0.849) / marks,
      mid + 0.121,
      axis + 0.225,
      (width * 0.471) / marks,
      h,
    )
  }
  for (const k of [-1, 1])
    member(pewter, x, base + 0.37 + k * 0.103, axis + 0.29, width * 0.753, 0.021, 0.047)
}

function instruments(b: Drawing, x: number, w: number, base: number, z: number, shop: boolean) {
  const { member, frame, lamp, g, face } = b
  const n = shop ? 3 : 2
  const span = w / n
  for (let k = 0; k < n; k++) {
    const a = x + (k + 0.5 - n * 0.5) * span
    const r = Math.min(0.381, span * 0.319)
    const y = base + r + 0.471 + (k % 2) * 0.392
    member(frame, a, base + 0.099, z - face, span * 0.701, 0.189, 0.377)
    g.g.pipe(pewter, [a, base + 0.167, z], [a, y, z], 0.049, 7)
    const origin: V = [a, y, z]
    g.g.turn(
      k % 2 ? pewter : clay,
      origin,
      [
        [-0.102, 0],
        [-0.102, r * 0.869],
        [-0.047, r],
        [0.091, r],
        [0.122, r * 0.911],
        [0.114, r * 0.86],
      ],
      14,
      [Z, X, Y],
    )
    g.g.pipe(scale, [a, y, z + 0.07], [a, y, z + 0.108], r * 0.876, 14)
    for (let j = 0; j < 12; j++) {
      const pt = (u: number): V => [
        a + r * u * Math.cos((j * Math.PI) / 6),
        y + r * u * Math.sin((j * Math.PI) / 6),
        z + 0.119,
      ]
      g.g.beam(j === 3 ? lamp : pearl, pt(j % 3 ? 0.683 : 0.584), pt(0.784), 0.017, 0.016)
    }
    g.g.beam(
      pearl,
      [a - r * 0.267, y - r * 0.14, z + 0.14],
      [a + r * 0.581, y + r * 0.277, z + 0.14],
      0.034,
      0.029,
    )
  }
}

export function showcase(
  b: Drawing,
  x: number,
  w: number,
  kind: ReturnType<typeof trade>,
  shop: boolean,
) {
  if (!kind) return
  const { member, face, rib, trim, lamp } = b
  const base = shop ? 1.108 : 0.776
  const u = w - 0.194,
    z = face + (shop ? 0.858 : 0.773)
  member(rib, x, base + 0.976, 0.424, w, 1.972, 0.126)
  for (const s of [-1, 1])
    member(trim, x + s * (w * 0.5 - 0.039), base + 0.987, 0.714, 0.079, 2.029, 0.602)
  member(b.frame, x, base + 2.016, 0.682, w, 0.129, 0.733)
  member(lamp, x, base + 1.939, 0.89, w - 0.24, 0.035, 0.193)
  switch (kind) {
    case 'sound':
      return sound(b, x, u, base, z, shop)
    case 'cloth':
      return coats(b, x, u, base, z, shop)
    case 'ceramic':
      return stoneware(b, x, u, base, z, shop)
    case 'instruments':
      return instruments(b, x, u, base, z, shop)
  }
}
