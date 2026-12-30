import { metal } from '../../port/metalwork'
import type { Axes, Coating } from '../../vessel/geometry'
import { type Bench, pair, seal, soot, zinc } from '../tenants/workbench'
import { chair,banquette } from './diningSeams'
import { atRail,placeSetting } from './diningServiceware'

export const steel=metal.satin(0x697478)
export const brass=metal.turned(0xb5824f),nickel=metal.turned(0xacaeaa)
export const olive=metal.enamel(0x364735),rust=metal.enamel(0x9c4228)
export const tea=metal.ceramic(0x295055),jade=metal.ceramic(0x688b80)
export const wine=metal.cord(0x673132),gold=metal.cord(0xb17838),navy=metal.cord(0x294453)
export const chalk=metal.ceramic(0xc9c5ac),paper=metal.grit(0xd4b887)
export const elm=metal.grit(0x835331),ash=metal.grit(0x52372b),flax=metal.grit(0x9d8462)
export const coal=metal.carbon(0x282a2d),clay=metal.grit(0xa55a3a)
export const warm=metal.optic(0xd99b58),milk=metal.optic(0xcab595)
export const vertical:Axes=[[0,1,0],[1,0,0],[0,0,-1]]

// The floor, back and ceiling all belong to the same survey. Framing
// strips along the wall disappear behind the ventilation duct.
export function floor(b:Bench,x:number,w:number,d:number,h:number,stock:Coating){
  const {box,lod,fine,dry,ice}=b
  const wall=dry?ash:ice?steel:olive
  box(wall,x,h*.5+.004,.034,w,h-.004,.092)
  // A recessed plinth bears on the slab independently of the canopy
  // shoes. The finish laps over it and meets the actual chair feet.
  box(coal,x,.008,d*.5,w-.728,.016,d-.307)
  box(stock,x,.012,d*.5,w-.006,.016,d+.017)
  box(coal,x,h,.5*d,w-.013,.191,d+.046)
  box(soot,x,.106,.092,w-.038,.177,.074)
  if(!lod)return
  const bays=Math.max(2,Math.round(w/(dry?1.726:ice?1.053:1.347)))
  const step=(w-.094)/bays
  for(let j=0;j<bays;j++){
    const u=x+step*(j-(bays-1)*.5)
    box(dry?(j%3?ash:elm):ice?(j%3?jade:tea):j%3?olive:elm,
      u,h*.471,.083,step-.016,h*.813,.038)
    if(fine){
      box(soot,u-step*.473,.02,d*.5,.008,.002,d-.167)
      box(steel,u+.045,h-.116,d*.482,.045,.064,d*.883)
    }
  }
  if(fine)for(const s of pair)box(seal,x,.019,d*(s<0?.296:.655),w-.219,.009,.012)
}

// Light falls between the two seats. Closed steel shades on the coast,
// heat-safe opal sleeves in Frost, vented copper shades in Copper.
export function pendant(b:Bench,x:number,y:number,z:number,high:number,style:number){
  const {at,t,lod,fine,dry,ice,box}=b
  const n=fine?16:lod?10:6
  if(style===0){
    // A pleated tea lantern in bronze retaining rings.
    t.pipe(steel,at(x,y+.121,z),at(x,high,z),.013,7)
    t.turn(ice?milk:warm,at(x,y,z),[[-.109,0],[-.109,.083],[-.058,.133],
      [.151,.133],[.189,.078],[.189,0]],n,vertical)
    for(const k of [-.098,.173])t.pipe(brass,at(x,y+k-.014,z),at(x,y+k+.017,z),.122,n)
    if(fine)for(const s of pair)box(ash,x+s*.118,y+.032,z+.05,.02,.269,.028)
    return
  }
  if(style===1){
    // A short opal strip spans the coffee rail.
    // A crossbar shares the central roof beam on the courtyard leases.
    box(steel,x,high-.082,z-.027,.531,.092,.094)
    for(const s of pair)t.pipe(coal,at(x+.211*s,y+.031,z),at(x+.211*s,high-.054,z),.011,6)
    box(dry?brass:steel,x,y+.05,z,.573,.091,.138)
    box(milk,x,y-.009,z,.518,.056,.081)
    return
  }
  if(style===3){
    // Canteen cages are compact to protect the bulb above the pass.
    t.pipe(seal,at(x,y+.071,z),at(x,high,z),.018,7)
    t.pipe(ice?nickel:tea,at(x,y+.027,z),at(x,y+.117,z),.123,n)
    t.pipe(warm,at(x,y-.124,z),at(x,y+.036,z),.087,n)
    for(const s of pair)box(steel,x+.083*s,y-.051,z+.028,.021,.191,.031)
    t.pipe(steel,at(x,y-.143,z),at(x,y-.118,z),.109,n)
    return
  }
  if(!lod){
    b.box(soot,x,(y+high)*.5,z,.029,high-y,.033)
    b.pan(dry?brass:ice?steel:tea,x,y,z,.297,.177,.164,.033)
    b.box(warm,x,y-.077,z,.203,.065,.131)
    return
  }
  const col=dry?brass:ice?nickel:style%2?olive:rust
  const r=ice?.103:style%2?.149:.179
  t.pipe(seal,at(x,y+.171,z),at(x,high,z),.009,7)
  t.pipe(steel,at(x,high-.143,z),at(x,high-.051,z),.071,n)
  t.turn(col,at(x,y,z),[[0,r-.017],[.036,r],[.067,r],[.184,ice?.091:.068],
    [.197,.049],[.231,.049],[.231,0]],n,vertical)
  t.pipe(ice?milk:warm,at(x,y-(ice?.079:.022),z),at(x,y+.047,z),r-.009,n)
  if(fine)t.pipe(nickel,at(x,y+.062,z),at(x,y+.076,z),r+.002,n)
}

