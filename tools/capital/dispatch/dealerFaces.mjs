// Hosted Node 24. BASE=1 selects kerbsteampress before the dealer overlays.
// One THEMES value per runner, followed by the active and alternate chart.
import {readFileSync} from 'node:fs'
import {Works,library} from '../terrace/load.mjs'
import {capture} from '../terrace/check.mjs'
const {addressModel}=await library('../urban/models.ts')
const {address}=await library('../urban/chart.ts')
const {inventory,furnish}=await library('../urban/fittings.ts')
const {streetPlan}=await library('projectors/plan.ts')
const {salesPlan}=await library('garages/plan.ts')
const {salesLayout}=await library('garages/salesPlan.ts')
const base=process.env.BASE==='1'
const {shopPlate}=base?{}:await library('garages/salesFace.ts')
const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
const files=process.argv.slice(2).filter(v=>v.endsWith('.json'))
const {abs,min,max}=Math
const fmt=p=>p.map(q=>+q.toFixed(4)).join(',')
const issues=new Set(),scenery=new Set()
let models=0,letters=0,field=0,approaches=0,queries=0
const zero=.000013
const old={
  99:{x:17.0635,y:4.063,w:16.077,h:1.397,z:.191,cap:.073},
  100:{x:11.382,y:4.017,w:6.266,h:1.674,z:.127,cap:.047,rd:.411},
  101:{x:13.366,y:4.056,w:10.251,h:1.379,z:.104,cap:.037},
}
const at=(g,i)=>g.pos.slice(3*g.idx[i],3*g.idx[i]+3)
const sub=(a,b)=>a.map((v,i)=>v-b[i])
function triangle(a,b,c,id){
  return {id,a,u:sub(b,a),v:sub(c,a),lo:a.map((v,i)=>min(v,b[i],c[i])),hi:a.map((v,i)=>max(v,b[i],c[i]))}
}
function obstructs(t,o,d){
  const {a,u,v,lo,hi}=t
  for(let j=0;j<3;j++)if(lo[j]>max(o[j],o[j]+d[j])||hi[j]<min(o[j],o[j]+d[j]))return false
  const x=d[1]*v[2]-d[2]*v[1],y=d[2]*v[0]-d[0]*v[2],z=d[0]*v[1]-d[1]*v[0]
  const D=x*u[0]+y*u[1]+z*u[2]
  if(abs(D)<1e-11)return false
  const p=o[0]-a[0],q=o[1]-a[1],r=o[2]-a[2],U=(p*x+q*y+r*z)/D
  if(U< -1e-8||U>1.00000001)return false
  const m=q*u[2]-r*u[1],n=r*u[0]-p*u[2],k=p*u[1]-q*u[0]
  const V=(m*d[0]+n*d[1]+k*d[2])/D
  if(V< -1e-8||U+V>1.00000001)return false
  const t0=(m*v[0]+n*v[1]+k*v[2])/D
  return t0>1e-6&&t0<.999998
}
function sight(eye,samples,faces){
  const hit=new Map()
  const z=min(...samples.map(p=>p[2]))
  const relevant=faces.filter(t=>t.hi[2]>z+zero&&t.lo[2]<eye[2]-zero&&t.hi[1]>eye[1])
  for(const p of samples){
    const d=sub(p,eye)
    queries++
    const q=relevant.find(t=>obstructs(t,eye,d))
    if(q)hit.set(q.id,(hit.get(q.id)??0)+1)
  }
  return Array.from(hit.entries()).map(([id,n])=>id+' '+n+'/'+samples.length)
}
function fixtures(c,theme){
  const groups=new Map(),kit=inventory(theme),city=streetPlan(c),geometry=new Map()
  for(const [i,q] of salesPlan(c)){
    const w=c.wards[q.ward],a=address(c,i),sign=-q.side
    const {owner,v}=salesLayout(q.family)
    const near=Math.hypot(c.gate[0]-w[0],c.gate[1]-w[1])
    const lamps=[],lampSeats=[]
    for(const p of furnish(w,city,kit)){
      if(p.piece.id!=='street lantern')continue
      const x=sign*(p.x-a[0]),y=p.y,z=sign*(p.z-a[1])
      if(x<0||x>39||z<v-2||z>v+q.edge+2)continue
      let g=geometry.get(p.piece.id)
      if(!g){
        const w=new Works()
        p.piece.build(w,true)
        g=w.g
        geometry.set(p.piece.id,g)
      }
      const c=sign*[1,0,-1,0][p.turn],s=sign*[0,1,0,-1][p.turn]
      const local=([u,h,k])=>[x+u*c+k*s,y+h,z-u*s+k*c]
      const id='lantern '+fmt([x,y,z-v])
      lampSeats.push([x,y,z-v])
      for(let k=0;k<g.idx.length;k+=3){
        const face=triangle(local(at(g,k)),local(at(g,k+1)),local(at(g,k+2)),id)
        if(face.lo[1]<5.15&&face.hi[1]>1.23)lamps.push(face)
      }
    }
    const group=groups.get(owner)??[]
    group.push({lamps,lampSeats,edge:q.edge,ward:q.ward,near})
    groups.set(owner,group)
  }
  for(const group of groups.values())group.sort((a,b)=>a.near-b.near)
  return groups
}
function drawing(theme,f,d,plans){
  const {owner,v,cars}=salesLayout(f),name=theme+'/'+owner+'/'+d
  const plate=base?old[f]:shopPlate(f)
  const {x,y,w,h,z,cap,rd=0}=plate
  const kit=new Works(),done=capture(kit),{g}=kit
  addressModel(kit,theme,f,2,d)
  const parts=done(),face=[],caps=[],bed=[],board=[]
  let part=0
  for(let k=0;k<g.idx.length;k+=3){
    const i=g.idx[k]
    while(part<parts.length-1&&i>=parts[part].end)part++
    const q=parts[part]
    if(q.high[2]<v-z-.001||q.high[1]<1.25||q.low[1]>5.06||q.high[0]<2)continue
    const a=at(g,k),b=at(g,k+1),c=at(g,k+2)
    const t=triangle(a,b,c,q.method+' '+fmt(q.low.map((v,i)=>(v+q.high[i])*.5)))
    const logo=q.method==='face'&&abs(q.high[2]-v+cap)<zero&&q.low[1]>3.091&&q.low[0]>7.721
    if(logo&&abs(t.lo[2]-v+cap)<zero&&g.norm[3*i+2]>.998){
      caps.push(a.map((v,i)=>(v+b[i]+c[i])/3))
      for(const l of [a,b,c])caps.push(l.map((v,i)=>v*.97+.01*(a[i]+b[i]+c[i])))
    }
    if(logo)continue
    if(t.hi[2]>v-z+zero)face.push(t)
    if(abs(t.lo[2]-v+z)<zero&&abs(t.hi[2]-v+z)<zero&&g.norm[3*i+2]>.998)board.push(t)
  }
  if(caps.length<120)issues.add(name+' missing cast face '+caps.length)
  // Preserve the painted ground around the whole mark. The return cans
  // intentionally lie on top of it. Independent lintels and brackets may
  // cover neither the faces nor their exposed contrasting background.
  for(let i=0;i<59;i++)for(let j=0;j<17;j++){
    const a=w*((i+.5)/59-.5),b=h*((j+.5)/17-.5)
    if(rd&&Math.hypot(max(0,abs(a)-w*.5+rd),max(0,abs(b)-h*.5+rd))>rd)continue
    const p=[x+a,y+b,v-z]
    if(!board.some(t=>obstructs(t,[p[0],p[1],v-z+.151],[0,0,-.3])))issues.add(name+' unsupported plate')
    bed.push(p)
  }
  const front=edge=>[4.186,1.716,v+edge+.837],entry=[9.557,1.675,v+1.694],street=[cars[0].x+.923,1.613,v+2.899]
  const views=[['entry',entry],['street',street],['left',[8.154,1.359,v+5.322]],
    ['axis',[x,1.639,v+8.166]],['right',[x+7.1,1.42,v+7.77]]]
  const edges=new Set([11,13])
  for(const {groups} of plans)for(const q of groups.get(owner)??[])edges.add(q.edge)
  for(const e of edges)views.push(['front-'+e,front(e)])
  for(const [pose,eye] of views)for(const [id,targets] of [['cap',caps],['field',bed]]){
    for(const hit of sight(eye,targets,face))issues.add(name+' '+pose+' '+id+' '+hit)
  }
  if(d===2)for(const {file,groups} of plans){
    const list=groups.get(owner)??[]
    if(!list.length)issues.add(name+' no registered lots '+file)
    for(const [i,q] of list.entries()){
      approaches++
      if(i===0)console.log('front',owner,file,q.ward,'edge',q.edge,'lamps',JSON.stringify(q.lampSeats))
      for(const [pose,eye] of [['front',front(q.edge)],['entry',entry],['street',street]]){
        for(const [id,targets] of [['field',bed],['cap',caps]]){
          const hits=sight(eye,targets,q.lamps)
          for(const hit of hits)scenery.add(name+' '+file+' place '+i+' '+q.ward+' '+pose+' '+id+' '+hit)
        }
      }
    }
  }
  models++;field+=bed.length;letters+=caps.length
  console.log(name,'cap samples',caps.length,'field samples',bed.length,'forward triangles',face.length)
}
for(const theme of themes){
  const plans=[]
  for(const file of files){
    const raw=JSON.parse(readFileSync(file,'utf8')),c=raw.capital??raw.site?.capital??raw
    if(theme!==['alpine','badlands','ice'][c.gate[6]])continue
    plans.push({file,groups:fixtures(c,theme)})
  }
  if(files.length&&!plans.length)throw Error('missing plan for '+theme)
  for(const family of [99,100,101])for(const level of [0,1,2])drawing(theme,family,level,plans)
}
console.log({base,models,letters,field,queries,approaches,facadeErrors:issues.size,streetObstructions:scenery.size})
console.log([...issues].slice(0,44).join('\n'))
console.log([...scenery].slice(0,54).join('\n'))
if(!base&&issues.size)process.exitCode=1
