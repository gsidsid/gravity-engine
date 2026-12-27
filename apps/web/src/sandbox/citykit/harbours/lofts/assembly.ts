import { type Yard, sides, ink, rib, zinc } from '../../../urban/admiralty/works'
import { intake, beacon, pad, slab, jamb, lamp, cast, weld, legend } from '../../fabric/armour'
import { interval } from '../plan'
import { slip } from './transfer'
import { inland, returnWall } from '../reveal'
import { brass, chord, fir, gallery, gum, hatch, nickel, ochre, path, porcelain,
         rail, shell, sight, storm, strip, tread, work } from './fabric'

// The high bay picks up the two carrier sidewalls across the *rear*
// shoulder. Nothing at all above the test plenums or either daylight
// collector. The outward turn takes the baggage side of the main chord.
export const western=[
  interval(-1347,-317,-1027,-933,592,605),
  interval(-1342,-1172,-1024,-934,604,668),
  interval(-1184,-816,-1026,-997,604,668),
  interval(-1184,-816,-997,-944,644,668),
  interval(-1184,-816,-999,-941,604,613),
  interval(-1003,-953,-995,-953,619,648),
  interval(-829,-324,-1024,-933,604,668),
  interval(-1342,-315,-1028,-933,665,682),
  interval(-1313,-1309,-966,-962,681,687),
  interval(-1266,-576,-1024,-938,681,698),
  interval(-532,-320,-993,-713,605,681),
  interval(-507,-356,-966,-737,680,708),
]

function crane(d:Yard) {
  const {box,t,mid,fine}=d
  // Two running rails, a travelling bridge, a trolley and the empty
  // lifting spreader. Cable sockets meet both the winch and spreader.
  for(const z of [-961,-986]){
    box(rib,-998,659.1,z,364,12.37,11.86,.61)
    box(nickel,-998,653,z,363,2.34,14.81)
    box(ink,-998,650.84,z,362.47,3.61,5.14)
    box(ochre,-998,649.04,z,363.28,1.91,9.65)
    if(mid)for(let k=0;k<8;k++){
      const x=-1145+43*k
      box(d.service,x,659,z,8.43,12.53,13.44,.67)
      if(fine)for(const j of sides)t.pipe(zinc,[x+j*2.29,658,z+6.47],[x+j*2.29,658,z+7.119],.29,7)
    }
  }
  const x=-978
  for(const j of sides){
    const a=x+j*10.47
    box(d.spine,a,647.11,-973.3,7.11,6.79,39.12,.82)
    for(const z of [-986,-961]){
      box(ochre,a,648.26,z,9.16,2.52,12.22)
      t.pipe(cast,[a-3.99,643.86,z],[a+3.99,643.86,z],2.57,mid?12:8)
      for(const u of sides){
        const q=a+u*2.73
        t.pipe(nickel,[q,644,z],[q,625,z],fine?.205:.34,6)
        if(fine)t.pipe(brass,[q,626.44,z],[q,624.97,z],.416,8)
      }
      box(weld,a,624.73,z,7.12,2.46,5.38,.37)
    }
    box(d.feature,a,623.29,-973.5,5.72,3.23,30.49,.56)
    strip(d,a,646.11,-953.44,3.1,work)
  }
  for(const z of [-961,-986])box(ochre,x,622,z,37.71,3.97,4.46,.67)
  if(mid)for(const s of sides)for(const z of [-961,-986]){
    const a=x+s*16.19
    t.pipe(rib,[a,622,z],[a,619.58,z],.728,8)
    box(brass,a,619.873,z,3.483,.746,1.61,.173)
  }
}

function trench(d:Yard) {
  const {mid,box}=d
  pad(d,-997,-1012,360,21,601,670,3.67,d.service)
  gallery(d,-993,634,-999.74,317,17.43,3)
  for(const x of [-1151,-1123,-1095,-1067,-1039,-937,-909,-881,-853]){
    box(rib,x,646,-1000.26,3.11,41.87,3.74)
    box(work,x,649.46,-998.52,1.72,3.32,1.63)
  }
  // The loading sills are only on the rear service route. There is no
  // plane across the bluff. The well continues right under the hoist.
  pad(d,-997,-974,357,54,603.62,605.32,2.7,tread,.22)
  for(const z of [-986,-961]){
    box(gum,-997,605.376,z,351,.148,3.239)
    box(nickel,-997,605.472,z,348,.139,1.81)
  }
  for(const x of [-1154,-839]){
    box(d.service,x,608,-971,21.2,6.66,54,.88)
    for(const s of sides)box(ochre,x+7.27*s,611.35,-970,1.79,.126,49.83)
    if(mid)rail(d,x-8.53,x+8.53,611.33,-945.21)
  }
  path(d,-1150,-860,663.8,-954.35,6,lamp)
  box(rib,-1000,665.66,-954.71,318,4.92,3)
  crane(d)
  slip(d)
}

