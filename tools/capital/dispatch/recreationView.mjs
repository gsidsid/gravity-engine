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

function nearest(f,e){
  const a=all.filter(q=>q.f===f&&q.edition===e)
  return a.sort((a,b)=>Math.hypot(p.x-a.x,p.z-a.z)-Math.hypot(p.x-b.x,p.z-b.z))[0]
}
const archive=nearest(89,3),drive=nearest(87,0),business=nearest(88,2)
pose(archive,'play',[-13.96,2.272,55.81],[-17,1.72,38],1.023,167)
pose(archive,'stands',[-13.681,2.462,43.878],[-16.52,3.365,47.11],1.033,137)
pose(archive,'paint',[-7.57,18.281,49.81],[-16.2,.46,34],1.112,147)
pose(drive,'hall',[-1.72,2.17,61.41],[10.05,2.783,41.89],.987,188)
pose(drive,'school',[18.58,1.87,46.41],[6.016,1.647,40.532],.878,164)
pose(business,'loading',[18.91,2.683,51.88],[26.92,2.59,29.83],.792,177)
writeFileSync(process.argv[3]??'recreationView.json',JSON.stringify(list))
