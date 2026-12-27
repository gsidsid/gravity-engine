import {readFileSync} from 'node:fs'
import {library} from './terrace/load.mjs'
const m=process.argv[2]
const plans=['surveys','regional'].map(root=>JSON.parse(readFileSync(root+'/'+m+'.json')))
const {harbours}=await library('harbours/index.ts')
const city={spaceport:'alpine',snowport:'ice',dustport:'badlands'}[m]
for(const {solid} of harbours(city))for(const p of solid)for(const s of plans){
   const k=s.mass.findIndex(a=>a.every((v,j)=>Math.abs(p[j]-v)<.007))
   if(k<0)throw Error('unknown envelope '+p)
   s.mass.splice(k,1)
}
const [x0,z0,x1,z1]=m==='snowport'?[-2700,-2540,80,-330]:m==='spaceport'?[391,-1190,2390,240]:[-2391,-892,-684,760]
const pitch=18
const w=Math.floor((x1-x0)/pitch),h=Math.floor((z1-z0)/pitch)
const grid=Array.from({length:h},()=>Array(w).fill(0))
const p=(i,j)=>[x0+(j+.5)*pitch,z0+(i+.5)*pitch]
const streets=plans.flatMap(s=>s.streets)
const bounds=plans.flatMap(s=>[...s.mass,...s.pads.map(([x,z,r])=>[x,z,r+41,r+41])])
for(const [a,b,u,v]of bounds){
 const l=Math.max(0,Math.floor((a-u-7-x0)/pitch)),r=Math.min(w,Math.ceil((a+u+7-x0)/pitch))
 const bottom=Math.max(0,Math.floor((b-v-7-z0)/pitch)),top=Math.min(h,Math.ceil((b+v+7-z0)/pitch))
 for(let i=bottom;i<top;i++)for(let j=l;j<r;j++)grid[i][j]=1
}
for(const [a,b,c,d,r]of streets){
 const l=Math.max(0,Math.floor((Math.min(a,c)-r-24-x0)/pitch)),q=Math.min(w,Math.ceil((Math.max(a,c)+r+24-x0)/pitch))
 const bottom=Math.max(0,Math.floor((Math.min(b,d)-r-24-z0)/pitch)),top=Math.min(h,Math.ceil((Math.max(b,d)+r+24-z0)/pitch))
 const e=c-a,f=d-b
 for(let i=bottom;i<top;i++)for(let j=l;j<q;j++){
  const [x,z]=p(i,j),t=Math.min(1,Math.max(0,((x-a)*e+(z-b)*f)/Math.max(.001,e*e+f*f)))
  if(Math.hypot(x-a-t*e,z-b-t*f)<r+pitch*.71+11)grid[i][j]=2
 }
}
const profile=(s,x,z)=>s.profile[Math.round((z+4200)/24)][Math.round((x+3960)/24)]
const opts=[]
for(let i=0;i<h;i++)for(let j=0;j<w;j++){
 let k=w-j
 for(let h2=0;h2+i<h&&k>3;h2++){
  const line=grid[i+h2]
  let step=0
  while(step<k&&!line[j+step])step++
  k=Math.min(k,step)
  if(k<4||h2<3)continue
  const a=x0+j*pitch,b=z0+i*pitch,r=a+k*pitch,t=b+(h2+1)*pitch
  const low=Math.min(...plans.flatMap(s=>[profile(s,a,b),profile(s,a,t),profile(s,r,b),profile(s,r,t)]))
  opts.push({a,b,r,t,low,score:(r-a)*(t-b)*Math.min(1,Math.min(r-a,t-b)/162)})
 }
}
const chosen=[]
for(const q of opts.sort((a,b)=>b.score-a.score)){
 if(chosen.some(p=>Math.max(0,Math.min(p.r,q.r)-Math.max(p.a,q.a))*Math.max(0,Math.min(p.t,q.t)-Math.max(p.b,q.b))>.27*(q.r-q.a)*(q.t-q.b)))continue
 chosen.push(q)
 if(chosen.length>85)break
}
console.log('left right back front ground, vacant in both city plans. No new docks removed from the street plan, existing harbour contracts excluded.')
for(const {a,b,r,t,low}of chosen)console.log(a,r,b,t,low)
