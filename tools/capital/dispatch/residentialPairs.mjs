// Hosted crew check. Draw the actual 18 prototypes, read back live roof
// cells and night apertures, then sum LOD costs in selected streets. Model
// counts are conservative for the draw cone and exclude occlusion culling.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {Works,library} from '../terrace/load.mjs'
const {address,building,dimensions}=await library('../urban/chart.ts')
const {addressModel}=await library('../urban/models.ts')
const {roofline}=await library('../urban/horizon.ts')
const {size,album}=await library('../urban/daylight/roofs.ts')
const {drawStreet,secondHouse}=await library('../view/streetModels.ts')
const {prepareWorks}=await library('../port/prepared.ts')
const {finish}=await library('../view/slices.ts')
const {roofStudy,mapRoofs}=await library('../urban/daylight/relief.ts')
const {windows,turnWindows}=await library('nightfall/windows.ts')
const {plazaPlan}=await library('projectors/survey.ts')
const {retired}=await library('projectors/plan.ts')
const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
// Prove that the old collector photograph cannot be projected on the new
// installation. Compare a plain chart to the actual worker's prepared stock.
function stockPair(theme,f,k,study,d,alternate){
 const a=new Works(),b=new Works(),tag=[theme,f,k,d,alternate].join('/')
 drawStreet(a,{theme,family:f,variant:k,level:d,roof:study,alternate})
 addressModel(b,theme,f,k,d,alternate)
 mapRoofs(b,study,d)
 const pos=a.g.pos.slice(),norm=a.g.norm.slice(),flats=a.g.flats.slice()
 const p=finish(prepareWorks(a,false,true)),q=finish(prepareWorks(b,false,true))
 assert.deepEqual(p.data.position,q.data.position,tag+' stock moved')
 assert.deepEqual(p.data.uv,q.data.uv,tag+' UV')
 assert.deepEqual(p.data.uv2,q.data.uv2,tag+' UV2')
 assert.deepEqual(p.data.color,q.data.color,tag+' color')
 assert.deepEqual(p.data.indices,q.data.indices,tag+' topology')
 let shifted=0,kept=0
 const active=alternate&&d===0
 for(const [start,n] of flats){
   let changed=0
   for(let i=start;i<start+n;i++){
     const j=4*i
     if(p.panel[j+1]===q.panel[j+1]){
       if(q.panel[j+1]<-2&&q.panel[j+1]>-2.25)kept++
       continue
     }
     assert.ok(active&&norm[3*i+1]>.84,tag+' changed outside D0 roof')
     assert.ok(q.panel[j+1]<-2&&q.panel[j+1]>-2.25,tag+' not charted')
     assert.ok(Math.abs(p.panel[j+1]-q.panel[j+1]+1)<.000001,tag+' tier')
     assert.ok(pos[3*i+1]>study.height-(f===2?2.75:f===0?6.1:6.4),tag+' changed occupied deck')
     changed++
     q.panel[j+1]=p.panel[j+1]
   }
   assert.ok(!changed||changed===n,tag+' partial plate')
   shifted+=changed
 }
 assert.deepEqual(p.panel,q.panel,tag+' unrelated material changed')
 if(active)assert.ok(kept>=4&&shifted>=4,tag+' active '+shifted+' preserved '+kept)
 const bytes=[...Object.values(p.data),...Object.values(p.data.light??{}),p.panel]
   .filter(ArrayBuffer.isView).reduce((m,v)=>m+v.byteLength,0)
 return {tris:p.data.indices.length/3,shifted,kept,bytes}
}
const fmt=xs=>xs.map(n=>+n.toFixed(4))
for(const file of process.argv.slice(2).filter(f=>f.endsWith('.json'))){
 const raw=JSON.parse(readFileSync(file,'utf8')),city=raw.capital??raw.site?.capital??raw
 const theme=['alpine','badlands','ice'][city.gate[6]]
 if(!themes.includes(theme))continue
 const art=album(),read=windows(art,size,roofStudy),slots=new Set(),costs=[],before=[],counts=Array.from({length:9},()=>[0,0])
 let coarseBytes=0,allBytes=0,repeated=0,pairedRepeated=0
 for(const f of [0,1,2])for(const k of [0,1,2]){
   const [u,v,h]=dimensions(f,k),study=roofStudy(f,k,u,v,h)
   const profile=roofline(theme,f,k,u,v,h,art)
   assert.ok(profile.length&&profile.length<=3)
   assert.ok(profile.every(p=>p.top>0&&p.top<=h+.0002))
   const a=read(f*4+k,u,v,h)
   assert.ok(!slots.has(study.slot));slots.add(study.slot)
   assert.ok(a.shop.concat(a.rooms).every(v=>v>0&&v<.91))
   assert.ok(a.rooms[2]>.04)
   for(const [c,s] of [[0,1],[1,0],[-1,0],[.8,-.6]])assert.notEqual(turnWindows(a,c,s),0)
   const tri=[]
   for(const d of [0,1,2]){
     const primary=stockPair(theme,f,k,study,d,false)
     const second=stockPair(theme,f,k,study,d,true)
     if(!d){
       console.log('checked d0 bed',f,k,second.shifted,'vertices, kept',second.kept)
       assert.ok(second.tris>primary.tris&&second.tris<=primary.tris+16)
       coarseBytes+=second.bytes
     }
     allBytes+=second.bytes
     const t=f*3+k
     ;(before[t]??=[]).push(primary.tris)
     tri.push(second.tris)
   }
   costs.push(tri)
   console.log(f+'/'+k,'roof',study.slot,'terraces',profile.length,'night pane fractions',fmt(a.rooms),'shop',fmt(a.shop),'cost',tri)
 }
 const plazas=plazaPlan(city),homes=[],seeds=new Map(),streetByFamily=new Map()
 for(let j=0;j<city.wards.length;j++){
   const w=city.wards[j],p=plazas.at.get(w)
   for(let i=w[8];i<w[8]+w[9];i++){
     if(retired(p,i))continue
     const a=address(city,i)
     if(a[5]>2)continue
     const [x,z,u,v,y,h,c,s,f,k]=building(w,a),type=f*3+k
     const alternate=Number(secondHouse(w,i))
     assert.equal(!!alternate,secondHouse([...w],i))
     const home={x,z,u,v,y,h,c,s,type,ward:j,i,alternate}
     counts[type][alternate]++
     const prev=homes.at(-1)
     if(prev&&prev.ward===j&&prev.i===i-1&&prev.type===type) {
       repeated++
       if(prev.alternate===alternate)pairedRepeated++
     }
     homes.push(home)
     const key=Math.floor(x/448)+'/'+Math.floor(z/448)
     const row=seeds.get(key)??{home,n:0}
     row.n++;seeds.set(key,row)
     if(i>=city.houses.length&&!streetByFamily.has(type))streetByFamily.set(type,home)
   }
 }
 const paired=counts.reduce((a,b)=>a+b[1],0)
 console.log('actual occupancy',counts,{coarseBytes,allBytes,repeated,pairedRepeated,paired})
 assert.ok(paired>.43*homes.length&&paired<.57*homes.length)
 if(repeated>50)assert.ok(pairedRepeated<repeated*.47,'similar neighbours')
 let worst=0,maxRatio=0,sight=0
 const sites=[...seeds.values()].sort((a,b)=>b.n-a.n).slice(0,5).map(q=>q.home)
 for(const h of streetByFamily.values())sites.push(h)
 const same=homes.find(m=>m.ward===13155)
 if(same)sites.push(same)
 const views=[]
 for(const q of sites){
   const {x,z,v,c,s,y}=q
   const eye=[x+s*(v+9.7),y+1.648,z+c*(v+9.7)]
   let high
   for(const [a,b] of [[.861,-.509],[-.861,-.509],[0,-1]]){
     const dx=c*a+s*b,dz=c*b-s*a
     const n=[0,0,0],cost=[0,0,0],base=[0,0,0]
     for(const m of homes){
       const u=m.x-eye[0],w=m.z-eye[2],along=dx*u+dz*w,r=Math.hypot(m.u,m.v)
       if(along< -r||Math.abs(u*dz-w*dx)>along*1.043+1.48*r)continue
       if(u*u+w*w+(eye[1]-m.y)**2>1640**2)continue
       const ex=Math.max(0,Math.abs(m.c*u-m.s*w)-m.u),ez=Math.max(0,Math.abs(m.s*u+m.c*w)-m.v)
       const d=Math.hypot(ex,ez,Math.max(0,m.y-eye[1],eye[1]-m.h-m.y))
       const lod=d<96?2:d<396+2.4*m.h?1:0
       n[lod]++;cost[lod]+=(m.alternate?costs:before)[m.type][lod];base[lod]+=before[m.type][lod]
     }
     const current=cost.reduce((a,b)=>a+b),original=base.reduce((a,b)=>a+b)
     if(!high||current>high.current)high={current,original,n,cost,base,dx,dz}
     maxRatio=Math.max(maxRatio,current/Math.max(1,original))
     worst=Math.max(worst,current-original)
     sight++
   }
   console.log('Ward',q.ward,'lease',q.i,'model',q.type,'counts',high.n,'was',high.base,'now',high.cost,'added',high.current-high.original)
   if(views.length<3)views.push({name:'attached-'+views.length,from:eye,at:[eye[0]+high.dx*17,y+5.61,eye[2]+high.dz*17],metric:true,fov:1.012,wait:204})
 }
 console.log(theme,'residential draws only',{homes:homes.length,selected:sites.length,sight,worst,maxRatio})
 writeFileSync('pair-run-'+theme+'-'+file.split('/').at(-1),JSON.stringify(views,null,2))
}
