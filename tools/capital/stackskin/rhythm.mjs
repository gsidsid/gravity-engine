// Remote Node 24. Read only the issued plot plan and the actual sections
// of the buildings. No game, meshes, terrain or graphics context.
import { readFileSync } from 'node:fs'
import { library, root } from '../terrace/load.mjs'
const { sections }=await library('../urban/estates/sections.ts')
const { plans }=await library('../urban/stacks/plans.ts')
const json=name=>JSON.parse(readFileSync(new URL('urban/'+name+'.json',root),'utf8'))
const catalogue=[]
for(const [first,file] of [[16,'leases'],[124,'estates/commissions']]){
  for(const [i,a] of json(file).entries())catalogue[first+i]={...a,bodies:sections[a.name]}
}
for(const [first,file] of [[52,'stacks'],[68,'strata'],[76,'valley'],[82,'commons'],[90,'fronts/sizes'],[102,'precincts/sizes'],[114,'furnaces/sizes']]){
  for(const [i,size] of json(file).entries()){
    const bodies=first===52?plans[i].masses.map(([,a,b,l,r,s,t])=>[l,r,s,t,a,b]):null
    catalogue[first+i]={size,bodies}
  }
}
// Seven vertical sight lines across the actual stepped wings. A matched
// family number alone misses differently named twins and close silhouettes.
for(const q of catalogue)if(q?.bodies){
  const [u,,h]=q.size
  q.outline=Array.from({length:7},(_,k)=>{
    const x=u*(k-3)*.291
    return Math.max(6,...q.bodies.filter(([a,b])=>a<x&&b>x).map(w=>w[5]))/h
  })
}
const dirs=[[0,1],[1,0],[0,-1],[-1,0]]
const round=n=>+n.toFixed(3)
function row(){return {pairs:0,copy:0,box:0,plans:0,samePlan:0,sameLine:0,profiles:0,twins:0,flat:0,min:Infinity}}
function check(o,a,b,gap){
  o.pairs++;o.min=Math.min(o.min,gap)
  const l=catalogue[a.f],r=catalogue[b.f]
  if(a.f===b.f)o.copy++
  const level=Math.abs(a.h-b.h)<=Math.max(4,.17*Math.max(a.h,b.h))
  const similar=level&&Math.abs(a.u-b.u)<=.2*Math.max(a.u,b.u)
  if(similar)o.box++
  if(level)o.flat++
  if(l?.plan&&r?.plan){
    o.plans++
    if(l.plan===r.plan)o.samePlan++
    if(l.line===r.line)o.sameLine++
  }
  if(l?.outline&&r?.outline){
    o.profiles++
    let direct=0,reverse=0
    for(let k=0;k<7;k++){
      direct+=Math.abs(l.outline[k]-r.outline[k])
      reverse+=Math.abs(l.outline[k]-r.outline[6-k])
    }
    if(similar&&Math.min(direct,reverse)<.98)o.twins++
  }
}
function summary(r){
  const pct=(n,d=r.pairs)=>d?round(100*n/d):null
  return {pairs:r.pairs,minGap:r.min,duplicate:r.copy,idPct:pct(r.copy),levelPct:pct(r.flat),
    boxTwinPct:pct(r.box),planPct:pct(r.samePlan,r.plans),skinPct:pct(r.sameLine,r.plans),
    sectionPairs:r.profiles,profileTwinPct:pct(r.twins,r.profiles)}
}
for(const path of process.argv.slice(2)){
  const data=JSON.parse(readFileSync(path,'utf8'))
  const {wards,houses,frontage=[]}=data.site?.capital??data.capital
  const planes=[['inner',0],['province',1]].map(([label])=>({
    label,wards:0,addresses:0,street:Infinity,cross:Infinity,edge:Infinity,
    volumes:new Map(),facing:row(),side:row(),rear:row(),seam:row(),tall:0,
  }))
  let bad=0,previous=[],last
  const issue=(...q)=>{if(++bad<8)console.log(...q)}
  for(const [j,w] of wards.entries()){
    const [X,Z,U,V,Y,,c,s,start,n,use]=w
    if(use===12||!n)continue
    const outer=start>=houses.length,totals=planes[+outer],lots=[]
    totals.wards++
    for(let i=start;i<start+n;i++){
      let x,z,u,v,h,f,t
      if(i<houses.length)[x,z,u,v,h,f,,t]=houses[i]
      else{
        const word=frontage[i-houses.length]
        f=word>>>21;t=(word>>>19)&3
        x=((word>>>9)&1023)-512;z=(word&511)-256
        ;[u,v,h]=catalogue[f].size
      }
      const a={x,z,u,v,h,f,t,w:t%2?v:u,d:t%2?u:v}
      const edge=Math.min(U-Math.abs(x)-a.w,V-Math.abs(z)-a.d)
      const road=Math.abs(z)-a.d,cross=Math.abs(x)-a.w
      totals.addresses++
      totals.volumes.set(f,(totals.volumes.get(f)||0)+1)
      if(h>=140)totals.tall++
      totals.edge=Math.min(totals.edge,edge);totals.street=Math.min(totals.street,road)
      totals.cross=Math.min(totals.cross,cross)
      if(edge<-1e-6||road<9||cross<11)issue('ward/road',j,a,edge,road,cross)
      for(const b of lots){
        const x=a.x-b.x,z=a.z-b.z
        const dx=Math.abs(x)-a.w-b.w,dz=Math.abs(z)-a.d-b.d
        if(dx<0&&dz<0)issue('intersect',j,a,b)
        const gap=Math.max(dx,dz)
        if(gap>38||Math.min(dx,dz)>-5)continue
        const [u,v]=dirs[a.t]
        if((a.t+2)%4===b.t&&x*u+z*v<0&&(a.t%2?dz:dx)<0)check(totals.facing,a,b,gap)
        else if(a.t===b.t&&(a.t%2?dx:dz)<0)check(totals.side,a,b,gap)
        else check(totals.rear,a,b,gap)
      }
      lots.push(a)
    }
    if(last&&last[6]===c&&last[7]===s&&Math.abs(Y-last[4])<100){
      const dx=(X-last[0])*c-(Z-last[1])*s,dz=(X-last[0])*s+(Z-last[1])*c
      if(Math.abs(dx)<U+last[2]+68&&Math.abs(dz)<V+last[3]+68){
        for(const a of lots)for(const b of previous){
          const gx=Math.abs(a.x+dx-b.x)-a.w-b.w,gz=Math.abs(a.z+dz-b.z)-a.d-b.d
          if(Math.max(gx,gz)<=62&&Math.min(gx,gz)<-5)check(totals.seam,a,b,round(Math.max(gx,gz)))
        }
      }
    }
    previous=lots;last=w
  }
  for(const {label,wards,addresses,street,cross,edge,volumes,facing,side,rear,seam,tall} of planes){
    const counts=[...volumes].sort((a,b)=>b[1]-a[1])
    const diversity=Math.exp(counts.reduce((a,[,n])=>a-n/addresses*Math.log(n/addresses),0))
    console.log(JSON.stringify({path,label,wards,addresses,street,cross,edge:round(edge),families:counts.length,
      tall,tallPct:round(tall/addresses*100),effectiveFamilies:round(diversity),popular:counts.slice(0,5),
      facing:summary(facing),side:summary(side),rear:summary(rear),seam:summary(seam)}))
  }
  console.log({path,bad})
  if(bad)process.exitCode=1
}
