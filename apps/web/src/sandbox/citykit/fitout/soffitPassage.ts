import type { Site } from '../../urban/fronts/site'
import { tile } from '../../port/kit'
import { X, Y, Z } from '../../vessel/geometry'
import { bench, brass, felt, gun, hands, iron, nickel, seal, steel } from './supportsKit.ts'
import { type Wing as Beam, relief } from './traversePorchWing.ts'
import { aisleWorks } from './avenueService.ts'

// Join the seats built by arcade(). The inner and outer saddles have
// different setbacks, but share a single transverse girder. Its driving
// dimensions are the sign crown below and the first occupied floor above.
export function passageBeam(b:Site,s:number){
  const {front,ceiling:h,base,fine,ice,dry,p,edge,side,plan}=b
  const inside=side+.821,outside=edge-.706
  const length=outside-inside,center=s*(inside+outside)*.5
  const theme=ice?'ice':dry?'badlands':'alpine'
  const a=bench(b.t,theme,plan.street[s<0?0:1][0]+' beam',center,front,fine)
  const {box,at}=a
  const reach=plan.porch,e=reach-.214,track=reach*.664-.056
  const depth=Math.min(h-5.112,ice?.492:dry?.391:.462)
  const high=base-.326
  const n=Math.max(3,Math.round(length/(ice?5.516:dry?6.142:6.783)))
  const span=length/n
  const job={...a,b,h,depth,reach,span,e,s,track}
  box(ice?p.flank:p.frame,0,h-depth*.394,track,length+.268,depth*1.019,ice?.987:dry?.239:.581)
  box(dry?b.ink:ice?p.rib:b.shade,0,h-depth*.777,track,length+.149,depth*.431,dry?.623:.831)
  // The high row of lights over the shop window is recessed behind
  // the sign. Its purlin steps up at the two low corner workshops.
  const drop=Math.min(.824,h-5.132)
  box(b.shade,0,h-drop*.446,.128,length+.227,drop*1.074,.391)
  box(ice?p.shell:dry?iron:p.rib,0,h-drop*.806,.294,length+.393,drop*.316,.259)
  box(b.ink,s*.439,high,e-.037,length+1.267,.223,.264)
  box(b.shade,s*.362,h+.454*(base-h),e-.11,length+1.206,.833*(base-h),.238)
  box(p.frame,s*.404,h+.043,e-.033,length+1.389,.265,.297)
  for(let i=0;i<=n;i++){
    const x=s*(span*i-length*.5)
    const bearing=i===0||i===n
    const w=bearing?.572:ice?.288:dry?.184:.256
    const z=bearing?(i===0?.634:.693)*reach:track
    box(ice?b.slab:dry?p.rib:p.flank,x,h-depth*.321,e*.476,w,depth*.833,e*1.013)
    if(fine&&drop>.311)box(ice?p.frame:b.ink,x,h-drop*.444,.296,w+.06,drop*.937,.373)
    box(ice?p.flank:gun,x,h+.48*(base-h),e+.053,w*.711,.772*(base-h),.191)
    if(bearing){
      box(p.frame,x,h-depth*.371,z,w+.423,depth*.921,1.198)
      if(fine){
        // A diagonal web at the end of the run transmits racking
        // loads to the plumb stop. Each has a steel receiver plate.
        const outer=i===n?s:-s
        box(steel,x,h+.341,e+.099,.423,.429,.146)
        box(b.ink,x,h+.346,e+.151,.254,.363,.083)
        for(const k of hands)a.stud(nickel,x,h+.341+.111*k,e+.186,.038)
        a.t.beam(p.rib,at(x-outer*.136,h-depth*.406,z-.064),
          at(x-outer*1.163,h-depth*.406,z-1.091),depth*.687,.169)
      }
    }
    if(i===n)break
    const q=x+s*span*.5
    if(fine){
      const half=(span-.216)*.5,y0=h+.149,y1=high-.079
      b.g.sheet(ice?tile.rib:tile.vent,0x949895,
        [at(q-half,y1,e+.014),at(q+half,y1,e+.014),at(q+half,y0,e+.014),at(q-half,y0,e+.014)],Z)
    }
    if(relief(job,q,i,n))continue
    if(ice)snowbox(job,q,i)
    else if(dry)sunbox(job,q,i)
    else trough(job,q,i)
  }
  if(fine&&b.id===4&&s<0&&!ice)aisleWorks(job,.5*length)
}

