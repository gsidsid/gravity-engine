import { Y } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { legend, label } from '../../port/legends'
import { tile } from '../../port/kit'
import { type Rig, wood, sides, seal, charcoal, zinc } from './rooftop'
import { batten } from '../estates/setbacks/fixtures'
import { raincourt, publicRoof } from './raincourt'

// The benches are hung from the back wall. Their feet stay clear of the
// washing channel and wet deck. The cant on the slats is the drainage fall.
function settle(f: Rig, x: number, z: number, w: number) {
  const { box, site, press } = f
  const slat = site.ice ? site.chalk : wood
  press(
    x - w * 0.5,
    x + w * 0.5,
    [
      [z, 0.312],
      [z, 0.494],
      [z + 0.554, 0.46],
      [z + 0.57, 0.312],
    ],
    [charcoal, slat],
    slat,
    true,
  )
  if (!site.fine) return
  for (const side of sides) {
    box(zinc, x + side * (w * 0.5 - 0.347), 0.315, z + 0.252, 0.083, 0.102, 0.684, 0.022)
  }
  box(seal, x, 0.741, z + 0.068, w - 0.021, 0.298, 0.133, 0.034)
  box(slat, x, 0.764, z + 0.142, w - 0.056, 0.248, 0.103, 0.027)
}

const moss = metal.grit(0x465c39)
const sage = metal.grit(0x788044)
function bed(f: Rig, x: number, z: number, w: number) {
  const { site, t, at, box } = f
  box(site.cheek, x, 0.189, z, w, 0.454, 1.055, 0.083)
  box(moss, x, 0.433, z, w - 0.217, 0.229, 0.859, 0.091)
  if (!site.fine) return
  for (let i = 0; i < w - 0.72; i += 0.61) {
    const px = x - w * 0.5 + i + 0.375
    for (const side of sides) {
      const tip = at(px + 0.182 * side, 0.987 + 0.105 * Math.sin(i * 2), z + 0.253 * side)
      const a = at(px, 0.509, z)
      const b = at(px + 0.28, 0.74, z - 0.061 * side)
      const c = at(px - 0.207, 0.773, z + 0.237 * side)
      t.face([a, b, tip], moss, Y)
      t.face([a, tip, c], sage, Y)
    }
  }
}

// A raised reflecting pool sits in an enclosed melt court in ice districts,
// or at the foot of a perforated rain collector in the dry districts.
function basin(f: Rig, l: number, r: number, front: number) {
  const { site, box, t, at, plane, glass, d, trim } = f
  const x = (l + r) * 0.5,
    z = (front + d) * 0.5
  const w = r - l - 2.478,
    b = d - front - 2.374
  const water = site.ice ? metal.glass(0x66969a) : glass
  box(site.cheek, x, 0.136, z, w, 0.354, b)
  t.face(plane(x, 0.331, z, w - 0.391, b - 0.39), water, Y)
  if (!site.lod) return
  for (const s of sides) {
    box(site.chalk, x, 0.322, z + s * (b * 0.5 - 0.116), w + 0.021, 0.207, 0.253, 0.042)
    box(site.chalk, x + s * (w * 0.5 - 0.117), 0.336, z, 0.254, 0.19, b - 0.436, 0.033)
    const cx = x + s * (w * 0.5 - 0.917)
    box(trim, cx, 0.502, z, 0.149, 0.385, b - 0.465, 0.022)
    if (site.fine) box(site.paper, cx, 0.697, z, 0.063, 0.022, b - 0.592)
  }
  // Long basins have a narrow crossing slab supported by piers in the water.
  if (w > 15.056) {
    const mid = x - w * 0.173
    box(site.rock, mid, 0.303, z, 1.316, 0.281, b + 0.512, 0.051)
    for (const side of sides) {
      const u = mid + side * 0.606
      box(trim, u, 0.461, z, 0.103, 0.067, b + 0.474)
      const bays = Math.ceil(b / 3.6)
      for (let i = 0; i <= bays; i++) {
        const v = z + b * 0.979 * (i / bays - 0.5)
        box(zinc, u, 0.951, v, 0.069, 1.094, 0.088)
        if (site.fine) box(seal, u, 0.487, v, 0.138, 0.162, 0.137)
      }
      if (site.fine)
        t.pipe(zinc, at(u, 1.493, z - b * 0.495), at(u, 1.493, z + b * 0.495), 0.043, 7)
      else box(zinc, u, 1.493, z, 0.081, 0.081, b * 0.991)
      box(trim, u, 0.843, z, 0.041, 0.039, b * 0.984)
      // Two 148 mm risers and the final bridge step.
      for (const j of [0, 1])
        box(
          site.rock,
          mid,
          0.074 * (2 - j) - 0.007,
          z + side * (b * 0.5 + 0.423 + 0.302 * j),
          1.37,
          0.148 * (2 - j) + 0.014,
          0.297,
        )
    }
    raincourt(f, x, z, w, b)
  }
}

