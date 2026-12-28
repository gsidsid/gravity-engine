// Hosted Node 24. THEMES=ice node tools/capital/dispatch/typewalk.mjs seatplan/live.json
// PLAN=typewalk.json or PLAN=typeagain.json. Plain arrays of metric ASL
// poses. The latter checks two distances at each selected address.
// Keep the original city, airfield and type masters. No scene or render.
import {readFileSync,writeFileSync} from 'node:fs'
import {registerHooks} from 'node:module'
import assert from 'node:assert/strict'
import {Works,library,root} from '../terrace/load.mjs'

// Watch the production writer. Its callback may project into nested
// translated and mirrored drawings. Measure *final* cap vertices after
// those changes, never the sign-shop's untransformed local coordinates.
const cast=new URL('citykit/letterpress/cast.ts',root).href
let current
globalThis.collectType=(draw,args)=>{
  if(!current)return draw(...args)
  const {g,lines}=current
  const first=g.idx.length
  const result=draw(...args)
  if(g.idx.length>first)lines.push({word:String(args[2]).toUpperCase(),standard:args[1],
    first,last:g.idx.length})
  return result
}
const hook=registerHooks({load(url,c,next){
  const f=next(url,c)
  if(url!==cast)return f
  const src=typeof f.source==='string'?f.source:new TextDecoder().decode(f.source)
  const text=src.replace('export function castText(','function issueCaps(')
  assert.notEqual(text,src)
  return {...f,source:text+'\nexport function castText(...args){return globalThis.collectType(issueCaps,args)}\n'}
}})
const {inventory,furnish}=await library('../urban/fittings.ts')
const {forecourt}=await library('layers/forecourt.ts')
const {address,building}=await library('../urban/chart.ts')
const {addressModel}=await library('../urban/models.ts')
const {clients,estateIndex}=await library('../urban/estates/ledger.ts')
const {streetPlan}=await library('projectors/plan.ts')
const {constructionPlan,isConstruction}=await library('buildsites/survey.ts')
const {showroomPlan,hallFor}=await library('showrooms/survey.ts')
const {commissionsForStreet}=await library('../urban/commons/commission.ts')
const {flightYard}=await library('fabric/command.ts')
const {harbours}=await library('harbours/index.ts')
const {drawHarbour}=await library('../urban/admiralty/returns/index.ts')
const {localPads,boardingFixtures,threshold}=await library('harbours/localair/locations.ts')
const {add,sub,dot,mul,cross,unit}=await library('../vessel/geometry.ts')
hook.deregister()
const signed=JSON.parse(readFileSync(process.argv[2],'utf8'))
const city=signed.capital??signed.site.capital
const [gx,gz,gy,,gc,gs,code]=city.gate
const theme=['alpine','badlands','ice'][code],town=['range','copper','frost'][code]
if(process.env.THEMES)assert(process.env.THEMES.split(',').includes(theme),'seatplan climate mismatch')
const gate=[gx,gz,0,0,gy,0,gc,gs]
const plans=[],again=[],failures={},diagnostic=[]
const {abs,min,max,hypot,tan,atan}=Math
const round=p=>p.map(v=>+v.toFixed(5))
const Y=[0,1,0], aspect=16/9
function world([a,b,,,floor,,c,s],[x,y,z]){return [a+x*c+z*s,floor+y,b-x*s+z*c]}
function local([x,z,,,y,,c,s],[u,a,v]){return [(u-x)*c-(v-z)*s,a-y,(u-x)*s+(v-z)*c]}
const failure=k=>{failures[k]=(failures[k]??0)+1;return false}
const vtx=(p,i)=>p.slice(3*i,i*3+3)
function measure(g,{first,last,word,standard}){
  const n=vtx(g.norm,g.idx[first])
  if(abs(n[1])>.005)return
  const u=[n[2],0,-n[0]],d=dot(n,vtx(g.pos,g.idx[first]))
  let l=Infinity,r=-Infinity,b=Infinity,t=-Infinity
  const caps=[]
  for(let j=first;j<last;j+=3){
    const p=g.idx.slice(j,j+3).map(a=>vtx(g.pos,a))
    if(p.some(v=>abs(dot(n,v)-d)>.00001))continue
    for(const v of p){
      const x=dot(u,v)
      l=min(l,x);r=max(r,x);b=min(b,v[1]);t=max(t,v[1])
    }
    caps.push(mul(add(p[0],add(p[1],p[2])),1/3))
  }
  if(!(t-b>.11&&r-l>.042))return
  return {word,standard,n,u,d,l,r,b,t,caps,first,last}
}
function panel(lines){
  const {n,u,d,standard}=lines[0]
  assert(lines.every(l=>dot(l.n,n)>.9999&&l.standard===standard))
  const l=min(...lines.map(t=>t.l)),r=max(...lines.map(t=>t.r))
  const b=min(...lines.map(t=>t.b)),t=max(...lines.map(t=>t.t))
  const center=add(add(mul(n,d),mul(u,(l+r)*.5)),mul(Y,(b+t)*.5))
  const caps=lines.flatMap(t=>{
    const q=t.caps.slice().sort((a,b)=>dot(t.u,a)-dot(t.u,b))
    const count=lines.length===1?17:5
    return Array.from({length:count},(_,j)=>q[Math.round(j*(q.length-1)/(count-1))])
  })
  return {n,u,d,center,standard,w:r-l,h:t-b,cap:min(...lines.map(l=>l.t-l.b)),
    word:lines.map(l=>l.word).join(lines.every(l=>l.word.length===1)?'':' / '),caps}
}
function issued(id,draw){
  const w=new Works()
  current={g:w.g,lines:[]}
  try{
    draw(w)
    const g=w.g,lines=current.lines.filter(l=>l.word.trim()).map(l=>measure(g,l)).filter(Boolean)
    return {id,g,lines}
  }finally{current=undefined}
}

