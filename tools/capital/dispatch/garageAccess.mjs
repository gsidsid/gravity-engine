// Hosted real cities. Walk every garage lease, verify that the kerb cut,
// street furniture, active crossing, registration and lot match, then
// inspect a physical paved example of every opening arrangement.
import {readFileSync} from 'node:fs'
import {Works,library} from '../terrace/load.mjs'
const {address,building}=await library('../urban/chart.ts')
const {sills,paving}=await library('../urban/terraces.ts')
const {addressModel}=await library('../urban/models.ts')
const {inventory,furnish}=await library('../urban/fittings.ts')
const {lane}=await library('../urban/carriageways/plan.ts')
const {accessLots,circulation}=await library('access/routes.ts')
const {way}=await library('../urban/pavement/surface.ts')
const {plazaPlan}=await library('projectors/survey.ts')
const {streetPlan}=await library('projectors/plan.ts')
const {streetEntrance}=await library('mobility/interchanges.ts')
const {property}=await library('garages/parcel.ts')
const {garagePlot,isGarage,rampX,garageAxis}=await library('garages/plan.ts')
const {garage}=await library('garages/index.ts')
const {forecourt}=await library('garages/parking.ts')
const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
const rounded=p=>p.map(x=>+x.toFixed(4))
const check=(x,y,t=.0001)=>Math.abs(x-y)<t
const issues=new Set()
let cities=0,plans=0,pavingDraws=0,seats=0,samples=0,draws=0
function apron(g,cx,side,half,edge,fail){
 const {pos,idx}=g.g
 const faces=[]
 for(let j=0;j<idx.length;j+=3){
   const t=idx.slice(j,j+3).map(i=>[pos[3*i]-cx,pos[3*i+1],pos[3*i+2]*side])
   if(t.every(p=>p[0]< -half)||t.every(p=>p[0]>half)||t.every(p=>p[2]<way-.33)||t.every(p=>p[2]>edge))continue
   const [[x,y,z],[a,b,c],[u,v,w]]=t,det=(a-x)*(w-z)-(u-x)*(c-z)
   if(Math.abs(det)>1e-11)faces.push({x,y,z,a,b,c,u,v,w,det})
 }
 pavingDraws++
 for(let i=-17;i<=17;i++)for(let j=0;j<=28;j++){
   const X=(half-.015)*i/17,Z=way-.21+j*(edge-way+.207)/28
   let top=-Infinity
   for(const {x,y,z,a,b,c,u,v,w,det} of faces){
     const q=((X-x)*(w-z)-(Z-z)*(u-x))/det,r=((Z-z)*(a-x)-(X-x)*(c-z))/det
     if(q>=-1e-7&&r>=-1e-7&&q+r<=1.0000001)top=Math.max(top,y+(b-y)*q+(v-y)*r)
   }
   samples++
   if(!(Math.abs(top)<.025))fail('kerb '+rounded([X,Z,top]))
 }
}
for(const file of process.argv.slice(2).filter(f=>f.endsWith('.json'))){
 const raw=JSON.parse(readFileSync(file,'utf8'))
 const c=raw.capital??raw.site?.capital??raw
 const theme=['alpine','badlands','ice'][c.gate[6]]
 if(!themes.includes(theme))continue
 const city=streetPlan(c),excluded=plazaPlan(c),masks=sills(c)
 const kit=inventory(theme),seen=new Set(),covered=new Set(),families=[0,0,0],edges={},wards=[],brakes=forecourt()
 const stakes=new Float32Array(16*(c.houses.length+(c.frontage?.length??0)))
 cities++
 const study=new Map()
 for(let j=0;j<c.wards.length;j++){
   const w=c.wards[j],plan=garagePlot(c,w)
   if(!plan)continue
   plans++
   const [X,Z,U,V,Y,,C,S,first,count,zone,salt]=w
   const {x,edge,side,half,ev,i,family:f,variant}=plan
   const a=address(c,i),[rx,rz,u,v,h,F,k,turn]=a
   const [x0,z0,,,base,,cx,sz]=building(w,a)
   const fail=k=>issues.add(file+'/'+j+'/'+i+'/'+f+' '+k)
   const ward=([x,,z])=>[rx-side*x,rz-side*z]
   const world=([u,y,v])=>[x0+u*cx+v*sz,y+base,z0+v*cx-u*sz]
   const spot=world(ev.bay),[bx,bz]=ward(ev.bay)
   if(base!==Y||!check(spot[0],X+C*bx+S*bz,.005)||!check(spot[2],Z+C*bz-S*bx,.005))
     fail('transform '+rounded(spot))
   if(excluded.at.has(w)||seen.has(i)||zone<4||zone>7||i<first||i>=first+count||f!==F||k!==0||
      !isGarage(f,variant)||(turn%2)||!check(x,rx-side*garageAxis)||garagePlot(city,w)!==plan)
     fail('plot')
   const prop=property(f)
   if(prop.u!==u||prop.v!==v||prop.h!==h)fail('lease scale')
   families[f-99]++
   seen.add(i);edges[edge]=(edges[edge]??0)+1
   const lots=accessLots(city,w),{openings,paths}=circulation(city,w)
   const door=openings.find(d=>d.side===side&&d.x===x&&d.half===half&&d.edge===edge)
   const route=paths.find(p=>p.source==='garage'&&p.address===i&&p.kind==='drive')
   if(!door||!route||route.steps[0][0]!==x||route.steps[0][1]!==side*edge||
      route.steps[1][0]!==x||route.steps[1][1]!==side*way)fail('no driveway')
   const overlap=(a,b,p,q)=>Math.abs(x-a)<p+half-.001&&
     Math.abs(side*(edge+way)*.5-b)<q+(edge-way)*.5-.001
   for(const {x,z,u,v} of lots)if(overlap(x,z,u,v))fail('adjacent building')
   const head=streetEntrance(w,city)
   if(head&&!head.hall&&overlap(head.x,head.z,head.turn%2?2:4.7,head.turn%2?4.7:2))fail('lift')
   const furniture=furnish(w,city,kit)
   for(const {x,z,y,turn,piece:p} of furniture)if(y<3.9&&
      overlap(x,z,(turn%2?p.depth:p.width)*.5,(turn%2?p.width:p.depth)*.5))
     fail('furniture '+p.id+' '+rounded([x,z]))
   const start=ward(ev.turnIn[0]),entry=ward(ev.approach[0])
   const finish=ward(ev.turnOut.at(-1)),exit=ward(ev.turnOut[ev.exitIndex])
   if(!check(finish[1],side*lane)||!check(exit[1],side*way)||Math.abs(exit[0]-x)>half||
     (finish[0]-start[0])*side<=0)fail('outgoing lane '+rounded([...finish,...exit]))
   if(!check(start[1],side*lane)||!check(entry[1],side*way)||Math.abs(entry[0]-x)>half||
     !check(ev.turnIn.at(-1)[0],ev.bay[0]))fail('lane '+rounded([...start,...entry]))
   const b=i*16
   stakes[b]=stakes[b+10]=cx;stakes[b+2]=-sz;stakes[b+8]=sz
   stakes[b+5]=stakes[b+15]=1;stakes[b+12]=x0;stakes[b+13]=Y;stakes[b+14]=z0
   brakes.begin()
   brakes.offer(stakes,i,f,variant)
   const parked=brakes.visible({x:spot[0],y:spot[1],z:spot[2]})
   if(parked.length!==prop.cells.length||!parked.every((p,i)=>!i||p.range>=parked[i-1].range))
     fail('placement')
   for(const p of prop.cells){
     const [X,Y,Z]=world([p.x,p.y,p.z])
     if(!parked.some(q=>p.id===q.id&&Math.hypot(X-q.x,Y-q.y,Z-q.z)<.006&&
       check(p.c*cx,q.c)&&check(p.c*sz,q.s)))fail('standing '+p.id)
     seats++
   }
   const key=[f,side,edge,Math.sign(x)].join('/')
   if(!covered.has(key)){
     covered.add(key)
     const g=new Works()
     paving(g,theme,U,V,masks[j],false,zone-4,lots,salt)
     apron(g,x,side,half,edge,fail)
   }
   if(!study.has(f)){
     const size=[]
     for(let d=0;d<3;d++){
       const real=new Works(),base=new Works()
       addressModel(real,theme,f,variant,d)
       garage(base,theme,f,d)
       if(real.g.idx.length!==base.g.idx.length||!real.g.idx.length||!real.g.pos.every(Number.isFinite))
         fail('address model '+d+' '+real.g.idx.length+' vs '+base.g.idx.length)
       size.push(real.g.idx.length/3)
       draws++
     }
     study.set(f,size)
   }
   const distance=Math.hypot(X-c.gate[0],Z-c.gate[1])
   wards.push({distance,j,i,f,ev,v,edge,u,world,lamps:furniture.length})
 }
 console.log(theme,file,'locations',families,'setbacks',edges,'samples',covered.size,'triangles',Object.fromEntries(study))
 if(!wards.length||families.some(v=>!v))issues.add(file+' missing garage type')
 if(!file.includes('alternate')&&wards.length){
   const views=[],prefix=({alpine:'range',ice:'frost',badlands:'copper'})[theme]
   const candidates=wards.sort((a,b)=>a.distance-b.distance).filter(t=>t.f===99&&t.edge>=13)
   const {j,i,f,ev,v,world,edge}=candidates[0]??wards[0]
   const camera=(name,from,at,fov)=>views.push({name:prefix+'-garage-'+name,metric:true,
     from:rounded(world(from)),at:rounded(world(at)),fov,wait:165})
   camera('front',[-23.61,6.887,v+edge+3.24],[-4.11,6.28,v-.446],.976)
   camera('cheek',[-16.37,1.57,v+7.91],[-21.347,3.816,v-.439],.872)
   camera('lane',[-7.899,1.381,v+edge-2.35],[rampX,3.911,v-.21],.805)
   camera('kerb',[-9.54,1.658,v+edge-3.967],[rampX+2.73,2.371,v-.57],.93)
   camera('bay',[-8.724,1.663,v+1.18],[-6.234,1.493,v-5.26],.817)
   camera('tariff',ev.interaction.map((x,k)=>k===1?x+1.434:x),
     [ev.charger[0]+.034,1.383,ev.charger[2]+.25],.877)
   camera('turntable',[-8.61,1.884,v-9.7],[-5.66,1.137,v-4.411],.91)
   camera('tickets',[3.013,1.611,v+1.203],[6.431,1.436,v-3.027],.71)
   camera('payment',[5.43,1.526,v-1.457],[5.594,1.397,v-3.11],.89)
   camera('street',[.83,1.695,v+edge-3.711],[9.932,2.648,v-1.009],.769)
   camera('ramp',[rampX+1.47,1.687,v-.85],[rampX+1.48,3.884,.41],.817)
   camera('deck',[1.781,5.81,v-12.591],[12.328,5.33,v-4.716],.775)
   camera('lift',[19.88,1.688,v+.238],[17.119,1.424,v-5.329],.826)
   console.log('site',j,i,f,'bay',rounded(world(ev.bay)),'plug',rounded(world(ev.connector)),'stance',rounded(world(ev.interaction)))
   console.log('cameras',JSON.stringify(views))
 }
}
console.log({cities,plans,seats,pavingDraws,samples,draws,issues:issues.size})
for(const issue of [...issues].slice(0,96))console.log('FAIL',issue)
if((!cities||issues.size)&&process.env.STRICT!=='0')process.exitCode=1
