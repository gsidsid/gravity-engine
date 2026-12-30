import { turnLine } from '../../citykit/merchants/lineSource'
import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { type V, type Coating, Z } from '../../vessel/geometry'
import { stock } from '../terminal/profiles'
import sizes from './sizes.json' with { type: 'json' }
import { galleryWalls } from '../../citykit/glazing/passageCase'
import { plans } from './plans'

export const down: V = [0, -1, 0],
  left: V = [-1, 0, 0],
  rear: V = [0, 0, -1]
export const sides = [-1, 1]
export const rubber = metal.elastic(0x1c2125)
export const nickel = metal.satin(0xb5b6ac)
export const bronze = metal.turned(0xae7952)
export const wood = metal.grit(0xb68554)
export const paper = metal.ceramic(0xd2d0b5)
export const green = metal.grit(0x53714b)
export const warm = metal.optic(0xffbe7e)
export const mint = metal.optic(0x88dccc)
const colour = [
  0x588653, 0x91492e, 0xce783b, 0x873858, 0xb44437, 0x2a7283, 0x356563, 0x4a895c, 0x475674, 0xd2803a,
  0x398488, 0x9d3723,
]
export const face = (a: number, b: number, y: number, h: number, z: number): V[] => [
  [a, h, z],
  [b, h, z],
  [b, y, z],
  [a, y, z],
]
export const deck = (a: number, b: number, y: number, z: number, d: number): V[] => [
  [a, y, z],
  [b, y, z],
  [b, y, d],
  [a, y, d],
]
export const wall = (x: number, y: number, h: number, a: number, b: number): V[] => [
  [x, h, a],
  [x, h, b],
  [x, y, b],
  [x, y, a],
]
export const blend = (a: V, b: V, f: number): V => [
  a[0] + f * (b[0] - a[0]),
  a[1] + f * (b[1] - a[1]),
  a[2] + f * (b[2] - a[2]),
]

export function address(g: Works, theme: PortTheme, id: number, lod: number) {
  const [u, v, h] = sizes[id],
    plan = plans[id],
    p = stock[theme]
  const t = g.g,
    ice = theme === 'ice',
    dry = theme === 'badlands'
  const slab = metal.grit(ice ? 0xabb4be : dry ? 0x9a7152 : 0xc3bca2)
  const shade = metal.grit(ice ? 0x5b6c77 : dry ? 0x7c513d : 0x636c65)
  const floor = metal.grit(ice ? 0x72818a : dry ? 0x786051 : 0x737973)
  const ink = metal.enamel(colour[id]),
    light = ice ? warm : dry ? metal.optic(0xff9871) : mint
  const woodwork = ice ? p.flank : dry ? bronze : wood
  // The clear aisle runs through both doorways. Nothing at eye level
  // extends into the 6.4 metre strip reserved in the walking survey.
  const { edge, side, back, front } = galleryWalls(id)
  const base = plan.base,
    ceiling = Math.min(7.19, base - 1.133)
  const box = (m: Coating, x: number, y: number, z: number, w: number, h: number, d: number, k = 0) =>
    t.box(m, [x, y, z], [w, h, d], k)
  const plate = (m: Coating, x: number, y: number, z: number, w: number, h: number) =>
    t.face(face(x - w * 0.5, x + w * 0.5, y - h * 0.5, y + h * 0.5, z), m, Z)
  return {
    g,
    t,
    id,
    p,
    u,
    v,
    h,
    plan,
    base,
    edge,
    side,
    back,
    front,
    ceiling,
    ice,
    dry,
    mid: lod > 0,
    fine: lod === 2,
    slab,
    shade,
    floor,
    ink,
    light,
    woodwork,
    box,
    plate,
  }
}
export type Site = ReturnType<typeof address>

// The same shop can occupy the street wall, the passage, or the side
// lane. Rotate its lamps and measured windows with the actual masonry.
export function turn(b: Site, x: number, z: number, c: number, s: number, draw: () => void) {
  const { t, g } = b
  const start = t.pos.length,
    openings = g.faces.length,
    lights = g.lamps.length,
    rings = t.rounds.length
  draw()
  if (!x && !z && c === 1) return
  const uv = t.content().uv
  const place = ([a, y, d]: V): V => [x + c * a + s * d, y, z - s * a + c * d]
  for (let i = start; i < t.pos.length; i += 3) {
    const a = t.pos[i],
      d = t.pos[i + 2],
      n = t.norm[i],
      v = t.norm[i + 2]
    turnLine(uv, (i / 3) * 2, c, s)
    t.pos[i] = x + c * a + s * d
    t.pos[i + 2] = z - s * a + c * d
    t.norm[i] = c * n + s * v
    t.norm[i + 2] = -s * n + c * v
  }
  for (let j = openings; j < g.faces.length; j++) {
    const f = g.faces[j],
      [a, y, d] = f.normal
    f.p = f.p.map(place)
    f.normal = [c * a + s * d, y, -s * a + c * d]
  }
  for (let i = lights; i < g.lamps.length; i++) g.lamps[i].at = place(g.lamps[i].at)
  for (let i = rings; i < t.rounds.length; i++) t.rounds[i].at = place(t.rounds[i].at)
}
