import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { type V, type Axes, type Coating, X, Y, Z } from '../../vessel/geometry'
import { stock } from '../terminal/profiles'
import type { Station } from './plans'

export const down: V = [0, -1, 0],
  left: V = [-1, 0, 0],
  rear: V = [0, 0, -1]
const outward = [Z, X, rear, left]
export const signs = [-1, 1]
export const alloy = metal.satin(0x939f9d)
export const zinc = metal.turned(0xcccebf)
export const fabric = metal.grit(0x93654b)
export const black = metal.elastic(0x162121)
export const bronze = metal.turned(0xac7144)
export const white = metal.ceramic(0xdcd8c3)
export const cable = metal.cord(0x202124)
export const lamp = metal.optic(0xfcc977)

export function building(g: Works, theme: PortTheme, style: number, lod: number) {
  const p = stock[theme]
  const ice = theme === 'ice',
    dry = theme === 'badlands'
  const iron = metal.carbon(ice ? 0x323d4a : dry ? 0x463334 : 0x283a3e)
  const ash = metal.grit(ice ? 0x83949e : dry ? 0x7e5646 : 0x627373)
  const stone = metal.grit(ice ? 0xb6c0c7 : dry ? 0xb58a64 : 0xb6b3a5)
  const deck = metal.grit(ice ? 0x677985 : dry ? 0x795749 : 0x61665f)
  const red = ice ? metal.enamel(0x963f31) : dry ? metal.amber(0xcc883d) : metal.enamel(0xaf533e)
  const blue = metal.enamel(ice ? 0x335c6a : dry ? 0x466269 : 0x436f59)
  const warm = metal.optic(ice ? 0xf7b56c : dry ? 0xff9448 : 0xffcb87)
  const cool = metal.optic(ice ? 0x96dfef : dry ? 0x79d7bf : 0x87cfd0)
  return {
    g,
    t: g.g,
    p,
    theme,
    style,
    lod,
    mid: lod > 0,
    fine: lod === 2,
    ice,
    dry,
    iron,
    ash,
    stone,
    deck,
    red,
    blue,
    warm,
    cool,
  }
}
export type Vault = ReturnType<typeof building>

export function basis(b: Vault, turn: number) {
  const { t } = b
  const normal = outward[turn],
    right = outward[(turn + 1) % 4],
    reverse = outward[(turn + 2) % 4],
    opposite = outward[(turn + 3) % 4]
  const axes: Axes = [right, Y, normal]
  const c = right[0],
    s = normal[0]
  const at = (x: number, y: number, z: number): V => [c * x + s * z, y, -s * x + c * z]
  const box = (m: Coating, x: number, y: number, z: number, w: number, h: number, d: number, cut = 0) =>
    t.box(m, at(x, y, z), [w, h, d], cut, axes)
  const plate = (x: number, y: number, z: number, w: number, h: number): V[] => [
    at(x - w * 0.5, y + h * 0.5, z),
    at(x + w * 0.5, y + h * 0.5, z),
    at(x + w * 0.5, y - h * 0.5, z),
    at(x - w * 0.5, y - h * 0.5, z),
  ]
  return {
    at,
    box,
    plate,
    normal,
    reverse,
    right,
    opposite,
    axes,
    c,
    s,
    turn,
    limit: turn % 2 ? 42 : 29,
    side: turn % 2 ? 29 : 42,
  }
}
export type Basis = ReturnType<typeof basis>

export function bay(b: Vault, station: Station) {
  const [turn, use, lo, hi, a, c, back, out, trim, left, right, sill = 0, sign = ''] = station
  const face = basis(b, turn)
  const hot = use === 'mill' || use === 'dryer',
    lift = use === 'lift'
  const occupied = use === 'house' || use === 'shift',
    market = use === 'trade' || use === 'hall'
  const shell = lift ? b.iron : hot ? b.ash : market ? b.p.shell : b.stone
  const edge = lift ? b.p.trim : hot ? b.red : market ? b.blue : b.ash
  const h = hi - lo,
    w = c - a
  const bevel = Math.min(
    (out - back - trim) * 0.313,
    (w - left - right) * 0.284,
    market ? 3.32 : hot ? 2.861 : 2.136,
  )
  const depth = (y: number) => out - (trim * (hi - y)) / h
  const from = (y: number) => a + (left * (hi - y)) / h
  const to = (y: number) => c - (right * (hi - y)) / h
  const ring = (y: number): V[] => {
    const x = from(y),
      z = depth(y),
      r = to(y)
    const { at } = face
    return !b.mid
      ? [at(x, y, z), at(r, y, z), at(r, y, back), at(x, y, back)]
      : [
          at(x + bevel, y, z),
          at(r - bevel, y, z),
          at(r, y, z - bevel),
          at(r, y, back),
          at(x, y, back),
          at(x, y, z - bevel),
        ]
  }
  return {
    b,
    station,
    turn,
    use,
    face,
    lo,
    hi,
    h,
    w,
    a,
    c,
    back,
    out,
    sill,
    sign,
    hot,
    lift,
    occupied,
    market,
    shell,
    edge,
    bevel,
    depth,
    from,
    to,
    ring,
  }
}
export type Bay = ReturnType<typeof bay>
