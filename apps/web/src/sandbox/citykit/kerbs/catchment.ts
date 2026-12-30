import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import type { Coating, V } from '../../vessel/geometry'
import type { Lines } from '../../urban/pavement/lines'
import { mix, palette, way, type Paint } from '../../urban/pavement/surface'
import { finish } from '../../frontage/stock'

// Only a straight, raised kerb seat receives one of these interchangeable
// drains. Drop crossings retain the whole width of their measured flares.
const heel = way + .129
const shoe = metal.satin(0x646961), bright = metal.turned(0x93978e)
const iron = metal.carbon(0x343a39), gap = metal.elastic(0x161c1c)
const sediment = metal.grit(0x675749), oxide = metal.satin(0x7d5e45)
const scale = metal.grit(0x535d52), damper = metal.elastic(0x282d2e)
const warm = metal.amber(0xb6753a)
type Pt = [z:number,y:number]
type Face = (points:Pt[],x:number,n:number,m:Coating)=>void

// A drain face has real depth to the debris screen. Its upper return is
// sheltered under the casting and its lower shelf falls towards the road.
// The only opening faces the roadway, never the pedestrian tread.
export function catchment(g:Works,d:Lines,p:Paint,dx:number,dz:number,
  l:number,r:number,h:number,key:number,space:number){
  const ice=p===palette('ice'),dry=p===palette('badlands')
  const rim=ice?bright:dry?oxide:shoe,back=ice?shoe:dry?sediment:scale
  const t=g.g
  const pt=(x:number,[z,y]:Pt):V=>[dx*x,y,dz*(way+z)]
  const edge=(x:number,u:number,a:Pt,b:Pt,m:Coating)=>
    t.face([pt(x,a),pt(u,a),pt(u,b),pt(x,b)],m,[0,b[0]-a[0],(a[1]-b[1])*dz])
  const wall:Face=(points,x,n,m)=>t.face(points.map(v=>pt(x,v)),m,[n*dx,0,0])
  const foot:Pt=[0,0],lip:Pt=[.009,h*.753],head:Pt=[.035,h],tail:Pt=[.105,h]
  const slot=ice?.042:dry?.058:.077
  const low:Pt=[.006,.007],rear:Pt=[slot,.007],roof:Pt=[slot,h*.753]
  const cheek=[low,rear,roof,lip,foot]
  const cap=ice?.071:.049, width=r-l
  const bars=ice?2:dry?3:space<.9?3:5+(key&1)
  const strut=ice?.052:dry?.046:.025
  const pitch=(width-cap*2+strut)/bars
  edge(l,r,tail,[.129,0],back)
  edge(l,r,lip,head,rim)
  for(const x of [l,r-cap]){
    edge(x,x+cap,foot,lip,shoe)
    edge(x,x+cap,head,tail,iron)
  }
  for(let i=0;i<bars;i++){
    const a=l+cap+pitch*i,b=a+pitch-strut
    wall(cheek,a,1,shoe)
    wall(cheek,b,-1,shoe)
    edge(a,b,foot,low,back)
    edge(a,b,low,rear,dry?sediment:damper)
    edge(a,b,rear,roof,gap)
    edge(a,b,roof,lip,iron)
    edge(a,b,head,tail,ice?shoe:dry?iron:back)
    if(i===bars-1)continue
    edge(b,b+strut,foot,lip,ice?metal.satin(p.trim):rim)
    edge(b,b+strut,head,tail,rim)
  }

  // The removable lid belongs in the actual stone course. Cut its bed
  // once; handle pockets are folded down into it, never added decals.
  if(space<.9)return
  const depth=ice?.248:dry?.358:.315
  const last=heel+depth
  if(!ice){
    // Surface water stains downhill at the slot. Fine dust banks up on
    // the leeward corner of the access panel instead of filling the walk.
    const h=(key&2)?1:-1,x=h>0?r:l
    const run=(dry?.503:.226)+((key>>>4)%9)*.031
    const s=heel+(dry?.063:.028)
    const blend=dry?mix(p.paver,0xa67b59,.46):mix(p.paver,0x3b4942,.46)
    d.cut([[x,s],[x+run*h,s-.017],[x+run*.62*h,s+.063],[x,s+depth*.5]],blend,finish.nonslip)
    d.cut([[x,s+.013],[x+run*.47*h,s],[x+run*.26*h,s+.044],[x,s+.076]],
      mix(blend,p.seam,.34),finish.nonslip)
  }
  // Follow the removable panel edges with two kerfs to the continuous
  // expansion seam. Neither stamp reaches the road or the wheel ramps.
  const end = heel + space * .57
  const saw=mix(p.walk,p.seam,ice?.54:.69)
  for(const x of [l,r])d.stroke([x,last],[x,end],ice?.032:.026,saw,ice?finish.extrusion:finish.nonslip)
  d.cut([[l,heel],[r,heel],[r,last],[l,last]],null)
  const pad=(a:number,b:number,c:number,k:number,m:Coating)=>
    edge(a,b,[c+.129,0],[k+.129,0],m)
  const reveal=.021,border=.058,far=width-border
  pad(l,r,0,reveal,gap)
  pad(l,r,depth-reveal,depth,damper)
  pad(l,l+border,reveal,depth-reveal,shoe)
  pad(l+far,r,reveal,depth-reveal,shoe)
  const bar=(a:number,b:number,m:Coating)=>pad(l+a,l+b,reveal,depth-reveal,m)
  const central=width*(dry?.591:ice?.344:.473)
  const widthOfLid=central-border
  const n=ice?2:dry?3:7
  const separation=widthOfLid/n
  for(let j=0;j<n;j++){
    const a=l+border+separation*j,b=a+separation
    // The discharge slits are transverse to walking. Each slot has
    // beveled cheeks and a closed sump only 5 mm below the tread.
    const f=ice?.028:dry?.018:.011,q=(a+b)*.5
    const left=q-f,right=q+f,bottom=depth-reveal
    pad(a,left,reveal,bottom,ice?shoe:dry?back:iron)
    pad(right,b,reveal,bottom,rim)
    const slot=(x:number,u:number,y:number,v:number,m:Coating)=>{
      t.face([pt(x,[reveal+.129,y]),pt(u,[reveal+.129,v]),
        pt(u,[bottom+.129,v]),pt(x,[bottom+.129,y])],m,[(y-v)*dx,u-x,0])
    }
    const deep=ice?.002:.005
    slot(left,left+.005,0,-deep,ice?rim:iron)
    slot(left+.005,right-.005,-deep,-deep,ice?warm:gap)
    slot(right-.005,right,-deep,0,ice?shoe:rim)
    for(const z of [reveal,bottom]){
      const a:Pt=[z+.129,0],b:Pt=[z+.129,-deep]
      t.face([pt(left,a),pt(right,a),pt(right-.005,b),pt(left+.005,b)],iron,[0,0,z===reveal?dz:-dz])
    }
  }
  bar(central,central+.022,damper)
  bar(central+.022,central+.055,bright)
  const cover=dry?metal.grate(0x746454):ice?metal.satin(0x7e8587):metal.grate(0x646c69)
  const a=central+.055,b=far
  const u=a+.139*(b-a),v=b-.117*(b-a)
  bar(a,u,cover)
  bar(v,b,cover)
  const hinge=depth*.5
  pad(l+u,l+v,reveal,hinge-.023,cover)
  // Lift bar retained at the ends. Captive keys are outside the holes.
  const barLine=(a:number,b:number,m:Coating)=>pad(l+a,l+b,hinge-.023,hinge+.023,m)
  barLine(u,u+.047,rim)
  barLine(u+.047,v-.047,iron)
  barLine(v-.047,v,rim)
  pad(l+u,l+v,hinge+.023,depth-reveal,cover)
}
