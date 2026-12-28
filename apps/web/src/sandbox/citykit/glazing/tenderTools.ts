// Small pressed-metal details on the airborne survey tender. +X is the
// nose. All azimuths use the same upright axes as the nacelle revolutions.
import type { Airframe } from '../../view/airframe'
import { type Axes, type Coating, type V, add, mul, Y, X, Z } from '../../vessel/geometry'
import { flightPaint as p } from '../../vessel/paint'
import { castText } from '../letterpress/cast'

export const vertical: Axes = [Y, Z, X]
export const radial = (a: number): V => [Math.sin(a), 0, Math.cos(a)]
export const tangent = (a: number): V => [Math.cos(a), 0, -Math.sin(a)]
export const hands = [-1, 1] as const
export const forged: Coating = [0x555a58, .512, .638]
export const shoe: Coating = [0x848985, .487, .69]
export const eroded: Coating = [0x746e60, .532, .548]
export const cloth: Coating = [0x343c40, .63, .216]
export const ceramic: Coating = [0xc1beb0, .612, .113]
export const witness: Coating = [0xdbab59, .563, .135]
export const boot: Coating = [0x151819, .709, .122]

// The head is backed by a dark annulus. Its perimeter enters the panel,
// and a smaller broached face ends flush with the shoulder.
export function keeper(g: Airframe, at: V, r: number, axes: Axes = vertical) {
  g.turn(boot, at, [[-.9*r, r], [.024*r, r], [.087*r, .796*r], [.087*r, .58*r]], 8, axes)
  g.turn(p.zinc, at, [[-.28*r, .73*r], [.11*r, .73*r], [.19*r, .58*r], [.19*r, .285*r]], 6, axes)
  g.turn(p.carbon, at, [[.188*r, .32*r], [.049*r, .292*r], [.049*r, 0]], 6, axes)
}

/** Raised ink. right and up follow the printed panel as it turns. */
export function stencil(g: Airframe, at: V, [n,right,up]: Axes, words: string,
  w: number, h: number, ink: Coating) {
  castText(g,'flight',words,w,h,ink,n,(u,v,z)=>
    add(at,add(add(mul(right,u),mul(up,v)),mul(n,.0019+z))),.0037,ink,true)
}
