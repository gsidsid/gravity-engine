import { metal } from '../../../port/metalwork'
import type { Coating } from '../../../vessel/geometry'
import { type Yard, front } from '../works'

export const porcelain = metal.ceramic(0xeee2bf)
export const brass = metal.amber(0xd69039)
export const marine = metal.enamel(0x28595d)
export const shade = metal.carbon(0x1a282d)
export const running = metal.optic(0xffcb80)
export const ice = metal.optic(0xacede5)

// Inlaid face of a sign, or the lit face of a linear lens. The return
// includes the real mounting recess, so the lens needs no second cap.
export function strip(d: Yard, m: Coating, x: number, y: number, z: number, w: number, h: number) {
  const a=x-w*.5,b=x+w*.5,l=y-h*.5,u=y+h*.5
  d.t.face([[a,l,z],[b,l,z],[b,u,z],[a,u,z]],m,front)
}
