// Node 24 hosted proof. Run with airgates.mjs for continuous swept
// floors as well as this test of attachments, signage and clearances.
import { Works,library } from '../terrace/load.mjs'
import { capture } from '../terrace/check.mjs'
import { skins } from '../terrace/skins.mjs'
import { islands } from '../infrastructure/contact.mjs'
const {setLine}=await library('letterpress/measure.ts')
const {flightYard}=await library('fabric/command.ts')
const {terminal,hallSurvey}=await library('harbours/localair/terminal.ts')
const {passage,passageSurvey}=await library('harbours/localair/passage.ts')
const {localPads,threshold,roomOffset}=await library('harbours/localair/locations.ts')
const {sub,dot,cross}=await library('../vessel/geometry.ts')
const eps=1e-6
const themes=process.argv.length>2?process.argv.slice(2):(process.env.THEMES??'alpine,ice,badlands').split(',')
const fmt=p=>p.map(x=>+x.toFixed(4)).join(',')
const at=(a,i)=>a.slice(i*3,i*3+3)
const label=p=>p.method+'('+fmt(p.low.map((v,i)=>(v+p.high[i])*.5))+')'
function between(eye,target,f){
  if(f.low.some((v,i)=>v>Math.max(eye[i],target[i])+eps||f.high[i]<Math.min(eye[i],target[i])-eps))return false
  const h=sub(target,eye),a=f.a,u=sub(f.b,a),v=sub(f.c,a)
  const n=cross(h,v),det=dot(u,n)
  if(Math.abs(det)<1e-10)return false
  const s=sub(eye,a),k=dot(s,n)/det
  if(k< -eps||k>1+eps)return false
  const z=cross(s,u),r=dot(h,z)/det
  if(r< -eps||r+k>1+eps)return false
  const t=dot(v,z)/det
  return t>.00001&&t<.99998
}
function plate(g,parts,theme,e,p,stand,issues){
  // Flight 72, metric cameras transformed back into the gate frame.
  const {x,y}=p,dir=stand?-1:1
  const origin=stand?[x,y+1.76,e-34]:[x+1.2,y+2.03,e-16]
  const base=stand?e-14.89-1.29:e-48.932+.642
  const z=base+dir*(theme==='ice'?3.55:theme==='badlands'?1.613:1.295)
  const h=y+(stand?9.187:7.718),id=stand?p.id:'P1'
  const name=id+' at '+x,lit=[0,0],hidden=new Set()
  const candidates=parts.filter(q=>q.high[0]>=x-9&&q.low[0]<=x+9&&q.high[1]>=y+1&&q.low[1]<=h+1.27
    &&q.high[2]>=Math.min(origin[2],z)-eps&&q.low[2]<=Math.max(origin[2],z)+eps)
  const centres=[]
  for(let j=0;j<g.idx.length;j+=3){
    const i=g.idx[j]
    if(Math.abs(g.pos[3*i]-x)>8.58||Math.abs(g.pos[3*i+1]-h)>1.25||g.norm[3*i+2]*dir<.999)continue
    const q=[.315,.372].findIndex(v=>Math.abs(g.pos[3*i+2]-z-dir*v)<eps)
    if(q<0||g.finish[2*i+1]!==70)continue
    const pts=g.idx.slice(j,j+3).map(k=>at(g.pos,k))
    if(!pts.every(pt=>Math.abs(pt[2]-pts[0][2])<eps))continue
    lit[q]++
    centres.push(pts[0].map((_,k)=>(pts[0][k]+pts[1][k]+pts[2][k])/3))
  }
  // The code is now one cap line including the final digit. Count the
  // exact number of optical triangles on each of the two reading planes.
  const counts=[stand?'STAND':'METRO',id].map(word=>{
    const {sorts}=setLine('flight',word,8,1,true)
    if(sorts.length!==word.length)issues.add('missing sorts '+word)
    return sorts.reduce((sum,{form})=>sum+form[3].length/3,0)
  })
  if(lit.some((n,i)=>n!==counts[i]))issues.add(name+' incomplete optical glyphs '+lit+' expected '+counts)
  for(const eye of [origin,[x,y+1.62,e-(stand?35:20)]]){
    for(const aim of centres){
      const block=candidates.find(q=>{
        if(q.low.some((v,i)=>v>Math.max(eye[i],aim[i])+eps||q.high[i]<Math.min(eye[i],aim[i])-eps))return false
        return q.tris.some(f=>between(eye,aim,f))
      })
      if(block)hidden.add(label(block))
    }
  }
  for(const n of hidden)issues.add(name+' behind '+n)
  return centres.length*2
}
let runs=0,errors=0,rays=0
for(const theme of themes)for(const digit of process.env.DETAIL??'012'){
  const d=+digit,pads=localPads(theme),{y}=pads[1],e=threshold[theme]
  for(const p of [null,...pads]){
    const tag=[theme,d,p?p.id:'hall'].join('/'),issues=new Set()
    const w=new Works(),done=capture(w),g=w.g
    const yard=flightYard(w,theme,d)
    if(p)passage(yard,p,e,pads.indexOf(p))
    else terminal(yard,pads)
    const parts=done()
    const survey=p?passageSurvey(p,e):hallSurvey(theme,pads)
    const {pos,idx,norm}=g
    if(!idx.length||![pos,norm,g.uv,g.tint,g.finish].every(a=>a.every(Number.isFinite)))issues.add('stream')
    const seen=new Set()
    function volume(q,r){
      const [u,h,v]=q
      if(p?v<=e+.02||v>=p.z-56.08:v<e-48.51||v>e-10.1)return
      if(h<=y+.18+eps||h>=y+(p?7.4:4.93)-eps)return
      if(!survey.some(([a,b,l,k,lo,hi])=>Math.abs(u-a)<=l+eps&&Math.abs(v-b)<=k+eps&&lo<=h+eps&&hi>=h-eps))
        issues.add('outside '+label(r)+' at '+fmt(q))
      if(p||h<y+.09)return
      for(const k of [-1,1]){
        const a=(pads[2].x-pads[1].x)*k*.5+pads[1].x
        if(Math.abs(u-a)<(k<0?1.96:1.22)&&Math.abs(v-e+roomOffset)<(k<0?1.58:.98)&&h<y+.085+(k<0?3.83:2.71))
          issues.add('furnishing bay '+label(r))
      }
    }
    for(let i=0,k=0;i<idx.length;i+=3){
      while(k+1<parts.length&&idx[i]>=parts[k].end)k++
      const part=parts[k],ids=idx.slice(i,i+3)
      const pts=ids.map(j=>at(pos,j)),[a,b,c]=pts,n=cross(sub(b,a),sub(c,a))
      if(Math.hypot(...n)<1e-10||ids.some(j=>dot(n,at(norm,j))>=0))issues.add('winding '+label(part))
      const key=pts.map(fmt).sort().join('/')
      if(seen.has(key))issues.add('duplicate '+label(part))
      seen.add(key)
      if(part.high[1]>y+.18&&part.low[1]<y+7.4){
        for(const q of pts)volume(q,part)
        volume(a.map((u,k)=>(u+b[k]+c[k])/3),part)
      }
    }
    const overlap=skins(g,parts)
    // Single-face paint lies a fraction above the heated paving.
    const loose=islands(g,parts).filter(group=>!group.every(q=>q.method==='face'&&
      Math.abs(q.low[1]-y)<.18&&q.high[1]-q.low[1]<eps))
    let n=0
    if(!p)for(const q of pads)for(const face of [true,false])n+=plate(g,parts,theme,e,q,face,issues)
    rays+=n
    console.log(tag,'triangles',idx.length/3,'sight rays',n,'fit',issues.size,'planes',overlap.length,'loose',loose.length)
    for(const [key,list] of [['fit',[...issues]],['planes',overlap],['loose',loose.map(q=>q.length+' '+q.slice(0,3).map(label).join('/'))]])
      for(const hit of list.slice(0,+(process.env.LIMIT??32)))console.log(tag,key,hit)
    if(issues.size+overlap.length+loose.length)errors++
    runs++
  }
}
console.log({runs,rays,errors})
if(!runs||!rays||errors&&process.env.STRICT!=='0')process.exitCode=1
