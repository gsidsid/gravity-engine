// Hosted Node 24. THEMES=ice node tools/capital/dispatch/typewalk.mjs seatplan/live.json
// PLAN=typewalk.json. A plain array of metric ASL camera records.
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
const plans=[],failures={},diagnostic=[]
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
  if(!(t-b>.053&&r-l>.042))return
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
    ground=false,verify=()=>true,wait=86}=options
  const mesh=ahead(model.g,sign,max(range*1.8,w,h))
  // Each panel gets a modest off-axis first choice. Recede or change
  // shoulders only if a jamb, another shop or the actual housing blocks it.
  for(const [scale,slope] of [[1,tilt],[1,-tilt],[1.15,.035],[.79,.04],[1.36,-.17],[.76,-.33],[1.58,0]]){
    const z=scale*range
    const eye=add(add(center,mul(n,z)),mul(u,z*slope))
    eye[1]=ground?height:center[1]+span*(level??.145)
    const aim=add(center,mul(Y,-.189*span))
    const from=world(owner,eye),at=world(owner,aim)
    const heading=unit(sub(aim,eye)),right=unit(cross(Y,heading)),up=cross(heading,right)
    const look=hypot(...sub(aim,eye))
    const fov=max(.453,min(1.17,2*atan(.5*span/look)))
    const points=sign.caps
    const cover=cap*648/(2*tan(fov/2)*look)*min(1,hypot(heading[0],heading[2]))
    if(cover<19){failure(key+' small');continue}
    if(points.some(p=>{
      const r=sub(p,eye),extent=dot(r,heading)*tan(fov/2)
      return abs(dot(r,up))>.81*extent||abs(dot(r,right))>.833*aspect*extent
    })){failure(key+' crop');continue}
    if(hidden(mesh,eye,points)){failure(key+' covered');continue}
    if(!verify(from,points.map(p=>world(owner,p)),eye,points)){failure(key+' route');continue}
    const name=town+'-sign-'+key
    plans.push({name,from:round(from),at:round(at),fov:+fov.toFixed(5),metric:true,wait})
    diagnostic.push({name,owner:model.id,word,standard,cap:+cap.toFixed(3),pixels:Math.floor(cover),
      range:+look.toFixed(2),tested:points.length,blockingMesh:mesh.length,ground,eye:round(eye)})
    console.log(JSON.stringify(diagnostic.at(-1)))
    return true
  }
  return false
}

// Household and municipal plates use the same ward placement and seat
// rotations as furnishings.visit. Include installed forecourts in relief.
const street=streetPlan(city),kit=inventory(theme),turns=[1,0,-1,0]
const {streetEntrance,interchanges}=await library('mobility/interchanges.ts')
interchanges(street)
const precinctNames=['WILLOW HALL','NORTHLIGHT','MERIDIAN','CIVIC EXCHANGE','TIDAL BATHS','PORT TERRACE',
  'LYRE OPERA','NIGHT AUCTION','FERN HOUSE','ASSEMBLY','COMPASS MUSEUM','ASTRA']
function fixture(w,seat){
  const {piece:p,turn}=seat,a=turns[turn],b=turns[(turn+3)%4],c=w[6],s=w[7]
  const [x,y,z]=world(w,[seat.x,seat.y,seat.z])
  return {lot:[x,z,p.width*.5,p.depth*.5,y,p.height,c*a-s*b,c*b+s*a],piece:p,id:p.model??p.id}
}
const wards=[]
for(const [i,w]of street.wards.entries()){
  if(!w[9])continue
  const addresses=[]
  for(let j=w[8];j<w[8]+w[9];j++){
    const a=address(street,j)
    if(!a[4])continue
    const f=a[5],lot=building(w,a)
    const home=(f>=16&&f<46||f>=124)&&clients[estateIndex(f)]?.use===0
    const civic=f>=102&&f<=113&&!(f===111&&a[6]===2)&&!(f===107&&a[6]===3)
    const title=home?clients[estateIndex(f)].name.toUpperCase():civic?precinctNames[f-102]:undefined
    addresses.push({lot,f,style:a[6],id:'address '+j+' '+(title??f),title,home,civic})
  }
  const stop=streetEntrance(w,street)
  const rank=min(w[9],16)*.62+min(210,w[2],w[3])*.051-min(15,hypot(w[0]-gx,w[1]-gz)/1620)
  wards.push({i,w,addresses,stop:stop&&!stop.hall?stop:undefined,rank})
}
wards.sort((a,b)=>b.rank-a.rank)
const catalogue=new Map()
function neighborhood(row){
  if(catalogue.has(row))return catalogue.get(row)
  const seats=furnish(row.w,street,kit).filter(x=>x.y<17).map(x=>fixture(row.w,x))
  const data={seats,all:row.addresses.concat(seats)}
  catalogue.set(row,data)
  return data
}

