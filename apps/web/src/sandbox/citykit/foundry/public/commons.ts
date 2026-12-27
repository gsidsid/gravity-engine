import type { PortTheme } from '../../../berths/reserve'
import type { Works } from '../../../port/kit'
import { metal } from '../../../port/metalwork'
import { X, Y, Z, type V, type Axes, type Coating } from '../../../vessel/geometry'
import { palette } from '../../asset.ts'

export const up: Axes = [Y, Z, X],
  front: Axes = [Z, X, Y]
export const sides = [-1, 1] as const
export const salt = metal.ceramic(0xa8a598)
export const pewter = metal.satin(0x848783)
export const bronze = metal.turned(0x9b784d)
export const rubber = metal.elastic(0x14181a)
export const chalk = metal.grit(0xbeb9ac)
export const ash = metal.grit(0x686762)
export const cedar = metal.grit(0x67513d)
export const pitch = metal.carbon(0x282e31)

// Match municipal finishes to the terminal, allowing sunbleached mineral
// panels, anodised handrails and blackened seals to occupy most of the area.
// Reserve vivid pigments for controls, caution marks and practicals.
const finishes = {
  alpine: {
    ...palette('alpine'),
    frame: pitch,
    glass: metal.glass(0x426066),
    panel: metal.enamel(0x4e6058),
    trim: metal.turned(0x998770),
    tread: metal.grit(0x494a48),
    inlay: metal.grit(0x77614c),
    accent: metal.enamel(0x975334),
    signal: metal.optic(0x9fa899),
    glow: metal.optic(0xd2b47f),
  },
  ice: {
    ...palette('ice'),
    frame: metal.satin(0x484e50),
    glass: metal.glass(0x426066),
    panel: metal.ceramic(0xa1a7a5),
    trim: metal.turned(0x848783),
    tread: metal.elastic(0x495354),
    inlay: metal.enamel(0x3d5863),
    accent: metal.amber(0xad6535),
    signal: metal.optic(0x86acae),
    glow: metal.optic(0xd1a56d),
  },
  badlands: {
    ...palette('badlands'),
    frame: metal.carbon(0x282e31),
    glass: metal.glass(0x426066),
    panel: metal.ceramic(0x775442),
    trim: metal.satin(0x987a61),
    tread: metal.grit(0x686762),
    inlay: metal.enamel(0x47494c),
    accent: metal.enamel(0xab8146),
    signal: metal.optic(0x819b93),
    glow: metal.optic(0xd1a36b),
  },
}
export function site(w: Works, theme: PortTheme, fine: boolean) {
  const m = finishes[theme]
  const ice = theme === 'ice',
    dry = theme === 'badlands'
  const slab = metal.grit(0x8b8779)
  const seat = ice ? metal.elastic(0x4b657b) : dry ? salt : cedar
  return { w, g: w.g, m, theme, fine, ice, dry, slab, seat }
}
export type Site = ReturnType<typeof site>

// Roll a solid channel around an arc in the XY plane. Keep the underside
// and the two end caps: exposed ribs are seen against the sky from below.
export function arc(
  { g }: Site,
  stock: Coating,
  [x, y, z]: V,
  r: number,
  thickness: number,
  depth: number,
  count: number,
  start = 0,
  end = Math.PI,
) {
  const point = (a: number, s: number, d: number): V => [
    x + (r + s * thickness * 0.5) * Math.cos(a),
    y + (r + s * thickness * 0.5) * Math.sin(a),
    z + depth * d * 0.5,
  ]
  for (let k = 0; k < count; k++) {
    const a = start + ((end - start) * k) / count,
      b = start + ((end - start) * (k + 1)) / count,
      c = (a + b) * 0.5
    for (const s of sides) {
      g.face([point(a, s, -1), point(a, s, 1), point(b, s, 1), point(b, s, -1)], stock, [
        s * Math.cos(c),
        s * Math.sin(c),
        0,
      ])
      g.face([point(a, -1, s), point(a, 1, s), point(b, 1, s), point(b, -1, s)], stock, [0, 0, s])
    }
  }
  for (const s of sides) {
    const a = s < 0 ? start : end
    g.face([point(a, -1, -1), point(a, 1, -1), point(a, 1, 1), point(a, -1, 1)], stock, [
      -s * Math.sin(a),
      s * Math.cos(a),
      0,
    ])
  }
}
