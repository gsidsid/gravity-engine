// Hosted. Side-on taps through both spring tangencies, four complete
// doors and the sill return. Work only on triangles in the street mesh.
import { Works, library } from '../terrace/load.mjs'
const { fleet }=await library('../urban/fleet.ts')
const { rib }=await library('mobility/motor/monocoque.ts')
const { nami }=await library('mobility/workshop/marqueNami.ts')
const { seal }=await library('../urban/fleet/schedule.ts')
const { min,max,abs }=Math
const mm=x=>Math.round(1e5*x)/100
const failures=new Set()
const check=(ok,...why)=>{if(!ok&&failures.size<45)failures.add(why.join(' '))}
let rays=0
function flank(g,s){
  const point=j=>g.pos.slice(j*3,j*3+3)
  const faces=[]
  for(let i=0;i<g.idx.length;i+=3){
    const ids=g.idx.slice(i,i+3)
    const [p,q,r]=ids.map(point)
    if(max(s*p[0],s*q[0],s*r[0])<.799||min(p[1],q[1],r[1])>.927)continue
    const u=q.map((x,j)=>x-p[j]),v=r.map((x,j)=>x-p[j])
    const det=u[1]*v[2]-u[2]*v[1]
    if(abs(det)<1e-12)continue
    const low=p.map((x,j)=>min(x,q[j],r[j])),high=p.map((x,j)=>max(x,q[j],r[j]))
    faces.push({p,u,v,low,high,det,stock:g.finish[2*ids[0]+1]})
  }
  return (y,z)=>{
    rays++
    let x=-Infinity,coat
    for(const {p,u,v,low,high,det,stock} of faces){
      if(y<low[1]-1e-7||y>high[1]+1e-7||z<low[2]-1e-7||z>high[2]+1e-7)continue
      const a=((y-p[1])*v[2]-(z-p[2])*v[1])/det,b=((z-p[2])*u[1]-(y-p[1])*u[2])/det
      if(min(a,b)<-1e-7||a+b>1.0000001)continue
      const d=s*(p[0]+a*u[0]+b*v[0])
      if(d>x){x=d;coat=stock}
    }
    return {x,coat}
  }
}
for(const theme of (process.env.THEMES??'alpine,ice,badlands').split(','))for(const d of [0,1,2]){
  const kit=new Works(),key=theme+'/'+d
  fleet(kit,theme,11,d)
  let step=0,offset=0,paddles=0
  for(const s of [-1,1]){
    const side=flank(kit.g,s)
    for(let i=0;i<149;i++){
      const z=-1.0892+2.1583*(i+.103)/149
      for(const y of [.239,.269,.324,.34295,.34305,.377,.405,.481,.538,.581,.642,.711,.733,.765,.799]){
        const {x}=side(y,z)
        check(x>.819&&x<.96,key,'open panel',s,mm(z),mm(y),mm(x))
      }
    }
    for(const z of [-1.09,1.07]){
      const h=rib(nami.frame,z)[4]
      for(let i=0;i<63;i++){
        const y=.211+(h-.194)*(i+.26)/63
        const a=side(y,z-.00004),b=side(y,z+.00004)
        const gap=abs(a.x-b.x)
        check(gap<.0012,key,'wing step',s,mm(z),mm(y),mm(a.x),mm(b.x))
        step=max(step,gap)
      }
    }
    // Locate the body-color apex just beneath the rolled fold. The
    // only allowed interruption here is one of the three door gaps.
    for(let i=0;i<165;i++){
      const z=-1.873+3.727*(i+.193)/165
      const [,,,x,y]=rib(nami.frame,z)
      const t=side(y-.0007,z)
      const delta=abs(t.x-x)
      check(delta<.0056,key,'shoulder',s,mm(z),mm(delta))
      offset=max(offset,delta)
    }
    // The vertical joints lean into their respective glazing posts.
    // Probe the low and high endpoints and both edges of each gasket.
    for(const [z,shift] of [[-.974,.073],[-.213,0],[1.062,-.088]]){
      for(const [u,y] of [[z+shift,.417],[z+shift,.519],[z,rib(nami.frame,z)[4]+.005]]){
        for(const h of [-.0061,-.0017,0,.0017,.0061]){
          const {coat}=side(y,u+h)
          const target=abs(h)<.002?seal[2]:69
          check(coat===target,key,'door seal',s,mm(u),mm(y),mm(h),coat,target)
        }
      }
    }
    if(d)for(const z of [-.708,.038]){
      const center=side(.73,z),base=side(.714,z),hinge=side(.73,z+.069)
      check(center.coat===69&&hinge.coat===69&&center.x-base.x>.004,
        key,'paddle',s,z,JSON.stringify({center,base,hinge}))
      paddles++
    }
  }
  console.log(key,{joinMM:mm(step),shoulderErrorMM:mm(offset),paddles})
}
console.log({rays,flags:[...failures]})
if(failures.size)process.exitCode=1