// The loading lane is in the return of the same building. The drip
// and every hook stay outside the cable run at .276 from its wall.
// Keep a line through the two existing cargo-sign cutouts underneath.
export function sideReturn(b:Site,s:number){
  const {p,ice,dry,ceiling:h,back,front,edge,plan,fine}=b
  const theme=ice?'ice':dry?'badlands':'alpine'
  const {box,t,at}=bench(b.t,theme,plan.street[s<0?0:1][0]+' return',edge*s,front,fine)
  const end=plan.porch-.328
  const length=end+front-back
  const z=end-length*.5
  const depth=Math.min(h-5.122,.367)
  const n=Math.max(3,Math.round(length/(ice?8.436:dry?6.82:8.91)))
  const pitch=(length-.893)/n
  box(p.frame,1.306*s,h-depth*.264,z,.384,.93*depth,length-.109)
  box(ice?p.shell:dry?b.ink:p.rib,1.498*s,h-depth*.402,z,.112,depth*.828,length-.168)
  const seat=plan.porch*.693-.056
  box(b.slab,.332*s,h-depth*.343,seat,2.289,depth*.91,.327)
  if(ice)box(p.rib,.837*s,h-depth*.309,z,.827,.947*depth,length-.217)
  else if(!dry)box(p.flank,.617*s,h-depth*.137,z,.209,depth*.645,length-.393)
  for(let i=0;i<=n;i++){
    const a=end-.443-i*pitch
    box(dry?iron:p.rib,.94*s,h-depth*.396,a,1.023,depth*1.059,.239)
    if(!fine)continue
    box(steel,s*1.494,h-depth*.289,a,.187,depth*.899,.354)
    if(!ice){
      box(gun,s*.77,h-depth*.492,a,.362,depth*.762,.419)
      if(i<n)t.pipe(dry?brass:nickel,at(s*.773,h-depth*.4,a-pitch+.012),
        at(s*.773,h-depth*.4,a-.012),depth*.291,7)
    }else if(i<n){
      const a0=a-pitch*.5
      box(felt,s*.723,h-depth*.696,a0,.547,depth*.328,pitch-.757)
      for(const dir of hands)box(steel,s*(.716+.114*dir),h-depth*.869,a0,.071,depth*.228,pitch-.869)
    }
  }
}

// Range. A pair of scuppers in each deep bay sit behind a cast
// weather lip. There is a fall from the centre of the collector to
// the saddles. At human distance the steel catches and socket show.
function trough(a:Beam,x:number,i:number){
  const {b,h,depth:d,reach:r,e,track,span,box,t,at,stud,fine}=a
  const y=h+(b.base-h)*.511
  const end=span*.5-.368
  box(b.slab,x,y,e+.024,span-.294,(b.base-h)*.471,.116)
  box(b.woodwork,x,h-d*.179,r*.271,span-.11,d*.566,.642)
  box(b.p.frame,x,h-d*.241,e-.214,span-.105,d*.734,.524)
  if(!fine)return
  box(gun,x,h-d*.211,e-.058,span-.362,d*.631,.248)
  box(steel,x,h-d*.397,e+.046,span-.491,d*.143,.106)
  const u=x+end*(i%2?1:-1)
  box(brass,u,y,e+.082,.214,(b.base-h)*.362,.093)
  stud(nickel,u,y,e+.116,.038)
  for(const k of hands){
    const q=x+k*(end-.04)
    const to=e-.476
    t.pipe(brass,at(q,h-d*.343,to),at(q,h-d*.343,track+.137),d*.196,7)
    box(b.p.rib,q,h-d*.307,to,.217,d*.772,.184)
    box(steel,q,h-d*.245,track+.344,.244,d*.659,.197)
  }
  const run=span*.487
  box(b.p.dark,x,h-d*.401,r*.281,run+.123,d*.537,.467)
  box(i%2?nickel:b.light,x,h-d*.657,r*.281,run,d*.127,.167)
  for(const k of hands)box(steel,x+k*run*.471,h-d*.58,r*.282,.163,d*.316,.354)
}

