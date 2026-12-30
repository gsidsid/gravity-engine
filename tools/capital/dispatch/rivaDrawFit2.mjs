// Hosted only. Trace the first real production surface at the bonnet,
// boot and handles. A panel edge behind another panel does not count.
import {Works,library} from '../terrace/load.mjs'
const {fleet}=await library('../urban/fleet.ts')
const {min,max,abs}=Math
const errors=new Set()
const check=(ok,...why)=>{if(!ok&&errors.size<40)errors.add(why.join(' '))}
const mm=x=>Math.round(x*1e5)/100
const point=(p,i)=>p.slice(3*i,3*i+3)
let rays=0
// At either return an apparent closed edge can actually be an open
// patch sitting above a second skin. Match the signed edge incidence
// in physical space across the material and normal splits.
function shut(g,key){
  const edges=new Map(),refs=[0,0]
  const face=p=>abs(p[0])>=.687&&abs(p[0])<=.759&&p[2]<-2.358&&p[1]>=.848?0:
    abs(p[0])>.675&&abs(p[0])<.829&&p[2]>2.293&&p[1]>.734?1:-1
  const mark=p=>p.map(d=>Math.round(d*1e6)).join(',')
  for(let i=0;i<g.idx.length;i+=3){
    const tri=g.idx.slice(i,i+3).map(j=>point(g.pos,j))
    for(let j=0;j<3;j++){
      const a=tri[j],b=tri[(j+1)%3]
      const k=max(face(a),face(b))
      if(k<0)continue
      refs[k]++
      const l=mark(a),r=mark(b)
      const id=l<r?l+' / '+r:r+' / '+l
      const v=edges.get(id)??[0,0]
      v[0]++
      v[1]+=l<r?1:-1
      edges.set(id,v)
    }
  }
  for(const [id,[count,net]] of edges){
    check(count===2&&net===0,key,'return edge',id,count,net)
  }
  check(refs.every(n=>n>=12),key,'return coverage',refs)
  return refs.map(n=>n/2)
}

function cast(g){
  const panels=[],seams=[]
  for(let i=0;i<g.idx.length;i+=3){
    const ids=g.idx.slice(i,i+3)
    const [a,b,c]=ids.map(j=>point(g.pos,j))
    if(max(a[1],b[1],c[1])<.72)continue
    const u=b.map((p,j)=>p-a[j]),v=c.map((p,j)=>p-a[j])
    const lo=a.map((p,j)=>min(p,b[j],c[j])),hi=a.map((p,j)=>max(p,b[j],c[j]))
    const stock=g.finish[2*ids[0]+1]
    const tri={a,u,v,lo,hi,stock}
    panels.push(tri)
    if(stock!==67||lo[1]<.733||hi[1]>.926)continue
    const x=abs((a[0]+b[0]+c[0])/3),z=(a[2]+b[2]+c[2])/3
    if(z>1.31&&z<2.312&&x>.581&&x<.705||
      z< -2.071&&z> -2.355&&x>.67&&x<.735&&lo[1]>.895)seams.push(tri)
  }
  function hits(axis,x,z,s=1){
    rays++
    const list=[],k=1-axis
    for(const {a,u,v,lo,hi,stock} of panels){
      if(x<lo[k]||x>hi[k]||z<lo[2]||z>hi[2])continue
      const den=u[k]*v[2]-u[2]*v[k]
      if(abs(den)<1e-12)continue
      const i=((x-a[k])*v[2]-(z-a[2])*v[k])/den
      const j=((z-a[2])*u[k]-(x-a[k])*u[2])/den
      if(i< -1e-7||j< -1e-7||i+j>1.0000001)continue
      const d=s*(a[axis]+i*u[axis]+j*v[axis])
      const outside=den*s*(axis===1?1:-1)>0
      list.push({d,stock,outside})
    }
    return list.sort((a,b)=>a.d-b.d)
  }
  return {hits,seams}
}

for(const theme of (process.env.THEMES??'alpine,ice,badlands').split(','))for(const lod of [0,1,2]){
  const key=theme+'/'+lod,work=new Works()
  fleet(work,theme,0,lod)
  const matched=lod?shut(work.g,key):[]
  const {hits,seams}=cast(work.g)
  const top=(x,z)=>hits(1,x,z).filter(p=>p.outside).at(-1)
  const lids=[],pulls=[],roof=[]
  for(const s of [-1,1]){
    const aft=top(s*.266,-1.282)?.d,bow=top(s*.266,-.463)?.d,front=top(s*.266,.465)?.d
    check(bow-aft>.016&&bow-front>.013,key,'roof rise',s,bow,aft,front)
    roof.push([mm(aft),mm(bow),mm(front)])
    for(const [lo,hi,bottom,limit] of [[1.328,2.312,.73,.912],[-2.335,-2.09,.882,.933]]){
      for(const u of [.027,.296,.494,.753]){
        let prior=0
        for(let j=0;j<=36;j++){
          const z=lo+(hi-lo)*j/36,p=top(u*s,z)
          check(p?.stock===72&&p.d>bottom&&p.d<limit,key,'lid',s*u,mm(z),JSON.stringify(p))
          if(prior)check(abs(prior-p?.d)<.016,key,'step',s*u,mm(z),mm(prior),mm(p?.d))
          prior=p?.d
        }
      }
    }
    if(!lod)continue
    for(const centre of [-.749,.064]){
      let gap=1
      for(const v of [-.058,-.036,-.009,.016,.04,.058])for(const h of [.728,.732,.736]){
        const section=hits(0,h,centre+v,s)
        const inside=section.findIndex(p=>!p.outside&&p.d>.941&&p.d<.952)
        const skin=section[inside-1],grip=section[inside]
        check(skin?.stock===72&&skin.outside&&grip.d-skin.d>.024,key,'handle',s,mm(centre+v),mm(h),
          JSON.stringify(section.filter(p=>p.d>.899)))
        if(skin&&grip)gap=min(gap,grip.d-skin.d)
      }
      pulls.push(mm(gap))
    }
    for(const side of [-1,1]){
      let count=0
      for(const {a,u,v} of seams){
        if(a[0]*s<0||a[2]*side<0)continue
        for(const [f,g] of [[.32,.33],[.12,.74],[.75,.13]]){
          const [x,y,z]=a.map((p,j)=>p+f*u[j]+g*v[j])
          const p=top(x,z)
          check(p?.stock===67&&abs(p.d-y)<1e-5,key,'covered gutter',mm(x),mm(y),mm(z),JSON.stringify(p))
          count++
        }
      }
      check(count>5,key,'missing seam',s,side,count)
      lids.push(count)
    }
  }
  console.log(key,{triangles:work.g.idx.length/3,pulls,lids,roof,matched})
}
console.log({rays,errors:[...errors]})
if(errors.size)process.exitCode=1
