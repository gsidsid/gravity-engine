import type { PortTheme } from '../../berths/reserve'
import { specify, type Standard } from '../../citykit/letterpress/measure'
import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { type V, type Coating, add, sub, mul, unit, cross, Y } from '../../vessel/geometry'
import { stock, surface, sweep } from '../terminal/profiles'

export const sides = [-1, 1]
export const up: V = Y,
  down: V = [0, -1, 0]
export const front: V = [0, 0, 1],
  back: V = [0, 0, -1]
export const zinc = metal.turned(0xa5aaa6),
  silver = metal.satin(0xbdbeb6)
export const bronze = metal.turned(0xb58353)
export const ink = metal.elastic(0x131c21),
  rib = metal.carbon(0x323e44)
export const ruby = metal.optic(0xff3930),
  milk = metal.optic(0xffdfad)
export const mix = (a: V, b: V, u: number) => add(a, mul(sub(b, a), u))
export const lift = ([x, y, z]: V, h: number): V => [x, y + h, z]
export const shift = (a: V, n: V, d: number) => add(a, mul(n, d))
export const distance = (a: V, b: V) => Math.hypot(...sub(a, b))
export function yard(g: Works, theme: PortTheme, lod: number) {
  specify(g, theme)
  const dry = theme === 'badlands',
    ice = theme === 'ice',
    mid = lod > 0,
    fine = lod === 2
  const t = g.g,
    p = stock[theme]
  const hull = ice ? metal.ceramic(0xaebbbd) : dry ? metal.enamel(0x98472d) : metal.ceramic(0xe6e0cb)
  const lip = ice ? metal.satin(0x617681) : dry ? metal.satin(0x675243) : metal.satin(0x9badaa)
  const spine = dry ? metal.carbon(0x4c403a) : ice ? metal.grit(0x899297) : metal.ceramic(0xb5bbb5)
  const alum = dry ? metal.grit(0xb3926f) : ice ? metal.ceramic(0xd0d5d6) : metal.ceramic(0xd7d6c9)
  const feature = dry ? metal.amber(0xe99a32) : ice ? metal.amber(0xd9782b) : metal.enamel(0x057363)
  const service = dry ? metal.enamel(0x682f22) : ice ? metal.enamel(0x3b6377) : metal.enamel(0x255451)
  const light = ice ? metal.optic(0xe8ad68) : dry ? metal.optic(0xf2c584) : metal.optic(0x8fead7)
  const dim = ice ? metal.optic(0xa3754d) : dry ? metal.optic(0xb6753c) : metal.optic(0x719f9f)
  const fire = ice ? milk : dry ? metal.optic(0x87dce1) : metal.optic(0xd9c894)
  const glass = ice ? metal.glass(0x303f49) : dry ? metal.glass(0x15313c) : metal.glass(0x12343d)
  const sheen = ice ? metal.glass(0x546979) : dry ? metal.glass(0x395361) : metal.glass(0x315860)
  const box = (m: Coating, x: number, y: number, z: number, w: number, h: number, v: number, k = 0) => {
    if (k || Math.abs(y - h * 0.5) > 1e-8) return t.box(m, [x, y, z], [w, h, v], k)
    // The apron closes the ground floor. Omit the buried cap where
    // several complete buildings share the same machine foundation.
    const a = w * 0.5,
      b = v * 0.5
    const top: V[] = [
      [x - a, h, z - b],
      [x + a, h, z - b],
      [x + a, h, z + b],
      [x - a, h, z + b],
    ]
    t.face(top, m, up)
    for (let i = 0; i < 4; i++) {
      const u = top[i],
        r = top[(i + 1) % 4]
      t.face([u, r, lift(r, -h), lift(u, -h)], m, cross(up, sub(r, u)))
    }
  }
  const quad = (m: Coating, a: V, b: V, c: V, d: V, n: V) => surface(g, m, a, b, c, d, n)
  return {
    p,
    g,
    t,
    theme,
    standard: theme as Standard,
    lod,
    mid,
    fine,
    dry,
    ice,
    hull,
    lip,
    spine,
    alum,
    feature,
    service,
    light,
    dim,
    fire,
    glass,
    sheen,
    box,
    quad,
  }
}
export type Yard = ReturnType<typeof yard>

// Extrude a plate along an oblique structural line. Every face is a
// physical return, including the dim strip under each bright nosing.
export function blade(
  d: Yard,
  m: Coating,
  a: V,
  b: V,
  n: V,
  w: number,
  k: number,
  soffit: Coating = ink,
) {
  const { quad, t } = d
  const edge = mul(unit(cross(n, sub(b, a))), w * 0.5)
  const q = mul(n, k)
  const l = add(a, edge),
    r = add(b, edge),
    u = sub(a, edge),
    v = sub(b, edge)
  const A = add(l, q),
    B = add(r, q),
    C = add(v, q),
    D = add(u, q)
  quad(m, A, B, C, D, n)
  quad(edge[1] < 0 ? soffit : m, l, r, B, A, edge)
  quad(edge[1] > 0 ? soffit : m, u, v, C, D, mul(edge, -1))
  t.face([l, u, D, A], soffit, sub(a, b))
  t.face([r, v, C, B], soffit, sub(b, a))
}

// A tapered structural member has a longitudinal recess and two rolled
// edges. End stations are measured from the structural connection.
export function strut(d: Yard, a: V, b: V, r: number, w: number, m: Coating, mate = r) {
  const { g, t, mid, fine } = d
  const axis = unit(sub(b, a)),
    z = unit(cross(axis, Math.abs(axis[2]) > 0.94 ? up : front)),
    v = cross(axis, z)
  const section = (at: V, u: number) => {
    const point = (p: number, q: number) => add(at, add(mul(z, p * u), mul(v, q * w)))
    return [
      point(-0.76, -1),
      point(0.76, -1),
      point(1, -0.74),
      point(1, 0.74),
      point(0.76, 1),
      point(-0.76, 1),
      point(-1, 0.74),
      point(-1, -0.74),
    ]
  }
  sweep(
    g,
    [section(a, r), section(b, mate)],
    [m, d.lip, d.spine, d.lip, m, d.lip, d.spine, d.lip],
    d.lip,
  )
  if (!mid) return
  for (const s of sides) {
    const n = mul(v, s)
    const A = shift(mix(a, b, 0.008), n, w - 0.217),
      B = shift(mix(a, b, 0.992), n, w - 0.217)
    blade(d, d.service, A, B, n, Math.min(r, mate) * 0.56, 0.565)
    if (!fine) continue
    const count = Math.max(1, Math.ceil(distance(a, b) / 19))
    for (let j = 0; j < count; j++) {
      const k = (j + 0.5) / count
      const pad = shift(mix(A, B, k), n, 0.547)
      const width = (r * (1 - k) + mate * k) * 0.634
      t.beam(d.lip, shift(pad, z, -width), shift(pad, z, width), 0.61, 0.69)
    }
  }
}

// A unit square mapped to a tapered bay, offset out of the facade.
export type Bay = (u: number, v: number, offset?: number) => V
export function panel(
  d: Yard,
  at: Bay,
  n: V,
  m: Coating,
  a: number,
  b: number,
  h: number,
  k: number,
  j: number,
) {
  d.quad(m, at(a, h, j), at(b, h, j), at(b, k, j), at(a, k, j), n)
}
