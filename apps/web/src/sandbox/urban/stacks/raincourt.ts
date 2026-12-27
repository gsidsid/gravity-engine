import { type V, Y } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { batten, seam } from '../estates/setbacks/fixtures'
import { type Rig, sides, wood, zinc, seal } from './rooftop'

const bronze = metal.satin(0xa26c48)
const edge = metal.turned(0xc4b691)
const runoff = metal.glass(0x608483)
const basalt = metal.grit(0x3f4a4c)

// The covered walk runs along the gallery. Cross beams and the
// reflection strip follow the actual roof profile, including the narrow
// landing on the lower west face of High Bank.
export function publicRoof(f: Rig, l: number, r: number, back: number, end: number, top: number) {
  const { site, t, p, box, at, trim } = f
  const width = r - l
  const depth = end - back - 0.496
  const start = back - 0.08
  const ridge = end - 0.576
  const y = (k: number) => 2.744 + k * (top - 2.744)
  const line = (k: number) => start + k * depth
  const spans = Math.max(2, Math.ceil((width - 1.11) / 5.918))
  const pitch = (width - 1.11) / spans
  const origin = l + 0.555
  for (let j = 0; j <= spans; j++) {
    const x = origin + pitch * j
    seam(t, at, zinc, x, start, 2.737, ridge, top - 0.007)
    if (j === spans) continue
    const wide = pitch - 0.217
    const u = x + pitch * 0.5
    if (site.copper) {
      // The summer shutter sits on two milled edge tracks. Even its
      // shallowest setting clears the bronze weather fold.
      const count = depth > 2.4 ? 5 : 3
      for (let i = 0; i < count; i++) {
        const k = (i + 0.5) / count
        box(i === 0 ? trim : p.flank, u, y(k) + 0.037, line(k), pitch - 0.065, 0.132, 0.213)
      }
    } else {
      const light = site.plan.name === 'High Bank' ? j === 1 || j === 2 : j % 2 === 0
      if (!light) continue
      const atPitch = (side: number, k: number, h: number) =>
        at(u + side * wide * 0.5, y(k) + h, line(k))
      const glass = site.ice ? f.glass : metal.glass(0x3d6267)
      t.face(
        [
          atPitch(-1, 0.154, 0.021),
          atPitch(1, 0.154, 0.021),
          atPitch(1, 0.763, 0.021),
          atPitch(-1, 0.763, 0.021),
        ],
        glass,
        Y,
      )
      for (const k of [0.129, 0.796])
        box(p.rib, u, y(k) + 0.038, line(k), wide + 0.041, 0.119, 0.196)
      if (site.fine) {
        for (const k of [-0.922, -0.176, 0.531])
          t.beam(zinc, atPitch(k, 0.154, 0.052), atPitch(k, 0.763, 0.052), 0.082, 0.06)
      }
    }
  }
  box(trim, (l + r) / 2, top - 0.017, ridge, width, 0.109, 0.186)
  box(p.frame, (l + r) / 2, 2.716, start, width, 0.168, 0.173)
}