// A closed shutter sits behind a rack of locking dogs. Its neighbours
// have a clerestory or an open truss, rather than repeats of the door.
function shutter(d:Yard) {
  const {box,mid,fine}=d
  const x=-717
  slab(d,[x,634,211,68,7],-1017,-954,cast,1.993,d.lip)
  jamb(d,[x,634,207,65,6],-955,15,5.88,porcelain)
  slab(d,[x,633,192,52,3.2],-955,-949.7,gum)
  for(const s of sides){
    const p=x+s*46.64
    slab(d,[p,633,92.87,51.2,2],-950,-947.6,d.spine,.679)
    box(d.hull,p,634,-947.1,91,4.11,1.53)
    for(let i=0;i<4;i++){
      const a=p+(i-1.5)*21
      box(rib,a,633,-947.73,3.97,47.82,2.53)
      if(mid)for(const k of sides){
        box(nickel,a,634+k*16,-946.54,8.23,4.68,1.89,.641)
        if(fine)for(const q of sides)
          d.t.pipe(zinc,[a+q*2.68,634+k*16,-946.47],[a+q*2.68,634+k*16,-945.21],.427,8)
      }
    }
    box(ochre,x+s*1.468,633,-945.89,1.78,48.36,3.92)
    strip(d,p,661.1,-942.11,58.51,work)
  }
  if(!mid)return
  const p=-764
  box(weld,p,608.38,-944.83,17.39,1.371,9.77)
  hatch(d,p,609.065,-947.61,'W3')
  rail(d,p-8,p+8,609.065,-940.24)
}

function crown(d:Yard) {
  const {box,mid,fine,t}=d
  // Trussed roof monitor. A northlight and dark return form each fold.
  // No repeated fan caps and no projection over the stator shafts.
  pad(d,-932,-980,604,73,679,684,17,d.spine,1)
  for(let i=0;i<5;i++){
    const x=-1125+i*71
    t.loft(rib,[[x-32,1,25,.41,684.6,-981],[x+21,5.74,25,1.28,689,-981],
      [x+29,5.74,25,1.28,689,-981]])
    for(const s of sides){
      const z=-981+s*11.79
      t.beam(i===3?fir:d.sheen,[x-29,686,z],[x+21,695,z],1.42,21.49)
      if(mid)for(let j=0;j<3;j++){
        const u=-28+17*j
        t.beam(nickel,[x+u,686.68+(u+29)*.18,z-10.99],
          [x+u,686.68+(u+29)*.18,z+10.99],.8,.841)
      }
    }
  }
  storm(d,-700,-980,131,54,684,12,fir)
  box(rib,-1000,684.23,-950,421,1.638,6)
  if(fine)rail(d,-1186,-822,685.047,-948.28)
}

function galleryEnd(d:Yard) {
  const {mid,fine,t,box}=d
  pad(d,-426,-861,207,262,605,617.87,27,cast,1.78)
  pad(d,-424,-845,196,220,616,659,30,shell,2.81)
  pad(d,-424,-842,202,228,657,674.38,26,d.hull,1.637)
  pad(d,-431,-845,148,184,672,698,29,fir,1.4)
  gallery(d,-424,640,-733.36,87,21.44,99,false)
  slab(d,[-424,666,158,12,2],-733,-726.52,rib,1.72,nickel)
  legend(d,'ASSEMBLY',-424,666,-726.5,123,8.02,lamp)
  path(d,-492,-356,657.24,-728.11,4,sight)
  gallery(d,-430,687.63,-751.19,79,12.95,98)
  const face=returnWall(d,-326.74,-840)
  gallery(face,0,635.61,2.471,114,25.11,94)
  storm(d,-431,-844,82.19,119.77,698,8,shell)
  for(const s of sides){
    const x=-424+s*56
    beacon(d,x,674.36,-748,1.24,1.23+s*.12)
    box(ink,x,626,-731,13.3,17.13,8.81,1.14)
    strip(d,x,628,-726.51,7.913,work)
  }
  if(!mid)return
  // Shelf in front of inspection. The overhead service catwalk wraps
  // around the passenger corner, leaving the door landing clear.
  box(d.lip,-424,620,-728.38,108,.93,15.82,.357)
  for(const x of [-470,-424,-378])hatch(d,x,620.465,-735.09,'04')
  rail(d,-477,-371,620.465,-720.89)
  if(fine)for(const s of sides)for(let j=0;j<3;j++){
    const x=-424+s*(24+1.644*j)
    t.pipe(zinc,[x,619.89,-729],[x,614.87,-736],.31,8)
  }
}

export function assembly(d:Yard) {
  chord(d,[[-1346,-999,-969,597,605],[-1320,-1025,-937,592,605],
    [-644,-1025,-937,592,605],[-371,-1025,-937,592,605],
    [-321,-1009,-949,600,605]],shell,1.97)
  pad(d,-1255,-983,166,79,603,668,12,porcelain,1.638)
  pad(d,-562,-980,110,73,603,671,9,fir,1.941)
  pad(d,-424,-981,178,78,603.173,668,8,shell)
  gallery(d,-1254,635,-941.86,132,30,14)
  intake(d,-1254,613,-943.41,107,12,6)
  gallery(d,-561,634,-941.89,87,42,15)
  const end=returnWall(d,-1338,-983,-1)
  intake(end,0,641,0,49,28,10)
  shutter(d)
  trench(d)
  chord(d,[[-1342,-1003,-963,666,677],[-1316,-1027,-935,665,681.73],
    [-591,-1027,-935,665,681.73],[-348,-1027,-935,665,681.73],
    [-316,-1006,-947,666,675]],porcelain,3.81)
  const wall=inland(d,-990,-1010)
  gallery(wall,0,634,14.31,308,28,41)
  // Steel letters sit on a real fascia; the seam carries nightfinding.
  slab(d,[-995,673,313,15.16,3],-942,-934.87,fir,1.13,nickel)
  legend(d,'WEST SLIP',-995,673,-934.853,203,11.18,work)
  for(const x of [-1311,-599])beacon(d,x,681.65,-964,1.24,1.03)
  crown(d)
  galleryEnd(d)
}