// Keep front-facing and back-facing blockers. Build one small list of
// triangles between the cap face and the possible approach positions.
function ahead(g,sign,radius){
  const {pos,idx}=g,{center,n,d}=sign,parts=[]
  for(let i=0;i<idx.length;i+=3){
    const a=3*idx[i],b=3*idx[i+1],c=3*idx[i+2]
    if(max(n[0]*pos[a]+n[2]*pos[a+2],n[0]*pos[b]+n[2]*pos[b+2],
      n[0]*pos[c]+n[2]*pos[c+2])<d+.00018)continue
    let out=false
    for(let j=0;j<3;j++)if(min(pos[a+j],pos[b+j],pos[c+j])>center[j]+radius||
      max(pos[a+j],pos[b+j],pos[c+j])<center[j]-radius){out=true;break}
    if(out)continue
    const x=vtx(pos,idx[i]),u=sub(vtx(pos,idx[i+1]),x),v=sub(vtx(pos,idx[i+2]),x)
    parts.push({x,u,v})
  }
  return parts
}
function hidden(parts,eye,points){
  for(const {x,u,v} of parts){
    const f=sub(eye,x),q=cross(f,u)
    const det=dot(v,q)
    for(const p of points){
      const dir=sub(p,eye),h=cross(dir,v),scale=dot(u,h)
      if(abs(scale)<1e-10)continue
      const t=det/scale
      if(t<=.00001||t>=.999992)continue
      const a=dot(f,h)/scale
      if(a<0||a>1)continue
      const b=dot(dir,q)/scale
      if(b>=0&&a+b<=1)return true
    }
  }
  return false
}
function inBox(lot,a,b,pad=.08){
  const [,,w,h,,height]=lot
  const x=local(lot,a),q=local(lot,b)
  let l=0,r=1
  for(let i=0;i<3;i++){
    const low=i===1?-pad:-(i===0?w:h)-pad,high=(i===0?w:i===1?height:h)+pad
    const d=q[i]-x[i]
    if(abs(d)<1e-7){if(x[i]<low||x[i]>high)return false;continue}
    const p=(low-x[i])/d,e=(high-x[i])/d
    l=max(l,min(p,e));r=min(r,max(p,e))
    if(l>r)return false
  }
  return true
}
function view(key,model,target,owner,options={}){
  if(!target.length)return false
  const sign=panel(target)
  const {center,n,u,w,h,cap,word,standard}=sign
  const {level,height=1.65,range=max(w*.96,h*1.4,2.65),tilt=.22,span=max(cap*5.31,w*.91,h*1.32,1.86),
    ground=false,verify=()=>true,wait=86,out=plans,full=false,drop=.128}=options
  const mesh=ahead(model.g,sign,max(range*1.9,w,h))
  let points=sign.caps
  if(full){
    const vertices=new Map()
    for(const l of target)for(let i=l.first;i<l.last;i++){
      const p=vtx(model.g.pos,model.g.idx[i])
      if(abs(dot(l.n,p)-l.d)<.00001)vertices.set(p.join(','),p)
    }
    points=target.flatMap(l=>l.caps).concat([...vertices.values()])
  }
  // Each panel gets a modest off-axis first choice. Recede or change
  // shoulders only if a jamb, another shop or the actual housing blocks it.
  for(const [scale,slope] of [[1,tilt],[1,-tilt],[1.15,.035],[.79,.04],[1.36,-.17],[.76,-.33],[1.58,0]]){
    const z=scale*range
    const eye=add(add(center,mul(n,z)),mul(u,z*slope))
    eye[1]=ground?height:center[1]+span*(level??.145)
    const aim=add(center,mul(Y,-min(drop*span,drop>.15?2.25*cap:.85*cap)))
    const from=world(owner,eye),at=world(owner,aim)
    const heading=unit(sub(aim,eye)),right=unit(cross(Y,heading)),up=cross(heading,right)
    const look=hypot(...sub(aim,eye))
    const fov=max(.453,min(1.17,2*atan(.5*span/look)))
    const cover=cap*648/(2*tan(fov/2)*look)*min(1,hypot(heading[0],heading[2]))
    if(cover<22){failure(key+' small');continue}
    if(points.some(p=>{
      const r=sub(p,eye),extent=dot(r,heading)*tan(fov/2)
      return abs(dot(r,up))>.81*extent||abs(dot(r,right))>.833*aspect*extent
    })){failure(key+' crop');continue}
    if(hidden(mesh,eye,points)){failure(key+' covered');continue}
    if(!verify(from,points.map(p=>world(owner,p)),eye,points)){failure(key+' route');continue}
    const name=town+'-type-'+key
    out.push({name,from:round(from),at:round(at),fov:+fov.toFixed(5),metric:true,wait})
    const info={name,owner:model.id,word,standard,cap:+cap.toFixed(3),pixels:Math.floor(cover),
      range:+look.toFixed(2),tested:points.length,blockingMesh:mesh.length,ground,eye:round(eye)}
    if(out===plans){diagnostic.push(info);console.log(JSON.stringify(info))}
    else out.at(-1).info=info
    return true
  }
  return false
}

