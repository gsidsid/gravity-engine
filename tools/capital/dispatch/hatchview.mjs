// Hosted Node 24. THEMES=ice node tools/capital/dispatch/hatchview.mjs seatplan/live.json
// PLAN=hatchview.json. No edits to typewalk, game or the signed city.
// Share the optical bench up to (but excluding) its other itineraries.
// This also keeps typewalk's own 9 primary METRO tests as a prerequisite.
import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'
import {writeFileSync} from 'node:fs'
const source=new URL('./typewalk.mjs',import.meta.url).href
const stage=registerHooks({load(url,c,next){
  const f=next(url,c)
  if(url!==source)return f
  const src=typeof f.source==='string'?f.source:new TextDecoder().decode(f.source)
  const until=src.indexOf('function streetLens(')
  assert(until>0&&src.slice(0,until).includes('function neighborhood('),'typewalk API changed')
  // The P1 route number is a smaller cut than a full civic heading.
  const bench=src.slice(0,until).replace('t-b>.11&&r-l>.042','t-b>.072&&r-l>.042')
  return {...f,source:bench+'\nexport {library,theme,town,kit,issued,forecourt,street,wards,furnish,neighborhood,clients,estateIndex,addressModel,panel,ahead,hidden,inBox,round,vtx,local,world,unit,cross,add,sub,mul,dot,Y}\n'}
}})
const {library,theme,town,kit,issued,forecourt,street,wards,furnish,neighborhood,clients,
  estateIndex,addressModel,panel,ahead,hidden,inBox,round,vtx,local,world,unit,cross,add,
  sub,mul,dot,Y}=await import(source)
