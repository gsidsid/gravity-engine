import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import type { Axes, Coating, V } from '../../vessel/geometry'
import type { Brand, Skin } from './plan'

export const black = metal.elastic(0x161c20)
export const cast = metal.carbon(0x333a3e)
export const nickel = metal.satin(0x868e8d)
export const plate = metal.satin(0x495055)
export const door = metal.enamel(0x505455)
export const asphalt = metal.asphalt(0x313539)
export const pearl = metal.stripe(0xcec9b8)
export const clay = metal.tactile(0xbe873f)
export const window = metal.glass(0x14222b)
export const amber = metal.optic(0xffb456)
export const red = metal.optic(0xfa543e)

const colours = {
  serevin: [0x65504b,0x6e5650,0x917d72,0x30262a,0xae8b77,0xd7c9b9,0xf9b9ae],
  tenrib: [0x423d37,0x815036,0x664535,0x222426,0xcc8428,0x8d6042,0xffac3f],
  vaulsh: [0x374046,0x3a4247,0x252b30,0x141c21,0xa72b25,0x535c5d,0xff4d43],
}
export function shop(g: Works, theme: PortTheme, id: Brand, lod: number) {
  const [a,b,c,d,e,f,k] = colours[id]
  const m: Record<Skin,Coating> = {
    stone: metal.grit(a), stanchion: metal.enamel(b), armour: metal.carbon(c),
    lining: metal.carbon(d), band: metal.enamel(e), jacket: metal.ceramic(f),
  }
  const climate = theme === 'alpine' ? metal.satin(0x788481) :
    theme === 'ice' ? metal.ceramic(0xb1bbc0) : metal.grit(0x875e46)
  return { t: g.g, theme, id, lod, fine: lod === 2, m, climate, lens: metal.optic(k) }
}
export type Shop = ReturnType<typeof shop>

// The tangent is +X, the outward radial axis +Z. Dimensions along a
// chord and the stop-line arrows share this exact frame.
export function frame(q: Shop, a: number, x = 0, y = 0, z = 0) {
  const s = Math.sin(a), c = Math.cos(a)
  const axes: Axes = [[c,0,-s],[0,1,0],[s,0,c]]
  const at = (u: number, h: number, v: number): V => [x+c*u+s*v,y+h,z-s*u+c*v]
  const box = (m: Coating, u: number, h: number, v: number, w: number, d: number, l: number, cut=0) =>
    q.t.box(m, at(u,h,v), [w,d,l], cut, axes)
  return { at, axes, box }
}