// Household and municipal plates use the same ward placement and seat
// rotations as furnishings.visit. Include installed forecourts in relief.
const street=streetPlan(city),kit=inventory(theme),turns=[1,0,-1,0]
const {streetEntrance,interchanges}=await library('mobility/interchanges.ts')
interchanges(street)
// Verify every cut letter corner and every face centroid, including the
// baseline at the gutter. A selected hero pose alone could hide an
// obstructed sibling or a fallback mesh with an older sign recess.
let rays=0,inspected=0
for(const piece of kit.lobbies){
  let face
  for(const lod of [0,1,2]){
    const id=[theme,piece.model,lod].join('/')
    const model=issued(id,w=>{
      if(!lod)piece.far(w)
      else piece.build(w,lod===2)
      forecourt(w,theme,piece,lod===2)
    })
    const letters=model.lines.filter(q=>q.standard===theme&&q.word==='METRO'&&q.n[2]>.999)
    assert.equal(letters.length,1,id+' expected one municipal METRO')
    const line=letters[0],sign=panel(letters),{g}=model,{first,last}=line
    assert(sign.h>.5&&sign.w>3*sign.h&&line.d<1.65,id+' failed cap bounds')
    const datum=round([line.d,line.l,line.r,line.b,line.t])
    face??=datum
    assert.deepEqual(datum,face,id+' changed cap extent at handoff')
    const vertices=new Map()
    for(let i=first;i<last;i++){
      const v=vtx(g.pos,g.idx[i])
      if(abs(dot(v,line.n)-line.d)<.00001)vertices.set(v.join(','),v)
    }
    const targets=line.caps.concat([...vertices.values()])
    assert(targets.length>20,id+' too few physical sign samples')
    const front=ahead(g,sign,16)
    for(const [side,height,reach] of [[0,1.2,1.56],[-.93,1.65,2.3],[1.22,1.65,3.06],[0,1.86,5.4],[-1.72,1.54,12]]){
      const eye=add(sign.center,add(mul(sign.n,reach),mul(sign.u,side)))
      eye[1]=height
      assert(!hidden(front,eye,targets),id+' blocked text from '+eye)
      rays+=targets.length
    }
    inspected++
  }
}
console.log('Metro optics',theme,inspected,'models and detail levels,',rays,'clear cap rays')
const precinctNames=['WILLOW HALL','NORTHLIGHT','MERIDIAN','CIVIC EXCHANGE','TIDAL BATHS','PORT TERRACE',
  'LYRE OPERA','NIGHT AUCTION','FERN HOUSE','ASSEMBLY','COMPASS MUSEUM','ASTRA']
