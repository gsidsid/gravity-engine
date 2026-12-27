import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { X, Y, Z, type Coating, type V } from '../../vessel/geometry'
import { corporateFace } from '../companies/face'
import type { Contract } from './survey'
import plots from '../../urban/precincts/sizes.json' with { type: 'json' }

export const deck = .4
export const sides = [-1, 1] as const
export const iron = metal.carbon(0x353937)
export const coal = metal.carbon(0x202425)
export const zinc = metal.satin(0x93948b)
export const rope = metal.cord(0x363531)
export const bronze = metal.grit(0x83573d)
export const hazard = metal.enamel(0xe3a839)
export const bone = metal.ceramic(0xcfc8b4)
export const chalk = metal.optic(0xffdeac)
export const stop = metal.optic(0xff3916)
export const prism = metal.glass(0x193139)

export function bench(g: Works, theme: PortTheme, f: Contract, lod: number) {
  const [u, v, h] = plots[f - 102]
  const ice = theme === 'ice', dust = theme === 'badlands'
  const post = metal.satin(ice ? 0x676e72 : dust ? 0x584a41 : 0x545854)
  const mix = metal.grit(ice ? 0xa1a7a3 : dust ? 0x9d8a75 : 0x969486)
  const joint = metal.grit(ice ? 0x646b6a : dust ? 0x6c5d50 : 0x646361)
  const coat = metal.enamel(ice ? 0x536774 : dust ? 0x994a2d : 0x345552)
  const fleet = metal.enamel(f === 110 ? 0xbe5628 : f === 103 ? 0xe29225 : 0xce8720)
  const t = g.g
  // All slab measurements refer to the finished surface, including
  // the haunch. Clipped corners run plumb through the entire thickness.
  function slab(m: Coating, x: number, z: number, y: number, w: number, d: number, thick: number, cut = 0) {
    if (cut > 0) t.loft(m, [[y - thick, d * .5, w * .5, cut], [y, d * .5, w * .5, cut]], [x, 0, z], [Y, Z, X])
    else t.box(m, [x, y - thick * .5, z], [w, thick, d])
  }
  const box = (m: Coating, x: number, y: number, z: number, w: number, height: number, d: number, bevel = 0) =>
    t.box(m, [x, y, z], [w, height, d], bevel)
  const rod = (m: Coating, a: V, b: V, r: number, s = r) => t.beam(m, a, b, r, s)
  // Lettering is mounted into the frame, no floating advertisement plane.
  const kern = (x: number, y: number, z: number, w: number, height: number, side = 1) => {
    box(coal, x, y, z, w, height, .46, lod ? .15 : 0)
    corporateFace(g, 1, [x, y, z + side * .23], [side, 0, 0], [0, 0, side], w * .89, height * .79, lod)
  }
  return { g, t, u, v, h, f, ice, dust, post, mix, joint, coat, fleet, lod, fine: lod > 1, slab, box, rod, kern }
}
export type Yard = ReturnType<typeof bench>

/** Reusable edge protection. Put the guard inside the slab edge so
 * posts bear on the concrete, with a kick plate under the top rail. */
export function rail(q: Yard, x: number, y: number, z: number, length: number, turn = false, m = hazard) {
  const { box, fine } = q
  const n = Math.ceil(length / (fine ? 3.6 : 7.4))
  const beam = (a: number, b: number, w: number, h: number, d: number, p: Coating) =>
    box(p, turn ? x : x + a, y + b, turn ? z + a : z, turn ? d : w, h, turn ? w : d)
  beam(0, 1.18, length + .14, .102, .093, m)
  if (fine) beam(0, .59, length, .054, .061, zinc)
  for (let j = 0; j <= n; j++) beam(length * (j / n - .5), .591, .109, 1.182, .12, iron)
}

/** Obstruction bead on the steel tip or top plate. */
export function bead(q: Yard, x: number, y: number, z: number) {
  q.box(coal, x, y + .18, z, .72, .37, .712, q.fine ? .082 : 0)
  q.box(stop, x, y + .615, z, .5, .5, .49, q.fine ? .145 : 0)
  q.g.lamp([x, y + .68, z], 0xff421b, 3.45, 1)
}
