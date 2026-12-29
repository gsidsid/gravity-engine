// Hosted in Node 24 against a real district plan. Map recorded street
// cameras to the occupied local bays before choosing a detail pass.
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {Works,library,root} from '../terrace/load.mjs'
const {streetPlan}=await library('projectors/plan.ts')
const {sills,paving}=await library('../urban/terraces.ts')
const {accessLots}=await library('access/routes.ts')
const {setback}=await library('../urban/pavement/survey.ts')
const {way,across}=await library('../urban/pavement/surface.ts')
const {address}=await library('../urban/chart.ts')
const {sub,dot,unit,cross}=await library('../vessel/geometry.ts')
const {abs,hypot,min,max}=Math
const fixed=(a,j=3)=>a.map(x=>+x.toFixed(j))
const source=JSON.parse(readFileSync(process.argv[2],'utf8'))
const raw=source.capital??source.site?.capital??source
const city=streetPlan(raw),masks=sills(city)
const town=city.gate[6],theme=['alpine','badlands','ice'][town]
const site=['spaceport','dustport','snowport'][town]
function frame(i){
  const w=city.wards[i],[x,z,u,v,y,,c,s]=w
  const pose=(a,b,d)=>[x+a*c+d*s,y+b,z-a*s+d*c]
  const local=([a,b,d])=>[(a-x)*c-(d-z)*s,b-y,(a-x)*s+(d-z)*c]
  const lots=accessLots(raw,w),{street,cross}=setback(lots)
  const openings=lots.flatMap(l=>l.paths??[]).filter(q=>q.kind==='drive')
  return {i,w,u,v,y,mask:masks[i],lots,street,cross,openings,pose,local}
}

assert.equal(town,2)
const byWard=new Map(),tops=new Map(),fields=[]
const eye=[-10489.845,785.4,-1280.462]
for(const road of city.motorways){
  const [,,,,,,c,s]=city.wards[road[0][3]-1]
  for(const [x,y,z,owner,role] of road){
    if(role!==1&&role!==2)continue
    const i=owner-1
    const {pose,local,mask,lots,openings,u,v,w,street,cross:back}=frame(i)
    const a=local([x,w[4],z]),b=local([x+s*16.068,w[4],z+c*16.068]),d=local([x-s*16.068,w[4],z-c*16.068])
    const k=[+a[2].toFixed(2),+(b[2]-a[2]).toFixed(2),role].join('/')
    tops.set(k,(tops.get(k)??0)+1)
    const row=byWard.get(i)??[];byWard.set(i,row)
    row.push([role,...fixed(a),street,back,u,v,w[10],w[9]])
    const l=hypot(x-eye[0],w[4]-eye[1],z-eye[2])
    if(l<70){
      console.log('CREW LIFT',i,{u,v,y:w[4],a,b,d,street,mask,opens:openings.length,role})
      for(let j=w[8];j<w[8]+w[9];j++){
        const [X,Z,h,k,,f,e,t]=address(city,j)
        const near=hypot(max(0,abs(a[0]-X)-(t%2?k:h)),max(0,abs(Z)-(t%2?h:k)))
        if(near<60)console.log(j,JSON.stringify({f,e,t,box:[X,Z,t%2?k:h,t%2?h:k],paths:lots[j-w[8]]?.paths}))
      }
    }
  }
}
console.log('Counts',JSON.stringify([...tops]),byWard.size,Math.max(...[...byWard.values()].map(rows=>rows.length)))
const supportRanges=[...byWard.values()].flat()
for(const [title,k] of [['central x',1],['setback',4],['size',8],['houses',9]]){
 const series=supportRanges.map(a=>a[k])
 console.log(title,min(...series),max(...series))
}
console.log('More than one',JSON.stringify([...byWard].filter(([i,p])=>p.length>1).slice(0,4)))
const bridge=city.walks[3199]
const pupils=[[-106,719],[113,596],[1267,467],[191,287],[973,240],[1069,213],[1266,211]]
const view=unit(sub([-10483.73,772.03,-1309.96],eye))
const r=unit(cross(view,[0,1,0])),up=cross(r,view),focal=382.5/Math.tan(.911/2)
for(const i of [4319,4320]){
 const {w,local,lots,u,v,mask,street}=frame(i)
 console.log('PAVING',i,u,v,mask,street)
 const keep=new Set()
 for(const [x,y] of pupils){
   const ray=view.map((q,j)=>q+(r[j]*(x-680)+up[j]*(382.5-y))/focal)
   const target=local(eye.map((q,j)=>q+ray[j]*(w[4]-eye[1])/ray[1]))
   if(abs(target[0])>u+2)continue
   console.log('Pupil',x,y,JSON.stringify(fixed(target)))
   for(let j=w[8];j<w[8]+w[9];j++){
     const [X,Z,h,k,,f,e,t]=address(city,j)
     const dist=hypot(max(0,abs(target[0]-X)-(t%2?k:h)),max(0,abs(target[2]-Z)-(t%2?h:k)))
     if(dist>18||keep.has(j))continue
     keep.add(j)
     console.log('In frame',j,JSON.stringify({f,e,t,box:[X,Z,t%2?k:h,t%2?h:k],paths:lots[j-w[8]]?.paths}))
   }
 }
}
