import type { Bearing } from './supports'
import { warmer } from './pierThermal'
import { brass,felt,gun,hands,iron,nickel,porcelain,seal,shell,steel } from './supportsKit.ts'

// The heated dry vestibule has two steel box sections wrapped round an
// accessible plate exchanger. The insulated jacketing ends above the
// sacrificial ice boot. No unprotected plumbing reaches the snow line.
export function exchanger(a:Bearing){
  const {box,t,at,shoe,panel,stud,b,h,corner,hand,fine,flip}=a
  const w=corner?2.692:2.174
  const high=h-(corner?1.631:1.374)
  const width=corner?1.392:1.215
  const rib=width*.5-.178
  shoe(b.p.frame,0,-.057,width+.113,1.426,0,.69,.137)
  shoe(shell,0,-.084,width-.08,1.056,.609,high+.084,.132)
  // Three discrete bearing levels, with a rolled flange between core
  // and load cell. Only the exposed concrete cap has a clipped corner.
  shoe(b.slab,0,-.109,width+.29,1.216,high,h-.857,.117)
  box(shell,0,h-.71,-.102,w-.464,.424,1.321)
  shoe(porcelain,0,-.124,w,1.494,h-.57,h+.036,.173)
  for(const k of hands){
    const x=k*rib
    box(porcelain,x,(high+.571)*.5,.164,.328,high-.492,.758)
    box(b.p.rib,k*(w*.5-.375),h-.541,.211,.294,.812,.712)
  }
  warmer(a,width,high)
  if(!fine)return
  shoe(steel,0,-.071,width+.021,1.304,.614,.808,.086)
  shoe(seal,0,-.063,width-.039,1.21,.778,.917,.091)
  shoe(steel,0,-.098,width+.318,1.274,high+.023,high+.173,.127)
  const channel=width-.735
  const top=high-.083
  box(iron,0,(.81+top)*.5,.455,channel+.132,top-.81,.194)
  // Lower air intake has real folded blades. Air rises along the two
  // heated returns and leaves the grille below the upper compression shoe.
  panel(gun,0,1.276,.538,channel+.163,.791,.183,.064)
  box(felt,0,1.273,.614,channel+.036,.621,.081)
  for(let i=0;i<5;i++){
    const y=1.063+i*.106
    box(i===3?brass:steel,0,y,.66,channel-.031,.041,.066)
  }
  const e=flip?hand:-hand
  for(const k of hands){
    const x=k*rib
    box(shell,x,1.178,.55,.24,.692,.111)
    stud(nickel,x,1.372,.603,.042)
    stud(nickel,x,1.003,.603,.04)
    box(steel,x,high-.213,.528,.257,.208,.112)
    const u=k*channel*.422
    t.pipe(k===e?brass:steel,at(u,1.613,.545),at(u,top+.117,.545),.054,8)
    box(gun,k*(w*.5-.372),h-.526,.578,.186,.439,.111)
    stud(nickel,k*(w*.5-.372),h-.612,.631,.057)
  }
  box(b.ink,e*rib,2.251,.532,.189,1.258,.108)
  box(b.light,e*rib,2.398,.587,.068,.763,.048)
  panel(porcelain,0,top-.341,.552,channel+.122,.624,.187,.065)
  for(let k=-1;k<=1;k++)box(seal,0,top-.331+.122*k,.65,channel-.057,.053,.063)
  // A seam and meltwater curb keep the bright upper service side
  // visually separate from the progressively darker base.
  box(steel,0,.474,.637,width-.124,.186,.111)
  box(iron,0,.494,.696,width-.311,.083,.047)
  if(corner)for(const k of hands)
    box(b.p.trim,k*.391,.499,.719,.143,.068,.042)
}
