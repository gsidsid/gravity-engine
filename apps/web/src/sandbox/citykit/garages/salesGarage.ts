import { revealLine } from './revealLine'
import type { Works } from '../../port/kit'
import type { PortTheme } from '../../berths/reserve'
import { type Coating, Z, Y } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { yard, type Yard, iron, seal, steel, sides } from './yard'
import { roads } from './ramp'
import { threshold } from './threshold'
import { frame } from './structure'
import { tagCourt } from './thresholdFinish'
import { crown } from './upper'
import { pay } from './foyer'
import { gallery, type Gallery } from './salesKit'
import { salesGrade, sideDoor, mainDoor } from './salesPlan'
import { displayWall } from './salesStreet'
import { presentation } from './salesDais'
import { indoors } from '../merchants/shelter'
import { handover } from './salesLounge'

// The main step-free entry and the shorter link from the covered public
// passage arrive on one grit-polished surface. Cut the joints into the
// tiling to keep one top triangle at every point, even on the snow route.
function terrazzo(a:Gallery){
  const {v,u,t,mid,salon,atelier,tiles,fieldLight,trim}=a
  const bed=salesGrade
  const strip=(m:Coating,l:number,r:number,x:number,z:number)=>{
    t.face([[l,bed,v-x],[r,bed,v-x],[r,bed,v-z],[l,bed,v-z]],m,Y)
  }
  const right=u-1.014
  if(!mid){strip(tiles,3.38,right,.674,14.826);return}
  const contrast=metal.grit(salon?0x807972:atelier?0x9fa6a2:0x6a6c67)
  const grout=metal.grit(salon?0x524b44:atelier?0x717975:0x494d4a)
  const n=a.fine?(salon?10:atelier?13:8):5
  const gap=salon?.012:atelier?.014:.021
  const bay=(left:number,end:number,count:number,start:number,last:number)=>{
    const w=(end-left)/count,d=(last-start)/n
    for(let j=0;j<n;j++){
      const row=start+j*d
      for(let i=0;i<count;i++){
        const x=left+i*w
        strip((i+2*j)%4===1?contrast:tiles,x,x+w-gap,row,row+d-gap)
        strip(grout,x+w-gap,x+w,row,row+d-gap)
      }
      strip(grout,left,end,row+d-gap,row+d)
    }
  }
  const mat=a.ice?seal:a.dry?iron:a.frame
  strip(tiles,3.38,7.922,.674,.918)
  strip(tiles,10.875,right,.674,.918)
  const nSlats=a.fine?(a.ice?13:9):3
  for(let j=0;j<nSlats;j++){
    const k=.674+.244*j/nSlats
    strip(j%2?steel:mat,7.922,10.875,k,k+.244/nSlats)
  }
  bay(3.38,7.998,3,.918,14.826)
  bay(10.746,right,a.fine?Math.ceil((right-10.746)/(atelier?1.65:2.21)):4,.918,14.826)
  for(const hand of sides){
    const x=hand===-1?7.998:10.655
    strip(fieldLight,x,x+.066,.918,14.826)
    strip(trim,x+.066,x+.091,.918,14.826)
  }
  bay(8.089,10.655,2,.918,14.826)
}

