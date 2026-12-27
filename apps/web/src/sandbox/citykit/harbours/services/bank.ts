import { type Yard, ink, rib, sides } from '../../../urban/admiralty/works'
import { pad, weld } from '../../fabric/armour'
import { returnWall } from '../reveal'
import { amber, brass, inspection, nickel, porcelain, riser, shade, tag, walk } from './plant'
import { breaker } from './switchgear'

const circuit = [
  [-1051, 'oil'], [-1008, 'oil'], [-965, 'rectifier'], [-922, 'vacuum'],
  [-823, 'vacuum'], [-779, 'oil'], [-731, 'rectifier'],
] as const

/** The middle gantry rises over the inner bus. Every jumper spans a
 * single pair of terminals, leaving a visible break through each tank. */
export function feeder(d: Yard, s: number) {
  const { t, box, mid, fine } = d
  const x = -3470 + s*14.3
  for (const [z, kind] of circuit)
    breaker(d, x, -158, z, kind === 'rectifier' ? d.spine : d.service, kind)
  const y = -131.674
  for (let j=0; j<=circuit.length; j++) {
    const u = x + s*(j % 2 ? 4.63 : -4.63)
    const a = j === 0 ? -1081 : circuit[j-1][0]
    const b = j === circuit.length ? -703 : circuit[j][0]
    t.pipe(brass, [u,y,a], [u,y,b], 1.036, fine ? 14 : 7)
    if (mid) {
      for (const z of [a+4.25, b-4.25])
        t.pipe(weld, [u,y,z-1.148], [u,y,z+1.148], 1.432, fine ? 14 : 8)
      if (b-a > 75) {
        const z = (a+b)/2
        t.pipe(ink, [u,y,z-5.175], [u,y,z+5.175], 1.513, 12)
        for (const k of sides)
          t.pipe(amber, [u,y,z+3.76*k-.788], [u,y,z+3.76*k+.788], 1.624, 12)
      }
    }
    if (j !== 0 && j !== circuit.length) continue
    const z = j === 0 ? a : b
    pad(d, u, z, 11.74, 12.673, -158.409, -145.602, 1.587, d.spine, .438)
    t.pipe(porcelain,[u,-146.636,z],[u,y,z],2.092,fine ? 16 : 8)
    box(weld, u, y, z, 5.793, 4.663, 5.826, .783)
    if (!mid) continue
    for (let k=0; k<5; k++)
      t.pipe(k === 3 ? amber : rib, [u,-145.29+k*2.186,z],[u,-144.47+k*2.186,z],2.943,fine ? 12 : 8)
    box(shade, u, -151.715, z+6.012, 7.647, 8.66, 1.196, .306)
    box(d.light, u, -150.092, z+6.79, 3.933, .947, .708)
  }

  // Cold return and maintenance path run on the narrow strip outside
  // the insulators. Straps align with the trough floor and side lights.
  const outer = returnWall(d, -3470 + s*36, -883, s < 0 ? -1 : 1)
  const u = -3470 + s*33.411
  t.pipe(rib, [u,-174.263,-1143], [u,-174.263,-629], 3.961, fine ? 20 : 9)
  if (!mid) return
  walk(outer, 0, -157.497, -2.492, 529)
  tag(outer, 'GRID', 0, -164.344, 0, 36.85, 8.62)
  for (const z of [-1051,-965,-779,-708])
    inspection(outer, -s*(z+883), -164.471, 0, 14.213)
  for (const z of [-1131,-1077,-1024,-971,-918,-857,-804,-751,-698,-645]) {
    box(weld,u,-169.027,z,7.273,15.886,4.786,.621)
    t.pipe(nickel,[u,-174.263,z-3.186],[u,-174.263,z+3.186],4.859,fine?18:10)
    if (fine) {
      box(amber, u+3.446*s,-164.213,z,1.154,3.482,3.431)
      t.pipe(d.spine,[u,-174.263,z-1.537],[u,-174.263,z+1.537],5.117,16)
    }
  }
}

/** Paired tie rods, shoe, shear collars and clamp plates on a plumb
 * hanger. The crosshead clears both live pole positions by over 7 m. */
export function suspension(d: Yard, x: number, z: number, s: number) {
  const { t, box, mid, fine } = d
  box(d.service, x, -38, z, 12.7, 248, 17.1, 1.12)
  box(d.spine, x, 79.73, z, 21.28, 14, 33.41, 2.17)
  t.beam(weld, [x, -96.41, z], [x - s*22, -118.41, z], 6.18, 9.363, .641)
  box(rib, x, -148.813, z, 17.384, 21.593, 22.37, 1.477)
  if (!mid) return
  riser(d, x + s*6.624, z - 4.77, -146, 77, 2.197, nickel)
  box(ink, x+s*6.32, -35.09, z + 3.703, 3.688, 216.339, 6.541, .782)
  box(d.lip, x+s*8.084, -33.478, z + 4.62, .954, 213.069, 2.912)
  for (const [j, y] of [-139.691, -91.811, -49.7, -14.07, 21, 56.041].entries()) {
    box(weld, x, y, z, 19.025, 6.137, 19.681, .844)
    box(j === 0 || j === 4 ? amber : d.spine, x+s*9.471, y, z, .933, 3.779, 14.873, .296)
    if (fine) for (const k of sides)
      t.pipe(nickel,[x+s*9.417,y,z+k*5.42],[x+s*10.428,y,z+k*5.42],1.071,6)
  }
  if (fine) {
    const front = returnWall(d, x+s*8.692, z, s < 0 ? -1 : 1)
    inspection(front, 0, -148.267, 0, 9.42)
    for (const k of sides)
      box(nickel, x+k*4.09, -33.019, z+8.531, 1.54, 222.077, 1.127)
  }
}
