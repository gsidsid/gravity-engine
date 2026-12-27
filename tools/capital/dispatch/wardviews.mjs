import { readFileSync, writeFileSync } from 'node:fs'
import { library } from '../terrace/load.mjs'
const {commuter}=await library('mobility/journey.ts')
const {address}=await library('../urban/chart.ts')
const {building}=await library('../urban/chart.ts')
const {executivePad}=await library('transfers/executiveSurvey.ts')
const {lines,pointOn}=await library('mobility/lines.ts')
const {mouth}=await library('mobility/doorways.ts')
const {localPoint}=await library('mobility/lines.ts')
const {city,rail,block}=commuter(JSON.parse(readFileSync(process.argv[2])).capital)
const [gx,gz,gy,,gc,gs,climate]=city.gate
const title=['range','copper','frost'][climate]
const local=([x,y,z])=>[(x-gx)*gc-(z-gz)*gs,y-gy,(x-gx)*gs+(z-gz)*gc].map(x=>+x.toFixed(5))
const point=(w,[u,y,v])=>{
 const [x,z]=localPoint(w,u,v)
 return [x,w[4]+y,z]
}
const commute=[],zone=[],field=[],notice={}
function shot(deck,name,from,at,fov=.83){
 const p=local(from),q=local(at)
 if(![...p,...q].every(Number.isFinite))throw Error(name)
 deck.push([title+'-'+name,p,q,fov])
}
const d=w=>Math.hypot(w[0]-gx,w[1]-gz)
const order=[...rail.walks.entrances].filter(([w,s])=>!s.hall&&w[10]>=4&&w[10]<=7&&w[9]>=12&&d(w)>1800)
 .sort(([a],[b])=>Math.abs(d(a)-4200)-Math.abs(d(b)-4200))
for(const [w,site]of order){
 if(site.turn%2||Math.abs(site.x)>32)continue
 const hand=Math.sign(site.z),b=block(site.ward)
 const home=[...b.doors.keys()].find(j=>{
  const [x,z,,,h,f,,t]=address(city,j)
  return h&&((f>=16&&f<24)||(f>=124&&f<136))&&Math.abs(z)<49&&t%2===0
 })
 if(home===undefined)continue
 const [x,z,,depth,,,v,turn]=address(city,home)
 const [a,h]=b.doors.get(home).point
 const front=turn?-1:1
 const p=q=>point(w,q)
 notice.ward=[site.ward,home,w,site,[x,z,depth,v,turn]]
 shot(commute,'headhouse',p([site.x-6.37,2.15,-hand*.24]),p([site.x,2.18,site.z]),.821)
 shot(commute,'junction',p([10.36,4.16,hand*1.96]),p([-32,1.38,hand*6.57]),.922)
 shot(commute,'home',p([a-4,2.86,h+front*10.51]),p([a+.57,2.13,h]),.81)
 shot(commute,'block',p([51,149,10]),p([-29,3,hand*21]),1.08)
 break
}
const banks=[]
for(const [i,links]of rail.walks.links.entries())for(const link of links){
 if(link.walk<0||i>link.to)continue
 const r=city.walks[link.walk],w=city.wards[i]
 if(r[7]!==0||Math.abs(r[6]-9.8)>.01||d(w)>7200)continue
 const a=mouth(city,i,link),b=mouth(city,link.to,link)
 const run=Math.hypot(a[0]-b[0],a[2]-b[2])
 if(run>34)banks.push({i,link,a,b,run,rank:Math.abs(run-110)+.02*Math.abs(d(w)-4010)})
}
banks.sort((a,b)=>a.rank-b.rank)
if(banks.length){
 const {a,b,run}=banks[0]
 const p=([u,v,w])=>[a[0]+((b[0]-a[0])*u+(a[2]-b[2])*w)/run,
   a[1]+(b[1]-a[1])*u/run+v,a[2]+((b[2]-a[2])*u+(b[0]-a[0])*w)/run]
 shot(commute,'promenade',p([3.55,1.67,0]),p([28,1.23,.07]),.975)
 shot(commute,'span',p([run*.47,28,24]),p([run*.65,1,0]),.984)
 notice.bridge=banks[0]
}
const sites=[]
for(const w of city.wards){
 if(d(w)>11000)continue
 for(let j=w[8];j<w[8]+w[9];j++){
  const lot=address(city,j),seat=executivePad(lot[5])
  if(!seat||!lot[4])continue
  const [x,z,,,y,,c,s]=building(w,lot)
  const [a,b,t]=seat.centre
  sites.push({j,w:[x+c*a+s*t,z-s*a+c*t,0,0,y+b,0,c,s],f:lot[5],rank:Math.abs(d(w)-5234)-(lot[5]===63?5900:0)})
 }
}
sites.sort((a,b)=>a.rank-b.rank)
if(sites.length){
 const {w,f,j}=sites[0],p=q=>point(w,q)
 shot(commute,'roof-landing',p([-26,15,18]),p([1,1.13,0]),.72)
 shot(commute,'roof-access',p([-5,2.02,-7]),p([13.95,2,2]),.78)
 notice.tower=[j,f,w]
}
const roles=title==='range'?[1,2,4]:[7,5,6]
for(const [index,role]of roles.entries()){
 const line=lines(city).find(r=>r.purpose===role)
 if(!line)continue
 const w=city.wards[line.from],u=point(w,[-59,0,-40])
 const tag=['','academy','medical','growing','junction','outpost','cooperative','foundry'][role]
 const p=q=>point([u[0],u[2],0,0,u[1],0,w[6],w[7]],q)
 const eye=role===1?[-24,5.4,-47]:role===2?[39.4,3.36,-40.3]:role===6?[-41.2,2.23,-40.5]:[-32,6.2,-46]
 const target=role===1?[-34.1,1.55,-32]:role===2?[35.1,1.18,-30.8]:role===6?[-35.6,1.42,-33.2]:[-29.3,2,-31.8]
 shot(zone,tag+'-hall',p([17,17,70]),p([0,7,9]),.914)
 shot(zone,tag+'-work',p(eye),p(target),.86)
 shot(zone,tag+'-valley',p([-610,876,666]),p([115,15,57]),1.12)
 const s=([x,y,z])=>{const v=pointOn(line,x,z);v[1]+=y;return v}
 shot(field,tag+'-elevator',s([108,46,-106]),s([3,-32,-2]),.991)
 shot(field,tag+'-yard',p([37,33,-87]),p([0,3,-30]),.86)
 if(!index)shot(field,tag+'-greenbelt',s([line.length*.64,460,530]),s([line.length*.31,0,0]),.95)
}
console.log(title,JSON.stringify(notice))
for(const [tag,list] of Object.entries({commute,zone,field})){
 if(list.length)writeFileSync(title+tag+'.json',JSON.stringify(list))
 console.log(tag,list.map(a=>a[0]).join(' '))
}
