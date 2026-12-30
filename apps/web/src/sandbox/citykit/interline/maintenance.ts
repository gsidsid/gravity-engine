import type { Works } from '../../port/kit'
import type { PortTheme } from '../../berths/reserve'
import { metal } from '../../port/metalwork'
import { type Yard, ink, rib, yard, zinc } from '../../urban/admiralty/works'
import { arrow } from '../transfers/approachMarks'
import { beacon, pad, slab, cast, recess, weld, up } from '../fabric/armour'
import { returnWall } from '../harbours/reveal'
import { ash, hands, rim, steel } from './section'

const pvc=metal.amber(0xec672c),neutral=metal.ceramic(0xcacac3)
const amber=metal.optic(0xffa93d),canvas=metal.enamel(0x997446)
const substrate=metal.grit(0x706865),jacket=metal.elastic(0x282723)

// Rubber foot, flared body, retroreflective sleeves and an open dark
// neck. The taper is continuous across material changes.
function cone(d:Yard,x:number,z:number,h:number){
  const {t,mid,fine}=d,n=fine?14:mid?9:6
  pad(d,x,z,.538,.538,-.043,.083,.073,ink,.021)
  const r=(u:number)=>.211-u*.159
  let a=.051
  for(const [b,m] of [[.34,pvc],[.5,ash],[.642,pvc],[.81,ash],[.997,pvc]] as const){
    t.turn(m,[x,0,z],[[h*a,r(a)],[h*b,r(b)]],n,up)
    a=b
  }
  t.turn(pvc,[x,0,z],[[h*a,r(a)],[h*.999,.036]],n,up)
  t.turn(ink,[x,0,z],[[h*.999,.036],[h*.863,.033],[h*.863,0]],n,up)
}

// A replaceable deformable nose, with a hydraulic damper behind the
// foremost plate. The chevrons face vehicles on the protected side.
function cushion(d:Yard,x:number){
  const {mid,fine,t,box}=d,z=13.456
  pad(d,x,z,3.492,1.149,-.064,.224,.163,cast,.067)
  for(const a of hands){
    const u=z+.39*a
    t.pipe(steel,[x-1.688,.623,u],[x+1.687,.623,u],.093,fine?12:6)
    t.pipe(jacket,[x+.403,.623,u],[x+1.263,.623,u],.181,fine?12:6)
  }
  for(let i=0;i<4;i++){
    const q=x-1.428+.868*i
    box(i===3?rib:pvc,q,.697,z,.332,1.181,1.034,.109)
    if(mid)box(ink,q-.161,.514,z,.112,.256,.774,.036)
  }
  const r=returnWall(d,x,z,-1)
  slab(r,[0,1.631,1.064,1.292,.156],1.171,1.591,d.spine,.056)
  slab(r,[0,1.646,.936,1.136,.116],1.51,1.654,ink,.035)
  arrow(r,0,1.637,1.647,.783,3,amber)
  for(const s of hands){
    box(cast,x-1.38,1.229,z+s*.406,.223,1.104,.193)
    if(fine)t.pipe(rim,[x-1.721,.913,z+s*.379],[x-1.506,.913,z+s*.379],.061,6)
  }
}

