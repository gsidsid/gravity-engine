// Hosted Node 24. Read the exact assignment in the current street book.
// The gate, tower and two matching old vantages use metric chart space.
import {readFileSync,writeFileSync} from 'node:fs'
import {library} from '../terrace/load.mjs'
const city=JSON.parse(readFileSync(process.argv[2])).capital
const {address,building}=await library('../urban/chart.ts')
const {drawing,commissionsForStreet}=await library('../urban/commons/commission.ts')
const {retired}=await library('projectors/plan.ts')
const {plazaPlan}=await library('projectors/survey.ts')
const {entrance}=await library('courtyards/approach.ts')
const plots=plazaPlan(city),select=commissionsForStreet()
const c=city.gate[6],tag=['range','copper','frost'][c],home=[84320,98391,72417][c]
const list=[],all=[],names={}
const rounded=p=>p.map(x=>+x.toFixed(5))
for(const [id,w] of city.wards.entries())for(let i=w[8];i<w[8]+w[9];i++){
  const f=city.houses[i]?.[5]??(city.frontage[i-city.houses.length]>>>21)
  if(f<82||f>89||retired(plots.at.get(w),i))continue
  const a=address(city,i)
  const edition=select(w,a),plan=drawing(f-82,edition),e=entrance(plan,f-82)
  const [x,z,u,v,y,h,c,s]=building(w,a)
  all.push({id,i,f,edition,plan,e,x,z,u,v,y,h,c,s})
  names[plan.name]=(names[plan.name]??0)+1
}
const p=all.find(q=>q.i===home&&q.f===87)
if(!p)throw Error('Missing district '+home)
function pose(q,name,eye,at,fov,wait=100){
  const local=([x,y,z])=>rounded([q.x+q.c*x+q.s*z,q.y+y,q.z-q.s*x+q.c*z])
  const key=tag+'-court-'+name
  list.push({name:key,from:local(eye),at:local(at),fov,metric:true,wait})
  console.log(key,q.i,q.f,q.edition,q.plan.name)
}
const rise=[236.8,231.8,231.8][c]
pose(p,'aerial',[-127.224,rise,195.624],[0,84,0],.991,128)
pose(p,'roof',[-46.08,136.6378,51.87],[0,92,0],.998)
function pedestrian(q,name) {
  const {x,z,cos,sin,end,from,form}=q.e
  const lane=(u,y,v)=>[x+u*cos+v*sin,y,z-u*sin+v*cos]
  const k=form==='pier'?-2:0
  pose(q,name+'-gate',lane(.287,1.96,end+6.718),lane(k,2.644,end-3.941),.849,156)
  pose(q,name+'-inside',lane(-1.28,2.12,from+2.27),lane(1.21,2.744,-1.936),1.018)
}
pedestrian(p,'entry')
const preferred=[3,1,2][c]
const groups=all.filter(q=>q.f===88&&q.edition===preferred)
groups.sort((a,b)=>Math.hypot(p.x-a.x,p.z-a.z)-Math.hypot(p.x-b.x,p.z-b.z))
const second=groups[0]
if(second){
  pose(second,'high',[-62,181,89],[-8,88,-12],1.042,154)
  pedestrian(second,'rise')
}
console.log('Lease schedule',names)
writeFileSync(process.argv[3]??'quarterView.json',JSON.stringify(list))
