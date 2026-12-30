import { type Yard, ink, rib, sides, zinc } from '../../../urban/admiralty/works'
import { type Coating, X, Y, Z } from '../../../vessel/geometry'
import { pad, weld } from '../../fabric/armour'
import { amber, brass, nickel, shade } from './plant'

// Strapped transport chassis for three pressure bottles, or raw stock
// from the rolling line. Finger stops and both end sills stay on the car.
export function cradle(d: Yard, x: number, y: number, z: number, length: number, coat: Coating) {
  const { box, t, mid, fine, dry } = d
  const a = length*.5
  const n = fine ? 24 : mid ? 12 : 8
  pad(d, x, z, 19.26, length+1.699, y-.417, y+2.46, 1.43, rib, .294)
  for (const s of sides) {
    const b = z+s*(a-5.718)
    box(weld, x, y+2.578, b, 18.285, 2.423, 4.019, .351)
    for (const k of sides)
      box(d.dry ? d.spine : nickel, x+8.27*k, y+9.287, b, 2.157, 14.743, 3.377, .25)
    box(amber, x, y+16.579, b, 17.628, 1.73, 3.421, .263)
    if (!mid) continue
    box(shade, x, y+17.469, b, 10.881, .364, 2.793)
    for (const k of sides)
      box(ink, x+8.807*k, y+14.337, b, 1.548, 2.343, 3.897)
  }
  // The upper bottle nests between the lower pair. A cold-service cap
  // has a guarded relief valve. Mill stock retains its dark open bore.
  for (const j of [-1,0,1]) {
    const u = x+j*3.811, v = y + (j ? 6.07 : 12.656)
    t.pipe(coat, [u,v,z-a+.687], [u,v,z+a-1.579], 3.618, n)
    if (!mid) continue
    if (dry) {
      t.band(nickel, [u,v,z], a-1.928, a-.157, 3.533, 2.667, .174, 24, [Z,X,Y])
      t.pipe(ink, [u,v,z+a-1.84], [u,v,z+a-1.349], 2.738, n)
    } else {
      t.pipe(weld, [u,v,z+a-1.981], [u,v,z+a+.092], 3.271, n, 2.315)
      t.pipe(brass, [u,v,z+a-.12], [u,v,z+a+.646], 1.668, fine ? 12 : 8)
      t.pipe(ink,[u,v,z+a+.471],[u,v,z+a+1.024],.844,8)
    }
    if (fine) for (const k of sides) {
      const b = z + k*(a-9.542)
      t.pipe(j ? d.service : zinc,[u,v,b-.842],[u,v,b+.842],3.788,16)
    }
  }
}
