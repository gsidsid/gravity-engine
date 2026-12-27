import type { Works } from '../../port/kit'
import type { PortTheme } from '../../berths/reserve'
import { type Coating, type V, Y, Z, X } from '../../vessel/geometry'
import { stock } from '../../urban/terminal/profiles'
import { metal } from '../../port/metalwork'

export const liftX = -13.9
export const threshold = -9.08
export const exit = -18.72
export const slab = .28
export const trunk = [-9.9, -4.5, 4.5, 9.9]
export const spur = [-3.35, 3.35]
export const concrete = metal.grit(0x686c6c)
export const weathered = metal.grit(0x65564e)
export const rust = metal.enamel(0x744433)
export const alloy = metal.satin(0x536164)
export const pearl = metal.ceramic(0xb1b7af)
export const red = metal.stripe(0xba5335)
export const glow = metal.optic(0xffb757)
export const guide = metal.optic(0xabebe3)

export function bayFrame(g: Works, theme: PortTheme, lod: number, mode: number, height: number) {
  const t = g.g, p = stock[theme]
  const narrow = mode === 3, rail = mode === 2
  const cold = !narrow && theme === 'ice', dry = narrow || theme === 'badlands'
  const mid = lod > 0, fine = lod > 1
  const lanes = narrow ? spur : trunk
  const uprights = narrow ? [.65, 6.05] : [1.8, 7.2, 12.6]
  const body = dry ? weathered : cold ? p.rib : concrete
  const trim = dry ? rust : p.trim
  const roof = narrow ? 6.814 : 8.463
  const edge = narrow ? 8.527 : 16.447
  const ground = -height
  // Cast grade elements directly into the foundation. Omit hidden
  // coplanar bottom plates under overlapping walls, pads and sockets.
  function base(m: Coating, x: number, z: number, high: number, w: number, depth: number, c: number) {
    const a = x - w / 2, b = x + w / 2, u = z - depth / 2, v = z + depth / 2
    const corners = c ? [[a + c, u], [b - c, u], [b, u + c], [b, v - c],
      [b - c, v], [a + c, v], [a, v - c], [a, u + c]] : [[a, u], [b, u], [b, v], [a, v]]
    const top = corners.map(([i, j]): V => [i, high, j])
    t.face(top, m, Y)
    for (let i = 0; i < top.length; i++) {
      const r = top[i], q = top[(i + 1) % top.length]
      t.face([r, q, [q[0], ground, q[2]], [r[0], ground, r[2]]], m,
        [r[0] + q[0] - 2 * x, 0, r[2] + q[2] - 2 * z])
    }
  }
  function block(m: Coating, x: number, y: number, z: number, w: number, h: number, depth: number, cut = 0) {
    const c = fine ? cut : 0
    if (ground < 0 && Math.abs(y - h / 2 - ground) < 1e-7) {
      base(m, x, z, y + h / 2, w, depth, c)
    } else if (Math.abs(x + w / 2 - 21) < 1e-7) {
      const a = x - w / 2, u = z - depth / 2, v = z + depth / 2
      const bottom = y - h / 2, top = y + h / 2
      skin(m, a, u, top, v, top, Y)
      skin(m, a, v, bottom, u, bottom, [0, -1, 0])
      skin(m, a, u, top, u, bottom, [0, 0, -1])
      skin(m, a, v, bottom, v, top, Z)
      // The back end is buried in the stop diaphragm.
    } else t.box(m, [x, y, z], [w, h, depth], c)
  }
  function post(m: Coating, x: number, z: number, low: number, high: number, w: number, depth: number, cut: number) {
    const c = mid ? cut : 0
    if (ground < 0 && Math.abs(low - ground) < 1e-7) base(m, x, z, high, w, depth, c)
    else t.loft(m, [[low, depth / 2, w / 2, c], [high, depth / 2, w / 2, c]], [x, 0, z], [Y, Z, X])
  }
  function floor(m: Coating, a: number, b: number, y: number, u: number, v: number) {
    t.face([[a, y, u], [b, y, u], [b, y, v], [a, y, v]], m, Y)
  }
  // Sections run in +X up to the exact mating plane, without caps.
  function skin(m: Coating, start: number, u: number, y: number, v: number, h: number, normal: V) {
    t.face([[start, y, u], [21, y, u], [21, h, v], [start, h, v]], m, normal)
  }
  return { g, t, p, mode, lanes, uprights, roof, edge, ground, body, trim,
    cold, dry, narrow, rail, mid, fine, post, block, floor, skin }
}
export type Bay = ReturnType<typeof bayFrame>