// Back-to-back padded seats face one another across a pedestal table.
// The rear edges remain beyond the service aisle. A shared upholstered
// rail and a loose, tubular-legged chair have different footprints.
export function table(b:Bench,x:number,w:number,z:number,style:number,index:number,upholstered?:boolean){
  const {at,t,box,dry,ice,lod,fine}=b
  const width=Math.min(w-.136,2.117)
  const seat=width*.322,slab=width*.424
  const dark=style===0?olive:style===1?navy:style===3?tea:style===4?wine:dry?gold:flax
  const deck=style===0?tea:style===4?elm:style===3?jade:dry?flax:ice?chalk:ash
  const height=.767
  box(iron,x,.046,z,.381,.062,.423)
  if(lod){
    t.pipe(nickel,at(x,.053,z),at(x,.724,z),.054,fine?14:8)
    box(iron,x,.674,z,.314,.076,.417)
  }else box(steel,x,.372,z,.119,.647,.106)
  box(ash,x,.702,z,slab-.034,.067,.573)
  box(deck,x,.744,z,slab,.046,.629)
  for(const s of pair){
    const u=x+s*seat
    const v=z+((index+1)%3===0&&s===-1?.051:0)
    const back=u+s*width*.108
    const widthSeat=width*.246
    const fixed=upholstered??(style===3||style===4||ice&&style===2)
    const code=index*7+(s===1?1:0)
    if(fixed)banquette(b,u,v,widthSeat,back,dark,code)
    else chair(b,u,v,widthSeat,back,dark,code)
  }
  if(lod){
    // The polished cap wraps the near lip. It projects through the
    // surface, leaving the broad central face free of coincident films.
    box(style===0?brass:nickel,x,.737,z+.313,slab-.039,.018,.012)
    placeSetting(b,x,height,z,style,index,slab)
  }
}
const iron=metal.satin(0x364146)

// A short shared meal rail with stools. Its slim cantilever clears the
// knees. A single occupied place leaves the other stool pulled back.
export function bar(b:Bench,x:number,w:number,z:number,style:number,count=2,served=true,seed=1){
  const {box,lod,t,at,fine}=b
  const height=.992,span=w-.127
  box(ash,x,height-.043,z,span,.082,.361)
  box(style===2?elm:brass,x,height+.011,z,span+.014,.042,.377)
  for(const s of pair){
    const a=x+s*(span*.5-.087)
    box(iron,a,.49,z+.061,.059,.947,.103)
    box(zinc,a,.043,z+.048,.169,.071,.243)
    if(lod){
      box(steel,a,.831,z-.018,.051,.193,.219)
      box(iron,a,.341,z-.091,.041,.064,.297)
    }
  }
  if(lod){
    // One load-bearing toe rail in front of the row. The stool posts
    // can be demounted individually with the rail still in place.
    const g=span*.5-.054
    t.pipe(nickel,at(x-g,.347,z-.231),at(x+g,.347,z-.231),.023,fine?10:6)
    box(coal,x,.985,z+.186,span-.027,.018,.021)
  }
  for(let j=0;j<count;j++){
    const u=x+span*((j+.5)/count-.5),v=z-.421-.066*(j%2)
    const n=fine?13:lod?9:7
    if(lod){
      t.pipe(iron,at(u,.016,v),at(u,.076,v),.196,n,.134)
      t.pipe(nickel,at(u,.059,v),at(u,.655,v),.037,n)
      t.pipe(steel,at(u,.618,v),at(u,.697,v),.147,n)
      const fabric=style===0?gold:style===3?navy:wine
      t.turn(fabric,at(u,.682,v),[[0,0],[0,.156],[.014,.184],[.048,.182],[.071,.151],[.071,0]],n,vertical)
      if(style===1||(style===2&&j===count-1)){
        for(const s of pair)box(steel,u+s*.074,.819,v-.154,.031,.233,.047)
        b.pan(style===1?elm:fabric,u,.938,v-.168,.306,.102,.048,.034)
      }
      if(fine&&j===0)b.wear(x,height+.031,z+.1885,span*.6,.016,3,style)
    }else{
      box(nickel,u,.347,v,.077,.667,.073)
      b.pan(iron,u,.687,v,.332,.116,.333,.042)
    }
    if(lod&&j===(served?seed%count:count-1))atRail(b,u,height+.032,z,style,seed)
  }
}