// Frost. The bearing beam carries insulated distribution boxes. The
// exposed undersides of alternating boxes admit air through a baffled
// opening or close up around the service cassette and meltwater drain.
function snowbox(a:Beam,x:number,i:number){
  const {b,h,depth:d,reach:r,e,span,box,stud,fine}=a
  const supply=(i+b.id)%3!==1
  const y=h+(b.base-h)*.489
  const size=b.base-h
  box(b.p.shell,x,h-d*.336,r*.311,span-.209,d*.736,r*.567)
  box(b.p.rib,x,h-d*.218,e-.517,span-.212,d*.731,.886)
  box(supply?b.p.flank:b.slab,x,y,e+.038,span-.257,size*.544,.156)
  if(!fine)return
  const u=span*.293
  for(const k of hands){
    const q=x+k*u
    box(b.p.frame,q,y,e+.108,.165,size*.439,.09)
    stud(steel,q,y,e+.137,.047)
    box(gun,q,h-d*.61,r*.281,.239,d*.688,r*.469)
  }
  if(supply){
    box(felt,x,h-d*.731,r*.25,span*.529,d*.218,r*.236)
    for(let j=0;j<5;j++)
      box(steel,x,h-d*.863,r*(.154+j*.049),span*.503,d*.223,.081)
    box(iron,x,y,e+.093,span*.414,size*.256,.138)
    for(const k of hands)box(nickel,x,y+k*.064*size,e+.164,span*.351,.048,.077)
  }else{
    box(b.slab,x,h-d*.712,r*.265,span*.464,d*.317,r*.354)
    box(iron,x,h-d*.831,r*.239,span*.362,d*.161,.451)
    box(b.light,x,h-d*.921,r*.24,span*.31,d*.121,.181)
    box(seal,x,y,e+.128,span*.211,.139,.079)
  }
}

// Copper. A service duct passes through the deep open beams, above the
// projecting merchandise cases. The lower lip shadows the vent screen.
function sunbox(a:Beam,x:number,i:number){
  const {b,h,depth:d,reach:r,e,span,box,t,at,fine}=a
  const {p}=b
  const m=i%3?iron:b.ink
  const gap=b.base-h
  box(m,x,h+.216,e+.069,span-.194,.164,.213)
  for(const k of hands){
    const q=x+k*span*.291
    t.loft(p.frame,[
      [.054,d*.514,.084,0,h-d*.379],[r*.369,d*.514,.084,0,h-d*.379],
      [e-.099,d*.232,.084,0,h-d*.097],
    ],at(q,0,0),[Z,Y,X])
  }
  if(!fine)return
  for(const k of hands){
    const z=r*(.31+k*.071)
    t.pipe(k<0?brass:steel,at(x-span*.5+.035,h-d*.266,z),at(x+span*.5-.035,h-d*.266,z),d*.19,7)
    const q=x+k*span*.291
    box(gun,q,h-d*.363,r*.321,.252,d*.484,r*.233)
    box(b.p.rib,q,h+.379,e+.081,.242,.417,.172)
    a.stud(brass,q,h+.432,e+.153,.052)
  }
  box(p.frame,x,h-d*.262,r*.344,.14,d*.626,r*.519)
  box(i%2?m:p.trim,x,h-d*.583,r*.34,.122,d*.218,r*.404)
  const n=Math.max(1,Math.floor((gap-.643)/.347))
  for(let j=0;j<n;j++)
    box(p.flank,x,h+.324+(gap-.638)*(j+.5)/n,e+.076,span-.434,.084,.218)
}
