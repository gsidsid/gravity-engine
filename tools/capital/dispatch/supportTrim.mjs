// Node 24. Replay the same registered civic silhouettes and shopfront
// prototypes as the streaming renderer. Only newly fabricated parts are
// isolated for the narrow-phase test. The view test uses the original glass.
import {Works,library} from '../terrace/load.mjs'
import {capture} from '../terrace/check.mjs'
import {skins} from '../terrace/skins.mjs'
import {islands} from '../infrastructure/contact.mjs'
const {sub,dot,cross}=await library('../vessel/geometry.ts')
const {buildingWorks}=await library('fabric/surfaces.ts')
const {clients}=await library('../urban/estates/ledger.ts')
const {shopfront}=await library('../urban/estates/front.ts')
const {marquee}=await library('../urban/marquees.ts')
const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
const issues=new Set(),cost=new Map()
const close=(a,b)=>Math.abs(a-b)<1e-6
const fmt=p=>p.map(x=>+x.toFixed(4)).join(',')
const ref=p=>p.method+'('+fmt(p.low.map((v,i)=>(v+p.high[i])*.5))+')'
const at=(a,i)=>a.slice(3*i,3*i+3)
let count=0,windows=0,faces=0
function check(key,name,w,list,bounds,budget){
  if(!list.length){issues.add(key+' missing');return}
  const offset=list[0].start,end=list.at(-1).end
  const g={
    pos:w.g.pos.slice(3*offset,3*end),
    norm:w.g.norm.slice(3*offset,3*end),
    idx:w.g.idx.filter(i=>i>=offset&&i<end).map(i=>i-offset),
  }
  const parts=list.map(p=>{
    const low=[Infinity,Infinity,Infinity],high=low.map(x=>-x)
    // The marquee drawing is rotated to the kerb after capture.
    for(let j=3*p.start;j<3*p.end;j++){
      const k=j%3;low[k]=Math.min(low[k],w.g.pos[j]);high[k]=Math.max(high[k],w.g.pos[j])
    }
    const t={method:p.method,low,high,start:p.start-offset,end:p.end-offset}
    if(bounds.some(([a,b],i)=>low[i]<a-.0001||high[i]>b+.0001))issues.add(key+' bounds '+ref(t)+' '+fmt(low)+' : '+fmt(high))
    return t
  })
  if(!g.idx.length||!g.pos.every(Number.isFinite)||!g.norm.every(Number.isFinite))issues.add(key+' buffer')
  for(let i=0;i<g.idx.length;i+=3){
    const ids=g.idx.slice(i,i+3),[a,b,c]=ids.map(j=>at(g.pos,j))
    const n=cross(sub(b,a),sub(c,a)),len=Math.hypot(...n)
    if(len<=1e-9||ids.some(j=>dot(n,at(g.norm,j))>-.64*len))issues.add(key+' winding '+fmt(a))
  }
  for(const hit of skins(g,parts))issues.add(key+' overlap '+hit)
  for(const group of islands(g,parts))issues.add(key+' loose '+group.length+' '+group.slice(0,4).map(ref).join(' '))
  const n=g.idx.length/3,r=cost.get(name)??{n:0,min:Infinity,max:0,triangles:0}
  if(n>budget)issues.add(key+' budget '+n)
  r.min=Math.min(r.min,n);r.max=Math.max(r.max,n);r.n++;r.triangles+=n
  cost.set(name,r);count++;faces+=n
}
for(const theme of themes){
  for(const d of [0,1])for(let i=0;i<4;i++){
    const w=new Works(),done=capture(w),key=theme+'/marquee '+i+'/'+d
    marquee(w,theme,i,d)
    const parts=done()
    const complete=d===0&&i===2
    const end=complete?parts.findIndex(p=>p.method==='box'&&close(p.high[1],12.309+.467/2))+1:
      parts.findIndex(p=>p.high[1]>2.25)
    check(key,theme+(complete?' ARC':' cabinet')+d,w,parts.slice(0,end),[[-2.1,2.1],[0,complete?12.7:2.25],[-1.08,1.08]],complete?625:510)
    console.log(key,'full',w.g.idx.length/3)
  }
  for(const d of [1,2]){
    const w=new Works(),done=capture(w),key=theme+'/socket '+d
    marquee(w,theme,2,d)
    const parts=done()
    let legs=0
    for(const [i,p] of parts.entries()){
      if(p.method!=='loft'||!close(p.low[1],.146)||!close(p.high[1],12.381))continue
      let end=i+1
      while(end<parts.length&&parts[end].method!=='beam')end++
      legs++
      check(key+'/'+legs,theme+' socket'+d,w,parts.slice(i,end),
        [[-.446,.446],[.146,12.381],[-1.08,1.08]],d===1?288:688)
    }
    if(legs!==2)issues.add(key+' legs '+legs)
  }
  for(const [i,lease] of clients.entries()){
    if(!lease.use)continue
    const w=new Works(),done=capture(w),key=theme+'/'+lease.name
    shopfront(buildingWorks(w,theme),theme,i)
    const p=done(),z=lease.size[1]-2.85
    let sides=0
    for(let a=0;a<p.length;a++){
      const t=p[a]
      if(t.method!=='box'||!close(t.low[1],.018)||!close(t.high[1],.824)||!close(t.low[2],z-.0335))continue
      const l=t.low[0],r=t.high[0],span=r-l
      let end=a+1
      while(end<p.length&&p[end].method==='box'){
        if(close(p[end].low[1],.7065)||close(p[end].high[1],3.602))break
        end++
      }
      const glass=p[a-1]
      if(!glass||!close(glass.low[2],z+.162)||!close(glass.low[0],l)||!close(glass.high[0],r)||
         !close(glass.high[1]-glass.low[1],3.901))issues.add(key+' missing original glass')
      const n=Math.max(2,lease.use===3?Math.round(span/4.129):Math.min(6,Math.round(span/4.081)))
      const group=p.slice(a,end)
      for(let j=0;j<n;j++)for(const mu of [.21,.5,.79])for(const y of [1.1,1.65,2.97]){
        const x=l+(j+mu)*span/n
        windows++
        for(const hit of group)if(hit.low[0]<=x&&hit.high[0]>=x&&hit.low[1]<=y&&hit.high[1]>=y&&hit.high[2]>=z+.162)
          issues.add(key+' blocked by '+ref(hit))
      }
      check(key+'/'+sides,theme+' gallery',w,group,[[l-.188,r+.188],[0,5.095],[z-.169,z+1.462]],1600)
      sides++
    }
    if(sides!==2)issues.add(key+' runs '+sides)
  }
}
for(const [key,r] of cost)console.log(key,r)
console.log({count,faces,windows,issues:issues.size})
for(const f of [...issues].slice(0,90))console.log(f)
if((!count||!windows||issues.size)&&process.env.STRICT!=='0')process.exitCode=1

