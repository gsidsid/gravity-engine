import {readFileSync,writeFileSync} from 'node:fs'
import {library} from '../terrace/load.mjs'
const {servicesAt}=await library('access/directory.ts')
const {portService,apronService}=await library('access/port.ts')
const {apronSeats}=await library('garages/apronPlan.ts')
const {portSeats}=await library('garages/portContacts.ts')
const {airport}=await library('mobility/arterial.ts')
const {portEV}=await library('garages/portPlan.ts')
const {streetPlan}=await library('projectors/plan.ts')
const {circulation,accessLots}=await library('access/routes.ts')
const {address,building}=await library('../urban/chart.ts')
const {inventory,furnish}=await library('../urban/fittings.ts')
const {branchPlan}=await library('branches/survey.ts')
const {postalPlan}=await library('courtyards/postSurvey.ts')
const {postAccess}=await library('merchants/postAccess.ts')
const round=x=>+x.toFixed(3)
const dist=(a,b)=>Math.hypot(...a.map((x,j)=>x-b[j]))
const toJSON=x=>JSON.stringify(x,(k,v)=>typeof v==='number'?round(v):v)
const bad=new Map(),flag=(reason,data)=>{let a=bad.get(reason)??{n:0,examples:[]};a.n++;if(a.n<4)a.examples.push(data);bad.set(reason,a)}
const each=(path,cb)=>{
 for(let k=1;k<path.length;k++){
   const a=path[k-1],b=path[k],n=Math.ceil(dist(a,b)/.13)||1
   for(let j=0;j<=n;j++)cb(a.map((v,d)=>v+(b[d]-v)*j/n))
 }
}
for(const file of process.argv.slice(2)){
 const start=performance.now(),c=JSON.parse(readFileSync(file)).capital
 const theme=['alpine','badlands','ice'][c.gate[6]],name=['Range','Copper','Frost'][c.gate[6]]
 const expected=branchPlan(c),sorted=postalPlan(c)
 const street=streetPlan(c),kit=inventory(theme)
 const degrees=new Map(),ids=new Set(),collect={},index={},roads=[],anchors=[],samples=[],districts=[]
 let routes=0,visits=0,seats=0,active=0,sweeps=0,services=0
 function verify(row,w){
   services++
   if(ids.has(row.id))flag('duplicate',row.id)
   ids.add(row.id)
   const section=row.kind==='bank'?row.name:row.kind
   collect[section]=(collect[section]||0)+1
   const falls=row.vehicle?.bay??row.points[0].at
   if(!row.name||Math.abs(Math.hypot(...row.front)-1)>.001)flag('frame',row.id)
   const walks=[...row.walks]
   if(row.cargo){
     if(row.cargo.loading.length<3)flag('dock',row.id)
     walks.push(...Object.values(row.cargo))
   }
   const tops=walks.map(walk=>walk.at(-1))
   for(const q of row.points){
     const radius=Math.hypot(q.target[0]-q.at[0],q.target[2]-q.at[2])
     if(!tops.some(e=>e&&dist(e,q.at)<.001)||radius>1.23||radius<.26||
        (!['door'].includes(q.action)&&q.target[1]-q.at[1]<.33)||q.target[1]-q.at[1]>1.907)flag('reach',[section,q.action,radius,q.at,q.target])
     visits++
   }
   if(row.vehicle){
     const {turnIn,turnOut,charger,bay}=row.vehicle
     if(turnIn.length<34||turnOut.length<34||dist(turnIn.at(-1),bay)>.001||dist(turnOut[0],bay)>.001)flag('bay',row.id)
     if(w){
       const local=p=>[(p[0]-w[0])*w[6]-(p[2]-w[1])*w[7],(p[2]-w[1])*w[6]+(p[0]-w[0])*w[7]]
       if(Math.abs(Math.abs(local(turnIn[0])[1])-2.35)>.025||Math.abs(Math.abs(local(turnOut.at(-1))[1])-2.35)>.025)flag('lane',row.id)
     }
   }
   for(const walk of walks){
     routes++
     if(walk.length<2||!walk.every(p=>p?.length===3&&p.every(Number.isFinite)))flag('route',row.id)
   }
   return [section,...falls]
 }
 const tug=apronService(street,theme)
 if(!tug)flag('missing airside',name)
 else{
   anchors.push(['U1',...tug.vehicle.bay])
   samples.push({row:tug,label:'U1',boxes:apronSeats})
   verify({...tug,kind:'airside'},null)
 }
 const pc=portService(street,theme)
 if(!pc)flag('no port',name)
 else {
   anchors.push(['A1',...pc.vehicle.bay])
   samples.push({row:pc,label:'A1',boxes: Array.from(portSeats(theme))})
   const p=portEV(airport(street).roads[0])
   const boxes=Array.from(portSeats(theme))
   each(pc.walks[0],([x,y,z])=>{
     const u=(x-p.x)*p.dx+(z-p.z)*p.dz,v=(z-p.z)*p.dx-(x-p.x)*p.dz
     if(boxes.some(([l,r,n,f,b,h])=>h>.14&&b<2.13&&u>l-.375&&u<r+.375&&v>n-.375&&v<f+.375))flag('A1 walkway',[u,v])
     if(Math.abs(u-6.5)<1.52&&Math.abs(v-1.73)<2.97)flag('A1 car',[u,v])
     sweeps++
   })
   verify({...pc,kind:'port'},null)
 }
 for(let wi=0;wi<street.wards.length;wi++){
   const w=street.wards[wi]
   const [x,z,u,v,h,,a,b,i,q,use,seed]=w
   if(use<4||use>=12||!q)continue
   roads.push([x,z,u,v,a,b])
   const set=furnish(w,street,kit)
   const group=servicesAt(street,w,theme,set)
   seats+=set.length
   const fittings=set.filter(s=>postAccess(theme,s.piece.id))
   if(fittings.length>1||fittings.length&&group.some(q=>q.kind==='postal'))flag('duplicate service',[wi,fittings.map(q=>q.piece.id)])
   if(group.filter(r=>r.address===undefined).length!==fittings.length)flag('missing box',wi)
   active++
   for(const row of group){
     const [key,...pos]=verify(row,w)
     anchors.push([key,...pos])
     if(row.address===undefined){
       const local=([X,Y,Z])=>[(X-x)*a-(Z-z)*b,(Z-z)*a+(X-x)*b]
       const reserved=fittings.find(s=>row.id.endsWith('/'+s.x+'/'+s.z))
       if(!reserved)flag('fitting',row.id)
       else {
         const q=postAccess(theme,reserved.piece.id)
         for(const [k,point] of row.points.entries()){
           const [X,Z]=local(point.at)
           const rot=reserved.turn*Math.PI*.5
           const [p,,r]=q.points[k].at
           if(Math.hypot(X-reserved.x-p*Math.cos(rot)-r*Math.sin(rot),Z-reserved.z-r*Math.cos(rot)+p*Math.sin(rot))>.012)flag('rotated',[row.id,X,Z])
           const other=set.find(s=>s!==reserved&&s.y<1.93&&Math.abs(X-s.x)<(s.turn%2?s.piece.depth:s.piece.width)*.5+.36&&Math.abs(Z-s.z)<(s.turn%2?s.piece.width:s.piece.depth)*.5+.36)
           if(other)flag('crowd',[row.id,other.piece.id])
           sweeps++
         }
       }
     }
     index[key]=(index[key]??0)+1
     if(index[key]>2)continue
     const plots=accessLots(street,w).map(l=>[l.x,l.z,l.u,l.v])
     const paths=circulation(street,w).paths.map(p=>p.steps)
     const context=set.filter(s=>s.y<1.937).map(s=>[s.x,s.z,s.piece.width,s.piece.depth,s.turn,s.piece.id])
     samples.push({label:key,wi,w,row,plots,paths,context})
   }
 }
 if(collect.Darley!==10||collect.Lorca!==10||collect.postal!==8||!collect.ev||!collect.deposit)flag('missing service',name)
 console.log(file,name,{active,seats,services,visits,routes,sweeps,collect,ms:Math.round(performance.now()-start),heap:Math.round(process.memoryUsage().heapUsed/1e6)})
 if(file.endsWith('/live.json'))writeFileSync('serviceMap.json',toJSON({name,gate:c.gate,roads,anchors,samples,collect}))
}
for(const [key,val]of bad)console.log(key,toJSON(val))
console.log('faults',bad.size)
if(bad.size)process.exitCode=1
