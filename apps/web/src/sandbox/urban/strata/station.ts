import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { type V, type Coating, add, mul, sub } from '../../vessel/geometry'
import { stock } from '../terminal/profiles'
import sizes from '../strata.json' with { type: 'json' }

export type Use = 'home' | 'shop' | 'mill' | 'works' | 'lobby' | 'glass' | 'lock' | 'bank'
export type Pane = [V, V, V, V]
export const down: V = [0, -1, 0],
  left: V = [-1, 0, 0],
  rear: V = [0, 0, -1]
export const signs = [-1, 1]
export const stainless = metal.satin(0x9da2a0)
export const seal = metal.elastic(0x17272a)
export const warm = metal.optic(0xfac07c)
export const reed = metal.grit(0x9d7347)
export const line = metal.enamel(0xbc5134)
export const chalk = metal.ceramic(0xd5d3c6)
export const programmes: [string, number][] = [
  ['River Market', 12],
  ['Hull Works', 15],
  ['Upper Basin', 18],
  ['Three Wells', 14],
  ['Arena', 22],
  ['Transit Slip', 16],
  ['Forum', 11],
  ['Breakwater', 19],
]

export function drawing(g: Works, theme: PortTheme, id: number, lod: number) {
  const [u, v, height] = sizes[id]
  const [name, plinth] = programmes[id]
  const ice = theme === 'ice',
    dry = theme === 'badlands'
  const p = stock[theme]
  const concrete = metal.grit(ice ? 0xbec6c8 : dry ? 0xa08265 : 0xb2b8b3)
  const bearing = metal.grit(ice ? 0x87939a : dry ? 0x76513e : 0x6c7978)
  const walk = metal.grit(ice ? 0x60717a : dry ? 0x654a41 : 0x616d67)
  const iron = metal.carbon(ice ? 0x343e4c : dry ? 0x4c3631 : 0x304042)
  const screen = metal.glass(ice ? 0x533427 : dry ? 0x323739 : 0x1d3942)
  const accent = ice ? metal.amber(0xda7229) : dry ? metal.enamel(0xa64c34) : metal.enamel(0x286858)
  const band = dry ? metal.amber(0xd4973d) : ice ? metal.enamel(0x726252) : metal.enamel(0x579483)
  const glow = ice ? warm : dry ? metal.optic(0xff9c4f) : metal.optic(0x94dfcf)
  return {
    g,
    t: g.g,
    p,
    theme,
    id,
    lod,
    ice,
    dry,
    u,
    v,
    height,
    name,
    plinth,
    mid: lod > 0,
    fine: lod === 2,
    concrete,
    bearing,
    walk,
    iron,
    screen,
    accent,
    band,
    glow,
  }
}
export type District = ReturnType<typeof drawing>

export function mix(a: V, b: V, t: number): V {
  return add(a, mul(sub(b, a), t))
}
export function length(a: V, b: V) {
  return Math.hypot(...sub(a, b))
}
export function point(q: Pane, x: number, y: number) {
  return mix(mix(q[3], q[2], x), mix(q[0], q[1], x), y)
}
export function outward(n: V): V {
  return [-n[0], -n[1], -n[2]]
}

// A die cut to a trapezoid. Both rings have the same number of points.
// Each return can lean independently without introducing a warped quad.
export function link(b: District, a: Pane, c: Pane, m: Coating[], normals: V[]) {
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4
    const q = [a[i], a[j], c[j], c[i]]
    b.t.face(q, m[i % m.length], normals[i])
  }
}