function fixture(w,seat){
  const {piece:p,turn}=seat,a=turns[turn],b=turns[(turn+3)%4],c=w[6],s=w[7]
  const [x,y,z]=world(w,[seat.x,seat.y,seat.z])
  return {lot:[x,z,p.width*.5,p.depth*.5,y,p.height,c*a-s*b,c*b+s*a],piece:p,id:p.model??p.id}
}
// Reproduce the production award order, including addresses replaced
// by building sites or concessions after the city survey was issued.
// Casting a pristine model from the signed family alone would put the
// Civic Exchange camera in front of a temporary fence at address 4338.
const worksites=constructionPlan(city),halls=showroomPlan(city),select=commissionsForStreet()
const wards=[],overrides=[]

for(const [i,w]of street.wards.entries()){
  if(!w[9])continue
  const addresses=[]
  for(let j=w[8];j<w[8]+w[9];j++){
    const a=address(street,j)
    if(!a[4])continue
    const f=a[5],lot=building(w,a)
    const style=halls.orders.get(j)??(worksites.has(j)?1:select(w,a))
    const inUse=!isConstruction(f,style)&&!hallFor(f,style)
    if(!inUse&&f>=102&&f<=113)overrides.push([j,f,style])
    const home=(f>=16&&f<46||f>=124)&&clients[estateIndex(f)]?.use===0
    const civic=f>=102&&f<=113&&inUse
    const title=home?clients[estateIndex(f)].name.toUpperCase():civic?precinctNames[f-102]:undefined
    addresses.push({lot,f,style,id:'address '+j+' '+(title??f)+' wall '+f+'/'+style+'/2',title,home,civic})
  }
  const stop=streetEntrance(w,street)
  const rank=min(w[9],16)*.62+min(210,w[2],w[3])*.051-min(15,hypot(w[0]-gx,w[1]-gz)/1620)
  wards.push({i,w,addresses,stop:stop&&!stop.hall?stop:undefined,rank})
}
console.log('Reserved concessions and worksites',overrides.length,JSON.stringify(overrides.slice(0,24)))
wards.sort((a,b)=>b.rank-a.rank)
const catalogue=new Map()
function neighborhood(row){
  if(catalogue.has(row))return catalogue.get(row)
  const seats=furnish(row.w,street,kit).filter(x=>x.y<17).map(x=>fixture(row.w,x))
  const data={seats,all:row.addresses.concat(seats)}
  catalogue.set(row,data)
  return data
}
function streetLens(key,row,item,paired=false){
  const {w,i}=row,{piece,f,style,lot,title}=item
  const model=issued(item.id+' ward '+i,w=>{
    if(piece){piece.build(w,true);forecourt(w,theme,piece,true)}
    else addressModel(w,theme,f,style,2)
  })
  const lines=model.lines.filter(l=>l.standard===theme&&l.b<7.36&&l.b>.6&&l.n[2]>.99)
  const signs=[]
  const addWord=word=>{
    const full=lines.find(l=>l.word===word)
    if(full)signs.push([full])
    else{
      const parts=word.split(' ').map(w=>lines.find(l=>l.word===w))
      if(parts.length>1&&parts.every(Boolean)&&max(...parts.map(l=>l.d))-min(...parts.map(l=>l.d))<.01)signs.push(parts)
    }
  }
  if(title)addWord(title)
  if(piece?.id==='metro street lift')addWord('METRO')
  if(piece?.id.includes('arc-wheel'))addWord('ARC')
  if(piece?.id.includes('mote'))addWord('MOTE')
  if(piece?.id.includes('wake'))addWord('WAKE')
  const singles=lines.filter(l=>l.word.length===1)
  if(['MOTE','WAKE'].includes(singles.map(l=>l.word).join('')))signs.push(singles)
  if(!signs.length)return failure(key+' missing plate')
  const near=neighborhood(row).all.filter(p=>p!==item&&p.lot[4]+p.lot[5]>w[4]+.63&&
    hypot(p.lot[0]-lot[0],p.lot[1]-lot[1])<hypot(lot[2],lot[3])+hypot(p.lot[2],p.lot[3])+34)
  function verify(from,points){
    const [a,,b]=local(w,from)
    if(abs(a)>w[2]-.7||abs(b)>w[3]-.7)return false
    for(const p of near){
      if(inBox(p.lot,from,from,.39)||points.some(x=>inBox(p.lot,from,x,.045)))return false
    }
    return true
  }
  for(const row of signs){
    const sign=panel(row),span=max(2.06,sign.w*1.135,sign.cap*4.78,sign.h*1.75)
    if(paired){
      // The second frame must establish the same shop or residence,
      // from the public paving, with the plate and its surroundings.
      const out=[],opts={ground:true,verify,full:true,out,wait:136}
      const hand=theme==='alpine'?1:-1
      const approach=max(1.92,sign.w*.91,sign.h*1.311,(sign.center[1]-1.65)*1.39)
      if(!view(key+'-detail',model,row,lot,{...opts,tilt:-hand*.26,drop:.031,
        span:max(1.43,sign.w*.896,sign.h*1.59,sign.cap*3.42),range:approach}))continue
      if(!view(key+'-street',model,row,lot,{...opts,tilt:hand*.369,drop:.186,
        span:max(3.72,sign.w*1.699,sign.h*3.24,sign.cap*11.64),range:max(4.27,approach*1.854)}))continue
      if(hypot(...sub(out[0].from,out[1].from))<1.061)continue
      for(const {info,...pose}of out){again.push(pose);console.log('Retest',JSON.stringify(info))}
      return true
    }
    if(view(key,model,row,lot,{ground:true,verify,full:true,span,tilt:theme==='ice'?-.21:.193,
      range:max(sign.w*1.059,2.29,(sign.center[1]-1.65)*1.54),wait:113}))return true
  }
  return false
}
const streetJobs=new Set()
function seekAddress(key,category){
  const candidates=wards.flatMap(row=>row.addresses.filter(p=>p[category]).map(item=>({row,item})))
  // Favour different civic programs, then the densest usable approaches.
  const wish=['CIVIC EXCHANGE','NORTHLIGHT','COMPASS MUSEUM'][code]
  candidates.sort((a,b)=>Number(b.item.title===wish)-Number(a.item.title===wish))
  for(const {row,item}of candidates.slice(0,36))if(streetLens(key,row,item)){streetJobs.add(key);return}
  console.log('No usable',key,'among',candidates.length,'addresses')
}
seekAddress('residence','home')
seekAddress('civic','civic')
// A visor or roof impinging on a sign in local space blocks the same
// lines on every installation of that headhouse. Only retry a different
// ward when an unobstructed local lens failed its actual site approach.
const coveredModels=new Set()
for(const row of wards.filter(r=>r.stop)){
  const pattern=kit.lobbies[row.stop.ward%kit.lobbies.length]
  if(coveredModels.has(pattern))continue
  const head=neighborhood(row).seats.find(t=>t.piece===pattern)
  if(!head)continue
  const rejected=failures['metro route']
  if(streetLens('metro',row,head)){streetJobs.add('metro');break}
  if(failures['metro route']===rejected)coveredModels.add(pattern)
}
const shops=[],used=new Set()
for(const row of wards){
  if(row.w[10]<4)continue
  for(const item of neighborhood(row).seats)if(/^shop-foundry-(arc-wheel-works|mote-nursery|wake-broth)$/.test(item.piece.id))
    shops.push({row,item})
  if(shops.length>=36||catalogue.size>360&&shops.length>=8)break
}
const preference=[['arc','mote'],['wake','arc','mote'],['mote','wake','arc']][code]
for(const kind of preference){
  for(const {row,item}of shops){
    if(!item.piece.id.includes('-'+kind+'-')||used.has(kind))continue
    if(!streetLens(kind,row,item))continue
    used.add(kind);streetJobs.add(kind);break
  }
  if(streetJobs.size>=(code===2?4:5))break
}
// Keep comparison pairs out of the ordinary flight itinerary. Try the
// original #121 seats before another actual installation in the same city.
for(const [kind,ward] of [['mote',code===2?605:625],['wake',592],['bridge-keep',223]]){
  const wanted=p=>kind==='bridge-keep'?p.title==='BRIDGE KEEP':p.piece?.id.includes('-'+kind+'-')
  const pool=kind==='bridge-keep'?
    wards.flatMap(row=>row.addresses.filter(wanted).map(item=>({row,item}))):
    shops.filter(({item})=>wanted(item))
  pool.sort((a,b)=>Number(b.row.i===ward)-Number(a.row.i===ward))
  let placed=pool.slice(0,15).some(({item,row})=>streetLens(kind,row,item,true))
  if(!placed&&kind!=='bridge-keep'){
    // A ward may have been re-let or construction may have moved a
    // kiosk. Resolve the new tenant from furnish, never a guessed pose.
    const tried=new Set(pool.map(p=>p.row.i))
    outer:for(const row of wards.slice(0,385)){
      if(row.w[10]<4||tried.has(row.i))continue
      for(const item of neighborhood(row).seats.filter(wanted))
        if(streetLens(kind,row,item,true)){placed=true;break outer}
    }
  }
  if(!placed)console.log('No matched',kind,'pair',theme)
}
console.log('Wards',wards.length,'furnished',catalogue.size,'trade seats',shops.length,[...streetJobs])
catalogue.clear()

