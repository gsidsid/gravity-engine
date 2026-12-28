// Hosted Node 24 proof. Run on the same live.json and alternate.json
// used by commute.mjs. Set SAVE=1 to export several examples per theme.
import { readFileSync,writeFileSync } from 'node:fs'
import { Works,library } from '../terrace/load.mjs'
const {roofTaxi}=await library('mobility/roofTaxi.ts')
const {address,building,capitalBoxes,dimensions}=await library('../urban/chart.ts')
const {localPads}=await library('harbours/localair/locations.ts')
const {executivePad,executivePads}=await library('transfers/executiveSurvey.ts')
const {executive}=await library('transfers/executive.ts')
const {addressModel}=await library('../urban/models.ts')
const {plazaPlan}=await library('projectors/survey.ts')
const {retired}=await library('projectors/plan.ts')
const names=['alpine','badlands','ice']
const distance=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]))
const matches=(a,b)=>distance(a,b)<1e-5
const tested=new Set()
const err=(...args)=>{console.log('FAULT',...args);process.exitCode=1}

// Prove the complete deck used by this service is in the final address
// after stack/estate, takeover and construction replacements at every LOD.
function inserts(theme){
 if(tested.has(theme))return
 tested.add(theme)
 let proof=0
 for(const seat of executivePads)for(const lod of [0,1,2]){
  const deck=new Works(),tower=new Works(),f=seat.family
  if(!executive(deck,theme,lod,f,seat.roof)){err('missing deck',theme,f,lod);continue}
  addressModel(tower,theme,f,0,lod)
  const a=deck.g.pos,b=tower.g.pos
  let found=0
  for(let i=0;i<=b.length-a.length;i+=3)if(a[0]===b[i]&&a[1]===b[i+1]&&a[2]===b[i+2]&&
   a.every((v,k)=>Math.abs(b[i+k]-v)<1e-6))found++
  if(!a.length||found!==1)err('unmatched roof',theme,f,lod,found)
  else proof++
 }
 console.log(theme,'signed roof assemblies',proof)
}

