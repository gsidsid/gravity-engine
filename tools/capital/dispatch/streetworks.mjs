// Hosted Node 24. Test the hardware on its own datum then walk the
// generated easements. Never accept a blocked door for a roadside job.
import {readFileSync} from 'node:fs'
import {Works,library} from '../terrace/load.mjs'
import {capture} from '../terrace/check.mjs'
import {skins} from '../terrace/skins.mjs'
import {islands} from '../infrastructure/contact.mjs'
const {inventory,furnish}=await library('../urban/fittings.ts')
const {sub,dot,cross}=await library('../vessel/geometry.ts')
const {streetPlan}=await library('projectors/plan.ts')
const {interchanges}=await library('mobility/interchanges.ts')
const {blockPlan}=await library('mobility/doorways.ts')
const {setback,footprints}=await library('../urban/pavement/survey.ts')
const {prepareWorks}=await library('../port/prepared.ts')
const {way}=await library('../urban/pavement/surface.ts')
const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
const at=(v,i)=>v.slice(i*3,i*3+3)
const key=p=>p.map(v=>+v.toFixed(6)).join(',')
const name=p=>p.method+' at '+key(p.low.map((v,i)=>(v+p.high[i])*.5))
const flags=new Set()
function fail(label,data=''){
 if(!flags.has(label)&&flags.size<50)console.log('FAIL',label,data)
 flags.add(label)
}
let count=0,installs=0
const kits=new Map()
for(const theme of themes){
 const kit=inventory(theme)
 kits.set(theme,kit)
 if(kit.repairs.length!==3)fail(theme+' missing teams')
 for(const p of kit.repairs)for(const lod of [0,1,2]){
  const label=theme+'/'+p.id+'/'+lod
  const w=new Works(),done=capture(w),g=w.g
  if(!lod)p.far(w)
  else p.build(w,lod===2)
  const parts=done()
  // CityKit instances are transformed in place, after the part was stamped.
  for(const b of parts)for(let j=0;j<3;j++){
   let l=Infinity,r=-Infinity
   for(let i=b.start;i<b.end;i++){
    l=Math.min(l,g.pos[i*3+j])
    r=Math.max(r,g.pos[i*3+j])
   }
   b.low[j]=l
   b.high[j]=r
  }
  const seen=new Set(),over=skins(g,parts)
  if(over.length)fail(label+' planes',over.slice(0,7))
  if(![g.pos,g.norm,g.tint,g.finish,g.uv].every(a=>a.every(Number.isFinite)))fail(label+' streams')
  let envelope=0
  for(let i=0;i<g.idx.length;i+=3){
   const ids=g.idx.slice(i,i+3),v=ids.map(j=>at(g.pos,j)),n=cross(sub(v[1],v[0]),sub(v[2],v[0]))
   if(Math.hypot(...n)<1e-10||ids.some(j=>dot(n,at(g.norm,j))>=0))fail(label+' winding',v)
   for(const [x,y,z] of v){
    if(Math.abs(x)>p.width*.5||Math.abs(z)>p.depth*.5||y<-.00001||y>p.height)fail(label+' bounds',[x,y,z])
    if(y<.124&&.714-z<.145&&.714-z>-.012)fail(label+' kerb clash',[x,y,z])
    envelope=Math.max(z,envelope)
   }
   const sig=v.map(key).sort().join('/')
   if(seen.has(sig))fail(label+' duplicate',sig)
   seen.add(sig)
  }
  const loose=islands(g,parts)
  if(loose.length)fail(label+' loose',loose.slice(0,6).map(v=>v.slice(0,2).map(name)))
  const bake=prepareWorks(w,false,lod!==0)
  let step=bake.next()
  while(!step.done)step=bake.next()
  const n=step.value.data.indices.length/3
  if(step.value.optical||!n||!step.value.data.position.every(Number.isFinite))fail(label+' opaque')
  if(n>=(lod===2?96000:lod?64000:5600))fail(label+' cost',n)
  if(way+.714-envelope-3.95<.8)fail(label+' traffic',envelope)
  console.log(label,n,'tri',over.length,'planes',loose.length,'loose','truck',way+.714-envelope-3.95)
  count++
 }
}

