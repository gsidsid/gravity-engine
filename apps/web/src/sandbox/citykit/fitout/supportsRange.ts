import type { Bearing } from './supports'
import { collector } from './pierCollector'
import { brass,green,gun,hands,iron,nickel,seal,steel,basalt } from './supportsKit.ts'

// Two plumb bearing blocks leave the drainage path visible between
// the concrete knees. The copper leader is on the sheltered return,
// outside the fork, and feeds a cast sump under the pavement.
export function suspension(a:Bearing){
  const {box,t,at,shoe,b,h,hand,corner,fine,stud,panel,flip}=a
  const reach=corner?1.083:.861,knee=h-1.316-reach
  const bearing=corner?2.887:2.47
  shoe(basalt,0,-.022,1.227,1.267,0,.375,.109)
  shoe(b.slab,0,-.036,.804,.876,.296,knee+.539,.096)
  for(const s of hands){
    const q=reach*s
    // Each 45-degree leg terminates on its own half of the stem.
    // A 557 mm member projects 197 mm each side of its seat.
    t.beam(b.slab,at(.211*s,knee+.211,-.036),at(q,h-1.316,-.036),.557,.777)
    shoe(b.slab,q,-.041,.553,.764,h-1.432,h-.766,.069)
    box(gun,q,h-(fine?.716:.619),-.052,.68,fine?.174:.376,.911)
  }
  box(b.p.frame,0,h-.217,-.094,bearing,.502,1.169)
  collector(a,knee)
  if(!fine)return
  shoe(gun,0,-.026,1.113,1.114,.343,.533,.135)
  shoe(steel,0,-.058,.977,1.033,.518,.636,.084)
  shoe(b.p.frame,0,-.026,.878,.913,.628,.846,.149)
  for(const s of hands){
    const q=reach*s
    // A laminated elastomeric isolation bearing with cold-rolled
    // abutments. Brass keepers lock each steel sole plate separately.
    box(seal,q,h-.621,-.053,.617,.098,.899)
    box(steel,q,h-.514,-.052,.724,.139,1.014)
    panel(steel,q,h-.817,.381,.456,.427,.154,.067)
    stud(brass,q,h-.834,.459,.084)
    box(iron,q,h-.239,.492,.168,.447,.116)
    box(steel,q,h-.218,.553,.063,.274,.047)
    box(b.p.rib,s*(bearing*.5-.027),h-.278,-.097,.116,.582,1.236)
  }
  // Steel saddle at the throat. Its spreader pin and slotted keeper
  // read as distinct parts even above eye level in a moving vehicle.
  panel(green,0,knee+.099,.405,.881,.502,.201,.112)
  t.pipe(steel,at(0,knee+.112,.486),at(0,knee+.112,.583),.185,12)
  stud(iron,0,knee+.112,.579,.096)
  for(const s of hands)stud(nickel,.321*s,knee+.102,.501,.039)
  // A protected light spine and a separate access cover for the
  // drain cleanout. Neither projects beyond the pavement shoe.
  const k=hand*(flip?.136:-.124)
  const top=Math.min(knee-.248,2.698)
  panel(gun,k,(top+.825)*.5,.43,.317,top-.825,.123,.052)
  box(b.light,k,top-.434,.496,.086,.655,.051)
  box(steel,k,top-.834,.493,.231,.053,.061)
  for(const s of hands)box(steel,k+s*.128,top-.433,.504,.026,.749,.032)
  const q=-hand*.513
  const behind=corner?-.259:-.342
  box(green,q,.76,behind,.287,.613,.388)
  t.pipe(flip?brass:steel,at(q,.981,behind),at(q,h-.262,behind),.097,9)
  for(const y of [1.167,knee-.165,h-.894]){
    t.pipe(gun,at(q,y-.052,behind),at(q,y+.057,behind),.132,8)
    box(steel,q*.729,y+.016,behind,.377,.113,.204)
  }
  box(gun,q,h-.573,behind,.386,.537,.458)
  if(corner){
    const c=hand*.389
    panel(steel,c,.246,.603,.319,.196,.056,.032)
    for(let j=-1;j<=1;j++)box(seal,c+j*.077,.251,.634,.044,.119,.027)
  }
}
