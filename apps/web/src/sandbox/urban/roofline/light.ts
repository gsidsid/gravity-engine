import { metal, formedTube } from '../../port/metalwork'
import { type Coating, X } from '../../vessel/geometry'
import { signs, zinc, seal, bronze, left } from '../commons/district'
import { channel, joints, type Cut, type Section } from './sections'

// Rolled stop bead follows each glazing latch, including the curved
// haunch. The section is open into its matching socket at the eave.
function frame(s: Section, x: number, path: Cut[], w: number, depth: number, m: Coating) {
  const {
    d: { t },
    point,
  } = s
  for (let k = 1; k < path.length; k++) {
    const [a, h] = path[k - 1],
      [b, j] = path[k]
    const u = x - w * 0.5,
      v = x + w * 0.5
    const l = point(u, h + depth, a),
      r = point(v, h + depth, a)
    const p = point(u, j + depth, b),
      q = point(v, j + depth, b)
    t.face([l, r, q, p], m, [0, b - a, h - j])
    t.face([l, p, point(u, j - 0.013, b), point(u, h - 0.013, a)], s.d.iron, left)
    t.face([r, q, point(v, j - 0.013, b), point(v, h - 0.013, a)], s.d.iron, X)
  }
}

// The ventilator between two collection roofs has a real gutter,
// strainer, sump drops and an isolated low-voltage drain trace.
function gutter(s: Section, z: number, y: number, left: number, right: number) {
  const {
    d: { p, t, iron, signal },
    pad,
    point,
    fine,
    ice,
    dry,
  } = s
  const w = right - left,
    x = (right + left) * 0.5
  pad(iron, x, y - 0.162, z, w, 0.324, 0.638)
  if (!fine) return
  for (const k of signs) {
    pad(p.rib, x, y + 0.022, z + k * 0.29, w + 0.032, 0.16, 0.073)
    const u = k < 0 ? left + 0.71 : right - 0.62
    const m = dry ? bronze : zinc
    const v = Math.min(0.643, y * 0.376)
    formedTube(
      t,
      m,
      [point(u - 0.43 * k, y - 0.08, z), point(u, y - 0.653 * v, z), point(u, -0.017, z)],
      0.118,
      0.15,
      8,
    )
    t.pipe(iron, point(u, y * 0.37, z), point(u, y * 0.37 + 0.114, z), 0.157, 10)
    t.pipe(p.frame, point(u, -0.02, z), point(u, 0.217, z), 0.216, 10, 0.165)
  }
  pad(ice ? signal : seal, x, y + 0.008, z, w - 0.27, 0.022, ice ? 0.045 : 0.341)
}

// A northlight for the old textile lofts. Each bay admits diffuse
// light from the steep side and carries a folded insulated backing.
// In the frost belt the glazing slopes more steeply to shed snow.
export function loom(s: Section) {
  const {
    a,
    c,
    v,
    h,
    fine,
    mid,
    cap,
    glass,
    ice,
    dry,
    d: { p, iron, accent },
    beam,
    pad,
  } = s
  const w = c - a,
    n = mid ? (v >= 6 ? 3 : 2) : 1
  const span = (v * 1.804) / n
  const start = -v * 0.902,
    e = 0.31 * h
  for (let i = 0; i < n; i++) {
    const lo = start + i * span + 0.167,
      end = start + (i + 1) * span - 0.167
    const high = h - (mid ? 0.104 : 0)
    const cusp = lo + (end - lo) * (ice ? 0.19 : dry ? 0.13 : 0.26)
    const profile: Cut[] = [
      [lo, 0],
      [lo, e],
      [cusp, high],
      [end, e + 0.059],
      [end, 0],
    ]
    channel(s, a, c, profile, [iron, glass, i === 1 ? accent : cap, p.frame], dry ? p.flank : iron, true)
    if (!mid) continue
    pad(p.trim, (a + c) * 0.5, high + 0.029, cusp, w + 0.082, 0.15, 0.273)
    if (fine) {
      const path = profile.slice(1, -1)
      joints(a + 0.13, c - 0.13, 3.28, (x, j) => frame(s, x, path, 0.139, 0.069, j % 3 ? p.rib : iron))
      beam(zinc, [a - 0.014, e * 0.54, lo], [c + 0.017, e * 0.54, lo], 0.094, 0.11)
      for (const k of signs) {
        const x = k < 0 ? a - 0.057 : c + 0.057
        beam(iron, [x, h * 0.501, cusp], [x, 0.124, end - 0.229], 0.163, 0.183)
      }
    }
    if (i === n - 1 || fine) gutter(s, end + 0.125, e - 0.095, a - 0.047, c + 0.053)
  }
}