stage.deregister()
const {portBadge}=await library('transfers/trailMarks.ts')
const {trailLayout}=await library('transfers/trailSurvey.ts')
const {railway}=await library('mobility/metro.ts')
const {housing}=await library('../urban/estates/front.ts')
const {buildingWorks}=await library('fabric/surfaces.ts')
const {capture}=await import('../terrace/check.mjs')
const {abs,hypot,max,min,tan,atan}=Math
const rail=railway(street)
const failures=[]
const plans=[]
let rays=0,panels=0,optics=0
const cache=new Map()
const field=(lines,word)=>lines.find(q=>q.word===word&&q.standard===theme&&q.n[2]>.999&&q.b<5)
const check=(cond,...why)=>{if(!cond)failures.push(why)}
function capPoints(g,line){
  const p=new Map()
  for(let j=line.first;j<line.last;j++){
    const v=vtx(g.pos,g.idx[j])
    if(abs(dot(v,line.n)-line.d)<.00001)p.set(v.join(','),v)
  }
  return line.caps.concat([...p.values()])
}
function opticsFor(model,word){
  const line=field(model.lines,word)
  if(!line){failures.push([model.id,'missing',word,model.lines.map(l=>[l.word,l.standard,round(l.n)])]);return}
  const target=panel([line]),points=capPoints(model.g,line)
  check(points.length>20,model.id,'few rays',word)
  const mesh=ahead(model.g,target,12)
  for(const [off,height,range]of [[0,1.25,1.89],[-.85,1.65,2.39],[1.18,1.65,3.19],[0,1.81,5.03],[1.77,1.54,9.18]]){
    const eye=add(add(target.center,mul(target.u,off)),mul(target.n,range))
    eye[1]=height
    const bad=hidden(mesh,eye,points)
    if(bad)failures.push([model.id,'blocked',word,round(eye),round(points.find(q=>hidden(mesh,eye,[q])))])
    rays+=points.length
  }
  panels++
  const dims=round([line.l,line.r,line.b,line.t,line.d])
  const key=word+'@'+model.id.split('/level')[0]
  if(!cache.has(key))cache.set(key,dims)
  check(String(dims)===String(cache.get(key)),key,'handoff',cache.get(key),dims)
}
const metros=new Map()
for(const [k,piece] of kit.lobbies.entries())for(const through of [true,false])for(const lod of [0,1,2]){
  const word=through?'PORT EXPRESS':'PORT TRANSFER'
  const id=theme+'/lift/'+k+'/'+word+'/level'+lod
  const model=issued(id,w=>{
    const done=capture(w)
    if(!lod)piece.far(w)
    else piece.build(w,lod===2)
    const parts=done()
    if(lod) {
      const lamps=w.lamps.filter(q=>q.mode===-1&&abs(q.at[0])<.001)
      check(lamps.length===1,id,'local sources',lamps.length)
      for(const lamp of lamps){
        // The optical centre must be inside the actual thin diffuser,
        // immediately above its exposed lower face, never a metre-wide halo.
        const lens=parts.find(p=>p.high[0]-p.low[0]>2&&p.high[0]-p.low[0]<2.23&&
          p.high[1]-p.low[1]<.046&&lamp.at.every((a,j)=>a>p.low[j]&&a<p.high[j]))
        check(lens&&lamp.size<1&&lamp.at[1]-lens.low[1]<.005,id,'diffuser',lamp.at,lens?.low)
        optics++
      }
    }
    forecourt(w,theme,piece,lod===2)
    portBadge(w,theme,through)
  })
  opticsFor(model,word)
  if(through)opticsFor(model,'P1')
  if(lod===2)metros.set(k+'/'+through,model)
}
const targetLease=p=>p?.use===0&&!['porch','split'].includes(p.plan)
if(theme==='ice'){
  for(const [i,p] of clients.entries())if(targetLease(p))for(const lod of [1,2]){
    const id=theme+'/'+p.name+'/'+p.plan+'/level'+lod
    const model=issued(id,w=>{
      const done=capture(w)
      housing(buildingWorks(w,theme),theme,i,lod)
      const parts=done(),lamps=w.lamps.filter(q=>q.mode===-1&&abs(q.at[0])<.001)
      check(lamps.length===1,id,'vestibule source',lamps.length)
      for(const lamp of lamps){
        const lens=parts.find(p=>p.high[0]-p.low[0]<.06&&p.high[2]-p.low[2]>.6&&
          p.high[1]-p.low[1]<.03&&lamp.at.every((a,j)=>a>p.low[j]&&a<p.high[j]))
        check(lens&&lamp.at[1]-lens.low[1]<.005,id,'vestibule diffuser',lamp.at,lens?.low)
        optics++
      }
    })
    opticsFor(model,p.name.toUpperCase())
  }
}
console.log('Hatch survey',theme,panels,'word faces',rays,'cap rays',optics,'lamp centres',failures.length,'findings')
for(const bad of failures.slice(0,34))console.log('FAIL',JSON.stringify(bad))
if(failures.length)process.exitCode=1

