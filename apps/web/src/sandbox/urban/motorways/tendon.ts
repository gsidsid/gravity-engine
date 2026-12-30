import { diagonal, needle, runningFlange } from '../../citykit/mobility/ordinary/shearPlate'
import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import type { Coating } from '../../vessel/geometry'
import { stock } from '../terminal/profiles'

const cleat = metal.satin(0x6b787a)
const key = metal.turned(0xb4afa0)
const pad = metal.elastic(0x24292a)
const marker = metal.optic(0xffae58)

/** Twin post-tensioned chords. A splice and thrust diaphragm receive
 * the diagonal webs at the centre of every fabricated panel. All long
 * runs have the same open cut on the adjoining skew piece. */
export function tendon(g: Works, theme: PortTheme, lod: number) {
  const b = g.g,
    t = stock[theme]
  function skin(m: Coating, z: number, y: number, v: number, h: number, side: number, up: number) {
    b.face(
      [
        [-18, y, z],
        [18, y, z],
        [18, h, v],
        [-18, h, v],
      ],
      m,
      [0, up, side],
    )
  }
  for (const a of [-1, 1]) {
    skin(t.frame, a * 4.42, 0.85, a * 5.994, 0.85, 0, 1)
    if (!lod) skin(t.flank, a * 5.994, 0.85, a * 6.25, -0.69, a, 0)
    else runningFlange(g,theme,lod,a)
    skin(t.dark, a * 6.25, -0.69, a * 5.62, -1.24, a, -1)
    skin(t.frame, a * 5.62, -1.24, a * 4.489, -1.24, 0, -1)
    skin(t.dark, a * 4.489, -1.24, a * 4.42, 0.85, -a, 0)
    if (!lod) continue
    b.box(t.rib, [0, -0.226, a * 5.33], [2.648, 2.56, 2.222], 0.223)
    b.box(t.frame, [0, -0.344, a * 6.404], [1.887, 1.109, 0.136], 0.051)
    b.box(marker, [0, -0.547, a * 6.47], [0.817, 0.133, 0.059])
    if (lod < 2) continue
    for (const i of [-1, 1]) {
      b.box(cleat, [i * 1.016, -0.368, a * 5.353], [0.178, 2.269, 2.212], 0.045)
      for (const h of [-0.66, -0.369, -0.078]) {
        b.pipe(key, [i * 0.609, h, a * 6.456], [i * 0.609, h, a * 6.513], 0.072, 6)
      }
      b.box(pad, [i * 11.1, 0.913, a * 5.122], [0.423, 0.26, 1.155])
      b.box(cleat, [i * 11.1, 1.117, a * 5.13], [0.194, 0.394, 1.081], 0.057)
    }
    // Fibre enters the box girder through a boot before each movement
    // joint. The service loop between spans lives inside the girder.
    // No dangling end profile when the adjacent detail is still loading.
    const fibre = (m: Coating,z:number,y:number,v:number,h:number,hint:number) => {
      const shoe=(x:number,d:number,p:number)=>[x,p,a*d] as [number,number,number]
      const inner=17.193
      b.face([shoe(-inner,z,y),shoe(inner,z,y),shoe(inner,v,h),shoe(-inner,v,h)],m,[0,hint,-a])
      for(const hand of [-1,1]){
        const outer=17.739*hand
        b.face([shoe(hand*inner,z,y),shoe(outer,z+.391,y),shoe(outer,v+.391,h),shoe(hand*inner,v,h)],
          m,[hand,hint,-a])
      }
    }
    fibre(pad,4.463,.337,4.094,.337,1)
    fibre(cleat,4.094,.337,4.094,-.159,0)
    fibre(t.dark,4.094,-.159,4.463,-.159,-1)
    for (const x of [-14, -6, 6, 14]) {
      b.box(t.rib, [x, 0.079, a * 4.337], [0.129, 0.592, 0.639], Math.abs(x) > 10 ? 0 : 0.035)
    }
  }
  if (lod) {
    b.box(t.frame, [0, -0.026, 0], [1.603, 1.262, 9.761], 0.124)
    // Transfer each half independently into the transverse diaphragm.
    for (const a of [-1, 1]) b.beam(t.rib, [a*.627, -.214, a*.1714], [a*17.91, -.321, a*4.896], .386, .424)
  }
}

/** A pair of web diagonals always terminate at the corresponding
 * diaphragm above. The depth changes with the actual panel sag. */
export function web(g: Works, theme: PortTheme, lod: number) {
  const b = g.g,
    t = stock[theme]
  for (const a of [-1, 1]) {
    for (const i of [-1, 1]) {
      if (lod) {
        diagonal(g,theme,lod,a,i)
        continue
      }
      const top = 17.68 * i
      b.loft(
        t.rib,
        [
          [Math.min(0, top), 0.71, 0.458, 0, i > 0 ? -16 : 0.027],
          [Math.max(0, top), 0.71, 0.458, 0, i < 0 ? -16 : 0.027],
        ],
        [0, 0, a * 5.28],
      )
    }
    if (!lod) continue
    b.box(t.frame, [0, -7.845, a * 5.211], [0.472, 16.288, 0.534])
    b.beam(t.flank, [0, -15.548, a * 5.08], [0, 0.265, a * 0.498], 0.386, 0.433)
    if (lod > 1) needle(g,theme,a)
  }
}