// Direction normal comes from the installed caps. Test the same visitor
// against all reachable material on the path from the footway to each bay.
const columns = {
  'pavilion TOOL HIRE': [
    ['spanners',-2.51,2.02,4.52,2.91,1.73,'RETURN TO RACK','INSULATED','GRINDING'],
    ['mandrels',1.41,1.97,5.25,3.97,1.82,'OIL','HEAT','AIR']
  ],
  'pavilion STEAM PRESS': [
    ['roller',1.871,1.879,4.779,4.288,1.833,'LINEN','DECON','CANVAS'],
    ['pressure',3.098,2.191,2.916,2.588,1.661,'STEAM','PURGE','DRAIN']
  ],
  'pavilion BROTH': [['counter',0,2.013,5.452,3.375,1.761,'FILTER','HOT','EXTRACT']],
  'pavilion BATHS': [['header',.07,2.497,7.521,4.172,1.702]]
}
let problems=0
const sites=new Map()
const probes=Object.fromEntries(Object.keys(columns).map(k=>[k,[]]))
for(const row of wards){
 if(row.w[10]<1)continue
 for(const item of neighborhood(row).seats){
   if(!Object.hasOwn(probes,item.piece?.id))continue
   probes[item.piece.id].push({row,item})
 }
 if(Object.values(probes).every(q=>q.length>=4)||catalogue.size>=460)break
}
for(const [id,details] of Object.entries(columns)){
 const seats=probes[id]
 if(!seats.length){console.log(theme,id,'absent');continue}
 const p=seats[0].item.piece
 const model=issued(id,w=>{p.build(w,true);forecourt(w,theme,p,true)})
 const axes=model.lines.filter(l=>l.n[2]>.99&&l.standard===theme)
 const z=p.window.wall
 console.log(id,seats.length,'locations',axes.map(l=>l.word))
 for(const [key,x,y,eyes,span,level,wet,ice,dry] of details){
   const legend=theme==='ice'?ice:theme==='badlands'?dry:wet
   const lines=axes.filter(t=>t.word===legend)
   if(legend&&!lines.length){console.log('missing',key,legend);problems++;continue}
   const marker=lines.length?panel(lines):{caps:[[x,y,z+.08]],center:[x,y,z],n:[0,0,1],d:z}
   const aheadOfType=lines.length?ahead(model.g,marker,9.2):[]
   const centre=[x,y,z+.219]
   const aims=[centre,...marker.caps.slice(0,2),[x+.76,y-.202,z+.201],[x-.76,y+.142,z+.196]]
   const sights=lines.length?lines.flatMap(t=>t.caps):[]
   let picked=false
   for(const {row,item} of seats){
     const {lot}=item
     const near=neighborhood(row).all.filter(p=>p!==item&&p.lot[4]+p.lot[5]>row.w[4]+.63&&
       hypot(p.lot[0]-lot[0],p.lot[1]-lot[1])<hypot(lot[2],lot[3])+hypot(p.lot[2],p.lot[3])+32)
     let count=0
     for(const d of [0,.69,-.93,1.47,-1.714,2.343,-2.232,.312,-.313]){
       const eye=[x+d,level,eyes-.14*Math.abs(d)],from=world(lot,eye),at=world(lot,centre)
       const [a,,b]=local(row.w,from)
       if(abs(a)>row.w[2]-.6||abs(b)>row.w[3]-.6)continue
       if(near.some(f=>inBox(f.lot,from,from,.32)||aims.some(pt=>inBox(f.lot,from,world(lot,pt),.04))))continue
       count++
       if(sights.length&&hidden(aheadOfType,eye,sights))continue
       const fov=2*atan(span*.5/hypot(...sub(centre,eye)))
       plans.push({name:town+'-work-'+key,from:round(from),at:round(at),fov:+fov.toFixed(5),metric:true,wait:85})
       console.log(key,'visible from',lot.map(x=>+x.toFixed(2)),eye,'all',sights.length,'caps')
       picked=true
       break
     }
     if(picked)break
     if(count)console.log(key,'candidates blocked internally',count)
   }
   if(!picked){console.log('occluded',id,key,legend);problems++}
 }
}
writeFileSync('workEye.json',JSON.stringify(plans))
console.log({theme,poses:plans.length,problems})
assert.equal(problems,0)
assert(plans.length>=4)
