import fs from 'node:fs'
import assert from 'node:assert/strict'
import {library} from '../terrace/load.mjs'
const {portRail}=await library('mobility/portway.ts')
const {orbits}=await library('orbits/survey.ts')
for (const f of process.argv.slice(2)) {
 const c=JSON.parse(fs.readFileSync(f)).capital,p=portRail(c)
 const {arterial:rows}=c
 assert.equal(rows.length,640)
 console.log(f,p)
 for(const loop of orbits(c).loops){
  for(const {a,b} of loop.spans){
   const z1=p.dx*(a.z-p.z)-p.dz*(a.x-p.x),z2=p.dx*(b.z-p.z)-p.dz*(b.x-p.x)
   if(z1*z2>=0)continue
   const t=z1/(z1-z2),d=p.dx*(a.x-p.x+(b.x-a.x)*t)+p.dz*(a.z-p.z+(b.z-a.z)*t)
   if(d<0)continue
   const i0=Math.round((d-p.length)/32)-1,y=a.y+t*(b.y-a.y)
   console.log('gate',Math.round(d),Math.round(y),'ends',[-128,128].map(dx=>{
    const [h,g,ok]=rows[i0+dx/32]
    return [Math.round(y-h),Math.round(y-g),ok]
   }),'±256',rows.slice(i0-8,i0+9).map(([h,g,ok])=>Math.round(y-h)+(ok?'!':'')).join('/'))
  }
 }
 const section=(rows,k)=>{
  let last=0,total=0,gaps=[]
  for(let i=0;i<rows.length;i++){
   const [h,y,s]=rows[i]
   assert(Number.isFinite(h+y)&&h>=y)
   if(!s)continue
   gaps.push([(i-last)*32,p.length+(i+1)*32])
   total++;last=i
  }
  console.log('positions',k,total,'largest spacings',gaps.sort((a,b)=>b[0]-a[0]).slice(0,12).map(([l,x])=>l+'@'+x).join(' '))
  for(let i=0;i<rows.length;i+=30){
   const group=rows.slice(i,i+30)
   console.log('axis',p.length+32*(i+1),group.map(r=>r[2]?'_':'#').join(''),Math.max(...group.map(r=>r[0])),Math.min(...group.map(r=>r[1])))
  }
 }
 section(rows.slice(0,510),f)
}
