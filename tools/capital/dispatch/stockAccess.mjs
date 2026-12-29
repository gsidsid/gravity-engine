// Hosted real cities. Walk every garage lease, verify that the kerb cut,
// street furniture, active crossing, registration and lot match, then
// inspect a physical paved example of every opening arrangement.
import {readFileSync} from 'node:fs'
import {Works,library,root} from '../terrace/load.mjs'
const {address,building}=await library('../urban/chart.ts')
const {sills,paving}=await library('../urban/terraces.ts')
const {addressModel}=await library('../urban/models.ts')
const {inventory,furnish}=await library('../urban/fittings.ts')
const {lane}=await library('../urban/carriageways/plan.ts')
const {accessLots,circulation,driveReady}=await library('access/routes.ts')
const {way}=await library('../urban/pavement/surface.ts')
const {plazaPlan}=await library('projectors/survey.ts')
const {streetPlan,retired}=await library('projectors/plan.ts')
const {commissionsForStreet}=await library('../urban/commons/commission.ts')
const {goodsSeats}=await library('courtyards/goodsPlan.ts')
const {streetEntrance}=await library('mobility/interchanges.ts')
const {property}=await library('garages/parcel.ts')
const {garagePlot,isGarage,salesPlan,garageAxis}=await library('garages/plan.ts')
const {salesFloor,salesLayout}=await library('garages/salesPlan.ts')
const {garage}=await library('garages/index.ts')
const {forecourt}=await library('garages/parking.ts')
const source=readFileSync(new URL('urban/carriageways.ts',root),'utf8')
const caps=source.match(/const reserved\s*=\s*\[([\d, ]+)\]/)?.[1].split(',').map(Number)
if(!caps||!source.includes('car.range<31**2')||!source.includes('car.range<87**2')||
  !source.includes('car.range>=195**2'))throw Error('update sales camera caps with carriageways')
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
 const sales=salesPlan(c),dealers=[0,0,0],registrations=new Set()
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
   const dealership=salesFloor(f,variant),p=salesLayout(f,variant)
   if(dealership!==sales.has(i))fail('wrong edition')
   if(dealership){
     dealers[f-99]++
     const q=sales.get(i),door=paths.find(r=>r.address===i&&r.kind==='door'&&r.source==='door')
     if(q!==plan||q.owner!==p.owner||q.ward!==j||!door||door.half<p.gate.half-.001||
       !check(door.steps[0][0],rx-side*p.gate.x)||!check(door.steps[0][1],side*edge))fail('sales gate')
     for(const [j,[x,y,z]] of p.customer.entries()){
       const w=world([x,y,z])
       if(!q.walk[j+1].every((a,k)=>check(a,w[k])))fail('entry step '+j)
     }
     for(const [j,a] of p.cars.entries()){
       const w=world([a.x,a.y,a.z])
       if(!q.displays[j].every((v,k)=>check(v,w[k]))||a.y<=.039||a.u+a.x>=u||
          a.v+a.z>v-2.23||a.head+a.y>2.96||a.x-a.u<11.6)fail('plinth '+j)
     }
   }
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
   if(dealership)for(const {x,z,turn,y,piece:q} of furniture){
     const hw=.5*(turn%2?q.depth:q.width),hd=.5*(turn%2?q.width:q.depth)
     if(y<2.7&&Math.abs(x-rx+side*p.gate.x)<hw+p.gate.half&&z*side+hd>7.63&&z*side-hd<edge)
       fail('sales door furniture '+q.id+' '+rounded([x,z]))
   }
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
   const positions=dealership?p.positions:prop.cells
   if(positions.length>8||parked.length!==positions.length||!parked.every((p,i)=>!i||p.range>=parked[i-1].range))
     fail('placement')
   for(const [slot,p] of positions.entries()){
     const [X,Y,Z]=world([p.x,p.y,p.z])
     const number=(i*8+slot)*16+p.id
     if(registrations.has(number)||!parked.some(q=>q.number===number&&p.id===q.id&&Math.hypot(X-q.x,Y-q.y,Z-q.z)<.006&&
       check(p.c*cx-p.s*sz,q.c)&&check(p.c*sz+p.s*cx,q.s)))fail('standing '+p.id)
     registrations.add(number)
     seats++
   }
   const key=[f,side,edge,Math.sign(x)].join('/')
   if(!covered.has(key)){
     covered.add(key)
     const g=new Works()
     paving(g,theme,U,V,masks[j],false,zone-4,lots,salt)
     apron(g,x,side,half,edge,fail)
   }
   if(!dealership&&!study.has(f)){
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
   if(dealership)wards.push({distance,j,i,f,variant,ev,v,edge,u,world,lamps:furniture.length})
 }
 console.log(theme,file,'locations',families,'setbacks',edges,'samples',covered.size,'triangles',Object.fromEntries(study))
 console.log('retained workshops',families.map((v,j)=>v-dealers[j]),'showrooms',dealers,'registrations',registrations.size)
 if(sales.size!==wards.length||dealers.some((v,i)=>!v||v>5||v>=families[i]))issues.add(file+' missing garage or showroom type')
 if(!file.includes('alternate')&&wards.length){
   const views=[],prefix=({alpine:'range',ice:'frost',badlands:'copper'})[theme]
   for(const {j,i,f,v,world,edge,variant} of wards.filter(t=>t.variant===3).sort((a,b)=>a.distance-b.distance).filter((v,j,arr)=>j===arr.findIndex(a=>a.f===v.f))){
   const {owner,cars,reader}=salesLayout(f,variant),a=cars[0],b=cars.find(t=>t.id>12)
   // Recreate settled, fully resident parking in every neighbouring ward.
   // This is conservative. A house culled from a camera cannot occupy a
   // closer slot, but even an upper-deck car behind a wall can use one.
   const parked=forecourt(city),pick=commissionsForStreet()
   parked.begin()
   const origin=world([0,0,v])
   for(const w of city.wards){
     if(Math.hypot(origin[0]-w[0],origin[2]-w[1])>w[2]+w[3]+282)continue
     const garage=garagePlot(city,w),plaza=excluded.at.get(w)
     for(let h=w[8];h<w[8]+w[9];h++){
       if(plaza&&retired(plaza,h))continue
       const addr=address(city,h),family=addr[5],commons=family>=82&&family<=89
       if(h!==garage?.i&&!commons)continue
       const k=commons?pick(w,addr):garage.variant
       if(commons&&!driveReady(city,w,h)&&goodsSeats(theme,family,k,false).length)continue
       const [x,z,,,y,,c,s]=building(w,addr),at=h*16
       stakes[at]=stakes[at+10]=c;stakes[at+2]=-s;stakes[at+8]=s
       stakes[at+5]=stakes[at+15]=1;stakes[at+12]=x;stakes[at+13]=y;stakes[at+14]=z
       parked.offer(stakes,h,family,k)
     }
   }
   const ranks={}
   function camera(name,from,at,fov,hero=false){
     const [x,y,z]=world(from)
     const target=(name==='range'||name==='second'||name==='exhibit'||name==='panel')?b:a
     const slot=salesLayout(f,variant).positions.indexOf(target)
     const key=(i*8+slot)*16+target.id
     const live=parked.visible({x,y,z}),floor=live.filter(q=>q.showroom&&q.range<23**2&&y>=q.y-1.2&&y<q.y+4.4).slice(0,3)
     const extra=Math.max(floor.length-caps[2],0)
     const left=[caps[0],caps[1]-extra,caps[2]+extra]
     let answer=-1
     for(const q of [...floor,...live.filter(q=>!floor.includes(q))]){
       if(q.range>=195**2)break
       const level=q.range<31**2&&left[2]?2:q.range<87**2&&left[1]?1:left[0]?0:-1
       if(level>=0)left[level]--
       if(q.number===key){answer=level;break}
     }
     ranks[name]=answer
     if(answer<0||hero&&answer!==2)issues.add(file+'/'+owner+'/'+name+' settled display at '+answer)
     views.push({name:prefix+'-'+owner.toLowerCase()+'-'+name,metric:true,
       from:rounded(world(from)),at:rounded(world(at)),fov,wait:165})
   }
   camera('front',[4.186,1.716,v+edge+.837],[a.x+1.104,2.79,v-.382],.906)
   camera('street',[a.x+.923,1.613,v+2.899],[a.x-.51,1.438,a.z],.839)
   camera('entry',[9.557,1.675,v+1.694],[9.121,1.574,v-7.044],.987)
   camera('aisle',[9.713,1.485,v-5.714],[a.x+2.054,1.234,a.z-.82],.847)
   camera('display',[a.x-3.97,1.363,v-1.459],[a.x,1.134,a.z],.817)
   camera('range',[b.x-3.455,1.427,v-1.413],[b.x,1.273,b.z],.908)
   camera('desk',[10.387,1.673,v-9.102],reader,.856)
   camera('hero',[a.x-2.734,1.205,v-1.802],[a.x+.09,1.083,a.z],.962,true)
   camera('second',[b.x+1.853,1.251,v-1.748],[b.x-.237,1.193,b.z],1.026,true)
   camera('exhibit',[b.x-1.131,1.62,v+1.943],[b.x+.123,1.196,b.z],.824,true)
   camera('panel',[b.x-3.701,1.329,v-1.147],[b.x-.363,1.204,b.z-.129],.95,true)
   console.log('detail',owner,JSON.stringify(ranks))
   console.log('site',owner,j,i,f,'reader',rounded(world(reader)),'display',rounded(world([a.x,a.y,a.z])))
   }
   if(views.length!==33)issues.add('missing launch vehicles')
   console.log('cameras',JSON.stringify(views))
 }
}
console.log({cities,plans,seats,pavingDraws,samples,draws,issues:issues.size})
for(const issue of [...issues].slice(0,96))console.log('FAIL',issue)
if((!cities||issues.size)&&process.env.STRICT!=='0')process.exitCode=1