// Exactly the same gate-local contracts and lighting-grade conversion
// as urban/admiralty/drawing. Keep the application unchanged.
const lots=harbours(theme),pads=localPads(theme)
const edge=threshold[theme],floor=pads[1].y
const obstacle=(p,q)=>[p.x,p.z,q.width*.5,q.depth*.5,p.y,q.height,1,0]
const furniture=boardingFixtures(theme).flatMap(p=>{
  const q=kit.entries.get(p.id)
  return q?[obstacle(p,q)]:[]
})
function section(name,lod){
  const part=lots.find(p=>p.name===name)
  assert(part,name)
  const model=issued(name,w=>drawHarbour(flightYard(w,theme,lod),part))
  const surroundings=lots.filter(p=>p!==part)
    .flatMap(p=>p.solid.map(([x,z,u,v,lo,hi])=>[x,z,u,v,lo,hi-lo,1,0]))
  const own=part.solid.map(([x,z,u,v,lo,hi])=>[x,z,u,v,lo,hi-lo,1,0])
  const verify=interior=>(_,__,eye,points)=>{
    if(own.some(b=>inBox(b,eye,eye,.22)))return false
    if(interior&&(abs(eye[0]-pads[1].x)>pads[2].x-pads[1].x+49||
       eye[2]<edge-42.19||eye[2]>edge-15.1))return false
    for(const b of [...furniture,...surroundings]){
      if(abs(b[0]-eye[0])>b[2]+390||abs(b[1]-eye[2])>b[3]+390)continue
      if(inBox(b,eye,eye,.37)||points.some(p=>inBox(b,eye,p,.041)))return false
    }
    return true
  }
  return {...model,lines:model.lines.filter(l=>l.standard==='flight'),verify}
}