// Independent separating-axis test against a continuous swept chord.
// Include a full 15 m radius, exceeding the aircraft corner envelope.
function enters(a,b,box,pad){
 const [x,z,u,v,,,c,s]=box
 const dx=(a[0]+b[0])/2-x,dz=(a[2]+b[2])/2-z
 const i=(a[0]-b[0])/2,j=(a[2]-b[2])/2
 const t=dx*c-dz*s,r=dx*s+dz*c,h=i*c-j*s,k=i*s+j*c
 return Math.abs(t)<=u+pad+Math.abs(h)&&Math.abs(r)<=v+pad+Math.abs(k)&&
   Math.abs(t*k-r*h)<=(u+pad)*Math.abs(k)+(v+pad)*Math.abs(h)
}
const gateReservations=[
 [[-1139,-367,-207,285],[-52,428,1665,2033]],
 [[-833,-295,-1364,-826],[367,721,-447,-153]],
 [[216,714,-1789,-1291],[-84,702,-287,56]],
]
for(const file of process.argv.slice(2)){
 const city=JSON.parse(readFileSync(file)).capital
 const [gx,gz,gy,,gc,gs,role]=city.gate,theme=names[role]
 inserts(theme)
 const global=([x,y,z])=>[gx+gc*x+gs*z,gy+y,gz-gs*x+gc*z]
 const pads=localPads(theme),plan=plazaPlan(city),out={}
 let failed=0
 const stats={file,theme,addresses:0,signed:0,offChart:0,eligible:0,served:0,rejected:0,
   detours:0,segments:0,solids:0,models:{},pads:{},trials:0}
 const ranges={seconds:[],metres:[],cruise:[]}
 const fail=(...args)=>{if(++failed<=12)err(...args)}
 const fixed=gateReservations[role].map(([l,r,n,s])=>{
  const [x,,z]=global([(l+r)/2,0,(n+s)/2])
  return [x,z,(r-l)/2,(s-n)/2,0,0,gc,gs]
 })
 const occupied=pads.filter(p=>p.occupied).map(p=>{
  const [x,,z]=global([p.x,p.y,p.z])
  return [x,z,p.radius,p.radius,0,0,gc,gs]
 })
 // Query only nearby boxes. Cell membership references the entire
 // expanded bound so even a chord through a corner is still checked.
 const bins=new Map(),cell=v=>Math.floor(v/384),key=(i,j)=>i*8192+j
 function store(q){
  const [x,z,u,v,,,c,s]=q
  const a=Math.abs(c)*u+Math.abs(s)*v+16,b=Math.abs(s)*u+Math.abs(c)*v+16
  for(let i=cell(x-a);i<=cell(x+a);i++)for(let j=cell(z-b);j<=cell(z+b);j++){
   const k=key(i,j)
   if(!bins.has(k))bins.set(k,[])
   bins.get(k).push(q)
  }
  stats.solids++
 }
 for(const {box} of capitalBoxes(city))store(box)
 for(const p of plan.sites)store([p.x,p.z,p.width/2,p.width/2,p.y,p.height,p.c,p.s])
 const ground=city.contours
 if(!ground||ground.length!==83*83){
  fail('unavailable contour survey',file,ground?.length)
  continue
 }
 for(let j=0;j<82;j++)for(let i=0;i<82;i++){
  const k=j*83+i
  const highest=Math.max(ground[k],ground[k+1],ground[k+83],ground[k+84])
  store([512*(i-40.5),512*(j-40.5),256,256,highest,0,1,0,'terrain'])
 }
 function check(job,j,i,row,seat){
  const {family,tower,ward,from,to,pad,heading,arrivalHeading,path,times,seconds,metres,cruise}=job
  const own=building(city.wards[i],row),[x,z,,,y,,c,s]=own,[a,b,t]=seat.centre
  const q=pads.find(p=>p.id===pad)
  if(j!==job.address||ward!==i||family!==row[5]||tower!==seat.tower||
    !matches(from,[x+c*a+s*t,y+b,z-s*a+c*t])||!matches([Math.sin(heading),Math.cos(heading)],[c,-s]))
    fail('wrong office',j)
  if(!q||q.occupied||!matches(to,global([q.x,q.y,q.z]))||
    !matches([Math.sin(arrivalHeading),Math.cos(arrivalHeading)],[gs,gc]))fail('wrong arrival',j,pad)
  if(!(path.length>=5&&times.length===path.length&&times[0]===0&&times.at(-1)===seconds&&
    matches(path[0],from)&&matches(path.at(-1),to)&&[...times,...path.flat(),seconds,metres,cruise].every(Number.isFinite)))
    fail('invalid flight',j)
  let length=0,legs=0
  for(let k=1;k<path.length;k++){
   const a=path[k-1],b=path[k],dt=times[k]-times[k-1]
   const d=distance(a,b),lift=a[1]!==b[1]
   length+=d
   if(dt<=0||d/dt>(lift?20:86)+.001)fail('bad speed',j,k)
   if(lift&&(a[0]!==b[0]||a[2]!==b[2]))fail('tilted shaft',j,k)
   if(!lift&&(a[1]!==cruise||b[1]!==cruise))fail('wrong altitude',j,k)
   if(!d)continue
   if(!lift)legs++
   if(fixed.some(box=>enters(a,b,box,499)))fail('launch exclusion',j,k)
   if(occupied.some(box=>enters(a,b,box,15)))fail('occupied pad',j,k)
   if(enters(a,b,[0,0,390,1800,0,0,1,0],15))fail('runway exclusion',j,k)
   const step=Math.max(1,Math.ceil(d/360))
   for(let h=0;h<step;h++){
    const at=(axis,f)=>cell(a[axis]+(b[axis]-a[axis])*f/step)
    const x0=at(0,h),x1=at(0,h+1),z0=at(2,h),z1=at(2,h+1)
    for(let u=Math.min(x0,x1);u<=Math.max(x0,x1);u++)for(let v=Math.min(z0,z1);v<=Math.max(z0,z1);v++){
     for(const box of bins.get(key(u,v))??[]){
      if(lift&&box[8]==='terrain')continue
      if(lift&&box[8]===family&&box.every((n,k)=>n===own[k]))continue
      const clearance=Math.min(a[1],b[1])-box[4]-box[5]
      if(clearance>=(lift?-.161:119.999))continue
      stats.trials++
      if(enters(a,b,box,15))fail('obstacle',j,k,clearance,box)
     }
    }
   }
   stats.segments++
  }
  if(Math.abs(metres-length)>.0001||!legs)fail('length',j,metres,length)
  if(legs>1)stats.detours++
  stats.pads[pad]=(stats.pads[pad]??0)+1
  for(const k in ranges)ranges[k].push(job[k])
  if(!out[tower]||job.seconds<out[tower].seconds)out[tower]=job
  if(legs>1&&!out.diversion)out.diversion=job
 }
 for(const [i,w] of city.wards.entries())for(let j=w[8];j<w[8]+w[9];j++){
  const row=address(city,j),seat=executivePad(row[5])
  const job=roofTaxi(city,j)
  stats.addresses++
  if(!seat||retired(plan.at.get(w),j)||row[6]!==0||dimensions(row[5],0)?.some((n,k)=>n!==row[k+2])){
   if(job)fail('unsigned deck',j)
   continue
  }
  stats.signed++
  const [x,z,,,,,c,s]=building(w,row),[a,,b]=seat.centre
  if(Math.max(Math.abs(x+c*a+s*b),Math.abs(z-s*a+c*b))+16>=20992){
   stats.offChart++
   if(job)fail('off chart',j)
   continue
  }
  const bin=stats.models[seat.tower]??={eligible:0,served:0}
  stats.eligible++
  bin.eligible++
  if(!job){stats.rejected++;continue}
  stats.served++
  bin.served++
  check(job,j,i,row,seat)
 }
 for(const j of [-1,-.5,NaN,Infinity,city.houses.length+(city.frontage?.length??0)])if(roofTaxi(city,j))fail('invalid address',j)
 for(const job of Object.values(out)){
  if(JSON.stringify(roofTaxi(city,job.address))!==JSON.stringify(job))fail('unstable route',job.address)
  if(roofTaxi({...city,gate:undefined},job.address)||roofTaxi({...city,contours:undefined},job.address))fail('unsigned flight',job.address)
 }
 if(stats.eligible&&!stats.served)fail('no real roof coverage')
 for(const [kind,a] of Object.entries(ranges)){
  a.sort((a,b)=>a-b)
  stats[kind]=[a[0],a[Math.floor(a.length/2)],a.at(-1)].map(Math.round)
 }
 stats.failed=failed
 console.log(JSON.stringify(stats))
 if(process.env.SAVE==='1')writeFileSync(file.split('/').at(-1).replace('.json','-roofTaxi.json'),JSON.stringify({stats,examples:out}))
}
