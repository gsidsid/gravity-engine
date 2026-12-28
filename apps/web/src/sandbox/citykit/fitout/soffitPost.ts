import type { District } from '../../urban/strata/station'
import { metal } from '../../port/metalwork'
import { X, Y, Z } from '../../vessel/geometry'
import { type Bench, bench, brass, felt, gun, hands, iron, nickel, seal, steel } from './supportsKit.ts'

const gunite=metal.grit(0x757775),tarnish=metal.turned(0x885e3e)
const boot=metal.elastic(0x373437),rime=metal.ceramic(0xb7bbba)
const fin=metal.enamel(0x833e30),tile=metal.ceramic(0x829188)
type Stanchion=Bench&{
  b:District;s:number;h:number;r:number;d:number;service:boolean;hall:boolean
}

// The foot remains on the surveyed bearing. The outer pair has a
// longer fore-and-aft wheelbase and carries the departure canopy.
export function post(b:District,x:number,z:number,h:number,s:number,hall:boolean,service:boolean){
  const kit=bench(b.t,b.theme,b.name+(hall?' hall':service?' goods':' shop'),x,z,b.fine)
  const r=hall?.617:.781,d=hall?1.272:.993
  const a={...kit,b,s,h,r,d,service,hall}
  const {box,shoe}=kit
  const heel=b.ice?.851:b.dry?.422:hall?.671:.508
  shoe(b.dry?b.bearing:b.ice?b.p.flank:gunite,0,-.027,r*2,d*2-.054,0,heel,b.dry?.092:.157)
  box(b.iron,0,heel+.031,-.018,2*r-.155,.098,2*d-.103)
  if(b.ice)warmed(a,heel)
  else if(b.dry)crane(a,heel)
  else catchbasin(a,heel)
  if(!kit.fine)return
  // Replaceable tow guard. The front plate and the rubber inserts
  // wrap the plinth. A seam separates them from the upper casting.
  const y=b.ice?.478:.244
  box(iron,0,y,d-.084,2*r-.364,.263,.094)
  for(const q of hands){
    const u=q*(r-.303)
    box(boot,u,y,d-.029,.197,.164,.043)
    box(b.ice?steel:tarnish,u,y+.082,d-.011,.106,.039,.022)
  }
}

// Alpine. Rain from the court passes between a deep concrete blade
// and a narrow dry riser. The sump can be cleared from the pavement.
function catchbasin(a:Stanchion,heel:number){
  const {b,s,box,shoe,t,at,d,r,h,fine,hall,service,panel,stud}=a
  const {p}=b
  const web=s*.214
  const high=h-(hall?1.85:1.59)
  shoe(b.concrete,web,-.109,2*r-.601,2*d-.533,heel-.026,high+.061,.089)
  const q=-s*(r-.226)
  box(p.frame,q,(heel+high)*.5,-.231,.239,high-heel+.12,d*1.221)
  box(service?b.band:tile,q,(heel+high)*.5,d*.393,.355,high-heel+.101,.18)
  const spread=hall?1.149:1.223
  t.loft(b.bearing,[
    [high-.146,d-.146,r-.089,.099,-.065],
    [high+.167,d-.146,r-.089,.099,-.065],
    [h-.647,d+.144,spread,.158,.028],
    [h-.445,d+.144,spread,.158,.028],
  ],at(0,0,0),[Y,Z,X])
  for(const k of hands)box(gun,k*.818,h-.364,.024,.55,.247,2*d+.139)
  box(b.concrete,0,h-.101,.017,2*spread+.344,.334,2*d+.593)
  if(!fine)return
  const leader=web+s*.049
  const z=d-.198
  const lip=heel+.563
  box(gun,leader,heel+.318,z-.082,.411,.616,.523)
  t.pipe(tarnish,at(leader,lip-.056,z),at(leader,high-.058,z),.112,9)
  stud(steel,leader,lip-.228,d-.074,.125)
  stud(gun,leader,lip-.224,d-.025,.072)
  for(const y of [lip+.242,3.328,high-.281]){
    box(iron,leader,y,z-.159,.366,.129,.336)
    t.pipe(nickel,at(leader,y-.054,z),at(leader,y+.078,z),.135,7)
  }
  for(const k of hands){
    const x=k*.818
    box(seal,x,h-.382,.044,.604,.092,2*d+.151)
    box(steel,x,h-.487,d+.106,.387,.263,.203)
    stud(brass,x,h-.491,d+.198,.053)
  }
  const f=d*.528
  panel(iron,q,1.888,f,.344,1.628,.197,.034)
  box(p.rib,q,1.954,f+.084,.281,1.316,.097)
  box(b.glow,q,2.144,f+.127,.124,.719,.056)
  box(gun,q,1.485,f+.144,.214,.097,.069)
  box(steel,q,2.713,f,.337,.124,.247)
  // Formwork prints on the blade's return. Kept off the glass and
  // away from the pipe clips so the wet and dry finishes stay legible.
  for(const y of [heel+.323,2.762,high-.539])
    box(gunite,web,y,-.115,2*r-.582,.039,2*d-.492)
}

