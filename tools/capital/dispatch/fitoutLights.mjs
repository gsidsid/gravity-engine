// Node 24 hosted proof. Pair with gatehall.mjs and airgates.mjs.
// Check car registration, blind stiles and actual lines of sight in the
// installed terminal, then the mechanical clearance of the loaded skip.
import { Works, library } from '../terrace/load.mjs'
import { capture } from '../terrace/check.mjs'
import { skins } from '../terrace/skins.mjs'
import { islands } from '../infrastructure/contact.mjs'
const {commandYard}=await library('fabric/command.ts')
const {terminal}=await library('harbours/localair/terminal.ts')
const {threshold,localPads}=await library('harbours/localair/locations.ts')
const {copperSkip}=await library('summits/copperSkip.ts')
const {cross,sub,dot}=await library('../vessel/geometry.ts')
const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
const issues=new Set(),fmt=a=>a.map(v=>+v.toFixed(4)).join(',')
const point=(a,i)=>a.slice(3*i,3*i+3)
const label=q=>q.method+' '+fmt(q.low.map((v,i)=>(v+q.high[i])/2))
const eps=.000001
let runs=0,hits=0
function hides(eye,p,a,b,c){
  const d=sub(p,eye),u=sub(b,a),v=sub(c,a),n=cross(d,v),det=dot(u,n)
  if(Math.abs(det)<1e-11)return false
  const f=sub(eye,a),s=dot(n,f)/det
  if(s< -eps||s>1+eps)return false
  const h=cross(f,u),t=dot(d,h)/det
  if(t< -eps||t+s>1+eps)return false
  const k=dot(v,h)/det
  return k>.0001&&k<.99997
}
for(const theme of themes)for(const v of process.env.DETAIL??'012'){
  const w=new Works(),g=w.g,d=commandYard(w,theme,+v),tag=theme+'/'+v
  const pads=localPads(theme),e=threshold[theme],y=pads[1].y
  const fail=m=>issues.add(tag+' '+m)
  const band=theme==='ice'?14:theme==='badlands'?15:13
  terminal(d,pads)
  const z=e-48.932+1.479+.368
  const cars=pads.flatMap(p=>[-1,0,1].map(k=>({x:p.x+5.493*k,origin:p.x,panes:[0,0],faces:[]})))
  let windows=0
  for(let i=0;i<g.pos.length/3;i++){
    if(g.finish[2*i+1]!==71||Math.floor(g.uv[i*2+1])!==band)continue
    const p=point(g.pos,i),u=(-7-Math.fround(g.uv[i*2]))/.3
    const h=1.751+(Math.fround(g.uv[i*2+1])-band-.5)/.545
    const car=cars.find(c=>Math.abs(c.x+u-p[0])<.00001)
    if(!car||Math.abs(y+.041+h-p[1])>.00001||Math.abs(p[2]-z)>.00001||g.norm[3*i+2]<.9999||
      Math.abs(Math.abs(Math.abs(u)-.674)-.516)>.00001||Math.abs(Math.abs(h-1.751)-.696)>.00001){
      fail('cabin chart '+fmt(p));continue
    }
    car.panes[+(u>0)]++;windows++
  }
  for(let i=0;i<g.idx.length;i+=3){
    const a=point(g.pos,g.idx[i]),b=point(g.pos,g.idx[i+1]),c=point(g.pos,g.idx[i+2])
    if(Math.max(a[2],b[2],c[2])<=z+eps||Math.min(a[2],b[2],c[2])>e-18||
       Math.min(a[1],b[1],c[1])>y+2.33||Math.max(a[1],b[1],c[1])<y+1.22)continue
    for(const car of cars)if(Math.max(a[0],b[0],c[0])>=car.origin-7&&Math.min(a[0],b[0],c[0])<=car.origin+7)
      car.faces.push([a,b,c])
  }
  for(const car of cars){
    if(car.panes.some(n=>n!==4))fail('pane count '+car.x+' '+car.panes)
    const lamps=w.lamps.filter(l=>Math.abs(l.at[0]-car.x)<.02&&Math.abs(l.at[1]-y-3.652)<.02&&l.mode<0)
    if(lamps.length!==1)fail('header lamp '+car.x)
    for(const from of [[car.origin,y+1.68,e-18],[car.x,y+1.65,e-42.5]])
      for(const u of [-1.043,-.674,-.314,.314,.674,1.043])for(const h of [1.239,1.726,2.307]){
        const p=[car.x+u,y+h,z],block=car.faces.find(f=>hides(from,p,...f))
        if(block)fail('hidden pane '+fmt(p)+' behind '+fmt(block[0]))
        hits++
      }
  }
  console.log(tag,'registered glazing',windows/4,'sight rays',cars.length*36,'task lamps',w.lamps.length)
  if(theme==='badlands'){
    const a=new Works(),done=capture(a),g=a.g
    copperSkip(commandYard(a,theme,+v),143)
    const parts=done(),loose=islands(g,parts),planes=skins(g,parts)
    const low=[143-38.21,419.24,-76.81],high=[143+38.21,530.77,48.83]
    for(const q of parts){
      if(q.low.some((x,k)=>x<low[k]-eps||q.high[k]>high[k]+eps))fail('outside '+label(q))
      for(const f of q.tris)if(!(Math.hypot(...f.n)>1e-10))fail('zero area '+label(q))
    }
    for(let j=0;j<g.idx.length;j+=3){
      const ids=g.idx.slice(j,j+3),[a,b,c]=ids.map(i=>point(g.pos,i)),n=cross(sub(b,a),sub(c,a))
      if(ids.some(i=>dot(n,point(g.norm,i))>=0))fail('winding '+fmt(a))
    }
    for(const hit of planes)fail('skip plane '+hit)
    for(const group of loose)fail('detached '+group.slice(0,3).map(label).join(' / '))
    if(a.lamps.length!==17||a.lamps.some(l=>l.mode>=0||!l.at.every(Number.isFinite)))fail('skip lamp registration')
    console.log(tag,'skip tris',g.idx.length/3,'task lamps',a.lamps.length,'detached',loose.length,'planes',planes.length)
  }
  runs++
}
console.log({runs,hits,flags:issues.size})
for(const issue of [...issues].slice(0,+(process.env.LIMIT??48)))console.log(issue)
if(!runs||!hits||issues.size&&process.env.STRICT!=='0')process.exitCode=1
