// Hosted Node 24 only. Use real seated vestibules, both P1 walking
// decks and the production collisions. No scene, render or browser.
import {readFileSync} from 'node:fs'
import {library,Works} from '../terrace/load.mjs'
import {capture} from '../terrace/check.mjs'
import {skins} from '../terrace/skins.mjs'
import {islands} from '../infrastructure/contact.mjs'
const {trailMark,portBadge,platformWay}=await library('transfers/trailMarks.ts')
const {trailLayout}=await library('transfers/trailSurvey.ts')
const {pedestrianTrail}=await library('transfers/trail.ts')
const {inventory,furnish}=await library('../urban/fittings.ts')
const {commandYard}=await library('fabric/command.ts')
const {entrance}=await library('transfers/index.ts')
const {streetPlan}=await library('projectors/plan.ts')
const {railway}=await library('mobility/metro.ts')
const {blockPlan,relative}=await library('mobility/doorways.ts')
const {bridgeApproach}=await library('transfers/trailSpan.ts')
const {fitSpan}=await library('../urban/viaducts/gussets.ts')
const {acrossCourt,crossLink}=await library('mobility/footsteps.ts')
const {portRail}=await library('mobility/portway.ts')
const {shuttle}=await library('mobility/platform.ts')
const {platforms}=await library('harbours/services/platform.ts')
const {stops}=await library('harbours/services/express.ts')
const {island}=await library('interline/portalRail.ts')
const {stationFrame}=await library('harbours/expressway.ts')
const {interline}=await library('interline/index.ts')
const {cross,sub,dot}=await library('../vessel/geometry.ts')
const {prepareWorks}=await library('../port/prepared.ts')
const at=(v,i)=>v.slice(3*i,3*i+3)
const key=p=>p.map(x=>+x.toFixed(6)).join(',')
const where=p=>p.method+'('+key(p.low.map((v,i)=>(v+p.high[i])*.5))+')'
const climates=['alpine','badlands','ice']
const tested=new Set()
let total=0,bad=0
function flag(id,...data){
 if(bad++<28)console.log('FAIL',id,...data)
}
function mesh(id,draw,withUpload=false){
 const w=new Works(),done=capture(w),g=w.g
 draw(w)
 const parts=done()
 const planes=skins(g,parts)
 if(planes.length)flag(id,'plane',planes.slice(0,4))
 const lost=islands(g,parts)
 if(lost.length)flag(id,'loose',lost.slice(0,4).map(group=>group.slice(0,3).map(where)))
 if(![g.pos,g.norm,g.finish,g.uv].every(v=>v.every(Number.isFinite)))flag(id,'buffer')
 if(!g.idx.length)flag(id,'empty')
 if(withUpload){
  for(let j=0;j<g.idx.length;j+=3){
   const ids=g.idx.slice(j,j+3),[a,b,c]=ids.map(i=>at(g.pos,i))
   const n=cross(sub(b,a),sub(c,a))
   if(Math.hypot(...n)<1e-10||ids.some(i=>dot(at(g.norm,i),n)>=0))flag(id,'wind',a,b,c)
  }
  const bake=prepareWorks(w,false,false)
  let step=bake.next()
  while(!step.done)step=bake.next()
  if(!step.value.data.indices.length||step.value.optical||!step.value.data.position.every(Number.isFinite))
   flag(id,'upload')
 }
 total++
 return parts
}
function checkMesh(theme){
 if(tested.has(theme))return
 tested.add(theme)
 for(const kind of ['gate','turn','along']){
  const parts=mesh(theme+'/'+kind,g=>g.heatedFloor(()=>trailMark(g,kind)),true)
  for(const p of parts){
   if(p.low[1]<-.015||p.high[1]>.009||p.low[0]<-.222||p.high[0]>.222||
      p.low[2]<-.298||p.high[2]>.298)flag(theme,kind,'profile',where(p))
  }
 }
 for(const detail of [0,1,2]){
  for(const pattern of [0,1,2])for(const through of [true,false]){
   const id=theme+'/lift/'+[pattern,detail,+through].join('/')
   mesh(id,g=>{
    entrance(g,theme,detail,pattern)
    const first=g.g.pos.length
    portBadge(g,theme,through)
    for(let j=first;j<g.g.pos.length;j+=3){
     const [x,y,z]=g.g.pos.slice(j,j+3)
     if(Math.abs(x)>1.139||z>1.65||y<2.6||y>3.01)flag(id,'badge clearance',x,y,z)
    }
   },pattern===1&&detail===1)
  }
  // Install on the actual south deck, omitting only the unrelated
  // world translation so negative gate heights cannot hide loose parts.
  const sides=[]
  platforms((name,_v,draw)=>{if(name==='P1 south boarding')sides.push(draw)},
    {...stops[theme],x:0,y:0,z:0})
  if(sides.length!==1)throw Error('missing P1 south')
  mesh(theme+'/port/'+detail,g=>sides[0](commandYard(g,theme,detail)))
  // The canopy, directions and service lights are suspended from the
  // real two 64 m gallery tiles. Draw the same ceiling as airportExpress.
  mesh(theme+'/interchange/'+detail,g=>{
   const d=commandYard(g,theme,detail)
   for(const x of [32,96])interline(stationFrame(d.g,x,0,0),theme,detail,4)
   island(d)
  })
 }
}
function follows(path,x,z,dx,dz){
 for(let i=1;i<path.length;i++){
  const a=path[i-1],b=path[i],p=x-a[0],q=z-a[1]
  const along=p*dx+q*dz,side=Math.abs(p*dz-q*dx)
  if(side>.00008||along<-.00008)continue
  const m=b[0]-a[0],n=b[1]-a[1]
  if(Math.abs(m*dz-n*dx)<.00008&&m*dx+n*dz>=along-.00008)return true
 }
 return false
}
function p1(city,theme){
 const r=portRail(city),walks=shuttle(city,false).filter(q=>q.mode==='walk')
 if(walks.length!==2)throw Error('missing express walks')
 for(const [i,leg] of walks.entries()){
  if(leg.geometry!=='structure')flag(theme,'virtual P1')
  const path=leg.path.map(([x,y,z])=>{
   if(Math.abs(y-r.y-1.35)>.000001)flag(theme,'sill mismatch',y)
   return [(x-r.x)*r.dx+(z-r.z)*r.dz-(i===0?r.length-128:0),
     (z-r.z)*r.dx-(x-r.x)*r.dz]
  })
  for(const [kind,x,z,dx,dz] of platformWay(i===0)){
   if(!follows(path,x,z,dx,dz))flag(theme,'P1 alignment',i,kind,x,z,path)
   if(i===0?z+.3>3.25:z-.3<12.17)flag(theme,'tactile band',i,x,z)
  }
 }
}