// Frost. A heavily insulated load column with a thick air chamber,
// split maintenance doors and a drained, downward-facing warm sill.
function warmed(a:Stanchion,heel:number){
  const {b,s,h,r,d,box,shoe,fine,service,hall,panel,stud}=a
  const high=h-(hall?1.339:1.033)
  const y=(high+heel)*.5
  shoe(b.p.rib,0,-.193,2*r-.14,2*d-.552,heel+.016,high+.092,.143)
  for(const k of hands)
    box(b.concrete,k*(r-.184),y,d-.593,.272,high-heel+.104,.874)
  box(b.iron,0,y,d-.314,2*r-.492,high-heel+.113,.349)
  box(b.p.shell,0,high+.264,.006,2*r+.511,.663,2*d+.406)
  box(b.p.frame,0,h-.404,-.036,2*r+.291,.792,2*d+.117)
  box(b.bearing,0,h-.117,.089,2*r+1.218,.371,2*d+.763)
  const mouth=2*r-.613
  const z=d-.167
  box(b.p.flank,0,3.272,z,mouth,1.031,.274)
  if(!fine)return
  const vent=(u:number,n:number)=>{
    box(felt,0,u,d-.121,mouth-.079,n*.127+.058,.166)
    for(let j=0;j<n;j++){
      const y=u+(j-(n-1)*.5)*.127
      box(j?n>4?rime:steel:b.band,0,y,d-.028,mouth-.131,.067,.054)
    }
  }
  vent(3.267,6)
  if(service)vent(1.418,4)
  else{
    panel(b.p.flank,0,1.743,z,mouth,1.492,.217,.074)
    box(b.p.rib,0,1.701,z+.098,mouth-.097,1.228,.079)
    const q=s*(mouth*.5-.18)
    box(steel,q,1.551,z+.126,.139,.493,.083)
    box(gun,q,1.543,z+.149,.044,.324,.035)
    stud(steel,-q,1.527,z+.143,.058)
  }
  for(const k of hands){
    const x=k*(r-.176)
    box(b.p.frame,x,2.214,d-.142,.193,1.148,.149)
    box(b.glow,x,2.256,d-.082,.079,.87,.087)
    box(steel,x,high+.081,d+.18,.258,.366,.096)
    stud(nickel,x,high+.094,d+.222,.042)
    box(b.bearing,x,heel+.146,d-.387,.303,.231,.598)
  }
  const q=r*.512
  box(gun,0,high+.338,d+.194,2*q,.274,.169)
  box(b.glow,0,high+.349,d+.281,2*q-.119,.066,.077)
  box(b.p.shell,0,high+.508,d+.296,2*q+.177,.114,.297)
}

// Copper. The crane rail lands on two independent rolled beams.
// Oil descends through the inner channel to a shutoff and a strainer.
function crane(a:Stanchion,heel:number){
  const {b,s,h,r,d,box,t,at,stud,fine,hall,service}=a
  const high=h-(hall?1.563:1.263)
  const y=(high+heel)*.5
  const q=r-.267
  for(const k of hands){
    const x=k*q
    box(b.iron,x,y,-.036,.143,high-heel+.12,2*d-.583)
    box(service?b.band:fin,x,y,d-.332,.398,high-heel+.206,.132)
    box(b.p.frame,x,y,-d+.266,.426,high-heel+.11,.164)
    box(b.p.flank,x,high+.415,.064,.293,1.093,2*d+.121)
  }
  box(iron,0,heel+.151,.003,2*r-.091,.192,2*d-.239)
  box(b.p.frame,0,high+.041,.037,2*r+.557,.318,2*d+.241)
  box(b.p.rib,0,h-.129,.124,2*r+1.104,.387,2*d+.563)
  box(iron,0,h-.529,.078,2*r+.954,.617,.286)
  for(const k of hands)box(b.p.frame,0,h-.497,k*(d-.204),2*r+.757,.393,.182)
  if(!fine)return
  for(const k of hands){
    const x=k*(q-.188)
    t.pipe(k===s?tarnish:seal,at(x,heel+.144,.313),at(x,high,.313),k===s?.091:.072,8)
    box(gun,k*q,heel+.412,d-.366,.341,.621,.281)
    box(b.band,k*q,high+.283,d+.09,.226,.714,.17)
    stud(steel,k*q,high+.132,d+.166,.094)
    const z=d-.216
    if(k===s){
      box(steel,k*q,1.996,z,.198,1.351,.155)
      box(gun,k*q,2.137,z+.073,.142,.884,.044)
      box(b.glow,k*q,2.141,z+.097,.078,.764,.063)
    }
  }
  for(const y of [heel+.603,3.198,high-.493]){
    box(iron,0,y,d-.292,2*q+.297,.248,.289)
    box(b.p.rib,0,y,d-.135,2*q+.196,.184,.146)
    for(const k of hands)stud(nickel,k*q,y,d-.074,.049)
    box(gun,0,y,.314,q*2+.08,.137,.204)
  }
  box(iron,0,1.507,d*.337,2*q+.133,.236,.193)
  box(b.p.frame,0,1.524,d*.462,.391,.588,d*.697)
  t.pipe(iron,at(0,1.549,d*.566),at(0,1.549,d-.127),.191,10)
  t.pipe(brass,at(0,1.549,d-.181),at(0,1.549,d-.074),.147,8)
  stud(seal,0,1.549,d-.087,.084)
  box(steel,0,1.558,d-.036,.166,.049,.044)
}

