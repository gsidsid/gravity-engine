import { callPoint, chase, union } from './riserCopper'
import type { Bearing } from './supports'
import { brass, gun, hands, iron, seal, steel } from './supportsKit'
import { cheek, ember, forge, mica, mint } from './pierSide'

// Copper. A dustproof platform call point sits in the web of the
// street-facing post. The other channel carries the emergency line's
// locking coupling and test point. Keep the upper flanges exposed.
export function annunciator(a: Bearing, q:number, cap:number) {
  const { hand, corner, fine, flip }=a
  const s=flip?hand:-hand
  const speaker=!corner && (a.b.id%3===2?hand>0:hand<0)
  const { block,cast,boss,slit,fold }=cheek(a,s)
  const z=-.061
  // Tie the back to both rolled faces. It misses the two risers,
  // and lands on the cross clamps at 1223 and 2168.
  const end=Math.min(3.372,cap-.837)
  for(const k of hands)block(iron,.333,1.735,z+k*.406,.094,1.313,.138)
  block(gun,.458,1.691,z,.884,1.263,.127)
  block(speaker?forge:steel,.537,1.62,z,.621,.936,.121)
  block(iron,.51,2.226,z,.803,.217,.268)
  slit(speaker?ember:mint,.5935,.6405,2.085,z,.475,.035)
  // The reverse channel carries a separate desander. Its four
  // pressed louvers sit inside the flange, below the service bridge.
  const air=cheek(a,-s)
  air.block(iron,q+.081,1.692,z,.526,1.367,.052)
  chase(a,s,z,speaker)
  if(!fine)return
  for(let j=0;j<4;j++)air.fold(j===3?brass:steel,q+.104,q+.136,2.164-j*.138,z,.421,.085)
  for(const k of hands){
    const u=z+k*.345
    block(k<0?brass:steel,.533,1.624,u,.047,.948,.094)
    block(k===s?forge:mica,.543,1.215,u,.093,.128,.087)
  }
  if(!corner){
    if(speaker)callPoint(a,s,z)
    else union(a,s,z)
  }else{
    cast(iron,.591,1.647,z,.541,.758,.118,.071)
    boss(steel,.634,.673,1.624,z,.213,10)
    boss(seal,.664,.705,1.624,z,.156,9)
    boss(mica,.697,.734,1.624,z,.126,8)
    for(const k of hands)block(forge,.716,1.624,z+k*.164,.117,.081,.091)
    block(brass,.655,1.919,z,.216,.042,.05)
  }
  // One open-ended heat break above the recess. Stand off the web
  // so the air gap remains legible between the two load paths.
  const depth=.493-q
  block(gun,.49-.5*depth,end-.131,.129,.386,.107,depth)
  block(steel,.486,end-.137,.127,.339,.153,.051)
}
