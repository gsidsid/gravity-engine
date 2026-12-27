// Construction stock and small shop operations. Only coupling dimensions
// are standardized. Each machine brings its own chassis and load path.
import {
  add,
  along,
  cross,
  dot,
  mul,
  sub,
  unit,
  X,
  Y,
  Z,
  type Axes,
  type Coating,
  type V,
} from '../../vessel/geometry'
import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { bezier, coordinate, sides, socketHead, strand, tau } from '../foundry/form.ts'
import { scuff, weep } from '../foundry/wear.ts'
import { stamp } from '../civic/joinery.ts'

export const up: Axes = [Y, Z, X],
  nose: Axes = [Z, X, Y],
  transverse: Axes = [X, Y, Z]
export const aft: Axes = [[0, 0, -1], [-1, 0, 0], Y]
export const side = (s: number): Axes => [[s, 0, 0], [0, 0, -s], Y]
export const bronze = metal.turned(0x9e7956)
export const chrome = metal.turned(0xadb1aa)
export const nickel = metal.turned(0x787b78)
export const iron = metal.satin(0x42494b)
export const zinc = metal.satin(0x697275)
export const oxide = metal.satin(0x6d4e3c)
export const ceramic = metal.ceramic(0xbcb29d)
export const ash = metal.grit(0x504b43)
export const boot = metal.elastic(0x262729)
export const line = metal.cord(0x25292b)
export const cold = metal.cord(0x505958)
export const black = metal.carbon(0x272e30)
export const stripe = metal.amber(0xbc8137)
export const primer = metal.enamel(0x834b36)
export const red = metal.enamel(0x842e22)
export const chalk = metal.grit(0xb8b19c)
export const amber = metal.optic(0xe49636)
export const ready = metal.optic(0x8cc2b9)
export const darkPane = metal.glass(0x303e43)
export const at = coordinate
export const lerp = (a: V, b: V, t: number): V => add(a, mul(sub(b, a), t))
export const dist = (a: V, b: V) => Math.hypot(...sub(a, b))

export function found(w: Works, theme: PortTheme, fine: boolean) {
  const paint = metal.enamel(theme === 'alpine' ? 0x43544f : theme === 'ice' ? 0x485b67 : 0x75523d)
  const trim = metal.enamel(theme === 'alpine' ? 0x876438 : theme === 'ice' ? 0x939991 : 0x936739)
  const faded = metal.grit(theme === 'alpine' ? 0x837253 : theme === 'ice' ? 0x748489 : 0x9d825f)
  return {
    g: w.g,
    fine,
    theme,
    paint,
    trim,
    faded,
    round: fine ? 24 : 8,
    big: fine ? 40 : 12,
    n: fine ? 12 : 6,
  }
}
export type Rig = ReturnType<typeof found>

// Outside face of a pressed inspection hatch. Fasteners, shallow arris
// chips and bleed marks all start at the actual mounting plane.
export function hatch(
  m: Rig,
  c: V,
  axes: Axes,
  width: number,
  height: number,
  finish: Coating,
  serial = '',
  seed = 1,
) {
  const { g, fine } = m,
    short = Math.min(width, height)
  const r = Math.min(0.011, short * 0.049)
  const t = Math.min(0.024, short * 0.16)
  g.loft(
    black,
    [
      [-t, width * 0.508, height * 0.51, r],
      [0.002, width * 0.512, height * 0.515, r],
    ],
    c,
    axes,
  )
  g.loft(
    finish,
    [
      [0, width * 0.5, height * 0.5, r],
      [t * 0.54, width * 0.5, height * 0.5, r],
      [t * 0.74, width * 0.5 - r * 0.5, height * 0.5 - r * 0.5, r * 0.82],
    ],
    c,
    axes,
  )
  if (!fine) return
  const face = add(c, mul(axes[0], t * 0.74))
  for (const s of sides)
    for (const q of sides) {
      const p = at(face, axes, 0, (width * 0.5 - r * 2.64) * s, (height * 0.5 - r * 2.64) * q)
      socketHead(g, p, axes[0], r, nickel)
      if (q === 1 && s === 1 && axes[2][1] > 0.9)
        weep(g, p, mul(axes[2], -height * 0.53), axes[0], r * 2.4, seed)
    }
  if (serial)
    stamp(
      g,
      serial,
      face,
      Math.min((width / (serial.length * 0.95)) * 0.59, height * 0.42),
      chalk,
      axes[1],
      axes[2],
      0.001,
    )
  const p = at(face, axes, 0, -width * 0.31, -height * 0.5 + r * 1.76)
  scuff(
    g,
    p,
    add(p, add(mul(axes[1], width * 0.194), mul(axes[2], r * 0.69))),
    axes[0],
    r * 0.41,
    seed + 17,
  )
}

