import type { State } from '../../urban/carriageways/timetable'
import type { Arm } from './interlock'
import { angle, turnSpeed, type Ring } from './rampRing.ts'
import { axis, local, type Pavement } from './rampSurface.ts'

export type Pose=State&{bank:number}
type Node={x:number,z:number,dx:number,dz:number,y:number,grade:number,bank:number,
  bend:number,yaw:number,d:number,wheel:number}
const mix=(a:number,b:number,f:number)=>a+(b-a)*f

/** Trace inward from the lower road sill in either direction of service.
 * Reversing a departure keeps the same apron and orbital expansion cuts.
 * Each path meets the tangent of the actual belt, including skewed gates. */
export function turn(ring:Ring,arm:Arm,floor:Pavement,width:number,enter:boolean,
  mouth:number,speed:number){
  const g=ring.gate,s=arm.s,sign=enter?1:-1
  const z=-width*s*sign
  const center=z/g.tz
  const theta=Math.acos(-s*g.tx*sign)
  function draw(radius:number){
    const run=radius*Math.tan(theta*.5),handle=4*radius*Math.tan(theta*.25)/3
    const q=center+sign*run,p=ring.point(q),[x3,z3]=local(g,p.x,p.z)
    const bx=sign*(g.dx*p.dx+g.dz*p.dz),bz=sign*(g.dx*p.dz-g.dz*p.dx)
    const x2=x3-bx*handle,z2=z3-bz*handle,x0=center*g.tx+s*run,x1=x0-s*handle
    const straight=mouth-x0*s
    const nodes:Node[]=[]
    let outside=0,peak=0,d=0,wheel=0
    const append=(x:number,v:number,dx:number,dz:number,bend:number)=>{
      // Contact patch centres span the passenger cars and the tandem vans.
      // Fix pitch on the axle chord, then bank around it on the crossfall.
      const ground=(a:number,b:number)=>floor(x+a*dx+b*dz,v+a*dz-b*dx)
      const height=ground(0,0),span=width>6?2.11:1.77
      const left=ground(0,-.834),right=ground(0,.834)
      const rl=ground(-span,-.834),rr=ground(-span,.834)
      const fl=ground(span,-.834),fr=ground(span,.834)
      if(!Number.isFinite(height+left+right+rl+rr+fl+fr))outside++
      if(x*s<52){
        for(const a of [-3.32,0,3.32])for(const b of [-1.36,1.36]){
          if(!Number.isFinite(ground(a,b)))outside++
        }
      }
      // Average the roll at both axles. The outer front tyre reaches
      // the sloping kerb splice before its partner on an oblique turn.
      const y=height*.2+(rl+rr+fl+fr)*.2,grade=(fl+fr-rl-rr)/(4*span)
      const bank=(right-left+rr-rl+fr-fl)/(3*1.668)/Math.hypot(1,grade)
      const prev=nodes[nodes.length-1]
      if(prev){
        const l=Math.hypot(x-prev.x,v-prev.z)
        d+=l
        wheel+=Math.hypot(l,y-prev.y)
      }
      peak=Math.max(peak,Math.abs(bend))
      const yaw=-angle(Math.atan2(dz,dx)-Math.atan2(0,-s))
      nodes.push({x,z:v,dx,dz,y,grade,bank,bend,yaw,d,wheel})
    }
    const m=Math.ceil(straight/.413)
    for(let i=0;i<m;i++)append(s*(mouth-straight*i/m),z,-s,0,0)
    const n=Math.ceil(radius*theta/.235)
    for(let i=0;i<=n;i++){
      const u=i/n,v=1-u
      const x=x0*v**3+3*x1*v*v*u+3*x2*v*u*u+x3*u**3
      const zAt=z*v*v*(1+2*u)+3*z2*v*u*u+z3*u**3
      const a=3*((x1-x0)*v*v+2*(x2-x1)*v*u+(x3-x2)*u*u)
      const b=3*(2*(z2-z)*v*u+(z3-z2)*u*u)
      const h=6*((x2-2*x1+x0)*v+(x3-2*x2+x1)*u)
      const k=6*((z2-z)*v+(z3-2*z2+z)*u)
      const len=Math.hypot(a,b)
      append(x,zAt,a/len,b/len,(b*h-a*k)/len**3)
    }
    const last=nodes[nodes.length-1]
    last.y=p.y-g.y
    last.grade=sign*p.grade
    last.bank=sign*p.bank
    last.bend=sign*p.bend
    return {nodes,q,straight,d,wheel,peak,radius,outside}
  }
  // In a reverse-angle throat keep the outer van's rear overhang
  // clear of the steepest part of the triangular shoulder.
  const skew=Math.max(0,Math.min(1,(theta-1.98)/.285))
  let table=draw(12.51-2.65*skew)
  if(table.outside||table.peak>.134){
    for(const r of [11.71,13.73,10.63,14.87,9.45,8.62]){
      const test=draw(r)
      if(test.outside<table.outside||(test.outside===table.outside&&test.peak<table.peak))table=test
      if(!table.outside&&table.peak<=.134)break
    }
  }
  const {nodes,straight,d,wheel,q}=table,heading=nodes[nodes.length-1].yaw
  const first=straight/4.36+1.1,curve=(d-straight)/turnSpeed
  const duration=first+curve
  function pose(distance:number,brake:number,indicator:number):Pose{
    let a=0,b=nodes.length-1
    while(a+1<b){
      const m=(a+b)>>>1
      if(nodes[m].d<=distance)a=m
      else b=m
    }
    const l=nodes[a],r=nodes[b],f=Math.max(0,Math.min(1,(distance-l.d)/(r.d-l.d)))
    const v=(key:keyof Node)=>mix(l[key],r[key],f)
    const [x,z]=axis(g,v('x'),v('z'))
    const [u,h]=axis(g,v('dx'),v('dz')),inv=sign/Math.hypot(u,h)
    return {x:g.x+x,y:g.y+v('y'),z:g.z+z,dx:u*inv,dz:h*inv,grade:sign*v('grade'),
      bank:sign*v('bank'),bend:sign*v('bend'),yaw:v('yaw')-(enter?0:heading),
      signal:-Math.sign(heading)*sign*indicator,brake,wheel:enter?v('wheel'):wheel-v('wheel')}
  }

  // Intersect with the exact 3.76 m offset chord of the neighbouring
  // lane. At this instant the vehicle is turning at constant speed.
  function conflict(){
    const offset=ring.lanes[arm.hand<0?0:2].offset
    for(const r of ring.near){
      const side=(p:typeof r.a)=>local(g,p.x-Math.sin(p.tangent)*offset,p.z+Math.cos(p.tangent)*offset)
      const [x,z]=side(r.a),[u,v]=side(r.b),dx=u-x,dz=v-z
      for(let i=1;i<nodes.length;i++){
        const a=nodes[i-1],b=nodes[i],h=b.x-a.x,k=b.z-a.z
        const det=h*dz-k*dx
        if(Math.abs(det)<1e-10)continue
        const t=((x-a.x)*dz-(z-a.z)*dx)/det,w=((x-a.x)*k-(z-a.z)*h)/det
        if(t<0||t>1||w<0||w>1)continue
        const at=mix(a.d,b.d,t),shift=ring.crossing(r,w,arm.hand)
        const time=(q-sign*(d-at))/turnSpeed
        return {at,time,slip:(phase:number)=>shift(phase+time)}
      }
    }
  }
  const transfer=conflict()

  // Integrate a quadratic speed profile over the straight. Matching
  // both endpoint speeds absorbs the gap adjustment without moving a
  // platform, changing the turning radius or spending a frame at rest.
  function sample(elapsed:number,slip:number,indicator:number){
    const t=first+sign*slip
    const at=enter?elapsed:t+curve-elapsed
    const u=Math.max(0,Math.min(1,at/t))
    const k=6*straight/t-3*(speed+turnSpeed)
    const distance=at<t?t*u*(speed+u*((turnSpeed-speed)*.5+k*(.5-u/3))):
      straight+(at-t)*turnSpeed
    const a=(turnSpeed-speed+k*(1-2*u))*sign/t
    return pose(distance,+(at<t&&a<-.23),distance>=straight-18?indicator:0)
  }
  return {...table,pose,sample,transfer,duration,sign,heading:heading*sign,
    joint:q/turnSpeed-sign*duration,enter,width,arm}
}
export type Turn=ReturnType<typeof turn>
