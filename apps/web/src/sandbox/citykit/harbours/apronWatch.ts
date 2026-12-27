import { type Yard, ink, rib, sides, zinc } from '../../urban/admiralty/works'
import { metal } from '../../port/metalwork'
import { cast, weld, recess, lamp, rooms, intake, screw, slab, jamb } from '../fabric/armour'

const storm = metal.grit(0x707b79)
const porcelain = metal.ceramic(0xb7b8ab)
const heat = metal.turned(0x937953)
const gasket = metal.elastic(0x181f21)

// At Range, apron control has an unobstructed sight line to the paired
// stands. The radar lintel above it overlooks the whole basin. Both are
// plumb. A 6 m visor and vertical end cheeks shade this lower gallery.
export function apronWatch(d:Yard) {
  const {box,mid,fine,lip,service}=d
  // The back is part of the 92 m plane of the tower. The window sheet
  // has real clear space behind the reveal, even at the last detail step.
  slab(d,[0,187.51,125.7,87.14,[8,8,9,9]],91.42,93.15,recess)
  rooms(d,0,184.42,95.17,110.41,23.94,149)
  // Equipment deck on the bearing of the flight room. The lowest line
  // of windows sits behind the covered service way. Concrete cuts at
  // the two ends pick up a matching cut on the main weather hood.
  slab(d,[0,159.72,116.46,21.52,[7.3,7.3,1.3,1.3]],92.73,95.12,service,.71,lip)
  slab(d,[0,172.614,123.17,6.258,[2.18,2.18,.57,.57]],91.74,101.28,storm,.68,porcelain)
  slab(d,[0,199.536,121.86,10.69,[1.07,1.07,4.68,4.68]],91.82,102.545,storm,.77,lip)
  box(cast,0,195.183,100.838,109.838,1.291,3.823)
  box(lip,0,195.01,102.657,106.826,.382,.642)
  // Recessed datum under the lip has separate warm lights for each
  // instrument bay. No floodlights in front of the glazing.
  for(let j=-2;j<=2;j++){
    const x=j*18.402
    box(ink,x,194.516,100.396,17.172,.284,1.731)
    box(j===0?d.light:lamp,x,194.397,100.633,13.414,.197,.492)
    if(!mid)continue
    box(lip,x,174.081,101.148,18.166,.533,.626)
    box(rib,x,171.73,101.239,17.351,1.937,.535)
    box(j===0?d.light:d.dim,x,172.266,101.513,11.27,.296,.185)
  }

  // The exhaust is set high and well behind the front of the visor.
  // Its two removable baskets leave a gutter for the common downpipe.
  slab(d,[0,217.133,107.677,24.909,[.67,.67,10.33,10.33]],92.72,96.48,cast,.46,weld)
  for(const s of sides){
    intake(d,23.246*s,216.908,96.43,42.337,13.581,12,storm)
    const x=s*62.23
    // Ribbed cheek anchored into the original wall. The window cleaning
    // rail sits between the cheeks and terminates in a cast shoe.
    slab(d,[x,180.252,14.62,66.871,[6.3,6.3,3.89,3.89]],91.39,100.284,storm,1.017,porcelain)
    slab(d,[x,183.27,8.837,49.67,[3.53,3.53,.96,.96]],100.032,101.391,service,.247,lip)
    box(gasket,x,182.339,101.42,4.173,38.97,.294)
    box(porcelain,x,182.57,101.968,1.773,36.419,.967)
    box(d.light,x,183.19,102.417,.618,24.985,.246)
    for(const k of sides){
      const a=s*(k<0?13.232:39.19)
      slab(d,[a,159.432,24.13,13.565,1.086],94.79,96.774,d.spine,.426,lip)
      jamb(d,[a,159.186,21.52,11.55,.83],96.561,1.17,.967,service)
      if(k>0)intake(d,a,159.652,96.724,17.359,7.27,8)
      else {
        // The lower equipment room has an independent pressure seal.
        // Anchor the frame on both ends of the shallow recess.
        for(const edge of sides)box(cast,a+edge*8.6,159.37,97.714,1.192,9.872,2.112)
        rooms(d,a,159.311,98.73,18.214,9.521,27+s)
      }
    }
    if(!mid)continue
    box(cast,s*53.262,174.897,98.341,3.224,2.651,5.821)
    box(weld,s*53.28,176.08,98.319,2.73,1.427,5.136)
    box(heat,s*3.016,217.323,96.588,1.413,19.158,.571)
    for(const j of [-1,0,1]){
      const h=183.022+13.374*j
      box(zinc,x+s*2.677,h,101.652,.877,7.513,.595)
      if(fine)for(const k of sides)screw(d,x+2.67*s,h+3.16*k,101.951,.182)
    }
  }
  if(!mid)return
  box(cast,0,175.893,99.08,104.289,.554,1.02)
  box(heat,0,176.136,99.264,103.512,.247,.778)
  for(let j=-2;j<=2;j++) {
    const x=j*110.41/6
    // End of a mullion projects past the upper rail under the roof.
    box(cast,x,185.334,96.749,1.72,20.783,3.82)
    box(lip,x,184.776,98.752,.724,18.61,.411)
    if(fine)for(const s of sides)box(zinc,x+s*.675,184.304,98.68,.23,12.27,.293)
  }
  // Sectional removable guard rail. A parked stage with two winches
  // breaks the rhythm on the west end without interrupting a sight line.
  const z=100.269
  box(rib,0,177.173,z,102.604,.143,.142)
  for(let j=-15;j<=15;j++)box(j%5?lip:zinc,j*3.405,176.371,z,.141,1.764,.135)
  if(!fine)return
  box(lip,0,176.714,z,102.359,.091,.104)
  box(service,-38.57,176.754,98.429,15.067,1.39,2.185,.21)
  box(storm,-38.57,177.31,99.388,14.814,.439,.557)
  for(const s of sides){
    const x=-38.57+s*6.37
    box(gasket,x,177.721,98.392,1.391,1.383,1.552)
    d.t.pipe(heat,[x,177.932,97.466],[x,177.932,99.357],.571,14)
    d.t.pipe(weld,[x,177.946,98.424],[x,194.588,98.424],.073,8)
    box(lip,x,194.533,98.716,.664,1.41,1.291)
  }
}
