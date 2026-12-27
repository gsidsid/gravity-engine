import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { X, Y, Z, add, mul, type Axes, type Coating, type V } from '../../vessel/geometry'
import { corporateFace } from '../companies/face'
import { both, edge, iron, nickel, seal } from './stock'

export const up: Axes = [Y, Z, X]
export const fore: Axes = [Z, X, Y]
export const pewter = metal.ceramic(0x8d9086)
export const shell = metal.carbon(0x222726)
export const gold = metal.turned(0x9e783d)
export const white = metal.optic(0xd8ceae)

export function bench(g: Works, theme: PortTheme, id: 3 | 5 | 6, lod: number) {
  const t = g.g
  const ice = theme === 'ice', sand = theme === 'badlands'
  const ink = metal.enamel(id === 3 ? 0x213e44 : id === 5 ? 0x413942 : 0x51473b)
  const trim = metal.ceramic(id === 3 ? 0x568d83 : id === 5 ? 0x847887 : 0x9e783d)
  const glow = metal.optic(id === 3 ? 0x8dc7b9 : id === 5 ? 0xc5b4cc : 0xe89f4b)
  const mid = lod !== 0, fine = lod === 2
  const box = (m: Coating, x: number, y: number, z: number, w: number, h: number, d: number, k = 0) =>
    t.box(m, [x, y, z], [w, h, d], fine ? k : 0)
  return {g, t, ink, trim, glow, ice, sand, mid, fine, box}
}
export type Bench = ReturnType<typeof bench>

/** Tapered load bed, plumb access fascia and a small maker's casting at
 * the foot of the alignment machine. No full-size advertising here. */
export function bed(p: Bench, w: number, d: number, k: number) {
  const { t, box, ink, trim, glow, mid, fine } = p
  const base: V = [0, 0, 0]
  t.loft(iron, [[0,d,w,k],[.237,d,w,k],[.437,d-.2,w-.2,k-.094]], base, up)
  t.loft(ink, [[.416,d-.33,w-.33,k-.14],[.953,d-.33,w-.33,k-.14],[1.119,d-.496,w-.496,k-.282]], base, up)
  t.loft(shell, [[1.098,d-.67,w-.67,k-.36],[1.216,d-.67,w-.67,k-.36]], base, up)
  if (!mid) return
  const z = d - .297
  box(seal, 0, .673, z, 2.172, .529, .239, .061)
  box(edge, 0, .68, z+.123, 1.913, .418, .121, .037)
  corporateFace(p.g, 2, [0,.68,z+.1835], X, Z, 1.621, .343, fine ? 2 : 1)
  for (const s of both) {
    const x = s * (w - k - 1.5)
    box(seal, x, .697, z, 2.423, .362, .166)
    box(glow, x+s*.343, .713, z+.087, 1.433, .086, .074)
    box(trim, x-s*.831, .694, z+.093, .379, .246, .087)
    box(edge, s*(w-1.247), 1.219, 0, .199, .087, 2*d-2*k-.672)
    if (fine) for (const j of both) {
      const u = s*(w-1.746), v = j*(d-1.83)
      box(iron,u,1.226,v,.71,.125,.563,.044)
      t.pipe(nickel,[u,1.276,v],[u,1.37,v],.176,8)
      box(seal,u,1.371,v,.174,.053,.046)
    }
  }
}

/** Axial station, radius and angle resolve on the same lathe throughout
 * a cutaway. Omit the near arc and close only the exposed section edges. */
export function spindle(p: Bench, anchor: V, axis: Axes) {
  const [run, r, s] = axis
  const ray = (angle: number) => add(mul(r, Math.cos(angle)), mul(s, Math.sin(angle)))
  const point = (u: number, v: number, w: number) => add(anchor, add(mul(run,u), add(mul(r,v),mul(s,w))))
  const polar = (u: number, radius: number, angle: number) => add(anchor, add(mul(run,u),mul(ray(angle), radius)))
  function shroud(m: Coating, a: number, b: number, inner: number, outer: number,
    lo: number, hi: number, steps: number) {
    const ring = (angle: number) => [polar(a,inner,angle),polar(a,outer,angle),polar(b,outer,angle),polar(b,inner,angle)]
    let from = ring(lo)
    p.t.face(from,edge,ray(lo-Math.PI*.5))
    for (let i=1;i<=steps;i++) {
      const angle = lo + i*(hi-lo)/steps, to = ring(angle)
      const n = ray(angle - (hi-lo)/(2*steps))
      p.t.face([from[0],from[1],to[1],to[0]],iron,mul(run,-1))
      p.t.face([from[1],from[2],to[2],to[1]],m,n)
      p.t.face([from[2],from[3],to[3],to[2]],edge,run)
      p.t.face([from[3],from[0],to[0],to[3]],seal,mul(n,-1))
      from = to
    }
    p.t.face(from,edge,ray(hi+Math.PI*.5))
  }
  return { point, polar, shroud }
}
