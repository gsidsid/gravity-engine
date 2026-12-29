import type { Bearing } from './supports'
import { annunciator } from './pierAnnunciator'
import { brass,gun,hands,iron,nickel,oxide,seal,steel } from './supportsKit.ts'

// Twin rolled sections with an open cable gap. The suspension cleats,
// dust skirts and removable lower screens can be replaced independently.
// Each crane-seat beam bears directly on both flanges.
export function girder(a:Bearing){
  const {b,h,corner,hand,flip,fine,shoe,box,at,stud,panel,t}=a
  const w=corner?2.754:2.223
  const foot=corner?.713:.524
  const q=corner?.277:.229
  const cap=h-(corner?1.517:1.28)
  shoe(b.slab,0,.004,1.052,1.301,0,foot,.105)
  box(gun,0,foot+.049,-.033,.926,.179,1.226)
  for(const s of hands){
    const u=s*q
    // The load-bearing channel remains visible through the open side.
    box(b.p.frame,u,(foot+cap)*.5,-.044,.126,cap-foot+.063,.801)
    for(const k of hands)
      box(k<0?iron:oxide,u,(foot+cap)*.5,k*.406-.063,.282,cap-foot+.086,.113)
    // Twin tapered shear plates under a separate heavy girder.
    t.beam(b.p.flank,at(u,cap-.119,-.073),at(s*(w*.5-.287),h-.684,-.073),.276,.627)
  }
  box(iron,0,cap-.034,-.056,.964,.386,1.036)
  box(b.p.rib,0,h-.398,-.119,w,.842,1.066)
  annunciator(a,q,cap)
  if(!fine)return
  for(const s of hands){
    const u=s*q
    for(const y of [foot+.183,cap-.347]){
      panel(oxide,u,y,.408,.333,.348,.149,.047)
      stud(steel,u,y,.481,.066)
    }
    // Protected chase along one outer web, a diagonal stay to the
    // sheltered side of each head and a replaceable pin in the shoe.
    const edge=s*(w*.5-.287)
    panel(b.p.frame,edge,h-.706,.418,.382,.415,.158,.073)
    t.pipe(brass,at(edge,h-.744,.472),at(edge,h-.744,.551),.112,9)
    stud(iron,edge,h-.744,.544,.061)
    box(steel,edge,h-.466,.404,.128,.574,.141)
    box(b.ink,s*.409,foot+.161,-.039,.077,.356,1.073)
    for(const k of hands)
      t.pipe(nickel,at(s*.383,foot+.101,k*.531-.023),at(s*.383,foot+.202,k*.531-.023),.055,6)
  }
  box(b.p.frame,0,h-.16,-.109,w+.094,.147,1.121)
  box(steel,0,h-.734,-.101,w+.043,.115,1.223)
  panel(iron,0,cap-.096,.457,.913,.377,.138,.052)
  box(b.ink,0,cap-.089,.521,.651,.127,.053)
  const sign=flip?hand:-hand
  const u=sign*.393
  t.pipe(brass,at(u,foot+.221,.023),at(u,cap+.111,.023),.071,9)
  t.pipe(seal,at(u,foot+.24,-.158),at(u,cap+.128,-.158),.053,8)
  for(const y of [1.223,2.168,cap-.687]){
    box(gun,u,y,-.051,.224,.103,.457)
    box(steel,-sign*.01,y+.017,-.469,.699,.157,.178)
  }
  // Preserve an open reveal above the shielded push plate.
  panel(gun,-sign*q,1.882,.413,.252,1.109,.164,.041)
  box(b.light,-sign*q,2.069,.499,.077,.482,.054)
  box(steel,-sign*q,1.553,.497,.19,.133,.044)
  box(oxide,0,foot*.466,.646,.691,.193,.089)
  for(const s of hands)box(brass,s*.178,foot*.471,.691,.197,.101,.064)
}