for(const path of process.argv.slice(2)){
 const input=JSON.parse(readFileSync(path,'utf8')),city=streetPlan(input.capital??input)
 // The live renderer surveys the interchange before placing fixtures.
 interchanges(city)
 const [gx,gz,gy,,gc,gs,region]=city.gate,theme=['alpine','badlands','ice'][region]
 const kit=kits.get(theme)
 if(!kit)continue
 const tag=['range','copper','frost'][region]
 let minWalk=Infinity,placements=0,entrances=0,blocks=0
 const seen=new Map(),lobbies=[0,0,0],views=new Map()
 for(const [i,w] of city.wards.entries()){
  if(w[10]<4||w[10]>7||!w[9])continue
  blocks++
  const seats=furnish(w,city,kit)
  for(const seat of seats){
   const p=seat.piece
   if(p.id==='metro street lift'){
    if(!kit.lobbies.includes(p))fail(path+' unknown lobby')
    if(p!==kit.lobbies[i%3])fail(path+' pattern')
    lobbies[i%3]++
    entrances++
   }
   if(!kit.repairs.includes(p))continue
   const {x,z,turn}=seat,[east,south,u,,h,,c,s]=w
   const {street}=setback(footprints(city,w))
   const wayFree=street-Math.abs(z)-p.depth*.5
   minWalk=Math.min(minWalk,wayFree)
   if(wayFree<2.11||Math.abs(x)-p.width*.5<25||Math.abs(x)+p.width*.5>u-35||(z>0?turn!==2:turn!==0))
     fail(path+' reservation',[i,x,z,turn,u,wayFree])
   for(const q of seats){
     if(q===seat||q.y>p.height)continue
     const width=q.turn%2?q.piece.depth:q.piece.width,depth=q.turn%2?q.piece.width:q.piece.depth
     if(Math.abs(x-q.x)<(p.width+width)*.5-.001&&Math.abs(z-q.z)<(p.depth+depth)*.5-.001)
       fail(path+' shared easement',[i,q.piece.id])
   }
   const plan=blockPlan(city,i,seats,1.36)
   for(const [a,d] of plan.doors)if(d.room<0||d.room!==plan.ground)fail(path+' route '+i,[a,d.room,plan.ground])
   if(plan.entry&&plan.entry.room<0)fail(path+' lift '+i,[plan.entry,x,z,seats.find(q=>q.piece.id==='metro street lift')])
   seen.set(p.id,(seen.get(p.id)??0)+1)
   placements++
   if(!path.endsWith('live.json'))continue
   const face=turn===0?1:-1
   const v=(m,y,n)=>{
    const a=x+m*face,b=z+n*face
    const X=east+c*a+s*b-gx,Z=south+c*b-s*a-gz
    return [X*gc-Z*gs,h+y-gy,X*gs+Z*gc].map(k=>+k.toFixed(5))
   }
   const id=p.id.split(' ').pop()
   const range=Math.hypot(east-gx,south-gz)
   if(range<(views.get(id)?.range??Infinity))views.set(id,{range,ward:i,frame:[tag+'-works-'+id,v(8.51,2.33,5.6),v(1.28,.846,-.029),.947],face:[tag+'-crews-'+id,v(-2.31,2.924,3.762),v(-.58,.518,-.66),.817]})
  }
 }
 installs+=placements
 console.log(theme,path,{blocks,placements,entrances,lobbies,minWalk,jobs:[...seen]})
 if(!placements||seen.size!==3||!entrances)fail(path+' empty programme')
 if(views.size){
  console.log('roadworkWards',[...views.values()].map(v=>v.ward))
  console.log('roadworkViews',JSON.stringify([...views.values()].flatMap(q=>[q.frame,q.face])))
 }
}
console.log({count,installs,flagged:flags.size})
if(flags.size&&process.env.STRICT!=='0')process.exitCode=1