function terminal(){
  const model=section('local air departures',2)
  const publicLines=model.lines
  const eligible=(name,direction)=>publicLines.filter(l=>l.word===name&&l.n[2]*direction>.99)
  console.log('Flight ink',model.id,publicLines.length,[...new Set(publicLines.map(l=>l.word))].slice(0,42))
  const walk={ground:true,height:floor+.043+1.65,verify:model.verify(true),wait:117}
  // Target the full pressure gate and its matching call code. North and
  // south faces have separate metal carriers and point opposite ways.
  function gatePanel(key,stand){
    const first=stand?'STAND':'METRO',codes=stand?pads.map(p=>p.id):['P1']
    const options=eligible(first,stand?-1:1).filter(l=>l.b>floor+5)
      .sort((a,b)=>abs(panel([a]).center[0]-pads[2].x)-abs(panel([b]).center[0]-pads[2].x))
    for(const l of options){
      const code=publicLines.find(r=>codes.includes(r.word)&&dot(r.n,l.n)>.999&&
        abs((r.b+r.t-l.b-l.t)*.5)<.44&&abs(r.d-l.d)<.23&&abs(r.l-l.l)<20)
      if(!code)continue
      if(view(key,model,[l,code],gate,{...walk,range:stand?14.2:14.63,tilt:stand?-.163:.142,
        span:stand?13.41:14.55}))return true
    }
    return failure(key+' no clear branch')
  }
  const desks=[]
  for (const [i,key] of ['TAG','BOOK','HELP'].entries()) {
    const lines=eligible(key,1)
    assert.equal(lines.length,6)
    for (const l of lines) {
      const {center}=panel([l])
      const lane=publicLines.find(r=>/^\d\d$/.test(r.word)&&r.n[2]>.99&&
        abs(r.b-l.b)<.22&&abs(r.d-l.d)<.024&&abs(r.r-l.l)<.9)
      assert(lane,'lane at '+center)
      // Each terminal must be legible from both standing and seated eye
      // heights while staying on public floor and outside the survey.
      for (const [k,height] of [1.19,1.65].entries()){
        const ok=view('desk-'+lane.word+'-'+k,model,[lane,l],gate,
          {...walk,out:desks,height:floor+.054+height,tilt:.18,span:1.94,
            range:1.877,drop:.232,full:true})
        if(!ok)console.log({key,lane:lane.word,height,center,failures})
      }
    }
  }
  console.log('Terminal lanes',desks.length,failures)
  writeFileSync('deskviews.json',JSON.stringify(desks.map(({info,...pose})=>pose),null,2)+'\n')
  assert.equal(desks.length,36,'covered lane')
  const departure=gatePanel('boarding',true)
  if(code!==2||!departure||streetJobs.size<4)gatePanel('p1',false)
  const names=[['VALLEY','DISTRICT','FJORD'][code],'LOCAL AIR','TRANSFER']
  outer:for(const label of names)for(const l of eligible(label,1)){
    if(l.b<floor+20)continue
    if(view('air',model,[l],gate,{range:61.48,tilt:-.237,level:-.117,span:max(47.21,(l.r-l.l)*1.13),
      verify:model.verify(false),wait:112}))break outer
  }
  if(plans.length<(code===2?6:8)){
    outer:for(const label of ['AIR TAXI','BAG DROP','SERVICES'])for(const l of eligible(label,1)){
      if(view('ticket',model,[l],gate,{...walk,range:14.81,span:13.17,tilt:.17}))break outer
    }
  }
}
terminal()

