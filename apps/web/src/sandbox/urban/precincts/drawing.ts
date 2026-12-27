import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { add, mul, sub, type Coating, type V } from '../../vessel/geometry'
import { stock, surface } from '../terminal/profiles'
import sizes from './sizes.json' with { type: 'json' }

// Each commission has its own stone, glazed terracotta and illuminated enamel.
// The metals and colour of the glazing come from the local shipyard.
const finishes = [
  [0xc8c3a6, 0x37786a, 0xffd6a3],
  [0xd3caba, 0x9a372a, 0xfce6bf],
  [0x9faeb0, 0x256583, 0x94e5f1],
  [0xbeaa92, 0xac6737, 0xffbc76],
  [0x99b8b0, 0x246e71, 0x87ece5],
  [0xccc3b7, 0x624969, 0xe1cdfa],
  [0xc99579, 0x832d42, 0xff9d75],
  [0xb8a98a, 0xc68c30, 0xffcd83],
  [0xc5d1be, 0x557035, 0xcceba4],
  [0xa8a8a3, 0x334275, 0xaccff4],
  [0xc1b496, 0x9a4c25, 0xffb880],
  [0x92a3ab, 0x284f60, 0xffe2ae],
]
export const down: V = [0, -1, 0]
export const zinc = metal.turned(0xbebeb1)
export const light = metal.optic(0xffd49a)
export const chalk = metal.ceramic(0xe9e6d2)
export const seal = metal.elastic(0x1b2226)
export const mix = (a: V, b: V, f: number): V => add(a, mul(sub(b, a), f))
export const lift = (p: V, y: number): V => [p[0], p[1] + y, p[2]]
export const metre = (a: V, b: V) => Math.hypot(a[0] - b[0], a[2] - b[2])
export const sides = [-1, 1]
export function drawing(g: Works, theme: PortTheme, id: number, lod: number) {
  const [u, v, h] = sizes[id]
  const ice = theme === 'ice',
    dry = theme === 'badlands'
  const [stone, tint, glow] = finishes[id]
  const p = stock[theme],
    t = g.g
  const shell = ice ? p.shell : dry ? metal.grit(stone) : metal.ceramic(stone)
  const accent = metal.enamel(tint)
  const signal = metal.optic(glow)
  const edge = ice ? metal.satin(0x8999a5) : dry ? metal.enamel(0x995335) : p.shell
  const deck = metal.grit(ice ? 0x80909a : dry ? 0x896852 : 0x757a74)
  const rib = ice ? p.rib : dry ? metal.turned(0x946343) : metal.satin(0xa8aca3)
  const shade = metal.carbon(ice ? 0x35404e : dry ? 0x4a3932 : 0x354644)
  const leaf = metal.grit(ice ? 0x4e7362 : dry ? 0x86773e : 0x487349)
  const box = (
    m: Coating,
    x: number,
    y: number,
    z: number,
    w: number,
    height: number,
    d: number,
    k = 0,
  ) => t.box(m, [x, y, z], [w, height, d], k)
  const quad = (m: Coating, a: V, b: V, c: V, e: V, n: V) => surface(g, m, a, b, c, e, n)
  return {
    g,
    t,
    p,
    id,
    u,
    v,
    h,
    mid: lod > 0,
    fine: lod > 1,
    ice,
    dry,
    shell,
    accent,
    signal,
    edge,
    deck,
    rib,
    shade,
    leaf,
    box,
    quad,
  }
}
export type Drawing = ReturnType<typeof drawing>
export type Use = 'homes' | 'exchange' | 'pier' | 'atrium' | 'park' | 'vault' | 'span' | 'atelier'

// A transverse section, from the outside edge to the court. The back of
// the same section can turn in plan and rise to a different ridge height.
export type Section = [
  x: number,
  front: number,
  back: number,
  height: number,
  foot?: number,
  backX?: number,
  ridge?: number,
]
export const base = ([x, z, b, , lo = 0, bx = x]: Section, w: number): V => [
  x + w * (bx - x),
  lo,
  z + w * (b - z),
]
export const roof = ([x, z, b, h, , bx = x, k = h]: Section, w: number): V => [
  x + w * (bx - x),
  h + w * (k - h),
  z + w * (b - z),
]
export function bend(
  x: number,
  z: number,
  rx: number,
  rz: number,
  dx: number,
  dz: number,
  points: [angle: number, top: number, foot?: number, ridge?: number][],
): Section[] {
  return points.map(([a, h, y, r]) => {
    const q = (a * Math.PI) / 180,
      c = Math.cos(q),
      s = Math.sin(q)
    return [x + rx * c, z + rz * s, z + (rz - dz) * s, h, y, x + (rx - dx) * c, r]
  })
}
