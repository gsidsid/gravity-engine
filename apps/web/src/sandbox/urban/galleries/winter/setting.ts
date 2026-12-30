import type { PortTheme } from '../../../berths/reserve'
import type { Works } from '../../../port/kit'
import { metal } from '../../../port/metalwork'
import { type Coating, type V, add, mul, sub } from '../../../vessel/geometry'
import { specify } from '../../../citykit/letterpress/measure'
import { inscription } from '../../estates/front'
import { stock, surface } from '../../terminal/profiles'

// All three halls share the same two floor levels, eaves and handrail at
// each end. Construction works in metres from the rim of the cutting.
export const walk = -4.8,
  street = -6.3,
  edge = -4.58
export const back: V = [0, 0, -1],
  down: V = [0, -1, 0]
export const dark = metal.elastic(0x1b2224)
export const zinc = metal.turned(0xb9b7ad)
export const copper = metal.turned(0xb68255)
export const oak = metal.grit(0xa36b45)
export const paper = metal.ceramic(0xe6deca)
export const warm = metal.optic(0xd1a570)
export const signs = [-1, 1]
export const mix = (a: V, b: V, q: number) => add(a, mul(sub(b, a), q))
export const lift = ([x, y, z]: V, h: number): V => [x, y + h, z]
export const vertical = (x: number, y: number, z: number, w: number, h: number): V[] => [
  [x + w / 2, y + h / 2, z],
  [x - w / 2, y + h / 2, z],
  [x - w / 2, y - h / 2, z],
  [x + w / 2, y - h / 2, z],
]
export const level = (x: number, y: number, z: number, w: number, h: number): V[] => [
  [x - w / 2, y, z - h / 2],
  [x + w / 2, y, z - h / 2],
  [x + w / 2, y, z + h / 2],
  [x - w / 2, y, z + h / 2],
]
export function setting(g: Works, theme: PortTheme, kind: number, lod: number) {
  specify(g, theme)
  const p = stock[theme],
    t = g.g
  const ice = theme === 'ice',
    dry = theme === 'badlands'
  const fine = lod === 2,
    mid = lod > 0
  const accent =
    kind === 0
      ? p.trim
      : kind === 1
        ? metal.enamel(ice ? 0x26575f : dry ? 0x53593b : 0x2b6654)
        : metal.enamel(ice ? 0xad482d : dry ? 0x247277 : 0x8c3b33)
  const roof = ice ? p.shell : dry ? metal.enamel(0xaf7549) : metal.ceramic(0xc9cbb9)
  const glass = metal.glass(ice ? 0x6e6054 : dry ? 0x36616b : 0x3f6f73)
  const deck = metal.grit(ice ? 0x818993 : dry ? 0x846d5a : 0x82867c)
  const stone = metal.grit(ice ? 0xc1c7c2 : dry ? 0xbe9b77 : 0xb6b1a4)
  const light = ice ? metal.optic(0xf1a352) : dry ? metal.optic(0x98c9ce) : metal.optic(0xc9c8a5)
  const leaf = metal.grit(ice ? 0x4d7164 : dry ? 0x797d45 : 0x3e6d44)
  const shade = metal.grit(ice ? 0x29413e : dry ? 0x495035 : 0x294b37)
  const trim = ice ? p.flank : dry ? copper : oak
  const [x, width] = [
    [-7.46, 4.37],
    [14.71, 3.41],
    [2.179, 3.212],
  ][kind]
  const box = (m: Coating, x: number, y: number, z: number, w: number, h: number, v: number, k = 0) =>
    t.box(m, [x, y, z], [w, h, v], k)
  const quad = (m: Coating, a: V, b: V, c: V, e: V, out: V) => surface(g, m, a, b, c, e, out)
  function name(words: string, x: number, y: number, z: number, w: number, h: number, m: Coating) {
    const start = t.pos.length
    inscription(g, words, [0, y, 0], w, h, m, false, true)
    // The counters look into the lower street, toward negative Z.
    for (let i = start; i < t.pos.length; i += 3) {
      t.pos[i] = x - t.pos[i]
      t.pos[i + 2] = z - t.pos[i + 2]
      t.norm[i] *= -1
      t.norm[i + 2] *= -1
    }
  }
  return {
    g,
    t,
    p,
    ice,
    dry,
    fine,
    mid,
    kind,
    accent,
    roof,
    glass,
    deck,
    stone,
    light,
    leaf,
    shade,
    trim,
    x,
    width,
    box,
    quad,
    name,
  }
}
export type Hall = ReturnType<typeof setting>