// A continuous copper crown over deeply tinted barrel glazing. An
// offset opaque strip is the insulated path back to the lift head.
export function vault(s: Section) {
  const {
    a,
    c,
    v,
    h,
    mid,
    fine,
    glass,
    cap,
    ice,
    dry,
    d: { iron, p, trellis, signal },
    pad,
    beam,
  } = s
  const deep = v * 0.82,
    high = h - (mid ? 0.132 : 0)
  const knee = h * (ice ? 0.316 : 0.487)
  const arc: Cut[] = []
  const n = mid ? (fine ? 12 : 6) : 2
  for (let i = 0; i <= n; i++) {
    const angle = (i / n - 0.5) * Math.PI
    arc.push([Math.sin(angle) * deep, knee + Math.cos(angle) * (high - knee)])
  }
  const m = ice ? metal.glass(0x5a7782) : dry ? metal.glass(0x294541) : glass
  const exposed = arc
    .slice(1)
    .map((_, i) => (i < n * (dry ? 0.357 : 0.21) ? cap : i === n / 2 ? p.frame : m))
  channel(s, a, c, [[-deep, 0], ...arc, [deep, 0]], [p.frame, ...exposed, p.frame], iron, true)
  if (!mid) return
  const pitch = fine ? 2.437 : 7.02
  joints(a + 0.173, c - 0.173, pitch, (x, i) =>
    frame(s, x, arc, fine ? 0.132 : 0.303, 0.106, i % 3 ? trellis : p.rib),
  )
  pad(ice ? p.trim : cap, (a + c) * 0.5, high + 0.058, 0, c - a + 0.13, 0.148, 0.772)
  if (!fine) return
  gutter(s, deep + 0.18, knee - 0.068, a - 0.046, c + 0.061)
  for (const sign of signs) {
    const x = sign < 0 ? a : c
    beam(trellis, [x, 0.09, -deep * 0.566], [x, knee + 0.079, -deep * 0.566], 0.153, 0.28)
    beam(trellis, [x, 0.075, deep * 0.566], [x, knee + 0.061, deep * 0.566], 0.153, 0.28)
    pad(signal, x + sign * 0.031, knee, 0.083, 0.164, 0.079, deep * 0.86)
  }
  // Two longitudinal compression struts hold the crown side bearings.
  for (const i of [3, 9]) {
    const [z, y] = arc[i]
    beam(zinc, [a - 0.079, y + 0.037, z], [c + 0.084, y + 0.037, z], 0.074, 0.129)
  }
}

// A butterfly roof drains into a sunken, dark enamel watercourse.
// The two sides deliberately carry different loads. The wide leaf is
// the daylight gallery, the narrow one a protected equipment walk.
export function water(s: Section) {
  const {
    a,
    c,
    h,
    v,
    mid,
    fine,
    glass,
    ice,
    dry,
    d: { p, iron, accent },
    pad,
    cap,
  } = s
  const center = v * 0.181,
    knee = h * 0.417,
    high = h - (mid ? 0.093 : 0)
  for (const k of signs) {
    const x0 = k < 0 ? a : a + 0.43,
      x1 = k < 0 ? c - 0.33 : c
    const lo = k < 0 ? -v * 0.923 : center + 0.254
    const hi = k < 0 ? center - 0.254 : v * 0.876
    const rear = k < 0 ? high : knee,
      front = k < 0 ? knee : high - h * 0.19
    const profile: Cut[] = [
      [lo, 0],
      [lo, rear],
      [hi, front],
      [hi, 0],
    ]
    channel(
      s,
      x0,
      x1,
      profile,
      [k < 0 ? p.frame : iron, k < 0 ? (dry ? accent : cap) : glass, k < 0 ? iron : p.flank],
      p.frame,
      true,
    )
    if (!mid) continue
    const ridge = k < 0 ? lo : hi,
      y = k < 0 ? rear : front
    pad(ice ? p.trim : accent, (x0 + x1) * 0.5, y + 0.013, ridge, x1 - x0 + 0.139, 0.16, 0.267)
    const trace = profile.slice(1, -1)
    joints(x0 + 0.119, x1 - 0.119, fine ? 3.8 : 10.45, (x) =>
      frame(s, x, trace, fine ? 0.133 : 0.273, 0.082, p.rib),
    )
    if (!fine) continue
    const rail = k < 0 ? hi - 0.544 : lo + 0.263
    pad(iron, (x0 + x1) * 0.5, knee - 0.135, rail, x1 - x0 + 0.113, 0.629, 0.17)
  }
  if (!mid) return
  gutter(s, center, knee - 0.166, a + 0.182, c - 0.179)
}
