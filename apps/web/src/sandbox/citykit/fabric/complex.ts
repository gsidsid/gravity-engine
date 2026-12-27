import type { Drawing } from '../../urban/estates/drawing'
import type { Crown, Wing } from '../../urban/estates/sections'
import { leaseOf } from '../../urban/estates/setbacks/allocations'
import { lantern } from './lantern.ts'
import { machinery } from './plant.ts'
import { canteen } from './canteen.ts'
import { flue } from '../crown/machine.ts'
import { type Plot, type Rig, rig, iron, sill, trunk } from './service.ts'
import { fans, filters, glasshouse, gallery, returnDuct } from './bank.ts'

// Process water and air equipment share the dirty strip on the rear edge.
// Keep the glazed inspection face and both crop access hatches on the walk.
function orchard(d:Rig,nursery:boolean) {
  const {length:L,width:D,h,hot,cold,shop,mid}=d
  const split=cold||nursery&&L>24
  const long=L>34
  const center=hot?.018*D:cold?-.033*D:0
  const aisle=hot?.153*D:cold?.172*D:.177*D
  const station=L*(hot?-.185:cold?-.256:-.218)
  const head=L*(cold?.174:.274)
  const C=D*(cold?-.263:-.271)
  const x0=station-.053*L,x1=head+.028*L
  const feed=cold?.281*D:hot?.314*D:.281*D
  const fw=L*(hot?.516:cold?.337:.42)
  const pw=L*(cold?.389:.272)
  const H=h*(hot?.839:cold?.653:.704)
  const bankA=Math.max(1,Math.min(3,Math.round(fw/Math.max(4.83,feed))))
  fans(d,station,C,fw,feed,H,bankA)
  filters(d,head,C,pw,feed*.934,h*(cold?.812:.572))
  returnDuct(d,x0,x1,center,center-C-feed*.305)
  const extent=hot?.819*L:cold?.823*L:.784*L
  const depth=(hot?.222:cold?.269:.255)*D
  const z=(D*.337-depth*.5)
  if(split){
    const gap=cold?1.262:1.57
    const start=-extent*.5
    const len=(extent-gap)*(nursery?.616:.529)
    const right=extent-len-gap
    glasshouse(d,start+len*.5,z,len,depth,h)
    glasshouse(d,(extent-right)*.5,z+.033*depth,right,depth*.934,h*(cold?.913:.763))
    // A heated recirculation spine between crops is protected from the
    // wind behind the taller of the two chambers.
    const u=start+len
    if(mid)trunk(d,d.pipe,[[u-.178,z],[u+gap+.178,z]],.482,.501,.335)
  }else glasshouse(d,nursery?-.032*L:0,z,extent,depth,h)

  // Exhaust the wet condensate separately from the sterile intake.
  if(!hot||long) {
    const x=hot?.109*L:cold?-.008*L:.077*L
    const radius=Math.min(.694,(head-pw*.5-x)*.68,(x-station-fw*.5)*.68)
    if(radius>.222){
      d.casework(iron,x,C,2.18*radius,feed*.661,0,h*.229,radius*.5,.064)
      flue(shop,x,h*.213,C,radius,h*.712,d.shell)
    }
  }
  if(!mid)return
  const u=x1+.457,v=z-depth*.5
  // Return to the pump enters from one side so the wicket on the walk
  // stays unobstructed. Straight leg takes the shut-off and its clamp.
  const bend=Math.min(.67,(v-center+.265)*.39)
  const end=u-bend
  trunk(d,d.shell,[[u,C+.327*feed],[u,v-.164-bend],[end,v-.164],[end-.861,v-.164],[end-1.172,v+.147]],.752,.293,.269)
  d.block(iron,u,.38,center+.144,.298,.76,.118)
  if(d.near){
    d.block(sill,u,.822,center+.144,.383,.228,.277)
    d.block(d.caution,u,.94,center+.144,.263,.065,.108)
  }
  gallery(d,-.423*L,.423*L,.415*D,Math.min(2.296,aisle*.721))
}

// This last group of crowns serves named existing leases. The drawing
// has already removed lift pads, their approaches and other wings.
export function crownPlant(s:Drawing,f:Plot,rise:number,kind:Crown) {
  if(rise<=0||f.length<=0||f.width<=0)return false
  const d=rig(s,f,rise)
  if(kind==='plant'||kind==='shed')machinery(d)
  else lantern(d)
  return true
}

export function industrialTerrace(s: Drawing, wing:Wing, f:Plot, headroom:number) {
  const kind=leaseOf(s,wing)
  if(headroom<3.28||f.length<11.7||f.width<7.318)return false
  const d=rig(s,f,Math.min(4.128,headroom-.23))
  if((kind==='grow'||kind==='orchard')&&f.length>=15&&f.width>=11.57)orchard(d,kind==='grow')
  else if(kind==='dining')canteen(d)
  else return false
  return true
}
