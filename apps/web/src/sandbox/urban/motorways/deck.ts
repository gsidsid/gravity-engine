import { trestleBay } from '../../citykit/mobility/ordinary/trestleBay'
import type { Trace } from '../../citykit/mobility/abrasion/places'
import { type Works } from '../../port/kit'
import type { PortTheme } from '../../berths/reserve'
import { metal } from '../../port/metalwork'
import type { Coating } from '../../vessel/geometry'
import { stock } from '../terminal/profiles'
import { roadway, serviceTube } from '../../citykit/mobility/ordinary'
import { bend, finish, ribbon as strip } from '../../citykit/mobility/ordinary/curvature'
import { zincChart } from '../../citykit/roadlights/zincChart'

const rail = metal.satin(0x777f80)
const black = metal.elastic(0x222626)
const cat = metal.turned(0xcca669)
const silver = metal.turned(0x98b1b7)

/** Open-ended constant sections. A single transverse cut shared by
 * neighbouring slices keeps all the edges watertight in a skew bend. */
export function deck(g: Works, theme: PortTheme, lod: number | 'outline', open = 0, repair = 0, profile = 0, event?: Trace) {
  const t = stock[theme],
    b = g.g
  const curve = bend(profile), first=b.pos.length, flat=b.flats.length
  function ribbon(m: Coating, z: number, y: number, v: number, h: number, nz: number, ny: number) {
    strip(g,curve,m,-18,18,z,y,v,h,[0,ny,nz])
  }
  for (const a of [-1, 1]) {
    const merge = open === a
    const heel = roadway(g, theme, lod, a, merge, !open && repair === a, curve, open||repair?undefined:event)
    // The lower web remains continuous across ramp and lift joints.
    // Only its top station changes with the curb or cut-out shoulder.
    const start = merge ? 12.4 : 13.04
    {
      const web = (fall: number) => (merge ? 12.4 + .64 * fall / .89 : 13.04)
      ribbon(t.flank, a * start, heel, a * web(.263), -.263, a, 0)
      ribbon(t.dark, a * web(.263), -.263, a * (web(.275) + .012), -.275, a, 1)
      ribbon(rail, a * (web(.275) + .012), -.275, a * (web(.381) + .012), -.381, a, 0)
      ribbon(t.dark, a * (web(.381) + .012), -.381, a * (web(.422) + .013), -.422, a, 0)
      ribbon(t.trim, a * (web(.422) + .013), -.422, a * (web(.794) + .013), -.794, a, 0)
      ribbon(t.flank, a * (web(.794) + .013), -.794, a * 13.04, -.89, a, 0)
    }
  }
  ribbon(t.dark, -7.45, -12.87, 7.45, -12.87, 0, -1)
  for (const a of [-1, 1]) {
    ribbon(t.dark, a * 13.04, -0.89, a * 11.84, -2.04, a, -1)
    ribbon(t.frame, a * 11.84, -2.04, a * 8.28, -3.15, a, -1)
    ribbon(t.dark, a * 8.28, -3.15, a * 7.45, -12.87, a, -1)
    if (theme === 'alpine') {
      // A folded soffit behind the white acoustic shell.
      ribbon(t.rib, 13.081 * a, -0.842, 12.566 * a, -2.334, a, -1)
      ribbon(t.dark, 12.566 * a, -2.334, 11.901 * a, -2.641, a, -1)
      ribbon(t.flank, 11.901 * a, -2.641, 10.303 * a, -2.377, a, -1)
    } else if (theme === 'ice') {
      // An insulated collecting duct directly below the scuppers.
      ribbon(t.rib, 11.698 * a, -2.032, 11.698 * a, -3.346, a, 0)
      ribbon(t.trim, 11.698 * a, -3.346, 11.279 * a, -3.81, a, -1)
      ribbon(t.frame, 11.279 * a, -3.81, 10.498 * a, -3.81, 0, -1)
      ribbon(t.dark, 10.498 * a, -3.81, 10.498 * a, -2.402, -a, 0)
    } else {
      ribbon(t.flank, 8.161 * a, -4.7, 8.83 * a, -5.95, a, 0)
      ribbon(t.trim, 8.83 * a, -5.95, 8.83 * a, -6.57, a, 0)
      ribbon(t.dark, 8.83 * a, -6.57, 7.928 * a, -6.78, 0, -1)
    }
    // The flange and service bores pass straight through the next
    // distance band. Individual sheaves and hangers can fall away.
    ribbon(t.rib, a * 9.24, -11.76, a * 9.24, -12.39, a, 0)
    ribbon(t.frame, a * 9.24, -12.39, a * 7.416, -12.62, a, -1)
    ribbon(t.frame, a * 9.24, -11.76, a * 7.575, -11.82, a, 1)
    for (const y of [-4, -5.03]) serviceTube(g,y,a*8.51,rail,curve,lod === 'outline' ? 4 : 14)
    if (lod === 'outline') continue
    if (!lod) {
      b.box(t.frame,[0,-4.457,8.372*a],[.54,1.672,.757])
      continue
    }
    trestleBay(g,theme,lod,a)
    // Opposed diagonals bear on the same nodes even at a curved joint.
    for (const i of [-1, 1]) {
      b.beam(t.rib, [0, -11.997, 8.65 * a], [i * 17.65, -2.4, a * 10.6], 0.69, 0.665)
      b.box(t.frame, [17.431 * i, -2.561, a * 10.621], [1.107, 0.991, 1.26])
      if (theme === 'ice') {
        b.box(t.frame, [9 * i, -2.867, 11.011 * a], [0.449, 2.147, 1.679])
        b.box(cat, [9 * i, -3.063, 11.858 * a], [0.25, 0.41, 0.034])
      } else if (theme === 'badlands') {
        b.beam(t.flank, [i * 17.34, -11.895, a * 8.226], [i * 0.862, -2.702, a * 9.362], 0.617, 0.44)
        b.box(t.flank, [i * 17.129, -11.404, a * 8.493], [1.712, 0.968, 1.235])
      } else {
        b.box(black, [7.23 * i, -2.512, 12.375 * a], [7.992, 0.241, 0.544])
        b.box(silver, [7.23 * i, -2.547, 12.654 * a], [7.331, 0.079, 0.033])
      }
      if (lod > 1) b.beam(t.frame, [0, -2.755, 9.09 * a], [i * 17.65, -12.03, a * 8.12], 0.31, 0.34)
    }
    b.box(t.frame, [0, -7.42, 8.53 * a], [0.946, 9.4, 0.71])
    b.box(t.flank, [0, -11.421, a * 8.597], [2.46, 1.15, 0.928])
    b.box(t.trim, [0, -11.453, a * 9.082], [1.94, 0.58, 0.1])
    if (lod < 2) continue
    for (const y of [-4, -5.03]) {
      for (let j = -15; j <= 15; j += 6) {
        if (Math.abs(j) === 9) continue // shared cleat on trestleBay
        b.pipe(t.frame, [j - 0.094, y, a * 8.51], [j + 0.094, y, a * 8.51], 0.31, 10)
        b.box(black, [j, y, a * 8.297], [0.14, 0.299, 0.47])
      }
    }
    const bracket = theme === 'ice' ? -3.612 : theme === 'alpine' ? -2.404 : -2.214
    for (const x of [-14, -4, 4, 14]) {
      b.box(t.frame, [x, bracket, 10.77 * a], [0.417, 0.56, 1.976])
      b.box(rail, [x, bracket - 0.308, 10.76 * a], [0.335, 0.089, 1.24])
      b.box(cat, [x, bracket - 0.356, 10.76 * a], [0.171, 0.024, 0.996])
    }
    for (let j = -2; j <= 2; j++) {
      b.pipe(rail, [j * 0.29, -11.421, a * 9.12], [j * 0.29, -11.421, a * 9.176], 0.077, 6)
    }
  }
  if (curve) {
    finish(g,curve,first)
    // Mast shoes sit on the *surveyed* centre, fixed through level
    // changes. Where the rolled median bows away, expose the inner
    // steel rebate under the shoe. Both ends disappear into the coping.
    const hand=-curve.sign
    const lip=(m:Coating,z:number,y:number,v:number,h:number,side:number,up:number)=>
      strip(g,undefined,m,-17.984,17.984,hand*z,y,hand*v,h,[0,up,hand*side])
    lip(rail,.082,1.045,.219,1.045,0,1)
    lip(t.frame,.219,1.045,.219,1.002,1,0)
    lip(t.dark,.219,1.002,.175,.958,1,-1)
    lip(t.dark,.175,.958,.082,.958,0,-1)
  }
  if(lod && lod !== 'outline')zincChart(g,theme,false,first/3,flat)
}