// #107 flight perspectives sit above the deck. On the cliff side the
// return of each character is 5–6 m deep. Choose shoulders independently
// to show the hook, de-icing head or crane cheek as well as the name.
if(theme==='ice'){
  const model=section('halls',1)
  for(const [word,range,span,tilt,level]of [
    ['FLIGHT',223,219,-.326,-.137],
    ['FREIGHT',195,173,.293,.151],
    ['CRYO',152,137,-.294,-.154],
  ]){
    const face=model.lines.find(l=>l.word===word&&l.t-l.b>17&&l.n[2]>.99)
    if(!face||!view(word.toLowerCase(),model,[face],gate,{range,span,tilt,level,
      verify:model.verify(false),wait:119}))failure(word+' missing gate')
  }
}
console.log('Rejected lenses',failures)
console.log(theme,'selected',plans.length,plans.map(p=>p.name).join(', '))
writeFileSync('typewalk.json',JSON.stringify(plans,null,2)+'\n')
const replacement=plans.find(p=>p.name===town+'-type-civic')
assert(replacement,'missing installed civic plate')
if(code===0)again.unshift(replacement)
writeFileSync('typeagain.json',JSON.stringify(again,null,2)+'\n')
console.log('Retest plan',again.length,again.map(p=>p.name).join(', '))
assert(plans.length>=5&&plans.length<=9,'review incomplete type itinerary')
assert(diagnostic.some(p=>p.standard===theme)&&diagnostic.some(p=>p.standard==='flight'),'missing standard')
if(theme==='ice')for(const name of ['FLIGHT','FREIGHT','CRYO'])
  assert(diagnostic.some(p=>p.word===name),'unverified gate '+name)
