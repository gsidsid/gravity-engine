import type { Site } from '../../urban/fronts/site'
import { metal } from '../../port/metalwork'
import { X, Y, Z, roll } from '../../vessel/geometry'
import {
  type Bench, brass, felt, gun, hands, iron, nickel, seal, steel,
} from './supportsKit.ts'

export type Wing=Bench&{b:Site;h:number;depth:number;reach:number;span:number;e:number;s:number;track:number}
const brasswork=metal.turned(0x936343),cedar=metal.grit(0x886441)
const lead=metal.satin(0x62706b),glaze=metal.enamel(0xabb4b4)

// A walk starts under the transition bay at the main passage and opens
// out again under the tenant's street door. Lower infill only. Leave
// the column pads, shop canopy hangers and the outdoor sign rail clear.
export function relief(a:Wing,x:number,i:number,count:number){
  const {b,box,s,e,h,depth:d,span:w}=a
  const door=i===Math.floor(.789*count),edge=i===0
  if(!door&&!edge)return false
  const cinema=b.plan.street[s<0?0:1][1]==='ticket'
  box(b.dry?iron:lead,x,h-.167*d,e-.142,w-.116,.628*d,.281)
  box(b.ice?gun:b.dry?brasswork:cedar,x,h-.437*d,e-.208,w-.252,.201*d,.227)
  if(b.ice)curtain(a,x,door,cinema)
  else if(b.dry)truss(a,x,door,cinema)
  else scupper(a,x,door,cinema)
  return true
}

// The theatre has a run of deep coffered sound-absorbing slats. At the
// aisle one half of the gutter is open to reveal the strainer and fall.
function scupper(a:Wing,x:number,door:boolean,cinema:boolean){
  const {t,at,box,h,e,reach:r,track,depth:d,span:w,s,b,fine}=a
  const z=.287*r,k=door?s:-s,half=w*.5
  const skin=cinema?cedar:b.woodwork
  box(gun,x,h-.218*d,z,w-.184,.397*d,.416*r)
  box(lead,x,h-.429*d,e-.472,w-.195,.403*d,.548)
  for(const sign of hands){
    const u=x+sign*(half-.431)
    box(skin,u,h-.308*d,r*.45,.34,.661*d,r*.823)
    box(nickel,u,h-.486*d,e-.472,.403,.52*d,.676)
  }
  if(!fine)return
  const m=door?(cinema?5:3):2
  const run=door?w-.881:w*.419,q=door?x:x-k*w*.19
  for(let i=0;i<m;i++){
    const v=z+.306*r*((i+.5)/m-.5)
    const base=h-(.397+i*.127/m)*d
    box(i===0&&cinema?brasswork:skin,q,base,v,run,.392*d,.192*r/m)
  }
  if(!door){
    const lip=x+k*w*.185
    box(lead,lip,h-.523*d,z,w*.286,.366*d,r*.267)
    box(felt,lip,h-.711*d,z,w*.246,.082*d,r*.211)
    const u=lip+k*.206
    t.pipe(brasswork,at(u,h-.691*d,z),at(u,h-.467*d,e-.372),.122*d,8)
    box(steel,u,h-.617*d,track,.263,.425*d,.193)
    box(gun,u,h-.742*d,z+.055,.309,.276*d,.314)
    for(const sign of hands)box(nickel,lip+sign*.082,h-.751*d,z-.061,.049,.084*d,.213*r)
  }else{
    box(iron,x,h-.666*d,e-.492,w*.569,.168*d,.464)
    box(b.light,x-k*.082,h-.753*d,e-.531,w*.413,.059*d,.114)
    for(const sign of hands)box(brass,x+sign*.264*w,h-.742*d,e-.469,.129,.183*d,.427)
  }
}

