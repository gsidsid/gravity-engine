import { type Car, sides, iron, seal, steel } from '../../../urban/fleet/schedule'
import { X,Y,Z } from '../../../vessel/geometry'
import { black, edge, panel } from './die'

// A drop-in traction cassette below the passenger floors. Keep the
// corner rails strictly between the inner tangents of the wheel wells.
// Bevels protect the lifting pockets, no fasteners below the skid plane.
export function tractionFloor(b:Car, between:number, pack?:number){
  const { t,mid,fine,sill,model }=b
  const shuttle=model===3, estate=model===4
  const half=shuttle?.968:estate?.827:.811
  const span=between-.113
  const bottom=sill+(shuttle?.01:estate?.022:.009)
  const crown=pack??(shuttle?.377:estate?.386:.367)
  const rail=shuttle?.143:.101
  const deck=crown-bottom
  const corner=(r:number,k:number)=>pack===undefined?r:Math.min(r,k*deck*.89)
  t.loft(iron,[
    [-span,.735*half,.312*deck,corner(.029,.312),0,bottom+.635*deck],
    [-span+.139,half,.5*deck,corner(.048,.5),0,bottom+.5*deck],
    [span-.218,half,.5*deck,corner(.048,.5),0,bottom+.5*deck],
    [span-.072,.891*half,.461*deck,corner(.041,.461),0,bottom+.567*deck],
    [span,.747*half,.294*deck,corner(.026,.294),0,bottom+.691*deck],
  ],[0,0,0],[Z,X,Y])
  if(!mid)return
  for(const s of sides){
    // The shock tower root lies inboard of the steering cut, with
    // axial ribs ending at a separate covered halfshaft housing.
    const x=b.track-b.halfTyre-.53*b.r
    const low=pack!==undefined
    const depth=bottom+(low?.07:.072)
    t.box(black,[s*(half-.015),depth,.043],[rail,.117,span*1.713],.022)
    for(const q of sides){
      const z=q*span*.692
      // Nest the jack shoes within the low rocker return, leaving a
      // clear lifting surface visible from the underside.
      t.box(panel,[s*(half-.013),depth-(low?.009:.014),z],[rail+.049,low?.086:.107,.183],.017)
      t.box(steel,[s*(half+.017),depth-(low?.045:.052),z+.016],[rail+.021,.021,.108])
      const axle=b.axles[q>0?1:0]
      t.beam(panel,[s*(x-.071),b.r-.021,axle],[s*(x-.044),bottom+.065,q*(span-.141)],.098,.081)
      if(fine){
        t.beam(iron,[s*(x-.041),b.r+.015,axle],[s*(x-.076),b.r+.053,axle+q*.391],.087,.054)
        t.pipe(steel,[s*(x-.042),b.r,axle],[s*(x+.064),b.r,axle],b.r*.391,12)
        t.pipe(seal,[s*(x+.006),b.r,axle],[s*(x+.037),b.r,axle],b.r*.418,12)
        // Stop the transverse pin inside the swept outer skin.
        t.pipe(edge,[s*(half+.024),depth,z],[s*(half+(low?.063:.087)),depth,z],.021,6)
      }
    }
    if(!fine)continue
    // Jack index, sacrificial skid pads and longitudinal inspection covers.
    t.box(black,[s*half*.467,bottom+.007,0],[half*.756,.024,span*1.579])
    t.box(panel,[s*half*.471,bottom+.002,-.031],[half*.663,.021,span*1.497])
    for(const z of [-.609,-.118,.527])
      t.box(steel,[s*half*.463,bottom+.001,z*span],[half*.534,.018,.022])
  }
}
