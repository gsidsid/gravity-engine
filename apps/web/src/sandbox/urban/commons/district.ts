import type { PortTheme } from '../../berths/reserve'
import { tile, type Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { type Coating, type V, X, Y, Z } from '../../vessel/geometry'
import { stock } from '../terminal/profiles'
import type { Point, Wing } from './plans'
import { drawing } from './commission'

export const signs = [-1, 1]
export const down: V = [0, -1, 0],
  left: V = [-1, 0, 0],
  back: V = [0, 0, -1]
export const seal = metal.elastic(0x1b2225)
export const zinc = metal.turned(0xb7bbae)
export const milk = metal.ceramic(0xd7d5be)
export const bark = metal.grit(0x895138)
export const oak = metal.grit(0xbc8251)
export const warm = metal.optic(0xffca85)
export const cool = metal.optic(0xa9dfdf)
export const moss = metal.grit(0x47694c)
export const shale = metal.grit(0x455456)
export const bronze = metal.turned(0xb28156)
const accents = [0x356756, 0x923929, 0x315978, 0xa95738, 0x747633, 0x3f6466, 0x5a424c, 0xad653c]
const stoneware = [0xc8c5b3, 0xcabb9f, 0x94a5a0, 0xcdbda9, 0xb5bdab, 0xbba590, 0xc5bdbb, 0xb99977]
export const plane = (a: number, c: number, lo: number, hi: number, z: number): V[] => [
  [a, hi, z],
  [c, hi, z],
  [c, lo, z],
  [a, lo, z],
]
export const level = (a: number, c: number, y: number, z: number, v: number): V[] => [
  [a, y, z],
  [c, y, z],
  [c, y, v],
  [a, y, v],
]
export const length = ([x, z]: Point, [u, v]: Point) => Math.hypot(u - x, v - z)

export function district(g: Works, theme: PortTheme, role: number, lod: number, edition = 0) {
  const plan = drawing(role, edition),
    p = stock[theme],
    t = g.g,
    ice = theme === 'ice',
    dry = theme === 'badlands'
  const clay = metal.grit(stoneware[plan.ink])
  const iron = metal.carbon(ice ? 0x303f4e : dry ? 0x443536 : 0x2e4243)
  const accent = metal.enamel(accents[plan.ink])
  const deck = metal.grit(ice ? 0x838e98 : dry ? 0x8a6952 : 0x777c74)
  const concrete = metal.grit(ice ? 0xb7c3ca : dry ? 0xb48d6e : 0xbbbaae)
  const shadow = metal.grit(ice ? 0x5b6979 : dry ? 0x785342 : 0x556465)
  const trellis = ice ? p.rib : dry ? bronze : oak
  const signal = ice ? warm : dry ? cool : metal.optic(0xf0d59a)
  const box = (m: Coating, x: number, y: number, z: number, w: number, h: number, d: number, k = 0) =>
    t.box(m, [x, y, z], [w, h, d], k)
  const flat = (m: Coating, x: number, y: number, z: number, w: number, h: number) =>
    t.face(plane(x - w * 0.5, x + w * 0.5, y - h * 0.5, y + h * 0.5, z), m, Z)
  return {
    g,
    t,
    role,
    edition,
    plan,
    p,
    ice,
    dry,
    mid: lod > 0,
    fine: lod === 2,
    clay,
    iron,
    accent,
    deck,
    concrete,
    shadow,
    trellis,
    signal,
    box,
    flat,
  }
}
export type District = ReturnType<typeof district>

// Rotate the new construction around its local pavement line. Atlas
// surveys and lamps travel with the steelwork even on the oblique streets.
export function install(
  d: District, x: number, z: number, c: number, s: number, create: () => void, rise = 0,
) {
  const { t, g } = d
  const feet = t.pos.length,
    panes = g.faces.length,
    rounds = t.rounds.length,
    lights = g.lamps.length
  create()
  const point = ([u, y, v]: V): V => [x + c * u + s * v, y + rise, z - s * u + c * v]
  const rotate = ([u, y, v]: V): V => [c * u + s * v, y, -s * u + c * v]
  for (let j = feet; j < t.pos.length; j += 3) {
    const a = t.pos[j],
      b = t.pos[j + 2],
      u = t.norm[j],
      v = t.norm[j + 2]
    t.pos[j] = x + c * a + s * b
    t.pos[j + 1] += rise
    t.pos[j + 2] = z - s * a + c * b
    t.norm[j] = c * u + s * v
    t.norm[j + 2] = -s * u + c * v
  }
  for (let j = panes; j < g.faces.length; j++) {
    const f = g.faces[j]
    f.p = f.p.map(point)
    f.normal = rotate(f.normal)
  }
  for (let j = rounds; j < t.rounds.length; j++) t.rounds[j].at = point(t.rounds[j].at)
  for (let j = lights; j < g.lamps.length; j++) g.lamps[j].at = point(g.lamps[j].at)
}

export function house(d: District, row: Wing, index: number) {
  const [use, lo, hi, outline, street = 0, name = ''] = row
  const shop = use === 'shop',
    sun = use === 'sun',
    bridge = use === 'bridge'
  const civic = use === 'hall',
    long = use === 'long'
  const cap = !d.plan.houses.some(([, y]) => y === hi)
  const open = cap && hi - lo >= 8 && !bridge
  const headroom = open ? Math.min((hi - lo) * 0.188, d.ice ? 4.317 : d.dry ? 3.831 : 3.968) : 0
  const top = hi - headroom
  const streetHead =
    lo === 0
      ? Math.min(
          top * 0.481,
          civic ? 6.461 - index * 0.041 : shop ? 5.813 - index * 0.039 : 5.034 + index * 0.043,
        )
      : lo
  const main = shop
    ? d.p.flank
    : sun
      ? d.p.shell
      : long
        ? d.concrete
        : civic
          ? d.accent
          : bridge
            ? d.shadow
            : d.clay
  const belt = shop ? d.accent : civic ? d.p.rib : long ? d.trellis : bridge ? d.p.trim : d.shadow
  const id = sun
    ? tile.glazing
    : shop
      ? tile.windows
      : civic
        ? tile.offices
        : bridge
          ? tile.ribbon
          : tile.windows
  const points = (y: number): V[] => outline.map(([x, z]) => [x, y, z])
  return {
    d,
    index,
    use,
    lo,
    hi,
    top,
    outline,
    street,
    streetHead,
    name,
    main,
    belt,
    id,
    open,
    shop,
    sun,
    bridge,
    civic,
    long,
    points,
  }
}
export type House = ReturnType<typeof house>

export function wall(b: House, i: number) {
  const { outline, d } = b
  const k = outline.length,
    a = outline[i],
    c = outline[(i + 1) % k]
  const w = length(a, c) * 0.5
  const main = b.street === i
  const shop = main && b.name.length > 0
  const x = (a[0] + c[0]) * 0.5,
    z = (a[1] + c[1]) * 0.5
  const cos = (c[0] - a[0]) / (2 * w),
    sin = (a[1] - c[1]) / (2 * w)
  // Each physical reveal stays within the angle bisectors of its corners.
  // Narrow ends of a wedge get deeper jambs than an orthogonal corner.
  const run = (u: Point, v: Point, j: Point) => {
    const q =
      ((v[0] - u[0]) * (j[0] - u[0]) + (v[1] - u[1]) * (j[1] - u[1])) / (length(u, v) * length(u, j))
    return Math.sqrt((1 + q) / Math.max(0.006, 1 - q))
  }
  const a0 = run(a, c, outline[(i + k - 1) % k]),
    b0 = run(c, a, outline[(i + 2) % k])
  const reach = Math.min(d.ice ? 1.444 : d.dry ? 2.473 : 2.067, (w * 0.593) / Math.max(a0, b0))
  const hand = cos + sin * 0.386 > 0 ? 1 : -1
  const major = main || w >= 17.516
  return { b, d, i, x, z, w, major, hand, main, shop, cos, sin, reach, a0, b0 }
}
export type Wall = ReturnType<typeof wall>
export { X, Y, Z }