// Two walled reflecting courts. The diplomatic residence has a single
// windward collector, High Bank a pair of shorter, opposing heads.
// The lower edge of each head is the weir of a shallow supply tray.
export function raincourt(f: Rig, x: number, z: number, w: number, b: number) {
  const { site, box, t, p, at, front, trim, v } = f
  const highbank = site.plan.name === 'High Bank'
  const metalwork = site.copper ? bronze : site.ice ? zinc : edge
  const centre = x + w * 0.137
  const step = (u: number, q: number, span: number, s: number) => {
    const back = q - s * 1.531
    const front = q + s * 1.789
    const a = highbank ? 2.632 : 2.894
    const low = site.ice ? 2.191 : 1.938
    const roof = (side: number, k: number, h: number): V =>
      at(u + side * span * 0.5, a + (low - a) * k + h, back + (front - back) * k)
    box(basalt, u, 0.434, q, span - 0.117, 0.323, 2.219, 0.079)
    box(site.rock, u, 0.578, q, span - 0.196, 0.174, 1.893, 0.066)
    for (const j of sides) {
      const foot = u + span * 0.364 * j
      const target = u + span * 0.421 * j
      t.beam(
        site.accent,
        at(foot, 0.602, q - 0.464 * s),
        at(target, low + 0.354 * (a - low) - 0.113, q + 0.613 * s),
        0.28,
        0.302,
      )
      t.beam(p.frame, at(foot, 0.632, q - 0.464 * s), roof(j * 0.838, 0.074, -0.109), 0.237, 0.272)
      if (site.fine) {
        box(zinc, foot, 0.706, q - 0.459 * s, 0.518, 0.156, 0.446, 0.037)
        t.pipe(
          metalwork,
          at(foot, 0.414, q + 0.313 * s),
          at(foot, low + 0.445 * (a - low) - 0.123, q + 0.313 * s),
          0.082,
          8,
        )
      }
    }
    const lip = site.ice ? f.glass : metalwork
    t.face([roof(-1, 0, 0), roof(1, 0, 0), roof(1, 1, 0), roof(-1, 1, 0)], lip, Y)
    t.face(
      [roof(-1, 0, -0.178), roof(1, 0, -0.178), roof(1, 1, -0.178), roof(-1, 1, -0.178)],
      seal,
      [0, -1, 0],
    )
    for (const j of sides) {
      t.beam(p.rib, roof(j, 0, -0.049), roof(j, 1, -0.049), 0.283, 0.196)
      const k = j < 0 ? 0 : 1
      t.beam(trim, roof(-1, k, -0.089), roof(1, k, -0.089), 0.212, 0.171)
    }
    // A shielded batten lights the collection stone beneath the tray.
    const y = low + (a - low) * 0.212 - 0.247
    box(p.frame, u, y, front - s * 0.702, span * 0.738, 0.167, 0.323)
    batten(t, at, u, y - 0.081, front - s * 0.702, span * 0.671, true, site.fine)
    if (site.ice) {
      box(site.chalk, u, 1.162, q, span * 0.677, 1.093, 0.438, 0.117)
      box(f.glass, u, 1.341, q + 0.221, span * 0.549, 0.452, 0.052)
      return
    }
    const sheet = span * 0.154
    for (const j of [-1, 0, 1]) {
      const origin = u + span * 0.218 * j
      box(basalt, origin, 0.357, front + 0.446 * s, sheet * 1.079, 0.207, 0.867, 0.029)
      const wide = sheet * 0.48
      const point = (k: number, q: number, o = 0) =>
        at(
          origin + wide * k * (1 + q * 0.142),
          low - 0.126 - (low - 0.55) * q * q - o,
          front + s * (0.058 + 0.356 * q - o),
        )
      const count = site.fine ? 8 : 3
      for (let i = 0; i < count; i++) {
        const k = i / count,
          r = (i + 1) / count
        t.face([point(-1, k), point(1, k), point(1, r), point(-1, r)], runoff, [
          v[0] * s,
          0.21,
          v[2] * s,
        ])
        t.face(
          [point(-1, k, 0.027), point(1, k, 0.027), point(1, r, 0.027), point(-1, r, 0.027)],
          f.glass,
          [-v[0] * s, -0.21, -v[2] * s],
        )
      }
      if (site.fine) box(edge, origin, low - 0.054, front + s * 0.071, sheet * 1.026, 0.132, 0.142)
    }
  }
  if (highbank) {
    step(centre, z - 0.254 * b, 6.613, 1)
    step(centre + w * 0.074, z + 0.239 * b, 5.937, -1)
  } else step(centre, z - 0.108 * b, 7.813, 1)
  // Extend the windward seat wall to the gallery. The reflecting basin
  // is only 330 mm deep, but the raised walk gets a kerb on both edges.
  const a = x - 0.31 * w
  const span = Math.min(3.116, w * 0.158)
  box(site.rock, a, 0.388, z, span, 0.258, b * 0.458, 0.087)
  const length = 0.271 * b + 0.147
  const walk = z - b * 0.229 - length / 2
  box(site.rock, a, 0.369, walk, 1.558, 0.281, length)
  for (const j of sides) box(trim, a + j * 0.739, 0.546, walk, 0.084, 0.127, length)
  for (const j of [0, 1])
    box(
      site.rock,
      a,
      0.084 * (2 - j) - 0.005,
      z - 0.5 * b - 0.306 - 0.284 * j,
      1.519,
      0.168 * (2 - j) + 0.01,
      0.274,
    )
  for (const j of sides) {
    const q = z + j * b * 0.134
    box(basalt, a, 0.658, q, span * 0.563, 0.317, 1.077, 0.044)
    box(wood, a, 0.849, q, span * 0.788, 0.128, 1.193, 0.054)
    if (site.fine) t.face(front(a, 0.669, q + 0.55, span * 0.463, 0.087), site.paper, v)
  }
}