// Invert the surveyed triangles independently. Four corners must fall
// on the walk, even if opposite sills have different orientations.
function verifySpan(city,to,stud){
 const {dx,dz,x,y,z,from,walk}=stud
 const row=city.walks[walk],outward=new Float32Array(4)
 const [a,,b,h,,j,width,mode]=row
 for(const index of [from,to]){
  const w=city.wards[index],p=relative(w,[a,y,b]),q=relative(w,[h,y,j])
  const extra=([u,v])=>Math.abs(Math.max(Math.abs(u)-w[2],Math.abs(v)-w[3]))
  const end=extra(p)>extra(q)
  const [u,v]=end?q:p
  const r=Math.abs(u)/w[2]>.99?Math.sign(u):0,t=Math.abs(v)/w[3]>.99?Math.sign(v):0
  outward.set([r*w[6]+t*w[7],-r*w[7]+t*w[6]],end?2:0)
 }
 const first=new Float32Array(16),last=fitSpan(row,0,outward,first)
 for(const sx of [-.221,.221])for(const sz of [-.297,.297]){
  const px=x+sx*dz+sz*dx,pz=z-sx*dx+sz*dz
  const supported=[first,last].some((f,i)=>{
   if(!f)return false
   const det=f[0]*f[10]-f[8]*f[2]
   const u=((px-f[12])*f[10]-(pz-f[14])*f[8])/det
   const v=((pz-f[14])*f[0]-(px-f[12])*f[2])/det
   if(last&&(i?-1:1)*(u*50+v*width)>.004)return false
   if(Math.abs(f[13]+f[9]*v-y)>.0002||Math.abs(v)>=50)return false
   return mode===0?u>=7.415&&u<=8.607:mode===1&&Math.abs(u)<width-1.22
  })
  if(!supported)flag('unsupported bridge tile',stud,px,pz)
 }
}
let trial=0
for(const mode of [0,1,2])for(const angle of [0,.26,-.54])for(const to of [0,1]){
 const w=(x,z,c,s)=>[x,z,75,44,0,0,c,s,0,1,6,0]
 const c=Math.cos(angle),s=Math.sin(angle)
 const city={wards:[w(-75,0,1,0),w(125+75*c,-75*s,c,s)],walks:[[0,0,0,125,0,0,mode?4.55:9.8,mode]]}
 const q=[]
 bridgeApproach(city,to,{walk:0,to:1-to},q)
 if((mode===2)!==(q.length===0))flag('mode check',mode,to,angle,q)
 for(const p of q){
  if((to?1:-1)*p.dx<.5)flag('wrong direction',p)
  verifySpan(city,to,p)
  trial++
 }
}
console.log('fitted level bridge trials',trial)
for(const path of process.argv.slice(2)){
 const input=JSON.parse(readFileSync(path,'utf8'))
 const city=streetPlan(input.capital??input),role=city.gate[6],theme=climates[role]
 checkMesh(theme)
 const rail=railway(city),kit=inventory(theme),hero=[406,2316,2107][role]
 p1(city,theme)
 const sample=new Set()
 const add=i=>{if(i>=0&&rail.board[i]>=0)sample.add(i)}
 add(hero)
 for(const q of rail.stops)if(q.services.some(e=>e.line==='P1'))add(q.ward)
 for(const r of city.trunks??[]){add(r[0]);add(r[1]);if(sample.size>=13)break}
 for(const [k,q] of rail.stops.entries()){
  if(k%Math.max(1,Math.floor(rail.stops.length/11))===0)add(q.ward)
 }
 if(process.env.FULL==='1')for(const q of rail.stops)add(q.ward)
 const output=[]
 const show=pedestrianTrail({part:key=>key,stand:(...a)=>output.push(a),visible:()=>true},city,theme)
 const info={path,theme,examined:sample.size,active:0,express:0,change:0,walks:0,entrances:0,gate:0,turn:0,along:0,visible:0,peak:0,bridges:0,footway:0,gallery:0}
 for(const i of sample){
  const w=city.wards[i],seats=furnish(w,city,kit),trace=[]
  const plan=trailLayout(city,rail,i,seats,trace)
  if(!plan)continue
  const {studs,boarding,through}=plan,b=blockPlan(city,i,seats)
  const stop=rail.board[i],edge=rail.stops[stop].services.find(s=>s.to===rail.change[stop])
  if(!edge||through!==(edge.line==='P1'))flag(theme,i,'advertised transfer',through,edge)
  if(!boarding.hall)info[through?'express':'change']++
  info.active++
  info.peak=Math.max(info.peak,studs.length)
  for(const {origin,points} of trace){
   info.walks++
   const [type,key]=origin.split('/'),start=type==='walk'?b.sills.get(+key):b.doors.get(+key)
   if(type==='home')info.entrances++
   const leg=acrossCourt(b,start,b.entry)
   if(!leg||leg.geometry!=='apron'||leg.path.length!==points.length||
     leg.path.some((p,j)=>relative(w,p).some((x,k)=>Math.abs(x-points[j][k])>.00001)))
     flag(theme,i,'walk',origin)
  }
  for(const [k,p] of studs.entries()){
   const {x,z,dx,dz,kind}=p
   info[kind]++
   if(b.area.room([x,z])!==b.entry.room||Math.abs(dx)+Math.abs(dz)!==1)flag(theme,i,'barrier',p)
   if(kind!=='gate'&&!trace.some(r=>follows(r.points,x,z,dx,dz)))flag(theme,i,'off-path',p)
   if(kind==='gate'&&Math.hypot(x-b.entry.point[0],z-b.entry.point[1])>.00005)flag(theme,i,'gate',p)
   if(w[10]>=4&&w[10]<=7&&Math.abs(z)-.297<6.199)flag(theme,i,'road',p)
   for(const q of studs.slice(0,k))if(Math.hypot(x-q.x,z-q.z)<.75)flag(theme,i,'duplicate',p,q)
   // Compare the whole 442 x 594 mm tile to the occupied footprints.
   for(const seat of seats){
    if(seat.y>1.96||seat.y+seat.piece.height<.12)continue
    const u=seat.turn%2?seat.piece.depth:seat.piece.width,v=seat.turn%2?seat.piece.width:seat.piece.depth
    if(Math.abs(x-seat.x)<u*.5+.299&&Math.abs(z-seat.z)<v*.5+.299)flag(theme,i,'fitting',p,seat.piece.id)
   }
  }
  const legs=new Map()
  for(const p of plan.spans){
   const {walk,from,x,z,dx,dz}=p
   if(!legs.has(walk)){
    const v=city.wards[from],other=blockPlan(city,from,furnish(v,city,kit))
    const link=rail.walks.links[from].find(r=>r.walk===walk&&r.to===i)
    const leg=link&&crossLink(city,other,b,link)?.find(q=>q.mode==='bridge')
    if(!leg)flag(theme,i,'missing bridge approach',walk)
    legs.set(walk,leg?.path.map(([x,,z])=>[x,z])??[])
    info.bridges++
   }
   if(!follows(legs.get(walk),x,z,dx,dz)||rail.walks.toward[from]!==i)flag(theme,i,'bridge mismatch',p)
   info[city.walks[walk][7]===0?'footway':'gallery']++
   verifySpan(city,i,p)
  }
  const [ex,ey,ez]=boarding.at,eye={x:ex,y:ey+1.65,z:ez}
  output.length=0
  show(i,eye,seats)
  let tags=0,draws=0
  for(const [key,x,y,z,c,s] of output){
   const [a,h]=relative(w,[x,y,z])
   if(Math.abs(y-w[4])>1e-6)flag(theme,i,'delivery height')
   if(key.startsWith('metro route ')){
    if(Math.hypot(a-boarding.x,h-boarding.z)>.0001||key.endsWith('express')!==through)flag(theme,i,'route plate')
    tags++
   }else{
    const span=plan.spans.some(p=>Math.abs(x-p.x)+Math.abs(z-p.z)+Math.abs(c-p.dz)+Math.abs(s-p.dx)<.00001)
    if(!span&&!studs.some(p=>key.endsWith(p.kind)&&Math.abs(p.x-a)+Math.abs(p.z-h)<.0001&&
      Math.abs(p.dx*w[6]+p.dz*w[7]-s)<.00001&&Math.abs(p.dz*w[6]-p.dx*w[7]-c)<.00001))
      flag(theme,i,'scene rotation',key,a,h)
    draws++
   }
  }
  if(tags!==+!boarding.hall)flag(theme,i,'installed tags',tags)
  info.visible+=draws
  if(i===hero)console.log('camera ward',theme,i,through?'P1':'change',studs.length,'markers',draws,'near',trace.map(p=>p.origin).join(' '))
 }
 console.log('walks',JSON.stringify(info))
 if(!info.active||!info.gate||!info.walks||!info.visible)flag(theme,'no coverage')
}
if(!tested.size)for(const theme of climates)checkMesh(theme)
console.log('transfer trails',total,'drawings',bad,'flags')
if(bad&&process.env.STRICT!=='0')process.exitCode=1
