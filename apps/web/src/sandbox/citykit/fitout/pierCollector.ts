import type { Bearing } from './supports'
import { brass, green, gun, hands, iron, nickel, seal, steel } from './supportsKit'
import { cheek, dim, ember, mica, mint, pearl } from './pierSide'

// Alpine. One cheek of the fork is the wet service. Its other side
// faces the shop queue. A column on the corner carries a gutter
// inspection trap, an aisle column gets a protected refill niche.
export function collector(a: Bearing, knee: number) {
  const { corner, hand, fine, flip } = a
  const { block, cast, boss, slit, fold } = cheek(a,hand)
  const top = Math.min(knee-.36,3.061)
  const c = -.059
  const outer = corner || (flip ? hand>0 : hand<0)
  const y = outer ? 1.619 : 1.443
  const shell = a.b.id===4 ? dim : green
  // The heel of the stock is 402 mm off centre. The die casting
  // engages it by 14 mm and shelters the folded copper service line.
  block(iron,.415,(.963+top)*.5,c,.523,top-.963,.054)
  block(shell,.465,top-.274,c,.586,.582,.123)
  block(outer?gun:pearl,.468,y-.16,c,.501,outer?.619:.817,.115)
  block(nickel,.526,y+.171,c,.557,.089,.147)
  slit(outer?mint:ember,.523,.596,y+.069,c,.406,.062)
  if(!fine)return
  // The return downpipe has a tall sight gauge and its own high
  // cross-feed. Keep the glass and the three head marks on the free
  // strip of concrete, with a clear view from inside the arcade.
  const tap=cheek(a,-hand)
  tap.block(steel,.424,1.957,.116,.26,1.08,.063)
  tap.block(iron,.459,1.965,.116,.185,.933,.038)
  tap.block(brass,.48,1.798,.116,.062,.521,.023)
  tap.block(green,.464,2.515,-.098,.663,.126,.094)
  for(let j=0;j<3;j++)tap.fold(nickel,.475,.501,2.34-j*.094,.116,j===2?.154:.093,.023)
  for(const s of hands){
    const z=c+s*.276
    block(mica,.431,(1.016+top)*.5,z,.044,top-.939,.083)
    block(s>0?brass:steel,.541,top-.251,c+s*.229,.041,.394,.053)
  }
  // Cast shear lock; shallow stainless bands retain a replaceable
  // stone panel even after opening the inspection door below.
  cast(steel,.532,top-.258,c,.367,.438,.057,.051)
  block(seal,.562,top-.229,c,.282,.321,.029)
  if(outer){
    // Removable litter basket, quarter turn isolator and screen.
    cast(green,.529,y-.194,c,.46,.466,.081,.074)
    boss(brass,.562,.593,y-.142,c,.144,10)
    boss(iron,.587,.618,y-.142,c,.103,8)
    block(nickel,.619,y-.14,c,.146,.036,.026)
    for(let i=0;i<3;i++)fold(steel,.571,.61,top-.139-i*.094,c,.249,.053)
    block(mica,.478,1.114,c,.406,.191,.116)
    block(seal,.539,1.107,c,.267,.071,.046)
  }else{
    // An indented catch tray, drain slots and a nozzle which terminates
    // just above the opening. Stone and steel stand proud of the valve.
    block(dim,.529,1.257,c,.351,.478,.041)
    block(gun,.554,1.413,c,.155,.096,.109)
    a.t.pipe(nickel,a.at(hand*.582,1.379,c),a.at(hand*.582,1.319,c),.027,7)
    cast(steel,.546,.976,c,.549,.135,.246,.033)
    block(seal,.591,1.041,c,.414,.019,.114)
    for(let j=-1;j<=1;j++) block(mica,.594,1.052,c+.101*j,.032,.022,.124)
    block(brass,.581,top-.232,c,.162,.094,.034)
    for(const s of hands)boss(nickel,.516,.562,1.213,c+s*.207,.024,6)
  }
}
