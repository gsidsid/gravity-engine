import { bladeSurface, wood } from './tissue.ts'
import { palette } from '../../asset.ts'
import type { Works } from '../../../port/kit'
import { metal } from '../../../port/metalwork'
import type { PortTheme } from '../../../berths/reserve'
import {
  X,
  Y,
  Z,
  add,
  mul,
  sub,
  cross,
  unit,
  tau,
  type V,
  type Axes,
  type Coating,
} from '../../../vessel/geometry'

export const up: Axes = [Y, X, [0, 0, -1]]
export const out: Axes = [Z, X, Y]
export const sides = [-1, 1] as const
export const earth = metal.grit(0x463731)
export const bark = metal.grit(0x5b4133)
export const steel = metal.satin(0xb0b5ac)
export const bronze = metal.turned(0xb58043)
export const gold = metal.enamel(0xae743f)

// Waxy shoulders catch the sun, while the shaded underside is diffuse.
const foliage = {
  alpine: [0x21382c, 0x3a512c, 0x526c3b, 0x818d53, 0x874133, 0xc7b282],
  ice: [0x253835, 0x354c44, 0x506553, 0x818e63, 0x89696b, 0xc7b9a1],
  badlands: [0x33372d, 0x535839, 0x7c7c52, 0x9d9052, 0xa65a2e, 0xbd9957],
}
export function planting(w: Works, theme: PortTheme, fine: boolean) {
  const [dark, mid, light, fresh, flesh, bloom] = foliage[theme]
  return {
    w,
    g: w.g,
    m: palette(theme),
    fine,
    theme,
    ice: theme === 'ice',
    dust: theme === 'badlands',
    leaves: [metal.grit(dark), metal.grit(mid), metal.grit(light), metal.grit(fresh)],
    fruit: metal.enamel(flesh),
    bloom: metal.grit(bloom),
  }
}
export type Bed = ReturnType<typeof planting>
export const polar = (a: number, radius: number, y: number): V => [
  radius * Math.cos(a),
  y,
  radius * Math.sin(a),
]
export const between = (a: V, b: V, t: number) => add(a, mul(sub(b, a), t))

// Local variation remains stable when an instance changes detail.
export function shade([rgb, rough, stock]: Coating, gain: number): Coating {
  const c = (v: number) => Math.min(255, Math.round(v * gain))
  return [(c((rgb >> 16) & 255) << 16) | (c((rgb >> 8) & 255) << 8) | c(rgb & 255), rough, stock]
}

// Sweep one continuous taper over a bent woody stem. The same section belongs
// to both segments at an elbow, without the exposed end caps of joined pipes.
type Joint = [at: V, radius: number]
export function branch({ g, fine }: Bed, material: Coating, n: number, ...nodes: Joint[]) {
  if (fine && n >= 7) return wood(g, material, nodes, n)
  let last: V[] = []
  let edge: V = X
  for (let j = 0; j < nodes.length; j++) {
    const [p, r] = nodes[j]
    const d = unit(sub(nodes[Math.min(nodes.length - 1, j + 1)][0], nodes[Math.max(0, j - 1)][0]))
    if (!j && Math.abs(d[0]) > 0.9) edge = Z
    const v = unit(cross(d, edge))
    edge = cross(v, d)
    const ring: V[] = []
    for (let i = 0; i < n; i++) {
      const a = (tau * i) / n
      ring.push(add(p, add(mul(edge, r * Math.cos(a)), mul(v, r * Math.sin(a)))))
    }
    if (!j) g.face(ring, material, mul(d, -1))
    else
      for (let i = 0; i < n; i++) {
        const k = (i + 1) % n
        g.face([last[i], last[k], ring[k], ring[i]], material, sub(ring[i], p))
      }
    if (j === nodes.length - 1) g.face(ring, material, d)
    last = ring
  }
}

// A folded blade has a midrib, two outer margins and an underside. A single
// triangular cross section at street distance retains the slim side profile.
// Varying the peak along its length produces both broad petals and thin sedges.
export function blade(
  { g, fine, dust }: Bed,
  colour: Coating,
  underside: Coating,
  base: V,
  a: number,
  reach: number,
  rise: number,
  arch: number,
  width: number,
  shoulder = 0.46,
  full = fine,
  broad = false,
) {
  if (full) return bladeSurface(g, base, a, reach, rise, arch, width, shoulder, colour, underside, dust)
  const lateral = polar(a + Math.PI / 2, 1, 0)
  const phase = base[0] * 4.55 + base[1] * 8.966 + base[2] * 13.61 + a * 1.73
  const gain = 0.99 + Math.sin(phase) * 0.156
  const wax = shade(colour, gain)
  const tip = add(base, polar(a, reach, rise))
  const section = (t: number, span: number): V[] => {
    const center = add(base, polar(a, reach * t, rise * t + 4 * arch * t * (1 - t)))
    const drift = broad ? 0.46 * Math.sin(phase) + 0.116 * Math.cos(8 * t) : Math.cos(phase) * 0.33
    const at = add(center, mul(lateral, drift * width * Math.sin(t * Math.PI)))
    const up = unit(cross(lateral, polar(a, reach, rise + 4 * arch * (1 - 2 * t))))
    const roll = broad
      ? 0.51 * Math.sin(phase * 1.188 + t * 2.4)
      : 0.326 * Math.sin(phase * 1.33 + 1.8 * t)
    const side = add(mul(lateral, Math.cos(roll)), mul(up, Math.sin(roll)))
    const rib = add(mul(up, Math.cos(roll)), mul(lateral, -Math.sin(roll)))
    return [sub(at, mul(side, span)), add(at, mul(rib, span * 0.31)), add(at, mul(side, span * 0.915))]
  }
  // Broad mature leaves support the silhouette above both tree arms.
  // Follow both shoulders of those leaves even at street distance.
  const ring = broad ? section(0.321, width * 0.941) : section(shoulder, width)
  const end = broad ? section(0.661, width * 0.879) : ring
  const face = (v: V[], m: Coating) => g.face(v, m, cross(sub(v[2], v[0]), sub(v[1], v[0])))
  for (let j = 0; j < 3; j++) {
    const k = (j + 1) % 3
    const m = j === 2 ? underside : wax
    face([base, ring[j], ring[k]], m)
    if (broad) {
      face([ring[j], end[j], end[k]], m)
      face([ring[j], end[k], ring[k]], m)
    }
    face([end[j], tip, end[k]], m)
  }
}

// Wall-facing controls sit on studs. Water and power services can be traced
// back from a fixture to an exposed connection, including at street detail.
export function junction({ g, m, fine }: Bed, x: number, y: number, z: number) {
  g.box(m.frame, [x, y, z], [0.47, 0.251, 0.117], fine ? 0.017 : 0)
  g.box(m.glass, [x - 0.062, y, z + 0.059], [0.257, 0.153, 0.016])
  g.box(m.signal, [x - 0.084, y + 0.017, z + 0.068], [0.165, 0.033, 0.008])
  g.pipe(m.accent, [x + 0.145, y, z + 0.049], [x + 0.145, y, z + 0.084], 0.057, fine ? 12 : 7)
  if (fine) {
    g.box(m.trim, [x + 0.147, y, z + 0.088], [0.016, 0.068, 0.014])
    for (let i = 0; i < 3; i++)
      g.box(
        i === 1 ? m.glow : m.trim,
        [x - 0.142 + 0.054 * i, y - 0.035, z + 0.069],
        [0.037, 0.012, 0.009],
      )
  }
}
