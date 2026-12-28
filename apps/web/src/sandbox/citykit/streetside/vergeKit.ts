import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { Y, add, mul, type Coating, type V } from '../../vessel/geometry'
import { roll } from '../mobility/abrasion/places.ts'

// Very small items share the metal and grit finishes of the host equipment.
// Keep the pavement datum on the bottom of the stamping. The exposed skins
// all sit above the walking surface even on the farthest commuter line.
export function patch(w: Works, theme: PortTheme, fine: boolean, edition: number) {
  const seed = (theme === 'ice' ? 65563 : theme === 'badlands' ? 94439 : 91757) + edition * 63
  const t = w.g, dry = theme === 'badlands', ice = theme === 'ice'
  const random = (n: number) => roll(seed, n)
  const box = (m: Coating, x: number, y: number, z: number, a: number, h: number, b: number) =>
    t.box(m, [x, y, z], [a, h, b])
  const particle = (x: number, z: number, radius: number, height: number, key: number, m: Coating, y = 0) => {
    // These settle on a broad triangular base. A displaced peak throws a
    // small asymmetrical highlight. Keep the low and high decks identical.
    const a = 6.28318 * random(key)
    const v = (f: number, size: number): V => [x + radius * Math.cos(f + a) * size, y, z + .68 * radius * Math.sin(f + a) * size]
    const foot = [v(0, 1), v(1.92, .82), v(3.54, .88), v(4.81, .67)]
    const head = add(v(1.2, .26), mul(Y, height))
    for (let i = 0; i < 4; i++) t.face([foot[i], foot[(i + 1) % 4], head], m, Y)
  }
  return { w, t, box, particle, theme, dry, ice, edition, fine, random }
}
export type Patch = ReturnType<typeof patch>
export const sides = [-1, 1] as const
export const concrete = metal.grit(0x726d64), mortar = metal.grit(0x504f48), clinker = metal.grit(0x625145)
export const felt = metal.elastic(0x282524), trench = metal.carbon(0x202627)
export const sheet = metal.satin(0x676963), edging = metal.turned(0x979c99), oxidized = metal.carbon(0x5b4236)
export const lime = metal.grit(0xaaa187), cord = metal.cord(0x383936)
export const ivory = metal.ceramic(0xccc9b3), ochre = metal.enamel(0xb68843), ink = metal.grit(0x363737)
export const pulp = metal.grit(0xa18862), folded = metal.grit(0x755438)
export const underside: V = [0, -1, 0]
export const rear: V = [0, 0, -1]

// A sheet of finite folds, seen from above and below. A crease is defined
// by shared vertices so it remains closed at the thin edge.
export function paper(p: Patch, a: V, b: V, c: V, d: V, tint: Coating, back: Coating) {
  const { t } = p
  t.face([a, b, c], tint, Y)
  t.face([a, c, d], tint, Y)
  if (p.fine) {
    t.face([a, b, c], back, underside)
    t.face([a, c, d], back, underside)
  }
}
