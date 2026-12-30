// Hosted in the normal fleet fixture. Count actual shared edges and
// bonnet shut widths on the separate Ordo dies, not a sampled silhouette.
import {Works,library} from '../terrace/load.mjs'
const {vehicle}=await library('../urban/fleet/schedule.ts')
const {estateFrame}=await library('mobility/motor/estate.ts')
const {frontLid,impactBar}=await library('mobility/motor/ordoPress.ts')
const {abs,min,max,round}=Math
const flags=[]
const test=(ok,...message)=>{if(!ok&&flags.length<10)flags.push(message.join(' '))}
const mm=x=>+(x*1e3).toFixed(4)
const vertex=(g,i)=>g.pos.slice(i*3,i*3+3)
function outer(g){
  const edges=new Map(),nodes=new Map()
  for(let i=0;i<g.idx.length;i+=3){
    const p=g.idx.slice(i,i+3).map(i=>vertex(g,i))
    for(let j=0;j<3;j++){
      const a=p[j],b=p[(j+1)%3]
      const name=u=>u.map(x=>round(x*1e6)).join('/')
      const k=name(a),r=name(b)
      if(k===r)continue
      const edge=k>r?r+'-'+k:k+'-'+r
      nodes.set(k,a); nodes.set(r,b)
      if(!edges.has(edge))edges.set(edge,[])
      edges.get(edge).push({k,r})
    }
  }
  return new Map(Array.from(edges.entries()).filter(([_,e])=>e.length===1).map(([name,[edge]])=>[name,{...edge,a:nodes.get(edge.k),b:nodes.get(edge.r)}]))
}
for(const theme of (process.env.THEMES??'alpine,ice,badlands').split(','))for(const d of [0,1,2]){
  const top=new Works(),bar=new Works(),key=theme+'/'+d
  frontLid(vehicle(top,theme,4,d),estateFrame)
  impactBar(vehicle(bar,theme,4,d))
  const front=outer(bar.g),lid=outer(top.g)
  const fraction=[]
  for(const [edge,{k,r,a,b}] of front){
    if(min(a[1],b[1])<.775||min(a[2],b[2])<2.177999)continue
    const cap=lid.get(edge)
    test(cap&&cap.k===r&&cap.r===k,key,'detached leading edge',edge)
    fraction.push([min(a[0],b[0]),max(a[0],b[0])])
  }
  fraction.sort((a,b)=>a[0]-b[0])
  let through=undefined
  for(const [a,b] of fraction){
    test(b>a&&abs(a-(through??a))<1e-6,key,'gapped or folded leading edge',a,b)
    through=b
  }
  test(through>.915&&fraction[0]?.[0]<-.915,key,'short rail')
  test(fraction.length>24,key,'sparse shoulder')
  let worst=0,count=0,skew=0
  if(d)for(const sign of [-1,1]){
    // Measure both edges of the drawn seam directly on the lid.
    const {pos}=top.g
    const rows=new Map()
    for(let i=0;i<pos.length;i+=3){
      const x=pos[i]*sign,z=pos[i+2]
      if(z<1.385||z>2.1780001||x<.658||x>.716)continue
      if(!rows.has(z))rows.set(z,new Set())
      rows.get(z).add(x)
    }
    for(const [z,row] of rows){
      const expected=.665+.04348*(z-1.385)
      const xs=[...row].sort((a,b)=>abs(a-expected)-abs(b-expected))
      const seal=xs[0],hem=xs.filter(x=>x>seal+.001).sort((a,b)=>a-b)[0]
      test(abs(seal-expected)<.0005&&abs(hem-seal-.00432)<.0002,key,'lost seal',z,xs.join('/'))
      worst=max(worst,abs(hem-seal-.00432))
      skew=max(skew,abs(seal-expected))
      count++
    }
    test(rows.size>8,key,'short seal')
  }
  console.log(key,{sharedEdges:fraction.length,returnCount:count,widthErrorMM:mm(worst),pinchMM:mm(skew)})
}
console.log(flags,{flags:flags.length})
if(flags.length)process.exitCode=1
