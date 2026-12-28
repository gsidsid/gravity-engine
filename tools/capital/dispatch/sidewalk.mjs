// Probe only the released assets, along the lanes on each of the two
// commissioned settlements. The graph uses exact door and portal thresholds.
import { readFileSync, writeFileSync } from 'node:fs'
import { library } from '../terrace/load.mjs'
import { metadata, examine } from '../terrace/check.mjs'
const { inventory, furnish }=await library('../urban/fittings.ts')
const { conditions }=await library('streetside/district.ts')
const { vergeDuty }=await library('streetside/verge.ts')
const { duty }=await library('streetside/register.ts')
const { streetPlan }=await library('projectors/plan.ts')
const { interchanges }=await library('mobility/interchanges.ts')
const { blockPlan }=await library('mobility/doorways.ts')
const { setback, footprints }=await library('../urban/pavement/survey.ts')
const { way,across }=await library('../urban/pavement/surface.ts')
const { cityKit,cityKitManifest }=await library()
const theme=process.env.THEMES
const kit=inventory(theme), flags=new Set()
const label={alpine:'range',badlands:'copper',ice:'frost'}[theme]
function fail(id,...detail){
  if(!flags.has(id)&&flags.size<32)console.log('FAIL',id,...detail)
  flags.add(id)
}
const plans=cityKitManifest.examples.filter(a=>a.name.startsWith(label[0].toUpperCase()+label.slice(1)+' • service lane'))
const ids=new Set(plans.flatMap(q=>q.placements.map(p=>p.id)))
const selected=cityKit.filter(p=>p.themes.includes(theme)&&duty.has(p.id))
console.log('catalogue',cityKit.length,'services',selected.map(p=>p.id),'examples',plans.length)
if(selected.length!==3||ids.size!==3)fail('local allocation')
for(const p of selected){
  if(!ids.has(p.id)||metadata(p).length)fail('metadata',p.id,metadata(p))
  for(const fine of [false,true]){
    const r=examine(p,theme,fine)
    console.log(p.id,fine,r.triangles,r.materials,r.notes.slice(0,2))
    if(r.issues.length)fail('fit '+p.id,r.issues)
  }
}
const ss=[0,1,0,-1],cc=[1,0,-1,0]
const sign=k=>k<0?-1:1
const fmt=q=>q.map(v=>+v.toFixed(5))
const who=s=>duty.get(s.piece.id)??vergeDuty.get(s.piece.id)
for(const file of process.argv.slice(2)){
  const source=JSON.parse(readFileSync(file,'utf-8'))
  const city=streetPlan(source.capital??source)
  interchanges(city)
  const byType={},districts={},candidates=new Map(),models=new Map()
  let vandal=0
  let n=0,placed=0,doors=0,entrances=0,repairs=0,queues=0,minimum=1e6,region=0,centres=0
  for(const [i,w] of city.wards.entries()){
    if(w[10]<4||w[10]>=12||!w[9])continue
    const {key,wear,outskirts,managed,freight,satellite}=conditions(theme,city,w)
    const seats=furnish(w,city,kit), extras=seats.filter(who)
    const zone=outskirts?'outer':'inner'
    const record=districts[zone]??={low:0,middle:0,high:0,services:0,verges:0}
    record[wear>.54?'high':wear>.24?'middle':'low']++
    n++
    for(const s of seats)if(s.y<.1)models.set(s.piece.id,(models.get(s.piece.id)||0)+1)
    if(!extras.length)continue
    const again=furnish(w,city,kit).filter(who)
    const keyOf=list=>list.map(({x,z,turn,piece})=>[piece.model??piece.id,x,z,turn].join('/')).join('|')
    if(keyOf(extras)!==keyOf(again))fail('unstable '+i)
    const [X,Z,u,v,Y,,co,si]=w
    const lots=footprints(city,w),{street,cross}=setback(lots)
    const plan=blockPlan(city,i,seats,1.36)
    for(const [addr,t] of plan.doors){
      doors++
      if(t.room<0||t.room!==plan.ground)fail('door '+i,[addr,t.room,plan.ground])
    }
    if(plan.entry){
      entrances++
      if(plan.entry.room<0)fail('station '+i)
    }
    const installed=new Set()
    for(const s of extras){
      placed++
      const {x,z,turn,piece:p}=s,kind=who(s),service=duty.has(p.id)
      if(installed.has(p.id))fail('repeated on same block '+i,p.id)
      installed.add(p.id)
      if(service)record.services++
      else {
        record.verges++
        const tagged=kind==='notice'&&p.id.endsWith('-3')
        if(tagged)vandal++
        if((tagged||kind==='cartons')&&(theme==='ice'||wear<=.391||!outskirts||managed))fail('upkeep '+i,p.id,wear)
        if(kind!=='basin'&&(!wear||theme==='ice'))fail('core '+i,p.id)
        if(kind==='heave'&&(managed||wear<.247))fail('paving '+i,p.id)
        if(p.floor||p.far)fail('proxy '+i,p.id)
      }
      byType[kind]=(byType[kind]??0)+1
      const bank=turn%2?Math.abs(x):Math.abs(z)
      const axis=Math.abs(turn%2?z:x),along=turn%2?v:u
      const [side,back,front]=p.clear
      const wClear=axis-p.width*.5-side,q=bank+p.depth*.5+front,walk=(turn%2?cross:street)-q
      minimum=Math.min(minimum,walk)
      const before=bank-p.depth*.5-back-(turn%2?across:way)
      const facing=turn%2?ss[turn]*sign(x):cc[turn]*sign(z)
      if(facing!==1||walk<1.829||wClear<(turn%2?9.27:12.63)||before<.17||
         axis+p.width*.5+side>along-(turn%2?10:27)+.001)fail('reservation '+i,[kind,walk,wClear,facing,before])
      const a=p.width/2+side,b=(p.depth+front+back)/2
      const ox=x+ss[turn]*(front-back)/2, oz=z+cc[turn]*(front-back)/2
      const sw=turn%2?b:a,sd=turn%2?a:b
      const obs=seats.filter(seat=>seat!==s&&seat.y<Math.max(2,p.height)).map(q=>{
        const u=q.piece.width/2,v=q.piece.depth/2
        return {x:q.x,z:q.z,u:q.turn%2?v:u,v:q.turn%2?u:v,id:q.piece.id}
      }).concat(lots)
      for(const e of obs)if(Math.abs(e.x-ox)<e.u+sw-.00001&&Math.abs(e.z-oz)<e.v+sd-.00001)
        fail('overrun '+i,p.id,e.id||'lease')
      const at=(dx,dz)=>[x+dx*cc[turn]+dz*ss[turn],z-dx*ss[turn]+dz*cc[turn]]
      if(service){
        queues++
        const every=[-.46,0,.46].map(l=>plan.area.room(at(l,p.depth/2+.883)))
        if(!every.some(k=>k>=0&&k===plan.ground))fail('access '+i,p.id,every,plan.ground)
      }
      if(!file.endsWith('live.json'))continue
      const eye=(m,h,d)=>{
        const [a,b]=at(m,d)
        return fmt([X+a*co+b*si,Y+h,Z-a*si+b*co])
      }
      function pose(stem,rise,back,offset,height,lens){
        const gap=p.depth/2+back
        const from=eye(offset,rise,gap),to=eye(0,height,.21*p.depth)
        let free=6
        for(let j=0;j<22;j++){
          const f=j/22,[a,b]=at(offset*(1-f),gap*(1-f)+p.depth*.31*f)
          for(const e of obs)free=Math.min(free,Math.max(Math.abs(e.x-a)-e.u,Math.abs(e.z-b)-e.v))
        }
        if(free<.081)return
        const rank=Math.min(free,1.7)+Math.min(1.2,walk*.27)+((key>>>1)%719)*.00041+(outskirts?.175:0)
        const name=label+'-'+stem
        if((candidates.get(name)?.rank??-10)>rank)return
        candidates.set(name,{name,from,at:to,fov:lens,wait:36,metric:true,rank,ward:i,kind,p:p.id,key,wear})
      }
      const subject=service?'curb-'+kind:'verge-'+kind
      for(const sg of [-1,1]){
        if(service){
          pose(subject,1.65,2.95,sg*2.51,1.26,.939)
          pose(subject+'-walk',1.65,2.36,sg*7.21,1.369,.873)
          pose(subject+'-eye',1.58,1.343,sg*.963,1.312,1.077)
        }else if(kind==='notice'){
          pose(subject,1.64,3.61,sg*.41,1.38,.934)
          if(p.id.endsWith('-3'))pose(subject+'-tag',1.64,2.416,sg*.718,1.38,1.072)
          if(p.id.endsWith('-1'))pose(subject+'-lit',1.64,2.89,sg*1.14,1.36,1.051)
        }else{
          pose(subject+'-close',.626,1.071,sg*.584,kind==='basin'?.04:.164,.999)
          pose(subject,1.65,1.541,sg*1.624,.319,.903)
          pose(subject+'-walk',1.65,1.963,sg*5.138,1.094,1.007)
        }
      }
    }
  }
  console.log(file,{n,placed,doors,entrances,queues,minimum,vandal,byType,districts,diversity:models.size})
  for(const k of ['power','waste','post','basin'])if(!byType[k])fail(file+' never serves '+k)
  if(file.endsWith('live.json')){
    console.log('cameras',Array.from(candidates.values(),p=>[p.name,p.ward]))
    writeFileSync('stoops.json',JSON.stringify([...candidates.values()],null,1))
    writeFileSync('density.json',JSON.stringify({districts,n,vandal,byType,models:[...models].sort((a,b)=>b[1]-a[1])}))
  }
}
console.log('failures',flags.size)
if(flags.size)process.exitCode=1