function envelope(a:Gallery){
  const {slab,v,u,box,field,frame,ice,dry,light,lining,fine,mid,wall}=a
  const side=v-sideDoor
  // The enclosed lift well behind the display spaces bears on the same
  // piers as the original lease. Covered public walk clear to x=3.38.
  slab(a.earth,3.38,u-.618,-v+.311,v-14.807,.012,3.671)
  // The service liner sits within the existing public wall. Keep the
  // rear finish of the partition and the side-door jamb at design depth.
  slab(wall,mid?3.544:3.381,3.779,v-14.881,side-1.199,.019,3.69)
  if(mid)indoors(a.g,()=>revealLine(a))
  slab(wall,3.384,3.784,side+1.209,v-3.062,.016,3.694)
  slab(frame,3.395,3.844,side-1.277,side+1.281,2.761,3.678)
  if(mid){
    for(const hand of sides){
      box(field,3.629,1.451,side+hand*1.246,.439,2.846,.115,.016)
      box(steel,3.821,.343,side+hand*1.321,.089,.668,.257,.012)
    }
    box(light,3.622,2.769,side,.192,.079,2.275)
  }
  // The retained payment machine has its own roof and wiring chase.
  slab(wall,3.618,7.71,v-4.516,v-3.822,.011,3.681)
  slab(frame,7.586,8.044,v-4.211,v-.328,.017,3.693)
  slab(lining,3.421,7.873,v-4.191,v-.379,2.847,3.668)
  pay(a,5.553,v-3.33)
  box(field,5.603,3.232,v-.367,4.193,.765,.419,.034)
  if(!mid)return
  box(iron,5.43,2.857,v-2.919,2.385,.193,.368)
  box(a.task,5.43,2.777,v-2.886,2.209,.068,.163)
  // One ticket slot aligned with the payment machine. Keep the only
  // large parking instruction over the approach where a driver needs it.
  const px=5.553
  box(iron,px,3.24,v-.174,.926,.583,.126,.018)
  box(steel,px,3.155,v-.117,.653,.135,.106)
  box(seal,px,3.155,v-.098,.552,.058,.087)
  box(a.ink,px,3.098,v-.081,.257,.119,.064)
  a.t.face([[px-.158,3.473,v-.086],[px,3.267,v-.086],[px+.158,3.473,v-.086]],a.task,Z)
  for(const s of sides){
    const u=px+.158*s
    a.t.face([[px,3.267,v-.086],[u,3.473,v-.086],[u,3.473,v-.147],[px,3.267,v-.147]],
      a.trim,[s,-1,0])
    box(a.trim,px+s*1.183,3.237,v-.157,1.127,.048,.082)
    if(fine)box(steel,px+s*1.816,3.248,v-.222,.056,.571,.187)
  }
  const count=ice?6:dry?4:3
  for(let i=0;i<count;i++){
    const z=v-.61-i*(1.426/count)
    box(ice?steel:dry?frame:iron,5.548,2.834,z,3.974,ice?.152:dry?.242:.137,.749/count)
    if(fine&&i===0)box(light,5.477,2.83-(ice?.077:dry?.127:.068),z,3.473,.036,.071)
  }
  a.lamp(5.522,2.649,v-2.913,1.596)
  // Full-height laminated side jamb returns face the link to the car park.
  if(fine)for(let i=0;i<4;i++)box(steel,3.856,2.874+i*.075,side,.049,.027,1.667)
  if(ice)box(steel,mainDoor,3.363,v-1.713,2.665,.623,.443,.054)
}

function salesHall(b:Yard,edition:number){
  const a=gallery(b,edition)
  // Return the flashing from the door drive to the face of the jambs.
  // Only the sill below this opening belongs to the covered entrance.
  const {v,gate:{x,half}}=a
  a.box(a.trim,x,2.953,v-.112,2*half+.168,.076,.224,.012)
  const ramp=(l:number,r:number,m:Coating)=>
    a.t.face([[l,0,v],[r,0,v],[r,salesGrade,v-.674],[l,salesGrade,v-.674]],m,Y)
  ramp(3.38,x-half,a.asphalt)
  ramp(x+half,a.u-1.014,a.asphalt)
  indoors(a.g,()=>{
    ramp(x-half,x+half,seal)
    terrazzo(a)
  })
  envelope(a)
  displayWall(a)
  indoors(a.g,()=>{
    handover(a)
    presentation(a)
  })
}

export function salesGarage(g:Works,theme:PortTheme,family:number,detail:number,edition=2){
  const b=yard(g,theme,family,detail)
  roads(b)
  const first=g.g.pos.length/3
  frame(b)
  threshold(b,yard=>{
    // The display floor beyond this threshold has its own indoor finish.
    tagCourt(g,first,b.v,theme)
    salesHall(yard,edition)
  })
  crown(b)
}
