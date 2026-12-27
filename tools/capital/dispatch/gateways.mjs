import fs from 'node:fs'
import { library } from '../terrace/load.mjs'
const {orbits}=await library('orbits/survey.ts')
const {portRail}=await library('mobility/portway.ts')
const {capitalBoxes}=await library('../urban/chart.ts')
const {gateBoxes}=await library('../urban/admiralty/survey.ts')
const c=JSON.parse(fs.readFileSync(process.argv[2])).capital
const p=portRail(c)
const [cx,cz,y,rise,co,si,id]=c.gate
const shift=([x,h,z])=>[Math.round((x-p.x)*p.dx+(z-p.z)*p.dz),Math.round(h-p.y),Math.round((z-p.z)*p.dx-(x-p.x)*p.dz)]
console.log('P1',p,'gate',c.gate)
const near=([a,h,b])=>b<=172&&b>=-172&&a>=0&&a<8400
for (const {box:[x,z,u,v,h,d]} of gateBoxes(c.gate)){
 const [a,b,l]=shift([x,h,z])
 if(l-v<48&&l+v> -48&&a+u>0)console.log('in gate',a,u,b,d,l,v)
}
const circles=orbits(c).loops
for(const loop of circles){
 const rows=loop.marks.map(t=>shift([t.x,t.y,t.z]))
 const crossing=rows.filter(([x,,z])=>x>0&&Math.abs(z)<200)
 const nearest=rows.map(([a,h,b],i)=>[Math.hypot(a,b),a,h,b,i]).sort((a,b)=>a[0]-b[0])[0]
 console.log('ring',Math.round(loop.length),'nearest',nearest,'cross',crossing[0],crossing.at(-1),'joints',loop.joints.map(j=>[j.road,...shift([j.x,j.y,j.z])]))
}
const approaches=[]
for(const [i,road]of (c.motorways??[]).entries()){
 const full=road.map(r=>shift(r))
 const [a,h,b]=full[0], [e,H,r]=full.at(-1)
 if(Math.min(Math.hypot(a,b),Math.hypot(e,r))<7300)approaches.push({i,first:full[0],last:full.at(-1),bound:[road[0][3],road.at(-1)[3]],joined:circles.map(c=>c.joints.some(k=>k.road===i))})
}
console.log(JSON.stringify(approaches))
const boxes=Array.from({length:150},(_,i)=>({min:0,top:0,hits:0}))
for(const {box:[x,z,u,v,h,d,cos,s]} of capitalBoxes(c)){
 const [a,b,l]=shift([x,h,z])
 if(Math.abs(l)>u+v+80||a+u+v<1||a-u-v>14500)continue
 const dx=Math.abs(cos*p.dx-s*p.dz),dz=Math.abs(s*p.dx+cos*p.dz)
 const half=u*dx+v*dz
 if(Math.abs(l)>u*dz+v*dx+26)continue
 for(let i=Math.max(0,Math.floor((a-half)*.01));i<Math.min(boxes.length,(a+half)/100);i++){
   const r=boxes[i]
   r.hits++
   r.min=Math.round(Math.min(r.min,b))
   r.top=Math.round(Math.max(r.top,b+d))
 }
}
console.log('direct',boxes.map(q=>q.hits?q.top:'.').join(' '))
const special=[]
for(const [i,w]of c.wards.entries()){
 if(w[10]!==12||!w[9])continue
 const a=c.houses[w[8]]
 if(a)special.push([i,w[2],w[3],a])
}
console.log('landmarks',JSON.stringify(special.slice(0,55)))