// Bracket the complete headhouse at standing eye level; a narrow look
// at the very same door makes the real, separately instanced fare slip
// readable. Reject a lens if a neighbouring building masks any cap,
// the camera itself lands on another concession, or a column is cropped.
const fine=(q)=>q.map(v=>+v.toFixed(5))
const known=new Set()
function pose(key,row,item,model,word,badge){
  const {lot}=item,{w}=row
  const line=field(model.lines,word)
  if(!line)return false
  const sign=panel([line])
  const {center,n,u}=sign
  const points=capPoints(model.g,line)
  const front=ahead(model.g,sign,13)
  const nearby=neighborhood(row).all.filter(p=>p!==item&&p.lot[4]+p.lot[5]>w[4]+.59&&
    hypot(p.lot[0]-lot[0],p.lot[1]-lot[1])<hypot(lot[2],lot[3])+hypot(p.lot[2],p.lot[3])+32)
  const metro=!!item.piece
  const corners=points.slice()
  const trim=metro?4.36:4.24
  if(!badge)for(const x of [-trim,trim])for(const y of [.13,metro?4.69:4.99])
    corners.push([x,y,center[2]])
  const skew=row.i%2?1:-1
  const distance=badge?2.83:6.78
  const aim=badge?add(center,mul(Y,-.117)):[0,metro?2.28:2.47,center[2]]
  const candidates=badge?[[1,-.28],[1,.25],[1.14,0],[.94,0],[1.31,-.14]]:
    [[1,.239],[1,-.238],[1.11,.078],[.899,-.058],[1.341,-.213],[.782,.019],[1.61,0]]
  for(const [k,m] of candidates){
    const range=distance*k
    const eye=add(add(aim,mul(n,range)),mul(u,range*m*skew))
    eye[1]=1.65
    const from=world(lot,eye),at=world(lot,aim)
    const [x,,z]=local(w,from)
    if(abs(x)>w[2]-.74||abs(z)>w[3]-.74)continue
    if(nearby.some(p=>inBox(p.lot,from,from,.39)))continue
    const forward=unit(sub(aim,eye)),right=unit(cross(Y,forward)),up=cross(forward,right)
    let spread=0
    for(const p of corners){
      const v=sub(p,eye),depth=dot(v,forward)
      if(depth<=.23){spread=Infinity;break}
      spread=max(spread,abs(dot(v,up))/(.882*depth),abs(dot(v,right))*9/(16*.902*depth))
    }
    const look=hypot(...sub(aim,eye))
    const fov=max(badge?.569:.471,min(1.18,2*atan(max(spread,(badge?.99:2.96)/look))))
    const px=sign.cap*648/(2*tan(.5*fov)*look)*hypot(forward[0],forward[2])
    if(px<22||spread>tan(.5*fov)+.000001)continue
    if(hidden(front,eye,points))continue
    const to=sign.caps.map(p=>world(lot,p))
    if(!badge)to.push(...corners.slice(-4).map(p=>world(lot,p)))
    if(nearby.some(p=>to.some(t=>inBox(p.lot,from,t,.047))))continue
    const name=town+'-hatch-'+key
    plans.push({name,from:fine(from),at:fine(at),fov:+fov.toFixed(5),metric:true,wait:146})
    console.log(JSON.stringify({name,word,ward:row.i,owner:item.id,range:+look.toFixed(2),
      capPixels:Math.floor(px),gaze:round(eye),rays:points.length}))
    return true
  }
  return false
}
for(const row of wards){
  if(!row.stop||known.size===kit.lobbies.length)continue
  const k=row.stop.ward%kit.lobbies.length
  if(known.has(k))continue
  const item=neighborhood(row).seats.find(q=>q.piece===kit.lobbies[k])
  if(!item)continue
  const trip=trailLayout(street,rail,row.i,furnish(row.w,street,kit))
  if(!trip||trip.boarding.hall)continue
  const model=metros.get(k+'/'+trip.through)
  if(!pose('metro-'+k,row,item,model,'METRO',false))continue
  known.add(k)
  const word=trip.through?'PORT EXPRESS':'PORT TRANSFER'
  if(!plans.some(q=>q.name.endsWith('-route')))pose('route',row,item,model,word,true)
}
if(theme==='ice'){
  for(const form of ['court','bar','cascade']){
    const candidates=wards.flatMap(row=>row.addresses.filter(item=>{
      if(!item.home)return false
      const p=clients[estateIndex(item.f)]
      return p?.plan===form
    }).map(item=>({item,row})))
    const score=({item,row})=>item.title==='HEATH'?row.i===508?2:1:0
    candidates.sort((a,b)=>score(b)-score(a))
    for(const {item,row} of candidates.slice(0,28)){
      const m=issued(item.id,w=>addressModel(w,theme,item.f,item.style,2))
      if(pose(form,row,item,m,item.title,false))break
    }
  }
}
console.log('Visible headhouse variants',Array.from(known),'PLAN',plans.map(p=>p.name))
assert(known.size>0,'no valid metro fixture')
if(theme==='ice')assert(plans.some(q=>q.name.endsWith('-court')),'no court approach')
writeFileSync('hatchview.json',JSON.stringify(plans,null,2)+'\n')
