import { type District, code, pane } from '../../urban/citadels/shop'
import { tile } from '../../port/kit'
import { charcoal, zinc, sides, steel, iron, folded } from '../crown/shop'
import { type Yard, slot } from './bench'

// A recessed observation light, measured from the wall plane. The inner
// frame abuts the sheet. The longer metal hood is on the weather side and
// casts a real shadow on the glass. The glass itself remains a surveyed pane.
export function lightwell(a: Yard, x: number, y: number, z: number, w: number, h: number,
  throwDepth: number, id: number = tile.transit) {
  const { site:b, block, near, lod } = a
  const t = Math.min(.81,h*.098)
  const e = throwDepth * .5
  pane(b,x,y,z+.173,w,h,id)
  block(iron,x,y-h*.5,z+e*.741,w+t*1.93,t,e*1.482+.33)
  block(b.frame,x,y+h*.5,z+e,w+t*2.75,t*1.36,throwDepth+.47)
  for (const s of sides)
    block(b.line,x+s*w*.5,y,z+e*.71,t*1.797,h+.111,e*1.42+.229)
  if (!lod) return
  const n = Math.ceil(w/(a.hot?7.79:a.cold?12.113:9.89))
  for (let j=1;j<n;j++) {
    const u = x+w*(j/n-.5)
    block(j%4?charcoal:b.flank,u,y,z+.416,j%4?.282:.819,h+.251,1.142)
    if (near) block(zinc,u,y,z+1.041,.134,h-.34,.216)
  }
  const rows = Math.floor(h/4.366)
  for(let i=1;i<rows;i++) block(b.frame,x,y+h*(i/rows-.5),z+.267,w-.61,.438,.912)
  if(near) {
    block(steel,x,y+h*.5+t*.519,z+throwDepth+.222,w+t*2.132,.241,.217)
    block(charcoal,x,y+h*.5-t*.679,z+throwDepth*.787,w-2.481,.276,.781)
    block(a.light,x,y+h*.5-t*.844,z+throwDepth*.811,w-2.863,.16,.309)
  }
}

// Retain the original floor plus both projector sockets. The measured
// 196 m roof plate crosses the cut-outs between the occupied rooms.
export function headworks(a: Yard) {
  const { site:b, block, lod, near } = a
  if (a.cold) {
    // Two low winter shift halls behind one thick wind seal. The
    // through-corridor on the back sits deeper than either watch room.
    block(b.frame,-55,254.136,-59.131,195.114,12.614,29.411)
    block(iron,-55,249.547,-31.136,194.776,3.248,42.239)
    for (const x of [-104,-6]) {
      folded(a,x-45.713,x+45.713,[
        [-47,249.14,b.rib],[-47,261.49,b.frame],[-10.861,261.49,b.frame],
        [-8.14,258.769,b.shell],[-8.14,251.723,b.trim],[-10.723,249.14,b.rib],
      ],b.shell)
      lightwell(a,x,255.19,-8.14,73.37,5.376,2.366,tile.ribbon)
      if(lod)for(const s of sides) {
        block(b.flank,x+s*41.933,255.37,-9.779,4.67,12.992,8.195)
        if(near)block(zinc,x+s*41.933,255.23,-5.597,1.157,12.167,.489)
      }
    }
    block(b.trim,-55,254.676,-29.234,6.879,13.553,36.247)
    block(b.shell,-55,261.463,-42,195.892,1.074,63.064)
  } else {
    // Three flood watch stations and an open maintenance arcade.
    // The bridge behind them keeps the two beacon crews in contact.
    block(b.frame,-55,255.837,-60.136,194.782,9.835,25.144)
    const bays = [[-130.663,39.117],[-61.447,62.511],[14.219,48.715]]
    for(const [x,w] of bays) {
      block(b.rib,x,254.279,-32.695,w,12.912,38.878)
      block(b.line,x,249.841,-24.484,w+1.335,3.313,25.904)
      lightwell(a,x,255.55,-13.256,w-5.991,6.718,3.359,tile.transit)
    }
    for (const x of [-101.797,-21.514]) {
      block(b.frame,x,254.097,-32.916,4.281,12.527,34.583)
      if(lod)block(zinc,x,253.887,-15.263,1.461,12.091,1.366)
    }
    block(steel,-55,261.134,-42,195.772,1.732,63.661)
    block(charcoal,-55,259.823,-11.743,195.04,1.794,4.776)
    if(lod)block(b.line,-55,260.128,-9.284,194.731,.815,.617)
  }
}

// Keep the existing lower, continuous officers' level. Fit the mechanisms
// to its two unused sections of wall outside the 65 m central intake.
export function returns(a: Yard) {
  const { site:b, block, cold, lod, near } = a
  if (cold) {
    block(b.rib,-53,237.1,-7.679,173.941,8.621,3.924)
    slot(a,-53,237.228,-5.711,133.727,6.21)
    block(iron,-53,242.188,-5.868,183.976,2.093,5.362)
    if(lod)for(const x of [-122,-88,-8,19]) {
      block(b.frame,x,231.91,-7.769,4.271,25.245,5.706)
      block(b.trim,x,230.943,-4.972,1.524,21.32,.473)
    }
  } else {
    for (const [x,w] of [[-112,49],[8,35]]) {
      block(b.line,x,229.941,-8.173,w,21.773,2.493)
      lightwell(a,x,232.234,-6.9265,w-6.737,9.942,4.118,tile.offices)
      if (lod) slot(a,x,222.982,-6.841,w-8.337,3.534)
    }
    block(iron,-53,239.317,-7.823,73.611,4.762,3.413)
    if(lod)for (const x of [-81,-61,-26])
      block(near?zinc:b.trim,x,239.097,-5.949,4.721,3.687,1.065)
  }
  if (!near) return
  for(const s of sides) {
    const x = -55+s*80.036
    block(b.frame,x,230.311,-8.233,2.766,19.578,3.923)
    block(steel,x,229.782,-6.227,.819,16.334,.433)
  }
}

// Keep both letters within the reveal, on the same plate as the callout
// for the approach operator. The 0.16 m relief prevents grazing-angle loss.
export function barrageMark(b: District) {
  b.t.box(b.frame,[-55,246.132,-7.243],[15.221,5.731,4.751])
  b.t.box(charcoal,[-55,246.089,-4.863],[14.887,5.453,.688])
  code(b,'A2',-55,246.089,-4.359,4.319,b.glow)
}
