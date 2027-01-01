import { frames, type Frame } from './chassis'
// Metres, right-handed, +Z is the forward road tangent. Vehicles are issued
// into Works batches and use the terminal's existing material and optics.
import { add, along, cross, dot, mul, sub, unit, type Axes, type V } from '../vessel/geometry'
import { coat, type Works } from '../port/kit'
import type { MotorOptions, MotorRole, Terminal } from './index'

export const signs = [-1, 1]
export const steel = 0x596163,
  iron = 0x30383d,
  graphite = 0x202427,
  rubber = 0x181b1b,
  gasket = 0x101618,
  chrome = 0xc5c3b8,
  alloy = 0x999e9c,
  dust = 0x686453,
  ivory = 0xdedbc7,
  amber = 0xe89734,
  brass = 0xba914f
export const fore: V = [0, 0, 1],
  up: V = [0, 1, 0]

export const blend = (a: number, b: number, f: number) => {
  let rgb = 0
  for (const j of [0, 8, 16]) rgb |= Math.round(((a >> j) & 255) * (1 - f) + ((b >> j) & 255) * f) << j
  return rgb
}

export type XY = [number, number]
export type Station = [z: number, x: number, y: number, rx: number, ry: number]
export const shell = 0,
  metal = 1,
  carbon = 2,
  glass = 3,
  signal = 4,
  diode = 5,
  brake = 6,
  scan = 7,
  saloonGlass = 10

function round(p: V[], cut: number) {
  if (cut <= 0) return p
  const ring: V[] = []
  for (let i = 0; i < p.length; i++) {
    const v = p[i],
      a = sub(p[(i + p.length - 1) % p.length], v),
      b = sub(p[(i + 1) % p.length], v)
    const begin = mul(a, Math.min(0.28, cut / Math.hypot(...a)))
    const end = mul(b, Math.min(0.28, cut / Math.hypot(...b)))
    for (let j = 0; j < 4; j++) {
      const t = j / 3
      ring.push(add(v, add(mul(begin, (1 - t) ** 2), mul(end, t * t))))
    }
  }
  return ring
}