// A supply cassette at the door and an accessible heat-and-drain
// coupling at the end of the run, under a chamfered ceramic hood.
function curtain(a:Wing,x:number,door:boolean,cinema:boolean){
  const {t,at,box,h,e,reach:r,track,depth:d,span:w,b,s,fine}=a
  const u=x+s*w*(door?-.084:.121),z=r*.312,run=w*(door?.65:.418)
  const skin=cinema?b.p.flank:glaze
  t.loft(skin,[
    [-w*.489,.316*d,.139*r,.049,0,-.119*r],
    [-w*.329,.331*d,.219*r,.089,0,-.019*r],
    [w*.298,.332*d,.223*r,.096],[w*.483,.302*d,.122*r,.043,0,.057*r],
  ],at(x,h-.339*d,z))
  box(iron,u,h-.627*d,z,run+.21,.173*d,.296*r)
  box(felt,u,h-.721*d,z,run,.102*d,.252*r)
  if(!fine)return
  if(door){
    const n=cinema?6:4
    for(let j=0;j<n;j++){
      const v=z+.219*r*((j+.5)/n-.5)
      t.box(j===n-1?b.p.shell:steel,at(u,h-.791*d,v),[run-.102,.122*d,.212*r/n],0,roll(.384*d))
    }
    const lip=e-.396
    box(iron,u,h-.482*d,lip,run+.382,.437*d,.483)
    box(glaze,u,h-.681*d,lip,run+.216,.135*d,.368)
    box(b.light,u,h-.742*d,lip,run-.47,.092*d,.089)
  }else{
    const q=x-s*.241*w
    box(b.p.frame,q,h-.474*d,z,w*.312,.463*d,.328*r)
    box(skin,q,h-.684*d,z,w*.289,.239*d,.278*r)
    box(steel,q-s*.368,h-.804*d,z,.221,.157*d,.212*r)
    box(seal,q+s*.099,h-.789*d,z,.373,.103*d,.154*r)
    box(nickel,q+s*.122,h-.806*d,z,.19,.187*d,.062*r)
    box(iron,u,h-.493*d,track+.19,.365,.619*d,.558)
    for(const sign of hands){
      const v=u+sign*.079
      t.pipe(sign>0?steel:brass,at(v,h-.773*d,z+.014),at(v,h-.717*d,track+.247),.085*d,8)
    }
  }
}

// Deep, open underbeam with a protected line of dust conduit. A
// retracting guide lies between the flanges on the door side. Its
// power feed remains captive if the outer cassette is removed.
function truss(a:Wing,x:number,door:boolean,cinema:boolean){
  const {box,t,at,h,depth:d,reach:r,e,span:w,b,fine,s,track}=a
  const z=.296*r,q=x+s*w*(door?.173:-.114)
  box(iron,x,h-.246*d,z,w-.089,.43*d,.23)
  for(const sign of hands){
    const u=x+sign*w*.361
    t.loft(b.p.rib,[
      [.083,.299*d,.096,0,h-.283*d],[z,.414*d,.113,0,h-.449*d],
      [track-.277,.273*d,.098,0,h-.461*d],[e-.22,.158*d,.067,0,h-.244*d],
    ],at(u,0,0),[Z,Y,X])
    if(fine){
      box(steel,u,h-.763*d,z,.262,.314*d,.392)
      box(b.ink,u,h-.89*d,z,.141,.119*d,.233)
      t.beam(b.p.frame,at(u,h-.534*d,z),at(x,h-.356*d,track),.227*d,.123)
    }
  }
  box(gun,q,h-.352*d,e-.395,door?w*.531:w*.346,.373*d,.437)
  if(!fine)return
  const left=x-w*.438,right=x+w*.431
  t.pipe(brasswork,at(left,h-.469*d,z-.219),at(right,h-.469*d,z-.219),.152*d,8)
  if(door){
    const length=cinema?.612*w:.461*w
    box(iron,q,h-.568*d,e-.432,length,.162*d,.566)
    box(steel,q,h-.692*d,e-.502,length-.084,.173*d,.209)
    box(b.light,q,h-.755*d,e-.511,length-.603,.088*d,.113)
    for(const sign of hands){
      const u=q+sign*(length*.5-.129)
      box(b.ink,u,h-.564*d,e-.452,.204,.486*d,.511)
      box(steel,u,h-.795*d,e-.469,.113,.143*d,.244)
    }
  }else{
    box(iron,q,h-.362*d,z,.717,.523*d,.71)
    box(b.ink,q,h-.697*d,z,.656,.214*d,.662)
    box(seal,q,h-.798*d,z,.478,.119*d,.503)
    for(const sign of hands)box(nickel,q+s*.183*sign,h-.844*d,z,.086,.114*d,.571)
  }
}
