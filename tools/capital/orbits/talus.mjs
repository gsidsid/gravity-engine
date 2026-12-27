// After contours.mjs snowport and contours.mjs snowport regional.
// Retain all lower streets, concrete, launch works and non-ward lots.
// 'corridors' uses the bare ledger for a new pre-reservation. Apartments
// are negotiable, but active roads, launch strips and pads are fixed.
import {readFileSync} from 'node:fs'
import {library,root} from '../terrace/load.mjs'
const {address,building}=await library('../urban/chart.ts')
const json=p=>JSON.parse(readFileSync(p))
const contracts=json(new URL('urban/admiralty/anchorages.json',root)).ice
const plans=[]
const corridors=process.argv.includes('corridors')
const inland=process.argv.includes('inland')
for(const [dir,file] of [['surveys','live'],['regional','alternate']]){
  const plan=json((process.env.LEDGER||'.')+'/'+dir+'/snowport.json')
  plans.push(plan)
  if(corridors||process.argv.includes('lower'))continue
  const [x,z,y,_,C,S]=plan.gate
  const rounded=a=>a.map(x=>Math.round(100*x)).join('/')
  const count=new Map()
  const remember=k=>count.set(rounded(k),(count.get(rounded(k))??0)+1)
  for(const p of contracts){
    const i=plan.mass.findIndex(a=>a.every((v,j)=>Math.abs(p[j]-v)<.007))
    if(i>=0)plan.mass.splice(i,1)
  }
  if(inland)continue
  const city=json(file+'.json').capital
  function remove([a,b,u,v,base,h,c,s]){
    const e=(a-x)*C-(b-z)*S,f=(a-x)*S+(b-z)*C
    remember([e,f,Math.abs(s)*u+Math.abs(c)*v,Math.abs(c)*u+Math.abs(s)*v,base-y,base+h-y])
  }
  for(const ward of city.wards){
    const [a,b,u,v,l,depth,c,s,start,size]=ward
    if(Math.max(Math.abs(a-x),Math.abs(b-z))>4200+u+v)continue
    remove([a,b,u,v,l-depth,depth,c,s])
    for(let i=start;i<start+size;i++)remove(building(ward,address(city,i)))
  }
  const before=plan.mass.length
  plan.mass=plan.mass.filter(p=>{
    const k=rounded(p),v=count.get(k)
    if(!v)return true
    count.set(k,v-1)
    return false
  })
  console.log(dir,'removed',before-plan.mass.length,'ward volumes')
}
const all=corridors?[]:plans.flatMap(p=>p.mass),roads=plans.flatMap(p=>p.streets),pads=plans.flatMap(p=>p.pads)
const pitch=12,x0=inland?-1920:corridors?-2400:-2748,z0=inland?-2304:corridors?-2328:-2640
const w=inland?180:corridors?140:235,h=inland?128:corridors?174:180
const grid=Array.from({length:h},()=>Array(w).fill('.'))
const height=(p,x,z)=>p.profile[Math.round((z+4200)/24)][Math.round((x+3960)/24)]
function mark(l,r,b,f,call){
  const i0=Math.max(0,Math.floor((l-x0)/pitch)),i1=Math.min(w,Math.ceil((r-x0)/pitch))
  const j0=Math.max(0,Math.floor((b-z0)/pitch)),j1=Math.min(h,Math.ceil((f-z0)/pitch))
  for(let j=j0;j<j1;j++)for(let i=i0;i<i1;i++){
    const flag=call(x0+(i+.5)*pitch,z0+(j+.5)*pitch)
    if(flag)grid[j][i]=flag
  }
}
for(const [x,z,u,v] of all)mark(x-u-6,x+u+6,z-v-6,z+v+6,()=>'#')
for(const [a,b,c,d,r] of roads){
  const u=c-a,v=d-b,g=r+22
  mark(Math.min(a,c)-g,Math.max(a,c)+g,Math.min(b,d)-g,Math.max(b,d)+g,(x,z)=>{
    const t=Math.min(1,Math.max(0,((x-a)*u+(z-b)*v)/Math.max(.01,u*u+v*v)))
    return Math.hypot(a+u*t-x,b+v*t-z)<g?'X':''
  })
}
for(const [x,z,r] of pads)mark(x-r-26,x+r+26,z-r-26,z+r+26,()=>'P')
if(corridors||inland){
  // Each line is one 12 m north/south interval. Directly list the
  // usable east/west extents to allow a fault to follow a diagonal.
  let previous=''
  for(let j=0;j<h;j++){
    const row=grid[j],runs=[]
    let a=-1
    for(let i=0;i<=w;i++){
      if(row[i]==='.'){if(a<0)a=i;continue}
      if(a>=0&&i-a>=5)runs.push([x0+a*pitch,x0+i*pitch].join('..'))
      a=-1
    }
    if(previous!==runs.join(' '))console.log('z',z0+j*pitch,runs.join(' '))
    previous=runs.join(' ')
  }
  if(!inland)console.log('pads',JSON.stringify(pads.filter(([x,z,r])=>x-r< -640&&z-r< -130)))
}
const levels=Array(w).fill(0),options=[]
for(let j=0;j<h;j++){
  const stack=[]
  for(let i=0;i<=w;i++){
    const level=i<w?(levels[i]=grid[j][i]==='.'?levels[i]+1:0):0
    let start=i
    while(stack.length&&level<stack.at(-1)[1]){
      const [k,t]=stack.pop()
      start=k
      if(Math.min(i-k,t)<6)continue
      const l=x0+k*pitch,r=x0+i*pitch,b=z0+(j+1-t)*pitch,f=z0+(j+1)*pitch
      options.push({l,r,b,f,score:(r-l)*(f-b)*Math.min(1,Math.min(f-b,r-l)/240)})
    }
    if(level&&(!stack.length||level>stack.at(-1)[1]))stack.push([start,level])
  }
}
const selected=[]
console.log('common clear ground in the gate frame. xMin xMax zMin zMax yMin yMax')
for(const q of options.sort((a,b)=>b.score-a.score)){
  const {l,r,b,f}=q
  if(selected.some(p=>Math.max(0,Math.min(r,p.r)-Math.max(l,p.l))*Math.max(0,Math.min(f,p.f)-Math.max(b,p.b))>.58*(f-b)*(r-l)))continue
  let low=Infinity,high=-Infinity
  for(let x=l;x<=r;x+=pitch)for(let z=b;z<=f;z+=pitch)for(const p of plans){
    const y=height(p,x,z)
    low=Math.min(low,y);high=Math.max(high,y)
  }
  console.log(l,r,b,f,low,high)
  selected.push(q)
  if(selected.length>=(corridors?105:64))break
}
if(!corridors&&!inland){
console.log('near west pillar')
for(const [x,z,u,v,l,t] of all)if(x+u> -2200&&x-u< -1700&&z+v> -1600&&z-v< -1030)
  console.log('block',x,z,u,v,l,t)
for(const [a,b,c,d,r,g,t] of roads)if(Math.max(a,c)>-2200&&Math.min(a,c)<-1700&&
  Math.max(b,d)>-1600&&Math.min(b,d)<-1030)console.log('road',a,b,c,d,r,g,t)
}
