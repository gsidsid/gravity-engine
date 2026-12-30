import type { V } from '../../../vessel/geometry'
import { type Car, iron, sides, seal, steel } from '../../../urban/fleet/schedule'
import { flank, top, insert, vent, oil, hydraulic } from './form'
import { caution, heat, anodized, plug, scuff, stud, tin, grit } from '../motor/curbKit'

// Supply is on the kerb flank under the loading hatch. Return-side
// access is a separate isolation valve. Both units use the unmodified
// frame and stay inboard of the chill box's quick-release handles.
export function shorePower(b:Car,s:number) {
  const {t,mid,fine,theme}=b
  const f=flank(s),ice=theme==='ice',dust=theme==='badlands'
  const at=(x:number,y:number,z:number):V=>[s*x,y,z]
  const rough=grit(b)
  const street=s>0
  // A dirty copper filter needs room in front of the mesh for the two
  // catch bars. The heated exchanger gets a top-hung louvre instead.
  vent(b,at(1.089,.663,.056),f,.431,.336,dust?3:5,ice?b.livery:steel)
  insert(b,street?b.accent:rough,at(1.086,.677,.614),f,.537,.364,.027,.079,mid?.009:0)
  if(!mid)return
  insert(b,oil,at(1.098,.676,.613),f,.473,.315,.021,.061,.007)
  const handle=street?.768:.469
  t.box(anodized,at(1.108,.668,handle),[.061,.233,.091])
  t.box(heat,at(1.139,.691,handle),[.013,.123,.056])
  if(street){
    // Recessed three pin inlet, weather hood on a rolled hinge,
    // keyed disconnect, and the pressure catch that retains its cover.
    plug(b,at(1.092,.662,.569),f,.117,ice?.083:.064)
    const reach=ice?1.172:dust?1.148:1.152
    t.beam(iron,at(1.108,.821,.424),at(1.108,.821,.801),.044,.052)
    t.beam(ice?b.livery:b.accent,at(reach,.801,.431),at(reach,.801,.712),.018,ice?.052:.036)
    for(const z of [.446,.678]){
      t.box(hydraulic,at((1.121+reach)/2,.808,z),[reach-1.09,.04,.021])
      if(fine)stud(b,at(1.133,.821,z),f,.011)
    }
    if(fine){
      t.box(tin,at(1.126,.52,.571),[.071,.036,.157])
      t.box(iron,at(1.152,.529,.565),[.029,.026,.086])
      t.box(caution,at(1.167,.535,.568),[.013,.012,.051])
      t.box(steel,at(1.107,.743,.387),[.038,.064,.079])
      t.box(iron,at(1.129,.757,.39),[.013,.017,.043])
    }
  }else{
    // Swing handle over a parked valve, with its service range marked
    // on the stainless keeper and a retaining collar around the shaft.
    t.pipe(tin,at(1.087,.683,.672),at(1.132,.683,.672),.097,fine?16:10)
    t.pipe(iron,at(1.118,.683,.672),at(1.148,.683,.672),.062,fine?14:8)
    t.beam(ice?heat:b.livery,at(1.148,.623,.607),at(1.148,.774,.754),.035,.041)
    if(fine)stud(b,at(1.167,.683,.672),f,.017)
  }
  if(fine){
    for(const y of [.533,.821])for(const z of [.382,.829])
      stud(b,at(1.086,y,z),f,.012)
    if(dust)for(const q of sides){
      const z=.059+.129*q
      t.beam(b.accent,at(1.111,.514,z),at(1.108,.842,z),.034,.041)
    }
    for(const v of [.486,.728])scuff(b,at(1.097,.441,v),f,.108,.003)
  }
  // The access ladder is already carried by two cab rails. A folded
  // riser bears underneath each existing nosing. The grip treads come
  // out as cartridges, revealing the pressed drain between each pair.
  for(let i=0;i<3;i++){
    const x=1.099-i*.019,y=.482+i*.258
    t.box(ice?heat:anodized,at(x+.064,y-.062,1.179),[.053,.059,.336])
    if(!fine)continue
    for(const q of sides){
      t.box(iron,at(x+.037,y-.078,1.179+.141*q),[.104,.049,.056])
      stud(b,at(x+.09,y-.056,1.18+q*.132),f,.01)
      scuff(b,at(x+.084,y-.023,1.18+q*.079),f,.067,q*.004)
    }
    for(let k=0;k<4;k++){
      const z=1.183+(k-1.5)*.069
      t.box(seal,at(x,y+.001,z),[.116,.01,.026])
      if(!dust)scuff(b,at(x,y+.006,z),top,.072,.003)
    }
  }
}
