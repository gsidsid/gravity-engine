// Hosted crew check. Draw the actual 9 prototypes, read back live roof
// cells and night apertures, then sum LOD costs in selected streets. Model
// counts are conservative for the draw cone and exclude occlusion culling.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {Works,library} from '../terrace/load.mjs'
const {address,building,dimensions}=await library('../urban/chart.ts')
const {addressModel}=await library('../urban/models.ts')
const {roofline}=await library('../urban/horizon.ts')
const {size,album}=await library('../urban/daylight/roofs.ts')
const {roofStudy}=await library('../urban/daylight/relief.ts')
const {windows,turnWindows}=await library('nightfall/windows.ts')
const {plazaPlan}=await library('projectors/survey.ts')
const {retired}=await library('projectors/plan.ts')
const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
// Triangles from the complete pre-refit residentialFit proof, kerbhouse1650.
const before={
 alpine:[[88,454,2809],[88,478,3121],[88,490,3289],[92,572,3373],[92,572,3565],[92,572,3757],[166,656,3785],[200,800,4135],[230,910,4463]],
 ice:[[88,454,2823],[88,478,3147],[88,490,3303],[92,572,3363],[92,572,3579],[92,572,3747],[166,632,3763],[196,752,4089],[226,862,4417]],
 badlands:[[88,454,3193],[88,478,3529],[88,490,3673],[92,584,3601],[92,584,3817],[92,584,3985],[158,560,3689],[188,680,4015],[218,790,4343]]
}
const fmt=xs=>xs.map(n=>+n.toFixed(4))
for(const file of process.argv.slice(2).filter(f=>f.endsWith('.json'))){
 const raw=JSON.parse(readFileSync(file,'utf8')),city=raw.capital??raw.site?.capital??raw
 const theme=['alpine','badlands','ice'][city.gate[6]]
 if(!themes.includes(theme))continue
 const art=album(),read=windows(art,size,roofStudy),slots=new Set(),costs=[]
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
     const w=new Works()
     addressModel(w,theme,f,k,d)
     tri.push(w.g.idx.length/3)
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
     const home={x,z,u,v,y,h,c,s,type,ward:j,i}
     homes.push(home)
     const key=Math.floor(x/448)+'/'+Math.floor(z/448)
     const row=seeds.get(key)??{home,n:0}
     row.n++;seeds.set(key,row)
     if(i>=city.houses.length&&!streetByFamily.has(type))streetByFamily.set(type,home)
   }
 }
 let worst=0,maxRatio=0,sight=0
 const sites=[...seeds.values()].sort((a,b)=>b.n-a.n).slice(0,5).map(q=>q.home)
 for(const h of streetByFamily.values())sites.push(h)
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
       n[lod]++;cost[lod]+=costs[m.type][lod];base[lod]+=before[theme][m.type][lod]
     }
     const current=cost.reduce((a,b)=>a+b),original=base.reduce((a,b)=>a+b)
     if(!high||current>high.current)high={current,original,n,cost,base,dx,dz}
     maxRatio=Math.max(maxRatio,current/Math.max(1,original))
     worst=Math.max(worst,current-original)
     sight++
   }
   console.log('Ward',q.ward,'lease',q.i,'model',q.type,'counts',high.n,'was',high.base,'now',high.cost,'added',high.current-high.original)
   if(views.length<3)views.push({name:'rowhouses-'+views.length,from:eye,at:[eye[0]+high.dx*17,y+5.61,eye[2]+high.dz*17],metric:true,fov:1.012,wait:204})
 }
 console.log(theme,'residential draws only',{homes:homes.length,selected:sites.length,sight,worst,maxRatio})
 writeFileSync('residential-run-'+theme+'-'+file.split('/').at(-1),JSON.stringify(views,null,2))
}
