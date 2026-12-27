import type { Plate } from './platen'
import { lid } from './platen'
import { up, ink } from '../../urban/admiralty/works'
import type { Coating, V } from '../../vessel/geometry'

/** A brake-formed tray with a constant section through the 45° jog.
 * The bearing edge lands on the sloping roof at every station. */
function tray(f: Plate,x: number,y: number,a: number,b: number,jog: number,
  width: number,h: number,metal: Coating) {
  const {at,d}=f
  const sign=Math.sign(b-a)
  const half=width*.5,lip=half-Math.min(.415*width,h)
  const sweep=Math.abs(b-a)
  // At a bend, the circumference of a 45° mitre adds tan(22.5°)
  // times the offset to the length of each adjacent run.
  const m=(Math.SQRT2-1)*sign
  const stations=(s: number,t: number,k=0)=>{
    const p=(u: number,v: number)=>at(s-u*k,t+u,v)
    return [p(-half,0),p(-lip,h),p(lip,h),p(half,0)]
  }
  const rows=[stations(x,a),stations(jog,a,m),stations(jog+sweep,b,m),stations(y,b)]
  for(let i=1;i<rows.length;i++) {
    const u=rows[i-1],v=rows[i]
    d.quad(d.spine,u[0],v[0],v[1],u[1],up)
    d.quad(metal,u[1],v[1],v[2],u[2],up)
    d.quad(d.lip,u[2],v[2],v[3],u[3],up)
  }
  d.t.face(rows[0],ink,[-1,0,0])
  d.t.face(rows[3],d.p.frame,[1,0,0])
}

/** The public end carries two smoke actuators, while service and flight
 * decks enclose their power feed. Keep both clear of the drip channel. */
export function bus(f: Plate) {
  const {d,w,face,front,key,use}=f
  const room=(front-face)*.726
  const feed=use==='platform'||use==='operations'
  const width=Math.min(.093*w,.116*room,d.dry?3.67:d.ice?2.33:2.74)
  const span=Math.min(.163*w,feed?12.37:9.842)
  const half=Math.min(.184*room,span*.43)
  const travel=Math.min(.201*w,.368*room)
  const z=face+room*.5
  const a=z+(key%2?-.5:.5)*travel,b=2*z-a
  const offset=.047*w
  const x=offset+span,y=w-x
  const base=Math.min(.847,width*.464)
  const colour=feed?d.service:d.spine
  if(d.ice) {
    // Two independent heater feeds meet at an insulated manifold.
    // A failed branch leaves its opposite eave circuit accessible.
    const mid=w*(key%2?.473:.528)
    const l=mid-span*.369,r=mid+span*.369
    const run=Math.min(l-x,y-r)
    const delta=Math.min(.493*run,.317*room)
    const c=z-delta*.52,t=c+delta
    const branch=Math.min(width*.743,run*.187)
    lid(f,offset,x,c-half,c+half,base,d.p.frame)
    lid(f,l,r,t-half,t+half,base,d.service)
    lid(f,y,w-offset,c-half,c+half,base,d.p.frame)
    tray(f,x-.187,l+.241,c,t,x+(l-x-delta)*.44,branch,base*.714,d.lip)
    tray(f,r-.241,y+.187,t,c,r+(y-r-delta)*.56,branch,base*.714,d.lip)
    if(d.fine){
      // The split switch is recessed under a pair of raised drip lips.
      for(const s of [-1,1]){
        const x=mid+s*.103*span,k=Math.min(span*.031,.284)
        const u=t-half*.458,v=t+half*.458
        const p=f.at(x-k,u,base),q=f.at(x-k,v,base)
        const low=f.at(x+k,u,base),high=f.at(x+k,v,base)
        const a=f.at(x,u,base+.167),b=f.at(x,v,base+.167)
        d.quad(d.lip,p,q,b,a,up)
        d.quad(ink,a,b,high,low,up)
        d.t.face([p,a,low],d.spine,[0,0,-1])
        d.t.face([q,b,high],d.spine,[0,0,1])
      }
    }
    return
  }
  lid(f,offset,x,a-half,a+half,base,colour)
  lid(f,y,w-offset,b-half,b+half,base,feed?d.p.frame:d.lip)
  const jog=x+(y-x-travel)*(key%2?.612:.384)
  tray(f,x-.342,y+.342,a,b,jog,width,base*.67,d.p.frame)
  const gap=.807*width
  // At the diagonal, move both mitres along x as well as z. A simple
  // z translation alone brings the two housings into one another.
  if(!d.dry) {
    // Valley roofs return both sumps to the smoke-vent gallery. A
    // longitudinal cable tray travels between the two actuators.
    for(const [u,v] of [[offset+span*.5,a],[w-offset-span*.5,b]]) {
      const heel=v-half+.289
      const start=face+.038,k=width*.412,h=base*.701
      const section=(z: number)=>[
        f.at(u-k,z),f.at(u-.273*k,z,h),f.at(u+.273*k,z,h),f.at(u+k,z),
      ]
      const p=section(start),q=section(heel)
      d.quad(ink,p[0],p[1],q[1],q[0],up)
      d.quad(d.service,p[1],p[2],q[2],q[1],up)
      d.quad(d.lip,p[2],p[3],q[3],q[2],up)
      d.t.face(p,d.p.frame,[0,0,-1])
      d.t.face(q,d.p.frame,[0,0,1])
    }
  } else if(half>gap+width*.204&&travel>width&&(feed||d.fine)) {
    const shift=gap*(Math.SQRT2-1)*Math.sign(b-a)
    tray(f,x-.263,y+.263,a+gap,b+gap,jog-shift,width*.397,base*.389,d.lip)
  }
  if(!d.fine)return
  const trace=(u: number,v: number,m: Coating)=>{
    const count=feed?3:2
    const length=span*.587
    const hh=base+.124
    for(let i=0;i<count;i++) {
      const s=v+half*.84*((i+.5)/count-.5)
      const step=Math.min(.243,half*.238)
      const patch=(x: number,z: number,h: number): V=>f.at(u+x*length*.5,s+z*step,h)
      d.quad(m,patch(-1,-1,base),patch(1,-1,base),patch(1,.36,hh),patch(-1,.36,hh),up)
      d.quad(ink,patch(-1,.36,hh),patch(1,.36,hh),patch(1,1,base),patch(-1,1,base),up)
      for(const sign of [-1,1])d.t.face([patch(sign,-1,base),patch(sign,.36,hh),
        patch(sign,1,base)],d.p.frame,[sign,0,0])
    }
  }
  trace(offset+span*.5,a,d.lip)
  trace(w-offset-span*.5,b,d.spine)
}
