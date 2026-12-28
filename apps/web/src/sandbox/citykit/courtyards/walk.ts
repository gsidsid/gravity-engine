import { Inlay,type Plan } from '../../frontage/inlay'
import { type District, signs } from '../../urban/commons/district'
import { type Coating, type V, Y } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import sizes from '../../urban/commons.json' with { type: 'json' }
import { courtDrive, driveTop, runoff } from './parcels'
import { entrance, platform, halfApron } from './approach'
import { drive } from './drive'

const block=(x:number,z:number,u:number,v:number):Plan[]=>[
  [x-u,z-v],[x+u,z-v],[x+u,z+v],[x-u,z+v],
]
const slot=(a:number,b:number,z:number,f:number):Plan[]=>[[a,z],[b,z],[b,f],[a,f]]

// Each shop has its own doorstep, including the leases which face a
// garden or a back lane. A boot grate and the joints leading to it are
// cut into the same concrete, with no alpha plane or extra contact skin.
function walks(d:District) {
  const {fine,ice,dry,plan,t}=d
  const [u,v]=sizes[d.role]
  const e=entrance(plan,d.role)
  const oblique=e.sin!==0
  const {x,z}=e
  const stock:Coating[]=[
    metal.footway(ice?0x596773:dry?0x685141:0x535854),
    metal.footway(ice?0x869399:dry?0x957860:0x7c7d70),
    metal.footway(ice?0x76818b:dry?0x715b4e:0x666962),
    metal.footway(ice?0xa5b0ae:dry?0xac9177:0x948e79),
    metal.grate(ice?0x373e42:dry?0x46392f:0x384442),
    metal.tactile(ice?0xb9914b:dry?0xb3915e:0xac975e),
    metal.satin(ice?0x65727d:dry?0x5f534b:0x474e50),
  ]
  const deck=new Inlay(block(0,0,u,v),0)
  // A new pour at each threshold. Retain the ledge at the perimeter
  // and the continuous strip fronting both sides of the houses.
  deck.cut(block(0,0,u-runoff,v-runoff),2)
  for(const [,sill,,outline,edge=0,name] of plan.houses) {
    if(sill||!name)continue
    const [a,b]=outline[edge],[f,h]=outline[(edge+1)%outline.length]
    const c=Math.sign(f-a),s=Math.sign(b-h)
    const l=Math.hypot(f-a,b-h)*.5
    const point=(p:number,q:number):Plan=>[(a+f)*.5+c*p+s*q,(b+h)*.5-s*p+c*q]
    const run=(left:number,right:number,back:number,front:number,id:number)=>
      deck.cut([point(left,back),point(right,back),point(right,front),point(left,front)],id)
    const runout=c?v-c*b:u-s*a
    if(runout<1e-6)continue
    run(-l,l,0,3.981,1)
    run(-1.94,1.94,0,runout<=11.01?runout:5.728,3)
    if(!fine)continue
    run(-l+.124,l-.125,3.458,3.581,6)
    run(-1.676,1.676,.284,.528,4)
    for(const side of signs){
      const dx=side*2.344
      run(dx-.036,dx+.036,.163,3.38,4)
      run(dx-.092,dx+.092,2.873,3.188,5)
    }
    for(const dx of [-4.571,4.571])run(dx-.033,dx+.033,0,3.423,6)
  }
  const lane=(half:number,from:number,to:number)=>
    oblique?slot(x-to,x-from,z-half,z+half):slot(x-half,x+half,z+from,z+to)
  deck.cut(lane(3.981,e.from,e.end),1)
  const gardens=plan.courts.map((court,i)=>{
    const [a,b,r,kind]=court
    const w=r*.862,h=r*halfApron,cut=r*(kind==='pool'?.273:.143)
    const aside=oblique&&i===plan.entry[0]
    const outer=(margin:number):Plan[]=>{
      const k=w+margin,j=h+margin
      const ring:Plan[]=[[-k,j],[k,j],[k,-j+cut],[k-cut,-j],[-k+cut,-j],[-k,-j+cut]]
      return ring.map(([u,v]):Plan=>aside?[a-v,b+u]:[a+u,b+v])
    }
    deck.cut(outer(2.328),1)
    if(fine)deck.cut(outer(1.59),2)
    deck.cut(outer(.896),3)
    return {a,b,w:aside?h:w,h:aside?w:h,ring:outer(0)}
  })
  // All paint operations precede all cut-outs. Even a small chamfer in
  // the masonry is filled. No panel extends through a shared wall.
  for(const [,sill,,outline] of plan.houses)if(!sill)deck.cut(outline,null)
  for(const g of gardens)deck.cut(g.ring,null)
  deck.cut(lane(2.853,e.from,e.end),null)
  const bay=courtDrive(82+d.role,d.edition)
  if(bay)deck.cut(slot(bay.x-bay.half,bay.x+bay.half,bay.rear,bay.end),null)
  const height=(a:number,b:number)=>{
    const at=oblique?x-a:b-z
    const across=Math.abs(oblique?b-z:a-x)
    if(at>=e.from-1e-6&&at<=e.end+1e-6&&Math.abs(across-2.853)<1e-6)
      return platform*(e.end-at)/(e.end-e.from)
    const y=driveTop*Math.max(0,Math.min(1,(u-Math.abs(a))/runoff,(v-Math.abs(b))/runoff))
    // Both the joint between the road and the building and the public
    // van berth at the Registry use this same runoff.
    if(y<driveTop)return y
    for(const g of gardens) {
      const distance=Math.max(Math.abs(a-g.a)-g.w,Math.abs(b-g.b)-g.h)
      if(distance<=1e-6)return platform
    }
    return y
  }
  for(const {color,points} of deck.cells){
    const surface=stock[color]
    t.face(points.map(([x,z]):V=>[x,height(x,z),z]),surface,Y)
  }
}

export function forecourt(d:District) {
  if(d.mid){
    if(d.ice)d.g.heatedFloor(()=>walks(d))
    else walks(d)
  }
  drive(d)
}