export class Rig {
  readonly g: Works
  readonly role: MotorRole
  readonly f: Frame
  readonly near: boolean
  readonly site: Terminal
  readonly ivory: number
  readonly light: number
  readonly dark: number
  readonly frost: boolean
  readonly copper: boolean
  readonly id: number
  readonly paint: number
  readonly accent: number
  readonly trim: number
  readonly stripe: number
  constructor(g: Works, role: MotorRole, options: MotorOptions) {
    this.g = g
    this.role = role
    this.f = frames[role]
    this.near = options.detail !== 'road'
    this.id = (options.variant ?? 0) >>> 0
    this.site = options.site ?? 'range'
    this.frost = this.site === 'frost'
    this.copper = this.site === 'copper'
    const color = options.paint ?? this.f.paint
    this.ivory = this.frost ? 0xd5ddd7 : this.copper ? 0xd2c5a4 : 0xcfcfc0
    this.light = this.frost ? 0xb9e5ea : this.copper ? 0xf9cd91 : 0xd9e5e7
    this.dark = this.frost ? 0x344654 : this.copper ? 0x49413a : 0x344347
    this.paint = blend(color, this.dark, 0.156)
    // Each depot stocks a few compatible enamel families. The replaceable
    // runners use a separate issue cycle from the main pressure skin.
    const parts = this.frost
      ? [0xd75925, 0xc49727, 0x57848b, 0xae422c, 0xcd7331]
      : this.copper
        ? [0x9e482e, 0x467774, 0xa5884f, 0xad6233, 0x3d6167]
        : [0xb75329, 0x536e76, 0xb29043, 0x4c626d, 0x9d4235]
    this.accent = parts[this.id % parts.length]
    this.trim = blend(this.paint, iron, 0.631)
    this.stripe = ((this.paint >> 8) & 255) > 147 ? this.accent : this.ivory
  }
  box(m: number, x: number, y: number, z: number, w: number, h: number, d: number, cut = 0) {
    this.g.box(m, [x, y, z], [w, h, d], this.near ? cut : 0)
  }
  beam(m: number, a: V, b: V, w: number, d = w) {
    this.g.beam(m, a, b, w, d)
  }
  // Frost's ten-wheel plow and tanker also carry heated service lines.
  // Triangulate planar ends from a rim vertex to save two triangles per
  // cap. Keep the same perimeter, sharp edge normals and tapered walls.
  private get compactCaps() {
    return !this.near && this.frost && (this.role === 'plow' || this.role === 'tanker')
  }
  private cappedTurn(m: number, at: V, profile: XY[], n: number, axes: Axes) {
    const [axis, u, v] = axes
    const cap = ([x, r]: XY, sign: number) => {
      const ring = Array.from({ length: n }, (_, i) => {
        const a = (Math.PI * 2 * i) / n
        const radial = add(mul(u, Math.cos(a)), mul(v, Math.sin(a)))
        return add(at, add(mul(axis, x), mul(radial, r)))
      })
      this.flat(m, ring, mul(axis, sign))
    }
    const last = profile.length - 1
    const start = profile[0][1] === 0 && profile[0][0] === profile[1][0] ? 1 : 0
    const end = profile[last][1] === 0 && profile[last][0] === profile[last - 1][0] ? last : last + 1
    if (start) cap(profile[start], -1)
    if (end === last) cap(profile[end - 1], 1)
    this.g.g.turn(coat(m), at, profile.slice(start, end), n, axes)
  }
  pipe(m: number, a: V, b: V, r: number, n = 9, tip = r) {
    const steps = this.near ? n : Math.min(7, n)
    if (this.compactCaps) {
      const length = Math.hypot(...sub(b, a))
      this.cappedTurn(m, a, [[0, 0], [0, r], [length, tip], [length, 0]], steps, along(a, b))
    } else this.g.pipe(m, a, b, r, steps, tip)
  }
  disc(m: number, at: V, axis: V, profile: [number, number][], n = 18) {
    const steps = this.near ? n : Math.min(n, 12)
    const axes = along([0, 0, 0], axis)
    if (this.compactCaps) this.cappedTurn(m, at, profile, steps, axes)
    else this.g.g.turn(coat(m), at, profile, steps, axes)
  }
  end(id: number, m: number, x: number, y: number, z: number, w: number, h: number, sign = 1) {
    const d = w * 0.5 * sign,
      t = h * 0.5
    this.g.sheet(
      id,
      m,
      [
        [x - d, y + t, z],
        [x + d, y + t, z],
        [x + d, y - t, z],
        [x - d, y - t, z],
      ],
      [0, 0, sign],
    )
  }
  side(id: number, m: number, x: number, y: number, z: number, d: number, h: number, s: number) {
    this.g.face(id, x, y, z, d, h, s, m)
  }
  flat(m: number, p: V[], toward: V) {
    this.g.g.face(p, coat(m), toward)
  }
  // Continuous clipped pipe: transport the transverse axis over each
  // tangent, including elbows, so the hose does not twist or gap at a bend.
  hose(m: number, points: V[], r: number, sides = 8) {
    let axis = along(points[0], points[1])[1],
      start = -1
    const shell = this.g.g
    for (let j = 0; j < points.length; j++) {
      const d = unit(sub(points[Math.min(points.length - 1, j + 1)], points[Math.max(0, j - 1)]))
      const t = unit(cross(d, axis))
      axis = unit(cross(t, d))
      const curr = shell.pos.length / 3
      for (let k = 0; k < sides; k++) {
        const a = (Math.PI * 2 * k) / sides,
          radial = add(mul(axis, Math.cos(a)), mul(t, Math.sin(a)))
        shell.vertex(add(points[j], mul(radial, r)), radial, coat(m))
        if (start < 0) continue
        const l = (k + 1) % sides
        shell.idx.push(start + k, curr + k, curr + l, start + k, curr + l, start + l)
      }
      start = curr
    }
  }
  // A private band in the existing sheet carries finish + panel coordinates.
  // The sheet's unmarked white tile supplies the base colour. The shader can
  // use the negative V range without touching a neighbouring panel's texels.
  skin(m: number, p: V[], toward: V, k = shell) {
    const g = this.g.g,
      n0 = unit(cross(sub(p[1], p[0]), sub(p[2], p[0]))),
      rev = dot(n0, toward) > 0
    const normal = rev ? n0 : mul(n0, -1)
    if (!this.near && k < glass) {
      g.face(p, coat(m), normal)
      return
    }
    const start = g.pos.length / 3,
      uv: XY[] = []
    if (p.length === 4) uv.push([0, 0], [1, 0], [1, 1], [0, 1])
    else {
      const u = unit(sub(p[1], p[0])),
        v = cross(normal, u)
      let x = Infinity,
        y = x,
        a = -x,
        b = a
      for (const point of p) {
        const s = dot(point, u),
          t = dot(point, v)
        x = Math.min(x, s)
        a = Math.max(a, s)
        y = Math.min(y, t)
        b = Math.max(b, t)
        uv.push([s, t])
      }
      for (const q of uv) {
        q[0] = (q[0] - x) / Math.max(1e-9, a - x)
        q[1] = (q[1] - y) / Math.max(1e-9, b - y)
      }
    }
    // Glass in an occupied cabin uses the laminate band with reversed U.
    // This leaves the wheel and frontage UV bands untouched.
    const reverse = k === saloonGlass
    for (let i = 0; i < p.length; i++) {
      const u = 0.018 + 0.192 * uv[i][0]
      g.vertex(p[i], normal, coat(m), reverse ? -u : u, -4 - 2 * (reverse ? glass : k) - uv[i][1])
      if (i > 1) g.idx.push(start, start + (rev ? i : i - 1), start + (rev ? i - 1 : i))
    }
  }
  // Rolled corners, a machined land and a recessed shell for an arbitrary
  // convex die. p describes the visible face and n its outward normal.
  panel(m: number, p: V[], n: V, depth = 0.042, lip = 0.009, k = shell, curve = 0) {
    const center = mul(p.reduce(add), 1 / p.length)
    const inner = round(p, this.near ? curve : 0)
    const b = Math.min(depth * 0.62, lip)
    const bottom = inner.map((q) => sub(q, mul(n, depth)))
    const outer = this.near && b > 0 ? inner.map((q) => sub(q, mul(unit(sub(q, center)), b))) : inner
    this.skin(m, outer, n, k)
    if (!depth) return
    const leading = this.near && b > 0 ? inner.map((q) => sub(q, mul(n, b * 0.817))) : inner
    if (this.near) this.flat(iron, bottom, mul(n, -1))
    for (let i = 0; i < inner.length; i++) {
      const j = (i + 1) % inner.length
      const out = sub(add(inner[i], inner[j]), mul(center, 2))
      if (leading !== inner)
        this.flat(blend(m, chrome, 0.219), [outer[i], outer[j], leading[j], leading[i]], out)
      this.flat(
        this.near ? blend(m, iron, 0.32) : m,
        [leading[i], leading[j], bottom[j], bottom[i]],
        out,
      )
    }
  }
  cheek(m: number, s: number, x: number, p: XY[], depth = 0.05, lip = 0.008, k = shell, curve = 0) {
    this.panel(
      m,
      p.map(([z, y]) => [x, y, z]),
      [s, 0, 0],
      depth,
      lip,
      k,
      curve,
    )
  }
  shield(m: number, s: number, z: number, p: XY[], depth = 0.05, lip = 0.008, k = shell, curve = 0) {
    this.panel(
      m,
      p.map(([x, y]) => [x, y, z]),
      [0, 0, s],
      depth,
      lip,
      k,
      curve,
    )
  }
  cover(m: number, y: number, p: XY[], depth = 0.05, lip = 0.008, k = shell, curve = 0) {
    this.panel(
      m,
      p.map(([x, z]) => [x, y, z]),
      up,
      depth,
      lip,
      k,
      curve,
    )
  }
  // A family of longitudinal superellipses carves a smooth pressure shell.
  // The upper arc alone produces a laminated canopy with continuous normals.
  pod(
    m: number,
    stations: Station[],
    power = 0.63,
    k = shell,
    start = 0,
    end = Math.PI * 2,
    steps = 28,
  ) {
    const g = this.g.g,
      N = this.near ? steps : Math.max(6, Math.floor(steps * 0.35))
    const f = (n: number) => Math.sign(n) * Math.pow(Math.abs(n) < 1e-11 ? 0 : Math.abs(n), power)
    const at = (j: number, t: number): V => {
      const [z, x, y, w, h] = stations[j]
      return [x + w * f(Math.cos(t)), y + h * f(Math.sin(t)), z]
    }
    const d = (end - start) / N
    for (let i = 0; i < stations.length; i++)
      for (let j = 0; j <= N; j++) {
        const a = start + j * d,
          p = at(i, a)
        const side = unit(sub(at(i, a + d * 0.44), at(i, a - d * 0.44)))
        const along = unit(sub(at(Math.min(i + 1, stations.length - 1), a), at(Math.max(0, i - 1), a)))
        const normal = unit(cross(side, along))
        const base = g.vertex(
          p,
          normal,
          coat(m),
          0.018 + (0.192 * j) / N,
          -4 - 2 * k - i / (stations.length - 1),
        )
        if (!i || !j) continue
        const first = base - (N + 1) - 1
        g.idx.push(first, base - 1, base, first, base, first + 1)
      }
    if (end - start > 6.28)
      for (const s of signs) {
        const j = s === 1 ? stations.length - 1 : 0
        this.skin(
          m,
          Array.from({ length: N }, (_, i) => at(j, start + i * d)),
          [0, 0, s],
          k,
        )
      }
  }
  // Annular couplings and pressed bearings. A front lip and contrasting
  // core prevent the dark gap between armour and hub becoming a black hole.
  socket(m: number, a: V, v: V, rad: number, depth = 0.035) {
    if (!this.near) {
      this.pipe(m, a, add(a, mul(v, depth)), rad, 7)
      return
    }
    this.disc(
      m,
      a,
      v,
      [
        [0, rad * 0.85],
        [depth * 0.31, rad],
        [depth * 0.8, rad],
        [depth, rad * 0.89],
        [depth, rad * 0.69],
        [depth * 0.67, rad * 0.61],
        [depth * 0.67, 0],
      ],
      14,
    )
    this.disc(
      graphite,
      a,
      v,
      [
        [depth * 0.71, rad * 0.612],
        [depth * 0.86, rad * 0.49],
        [depth * 0.87, 0],
      ],
      12,
    )
    this.disc(
      alloy,
      a,
      v,
      [
        [depth * 0.874, rad * 0.294],
        [depth * 0.941, 0],
      ],
      6,
    )
  }
  // A luminous diffuser on a flat lens. The optical mode controls the
  // pulsing circuit and the colour-temperature class.
  strip(a: V, b: V, n: V, width: number, k = diode) {
    const v = mul(unit(cross(sub(b, a), n)), width * 0.5)
    this.skin(this.light, [sub(a, v), sub(b, v), add(b, v), add(a, v)], n, k)
  }
  screw(at: V, axis: V, r = 0.025) {
    this.disc(
      gasket,
      at,
      axis,
      [
        [0, r * 1.19],
        [0.009, 0],
      ],
      8,
    )
    this.disc(
      chrome,
      at,
      axis,
      [
        [0.007, r * 0.773],
        [0.014, r * 0.68],
        [0.014, 0],
      ],
      6,
    )
  }
}
