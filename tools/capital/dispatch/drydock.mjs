// Hosted-only clearance of the close gallery itinerary. Feed the seats
// and exact ASL drydock plan used by field.mjs. No engine is constructed.
// node tools/capital/dispatch/drydock.mjs seatplan/live.json tools/capital/dispatch/drydock-$mission.json
import {readFileSync} from 'node:fs'
import {Works,library} from '../terrace/load.mjs'
const {showroomPlan}=await library('showrooms/survey.ts')
const {showroom}=await library('showrooms/index.ts')
const {soundings}=await library('showrooms/soundings.ts')
const {drawing}=await library('showrooms/stock.ts')
const {dais}=await library('showrooms/paving.ts')
const {explorer}=await library('products/explorers.ts')
const {sub,dot,cross,add,mul,unit}=await library('../vessel/geometry.ts')
const {station}=await library('fabric/local.ts')
const [file,lenses]=process.argv.slice(2)
const data=JSON.parse(readFileSync(file,'utf8')),city=data.capital??data.site.capital
const theme=['alpine','badlands','ice'][city.gate[6]]
const mission={ice:'snowport',alpine:'spaceport',badlands:'dustport'}[theme]
const plan=JSON.parse(readFileSync(lenses??new URL('drydock-'+mission+'.json',import.meta.url),'utf8'))
const {sites}=showroomPlan(city)
const annotations={
  pump:'Pelagos · thermal jacket and water pump',
  detector:'Long Arc · interchangeable detector and measuring slit',
  manifold:'Solstice · corrugated shield cooling manifold',
  sampler:'Pelagos · demountable sampler, lower shoe and strut',
  nozzle:'Long Arc · closed transport bell and insulated thrust collar',
}
const clamp=x=>Math.max(0,Math.min(1,x))
const sqr=x=>dot(x,x)
function clearance(shell,eye,dir){
  const {pos,idx}=shell
  const vertex=i=>[pos[i*3],pos[i*3+1],pos[i*3+2]]
  let nearest=Infinity,first=Infinity,floor=Infinity
  // Project onto the *closed* segment u+t(v-u). The wrong sign here
  // extrapolates past u and counts a phantom shoe behind the engine.
  const distance=(u,v)=>{
    const l=sub(v,u)
    return sqr(add(u,mul(l,clamp(-dot(u,l)/sqr(l)))))
  }
  for(let k=0;k<idx.length;k+=3){
    const a=sub(vertex(idx[k]),eye),b=sub(vertex(idx[k+1]),eye),c=sub(vertex(idx[k+2]),eye)
    const ab=sub(b,a),bc=sub(c,b),ca=sub(a,c)
    const n=cross(ab,bc),m=dot(a,n)
    if(!(sqr(n)>1.e-21))continue
    const within=q=>dot(cross(ab,sub(q,a)),n)>=0&&dot(cross(bc,sub(q,b)),n)>=0&&dot(cross(ca,sub(q,c)),n)>=0
    const t=m/dot(dir,n)
    if(t>0&&t<first&&within(mul(dir,t)))first=t
    const below=-m/n[1]
    if(below>0&&below<floor&&within([0,-below,0]))floor=below
    const h=m*m/sqr(n)
    if(h>=nearest)continue
    const q=mul(n,m/sqr(n))
    nearest=within(q)?h:Math.min(nearest,distance(a,b),distance(b,c),distance(c,a))
  }
  return {gap:Math.sqrt(nearest),first,floor}
}
let jobs=0,flags=0
const fmt=v=>v.map(x=>+x.toFixed(3))
for(const {lot,hall:h}of sites){
  const id=h.id===3?'pelagos':h.id===5?'longarc':'solstice'
  const [x,z,,,y,,c,s]=lot
  const local=([u,a,v])=>[(u-x)*c-(v-z)*s,a-y,(u-x)*s+(v-z)*c]
  const floor=h.floor+dais
  const w=new Works(),g=new Works()
  showroom(w,theme,h,2)
  station(g,0,floor,0,h.turn,()=>{
    explorer(g,theme,h.id,2)
    if(h.id===3)soundings(drawing(g,theme,h,2))
  })
  for(const {name,from,at} of plan.filter(q=>q.name.includes('-'+id+'-'))){
    const type=name.split('-').at(-1)
    const deck=['sampler','manifold','detector'].includes(type)
    const eye=local(from),dir=unit(sub(local(at),eye))
    const hall=clearance(w.g,eye,dir),ship=clearance(g.g,eye,dir)
    const ok=ship.gap>=2&&ship.gap<=4&&hall.gap>.47&&Math.abs(ship.first-hall.first)<.007&&
      ship.first<8&&(!deck||Math.abs(hall.floor-1.65)<.01)
    console.log(name,annotations[type],deck?'1.65 m on dais':'inspection lens',
      'ASL',fmt(from),'hall / ship / hall sight / ship sight / below m',fmt([hall.gap,ship.gap,hall.first,ship.first,hall.floor]),ok?'OK':'FLAG')
    jobs++
    if(!ok)flags++
  }
}
console.log({jobs,flags,theme})
if(jobs!==plan.length||flags)process.exitCode=1