// Public arcades are deep on the large courts, but high-bank terraces are
// only 4.25 m wide. The same clear street edge is maintained in both cases.
export function court(f: Rig, l: number, r: number) {
  const { site, d, box, t, press, p, at, trim, roof, glass, use, g, u, v, front } = f
  const pool = use === 'pool'
  const back = 0.192 - d,
    reach = Math.min(pool ? 4.545 : 6.41, 2 * d - 1.57)
  const width = r - l,
    x = (l + r) * 0.5
  const end = back + reach,
    high = site.ice ? 3.145 : site.copper ? 2.864 : 2.99
  const rear = back + 0.355
  press(
    l + 0.169,
    r - 0.169,
    [
      [back, -0.073],
      [back, 2.588],
      [rear, 2.588],
      [rear, -0.073],
    ],
    [site.rock, p.frame, site.ice ? glass : site.cheek],
    p.frame,
  )
  const light = site.ice ? glass : site.copper ? site.chalk : roof
  press(
    l,
    r,
    [
      [back - 0.08, 2.46],
      [back - 0.08, 2.744],
      [end - 0.576, high],
      [end, high - 0.142],
      [end, 2.46],
    ],
    [p.frame, light, trim, p.frame, charcoal],
    p.rib,
    true,
  )
  if (pool) basin(f, l, r, end)
  const spans = Math.max(2, Math.ceil((width - 1.11) / 5.918))
  const pitch = (width - 1.11) / spans
  for (let i = 0; i <= spans; i++) {
    const x0 = l + 0.555 + pitch * i
    if (!site.lod && i !== 0 && i !== spans) continue
    const foot = end - 0.639
    t.beam(p.frame, at(x0, -0.036, foot), at(x0, 2.523, foot - 0.361), 0.216, 0.221)
    if (!site.lod) continue
    box(trim, x0, 2.448, back + reach * 0.497, 0.181, 0.248, reach - 0.141)
    if (site.fine) {
      box(site.rock, x0, 0.161, foot - 0.027, 0.444, 0.397, 0.478, 0.042)
      t.beam(zinc, at(x0, 1.675, foot - 0.227), at(x0, 2.447, end - 0.095), 0.097, 0.125)
      box(seal, x0, 1.225, rear + 0.017, 0.304, 2.492, 0.209)
    }
    if (i === spans) continue
    const cx = x0 + pitch * 0.5
    if (i % 2 === 0 || (site.ice && i === 1)) {
      const line = end - 0.271
      box(p.frame, cx, 2.407, line, 1.729, 0.127, 0.353)
      batten(t, at, cx, 2.344, line, 1.562, site.copper, site.fine)
    }
    if (site.ice) {
      const screen = foot - 0.369
      if (i === 1) {
        const sideWidth = (pitch - 1.752) * 0.5
        for (const s of sides)
          box(glass, cx + s * (sideWidth * 0.5 + 0.814), 1.278, screen, sideWidth, 2.562, 0.092)
        box(p.frame, cx, 1.232, screen, 1.689, 2.52, 0.229)
        g.sheet(tile.door, 0xa9b1b5, front(cx, 1.133, screen + 0.126, 1.442, 2.246), v)
        legend(t, label.interlock, at(cx, 1.59, screen + 0.135), 0.975, 0.242, 0.273, u, Y)
        box(site.paper, cx, 2.345, screen + 0.109, 1.317, 0.04, 0.057)
        box(zinc, cx, 0.019, screen + 0.167, 1.707, 0.096, 0.428)
      } else box(glass, cx, 1.278, screen, pitch - 0.111, 2.562, 0.092)
    }
    if (i % 2 === 0) {
      box(wood, cx, 1.448, rear + 0.018, pitch - 0.476, 1.327, 0.075)
      settle(f, cx, rear + 0.006, pitch - 0.794)
      box(site.paper, cx, 2.298, rear + 0.055, pitch - 0.61, 0.049, 0.149)
    } else if (!site.ice) bed(f, cx, rear + 0.497, pitch - 0.704)
  }
  if (!site.lod) return
  publicRoof(f, l, r, back, end, high)
  // A physical windbreak closes each end and ties to the last support.
  for (const side of sides) {
    const x1 = x + (width * 0.5 - 0.555) * side
    box(
      site.ice ? p.flank : glass,
      x1,
      1.224,
      back + reach * 0.5 - 0.292,
      0.087,
      2.499,
      reach - 1.064,
    )
    if (site.fine) box(trim, x1, 0.221, back + reach * 0.5 - 0.307, 0.168, 0.509, reach - 1.073)
  }
  if (pool || 2 * d - reach < 4.417) return
  const z = end + (d - end) * 0.55
  const count = width > 19 ? 2 : 1
  for (let i = 0; i < count; i++) {
    const px = l + (width * (i + 0.5)) / count,
      w = Math.min(7.6, width / count - 1.741)
    if (!site.ice) bed(f, px, z, w)
    else {
      box(site.rock, px, 0.126, z, w, 0.327, 1.264)
      box(glass, px, 0.317, z, w - 0.235, 0.093, 0.992)
    }
  }
}