// Fitted pins. Long through pin retains a pair of collars, a thrust
// washer and the hydraulic feed on the open end of the clevis.
export function trunnion(m: Rig, c: V, ax: Axes, r: number, half: number, stock: Coating = m.trim) {
  const { g, fine, n, round } = m
  g.band(iron, c, -half, half, r, 0, fine ? 0.103 * r : 0, round, ax)
  for (const s of sides) {
    const p = at(c, ax, half * s, 0, 0),
      out = mul(ax[0], s)
    const a: Axes = [out, ax[1], mul(ax[2], s)]
    g.band(stock, p, -0.23 * r, 0.085 * r, 0.892 * r, 0, 0.045 * r, round, a)
    g.band(nickel, p, 0.05 * r, 0.207 * r, 0.593 * r, 0, fine ? 0.04 * r : 0, n, a)
    if (!fine) continue
    g.band(boot, p, 0.152 * r, 0.26 * r, 0.485 * r, 0, 0.02 * r, n, a)
    g.band(zinc, p, 0.249 * r, 0.331 * r, 0.437 * r, 0, 0.04 * r, 8, a)
    socketHead(g, at(p, a, 0.331 * r, 0, 0), out, 0.211 * r, chrome)
    for (let j = 0; j < 4; j++) {
      const t = (tau * (j + 0.36)) / 4
      g.band(
        iron,
        at(p, a, 0, 0.721 * r * Math.cos(t), 0.721 * r * Math.sin(t)),
        0.07 * r,
        0.159 * r,
        0.105 * r,
        0,
        0,
        6,
        a,
      )
    }
  }
}

// A cylinder cut to its actual pin distance. The separate rod and wiper
// are visible through a gap at either end of the telescopic dust cover.
export function cylinder(m: Rig, a: V, b: V, r: number, stock: Coating = m.paint) {
  const { g, fine, round } = m,
    ax = along(a, b),
    d = dist(a, b),
    l = d * 0.618
  g.band(stock, a, 0.018 * d, l, r, 0, fine ? 0.081 * r : 0, round, ax)
  g.band(chrome, a, l * 0.968, d * 0.995, r * 0.574, 0, 0, round, ax)
  g.band(iron, a, l - 0.66 * r, l + 0.25 * r, r * 1.14, 0, fine ? 0.087 * r : 0, round, ax)
  if (!fine) return
  g.band(nickel, a, l + 0.213 * r, l + 0.399 * r, 0.922 * r, 0.533 * r, 0.018 * r, round, ax)
  g.band(boot, a, l + 0.337 * r, l + 0.5 * r, 0.737 * r, 0.551 * r, 0.02 * r, round, ax)
  for (const h of [0.144 * l, 0.805 * l]) {
    g.band(iron, a, h - r * 0.266, h + r * 0.266, r * 1.038, r * 0.951, 0.023 * r, round, ax)
    const p = at(a, ax, h, r * 0.862, 0)
    g.band(zinc, p, -0.096 * r, 0.478 * r, r * 0.311, 0, 0.02 * r, 6, [ax[1], ax[2], ax[0]])
  }
  // The return tube is held off the hot barrel by both hose bosses.
  g.pipe(nickel, at(a, ax, 0.144 * l, 1.27 * r, 0), at(a, ax, 0.805 * l, 1.27 * r, 0), 0.119 * r, 8)
  if (m.theme === 'badlands') {
    const profile: [number, number][] = []
    const start = l + 0.435 * r
    for (let i = 0; i <= 16; i++)
      profile.push([start + ((d * 0.889 - start) * i) / 16, r * (i % 2 ? 1.071 : 0.777)])
    g.turn(boot, a, profile, 16, ax)
  } else if (m.theme === 'ice') {
    g.band(m.faded, a, 0.308 * l, 0.622 * l, r * 1.131, r * 0.971, 0.031 * r, 18, ax)
  }
}

export function hose(m: Rig, a: V, c: V, d: V, b: V, r: number, stock: Coating = line) {
  const { g, fine } = m
  const divisions = fine
    ? Math.max(9, Math.min(32, Math.round((dist(a, c) + dist(c, d) + dist(d, b)) * 12)))
    : 5
  const curve = bezier(a, c, d, b, divisions)
  strand(g, stock, curve, r, fine ? 9 : 5)
  if (fine)
    for (const [p, q] of [
      [a, curve[1]],
      [b, curve[curve.length - 2]],
    ]) {
      const t = along(p, q),
        h = Math.min(3.41 * r, dist(p, q) * 1.11)
      g.band(iron, p, -0.33 * r, h, r * 1.41, 0, 0.088 * r, 10, t)
      g.band(bronze, p, 0.25 * h, 0.67 * h, r * 1.64, 0, 0.09 * r, 6, t)
    }
}

// Plane of the gussets is parallel to the two ends of the pivot. Keep
// the open web in the same plane even on heavily inclined members.
export function cheek(a: V, b: V, normal: V = X): Axes {
  const tangent = unit(sub(b, a))
  const axis = unit(sub(normal, mul(tangent, dot(normal, tangent))))
  return [tangent, axis, cross(tangent, axis)]
}