// Cast concrete at Range, ballast-filled ribbed mouldings at Copper,
// paired insulated snow stakes and slotted recovery rails at Frost.
function barricade(d:Yard,x:number,index:number){
  const {box,t,ice,dry,mid,fine}=d,z=12.819
  if(ice){
    for(const a of hands){
      const u=x+a*1.284
      pad(d,u,z,.551,.673,-.046,.178,.113,cast,.032)
      pad(d,u,z,.233,.253,.121,1.611,.047,d.service,.022)
      box(pvc,u,1.332,z,.291,.167,.309,.037)
    }
    for(const y of [.567,1.046]){
      box(neutral,x,y,z,3.181,.304,.217,.057)
      for(const k of [-1,0,1])box(pvc,x+k*.834,y,z-.122,.42,.266,.074)
    }
  }else{
    const m=dry&&index%3!==0?pvc:substrate
    pad(d,x,z,3.422,.678,-.046,.274,.097,m,.036)
    t.loft(m,[[-1.639,.157,.271,.064],[1.639,.157,.271,.064]],[x,.399,z])
    pad(d,x,z,3.246,.339,.48,1.123,.116,m,.039)
    box(ink,x,.881,z-.158,2.791,.312,.098,.022)
    if(mid)for(let i=-3;i<=3;i++){
      const u=x+i*.376
      t.beam(i%2?ash:pvc,[u-.086,.752,z-.208],[u+.086,1.021,z-.208],.129,.047)
    }
    for(const a of hands){
      box(weld,x+a*.931,.111,z-.319,.419,.161,.082)
      if(fine)t.pipe(zinc,[x+1.424*a,.911,z-.128],[x+1.424*a,.911,z-.211],.071,8)
    }
  }
  if(index%3===0)beacon(d,x,ice?1.157:1.108,z,.123,index)
}

function generator(d:Yard,x:number){
  const {box,t,ice,dry,mid,fine}=d,z=13.671
  pad(d,x,z,3.184,.882,-.038,.29,.148,ink,.051)
  pad(d,x,z,2.746,.813,.219,1.427,.154,dry?d.hull:d.service,.067)
  box(recess,x-.433,.838,z-.389,1.316,.848,.197,.051)
  box(canvas,x+.719,.894,z-.426,.626,.687,.144,.034)
  for(const a of hands){
    const u=x+a*1.289
    box(steel,u,.836,z,.142,1.307,.928,.044)
  }
  if(ice){
    for(const a of hands)t.pipe(steel,[x-.951,1.497,z+.187*a],[x+.929,1.497,z+.187*a],.146,mid?10:6)
  }else{
    pad(d,x+.721,z,.664,.684,1.337,1.623,.117,cast,.041)
    t.pipe(weld,[x+.711,1.557,z],[x+.711,2.116,z],.141,mid?10:6)
    t.pipe(rib,[x+.711,2.034,z],[x+.711,2.184,z],.198,mid?10:6)
  }
  if(mid)for(let i=-2;i<=2;i++)box(steel,x-.438,.839+i*.136,z-.492,1.102,.074,.094)
  if(fine){
    box(cast,x+.731,.933,z-.492,.419,.392,.097)
    for(const a of hands)box(amber,x+.731+a*.114,.971,z-.533,.073,.081,.031)
  }
}

/** +X traffic, +Z shoulder. The narrow closure does not occupy either
 * 5.4 m vehicle lane. Rotate the complete assembly on the other side.
 * No person or full-width parked vehicle in the live running band. */
export function maintenance(g:Works,theme:PortTheme,lod:number){
  const d=yard(g,theme,lod)
  for(let i=0;i<5;i++)cone(d,-23.61+i*2.406,13.743-.233*i,.877-.038*(i%2))
  cushion(d,-11.228)
  for(let i=0;i<6;i++)barricade(d,-7.283+3.594*i,i)
  generator(d,-3.498)
  for(const x of [-7.521,1.393,3.117]){
    pad(d,x,13.672,1.541,.837,-.039,.638,.089,d.lip,.054)
    pad(d,x,13.672,1.602,.892,.534,.814,.129,x===1.393?canvas:d.spine,.041)
    if(d.mid)for(const a of hands)d.box(rib,x+a*.462,.497,13.659,.116,.721,.933,.028)
  }
  // Replacement cartridges waiting at the workface.
  for(const a of [-1,0,1]){
    const x=7.614+a*1.031,z=13.733
    d.t.pipe(a===1?canvas:steel,[x,-.038,z],[x,1.218,z],.389,d.mid?12:7)
    for(const y of [.321,.979])d.t.pipe(ink,[x,y-.065,z],[x,y+.047,z],.411,d.mid?12:7)
    if(d.fine)d.t.pipe(weld,[x+.189,1.168,z],[x+.189,1.257,z],.064,8)
  }
  for(let i=0;i<4;i++)cone(d,13.346+i*2.49,12.926+i*.253,.827)
}
