import { metal, formedTube } from '../../port/metalwork'
import type { Axes } from '../../vessel/geometry'
import { edge, pair, seal, soot, zinc, linen } from '../tenants/workbench'
import { type Bay, shelf } from '../tenants/returnsJoinery'

const nickel=metal.satin(0x818988),brass=metal.turned(0xb27947)
const steel=metal.turned(0xb0b7af),stove=metal.enamel(0x263745),warm=metal.optic(0xec9953)
const jacket=metal.ceramic(0xc3c4ae),strap=metal.grit(0x535c59)
const mint=metal.optic(0x7ba997)
const vertical:Axes=[[0,1,0],[1,0,0],[0,0,-1]]

// A complete insulated vessel is 686 mm across. The rear half is sunk
// into the cabinet. Two lidded baths feed independent metering heads
// over a removable spill tray, all inside the existing pane clearance.
function kettle(b:Bay,u:number,s:number){
  const {at,box,t,lod,fine,pan,bolt}=b
  const y=1.847,z=.119,n=fine?18:lod?12:8
  const skin=s<0?jacket:stove
  t.loft(skin,[[-.069,.245,.071,.042],[.009,.332,.112,.069],
    [.492,.332,.112,.069],[.531,.29,.095,.052]],at(u,y,z),vertical)
  t.loft(nickel,[[.508,.352,.128,.063],[.568,.351,.128,.063],
    [.617,.284,.083,.047]],at(u,y,z),vertical)
  box(soot,u,y+.628,.136,.209,.049,.083)
  t.pipe(brass,at(u,y+.61,.117),at(u,y+.814,.117),.048,n)
  box(steel,u,y+.793,.115,.177,.094,.093)
  const supply=u+s*.269
  formedTube(t,brass,[at(u,y+.774,.108),at(supply,y+.774,.108),
    at(supply,2.932,.108)],.032,.068,n)
  for(const a of pair){
    // Lever and hinged clamp seat through the upper band casting.
    const v=u+a*.243
    box(steel,v,y+.464,.23,.05,.164,.038)
    box(soot,v,y+.436,.25,.038,.073,.021)
    if(lod)bolt(v,y+.519,.25,.011)
  }
  // Pressure release and mechanically independent volumetric valve.
  pan(seal,u,y+.192,.224,.422,.259,.039,.027)
  box(nickel,u+.089*s,y+.192,.242,.16,.162,.018)
  box(s<0?warm:mint,u+.097*s,y+.205,.25,.097,.027,.009)
  t.pipe(zinc,at(u-.081*s,y+.196,.222),at(u-.081*s,y+.196,.252),.083,n)
  t.pipe(linen,at(u-.081*s,y+.196,.245),at(u-.081*s,y+.196,.259),.063,n)
  if(fine){
    t.beam(soot,at(u-.081*s,y+.196,.262),at(u-.052*s,y+.234,.262),.007,.011)
    b.wear(u,y+.492,.231,.332,.031,6,s*.43)
  }
  box(stove,u,y-.114,.108,.311,.167,.205)
  t.pipe(brass,at(u,y-.169,.154),at(u,y-.296,.154),.067,n,.051)
  t.pipe(steel,at(u,y-.281,.154),at(u,y-.322,.154),.059,n)
  if(lod){
    t.pipe(zinc,at(u-.122,y-.16,.162),at(u+.108,y-.16,.162),.029,n)
    box(seal,u+.11,y-.169,.169,.043,.119,.086)
  }
  // A turned steel recipient with the top open below the delivery tube.
  if(s<0){
    t.turn(steel,at(u,1.267,.14),[[-.009,0],[-.009,.081],[.117,.122],[.129,.119],
      [.131,.108],[.015,.066],[.015,0]],n,vertical)
    if(lod)t.pipe(soot,at(u,1.291,.138),at(u,1.323,.138),.077,n)
  }
}

export function pressureKitchen(b:Bay){
  const {x,w,box,at,t,base,top,lod,fine}=b
  const h=top-base
  box(soot,x,(top+base)*.5,.005,w-.017,h-.073,.072)
  box(rail,x,base+.109,.056,w-.074,.202,.179)
  box(nickel,x,1.134,.088,w-.032,.223,.213)
  shelf(b,1.267,x,w,.213)
  if(lod)for(let j=0;j<17;j++){
    const q=x+(j-8)*.103
    box(j===12?warm:seal,q,1.127,.196,.062,.077,.016)
  }
  box(nickel,x,2.934,.074,w-.053,.124,.173)
  box(stove,x,2.919,.152,w-.118,.103,.037)
  for(const s of pair){
    const a=x+s*.462
    box(rail,a,2.247,.054,.527,.793,.133)
    kettle(b,a,s)
    t.pipe(strap,at(x+s*.861,1.246,.078),at(x+s*.861,2.947,.078),.062,fine?14:9)
    if(lod){
      for(const j of [1.487,2.031,2.658]){
        t.pipe(brass,at(x+s*.861,j-.027,.078),at(x+s*.861,j+.027,.078),.078,12)
        box(edge,x+s*.861,j,.149,.04,.043,.029)
      }
    }
  }
  if(fine)b.wear(x,1.237,.2355,w-.245,.011,11,3.76)
}

const rail=metal.satin(0x47545b)
// A narrow vertical warming locker on the side nearest the order bar.
// The top compartment is open. Lower compartments are latched.
export function handoffShelf(b:Bay){
  const {x,base,box,t,at,w,lod,fine,top}=b
  const h=top-base
  box(stove,x,base+h*.5,.043,w-.03,h-.134,.164)
  for(let i=0;i<3;i++){
    const y=base+.362+i*.646
    shelf(b,y-.281)
    const shut=i!==2
    if(shut){
      b.pan(i?jacket:nickel,x,y,.151,w-.084,.523,.126,.046)
      box(rail,x,y-.114,.209,w-.214,.109,.053)
      box(seal,x,y-.116,.231,w-.284,.068,.02)
      box(steel,x,y-.079,.242,w-.333,.044,.023)
      box(i?mint:warm,x+w*.267,y+.124,.214,.063,.032,.014)
    }else{
      box(soot,x,y,.115,w-.112,.487,.089)
      box(warm,x,y+.212,.165,w-.23,.029,.022)
      for(const s of pair){
        const u=x+s*.15
        box(jacket,u,y-.099,.172,.251,.286,.12)
        box(brass,u,y+.039,.181,.256,.068,.124)
        box(stove,u,y-.068,.22,.174,.051,.038)
      }
    }
    if(lod)for(const s of pair){
      const a=x+s*(w*.5-.064)
      t.pipe(steel,at(a,y-.158,.153),at(a,y+.153,.153),.029,fine?12:8)
    }
  }
}
