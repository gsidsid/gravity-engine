// Hosted. Side-on taps through both spring tangencies, four complete
// doors and the sill return. Work only on triangles in the street mesh.
import { Works, library } from '../terrace/load.mjs'
const { fleet }=await library('../urban/fleet.ts')
const { rib }=await library('mobility/motor/monocoque.ts')
const { nami }=await library('mobility/workshop/marqueNami.ts')
const { namiRails }=await library('mobility/workshop/namiPlan.ts')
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
    if(max(s*p[0],s*q[0],s*r[0])<.598||min(p[1],q[1],r[1])>1.342)continue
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
    // At the painted pillar a window scraper cannot cross the exterior
    // panel. Cast from both sides over the actual tapered pressing,
    // including the bottom 10 mm where the wing rises under the sail.
    const [r0,r1]=namiRails
    for(const u of [.248,.325,.413,.5,.593,.67,.746]){
      const upper=[3,4].map(i=>r0[i]+(r1[i]-r0[i])*u)
      const foot=r0[0]+(r1[0]-r0[0])*u
      const height=rib(nami.frame,foot)[6]-.011
      for(const v of [.492,.701,.824,.883,.938,.965,.979,.992]){
        const z=upper[0]+(foot-upper[0])*v,y=upper[1]+(height-upper[1])*v
        const {x,coat}=side(y,z)
        check(coat===69&&x>.642&&x<.891,key,'painted sail',s,mm(z),mm(y),mm(x),coat)
      }
    }
    if(d)for(let i=1;i<67;i++){
      const z=-.901+1.875*i/67
      const {x,coat}=side(.341,z)
      check(coat===seal[2]&&x>.851&&x<.86,key,'lower return',s,mm(z),mm(x),coat)
    }
    if(d===2)for(const z0 of [-.713,.033]){
      // The moving paddle stays inside both ends. The annular strip
      // immediately beyond its reach must be solid body-colour metal
      // all around, turning inward toward the finger trough.
      const section=(z,y)=>rib(nami.frame,z)[3]-.014
        +.005*min(1,max(0,(y-.738)/.045))**2
        +.0004*min(1,max(0,(.684-y)/.017))**2
      function roll(cz,dy,dz){
        const line=[.047,.043,.039,.034].map(r=>{
          const z=cz+dz*r,y=.725+dy*r
          const {x,coat}=side(y,z)
          check(coat===69&&x>.883&&x<.956,key,'cup skin',s,mm(y),mm(z),mm(x),coat)
          return section(z,y)-x
        })
        check(abs(line[0])<.0025&&line[3]>.004&&line[3]<.014&&
          line.every((x,i)=>!i||x>line[i-1]-.0004),key,'rolled pocket',s,mm(cz),mm(dy),line.map(mm))
      }
      for(const q of [-1,1]){
        for(let j=0;j<21;j++){
          const a=Math.PI*(j/20-.5)
          roll(z0+.077*q,Math.sin(a),q*Math.cos(a))
        }
        for(let j=1;j<15;j++)roll(z0+.154*(j/15-.5),q,0)
      }
      for(const y of [.667,.783])for(let j=0;j<19;j++){
        const z=z0+.264*(j/18-.5)
        const a=side(y-.00005,z),c=side(y+.00005,z)
        check(abs(a.x-c.x)<.0003&&a.coat===69&&c.coat===69,key,'pocket join',s,mm(y),mm(z),mm(a.x-c.x))
      }
    }
  }
  console.log(key,{joinMM:mm(step),shoulderErrorMM:mm(offset),paddles})
}
console.log({rays,flags:[...failures]})
if(failures.size)process.exitCode=1
