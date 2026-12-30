// THEMES=ice node tools/capital/dispatch/ordoJoin.mjs
// Both dies are drawn independently, at the same tolerance as ordoHem.
import {Works,library} from '../terrace/load.mjs'
const {vehicle}=await library('../urban/fleet/schedule.ts')
const {estateFrame}=await library('mobility/motor/estate.ts')
const {ordoSide}=await library('mobility/motor/ordoSide.ts')
const {rib}=await library('mobility/motor/monocoque.ts')
const {frontLid}=await library('mobility/motor/ordoPress.ts')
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
  const top=new Works(),key=theme+'/'+d
  frontLid(vehicle(top,theme,4,d),estateFrame)
  const lid=outer(top.g)
  for(const s of [-1,1]){
    const blank=new Works(),car=vehicle(blank,theme,4,d)
    ordoSide(car,estateFrame,s,rib)
    const panel=outer(blank.g)
    const rows=[]
    let shared=0,splits=0
    for(const [id,{a,b,k,r}] of lid){
      if(min(s*a[0],s*b[0])<.8||min(a[1],b[1])<.816||min(a[2],b[2])<estateFrame.front-1e-6||abs(a[2]-b[2])<.0001)continue
      const mate=panel.get(id)
      const fitted=mate&&mate.k===r&&mate.r===k
      test(fitted,key,s,'unpaired deck edge',id,mate?'parallel':'gap')
      rows.push([min(a[2],b[2]),max(a[2],b[2])])
      if(fitted)shared++
    }
    rows.sort((a,b)=>a[0]-b[0])
    let last=estateFrame.front
    for(const [a,b] of rows){
      test(abs(a-last)<1e-6,key,s,'interval',last,a)
      last=b
    }
    test(rows.length>6&&abs(last-estateFrame.ribs.at(-1)[0])<1e-6,key,s,'short deck',last)
    // The independently emitted rubber, door leaves and arch guards
    // must share their lower edges even when detail is omitted.
    let foot=0
    for(const [id,{a,b}] of panel){
      if(min(s*a[0],s*b[0])<.796||min(a[2],b[2])<estateFrame.ribs[0][0]-.001||max(a[1],b[1])>.814||min(a[1],b[1])<car.r-1e-5)continue
      test(false,key,s,'split skin',id)
      splits++
    }
    for(let i=0;i<blank.g.pos.length;i+=3){
      const [x,y,z]=blank.g.pos.slice(i,i+3)
      if(s*x>.84&&z>-.98&&z<.96&&abs(y-car.r)<1e-5)foot++
    }
    test(foot>12,key,s,'short sill',foot)
    console.log(key,s,{shared,required:rows.length,splits,foot,length:mm(last-estateFrame.front)})
  }
}
console.log(flags,{flags:flags.length})
if(flags.length)process.exitCode=1
