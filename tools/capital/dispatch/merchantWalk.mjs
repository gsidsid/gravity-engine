// Hosted Node 24. THEMES=ice node tools/capital/dispatch/merchantWalk.mjs seatplan/live.json
// PLAN=merchantWalk.json. A plain array of metric ASL camera records.
// Keep the original city, airfield and type masters. No scene or render.
import {readFileSync,writeFileSync} from 'node:fs'
import {registerHooks} from 'node:module'
import assert from 'node:assert/strict'
import {Works,library,root} from '../terrace/load.mjs'

// Watch the production writer. Its callback may project into nested
// translated and mirrored drawings. Measure *final* cap vertices after
// those changes, never the sign-shop's untransformed local coordinates.
const cast=new URL('citykit/merchants/lettering.ts',root).href
const civic=new URL('citykit/merchants/publicWorks.ts',root).href
let current
globalThis.collectType=(draw,args)=>{
  if(!current)return draw(...args)
  const {g,lines}=current
  const first=g.idx.length
  const result=draw(...args)
  if(g.idx.length>first)lines.push({word:args[1].name,standard:args[1].theme,
    first,last:g.idx.length})
  return result
}
const hook=registerHooks({load(url,c,next){
  const f=next(url,c)
  if(url===civic){
    const src=typeof f.source==='string'?f.source:new TextDecoder().decode(f.source)
    const text=src.replace('export function civicMark(','function issueMark(')
    assert.notEqual(text,src)
    return {...f,source:text+'\nexport function civicMark(...args){return globalThis.collectType(()=>issueMark(...args),[args[0],{name:args[2],theme:args[1]}])}\n'}
  }
  if(url!==cast)return f
  const src=typeof f.source==='string'?f.source:new TextDecoder().decode(f.source)
  const text=src.replace('export function signature(','function issueCaps(')
  assert.notEqual(text,src)
  return {...f,source:text+'\nexport function signature(...args){return globalThis.collectType(issueCaps,args)}\n'}
}})
const {inventory,furnish}=await library('../urban/fittings.ts')
const {forecourt}=await library('layers/forecourt.ts')
const {address,building}=await library('../urban/chart.ts')
const {addressModel}=await library('../urban/models.ts')
const {clients,estateIndex}=await library('../urban/estates/ledger.ts')
const {streetPlan}=await library('projectors/plan.ts')
const {merchant}=await library('merchants/shops.ts')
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
  if(!(t-b>.043&&r-l>.042))return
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
    const focus=add(center,mul(u,options.shift??0))
    const eye=add(add(focus,mul(n,z)),mul(u,z*slope))
    eye[1]=ground?height:center[1]+span*(level??.145)
    const aim=add(focus,mul(Y,(options.aim??-.189)*span))
    const from=world(owner,eye),at=world(owner,aim)
    const heading=unit(sub(aim,eye)),right=unit(cross(Y,heading)),up=cross(heading,right)
    const look=hypot(...sub(aim,eye))
    const fov=max(.453,min(1.17,2*atan(.5*span/look)))
    const points=target.flatMap(line=>line.caps)
    const cover=cap*648/(2*tan(fov/2)*look)*min(1,hypot(heading[0],heading[2]))
    if(cover<19){failure(key+' small');continue}
    if(points.some(p=>{
      const r=sub(p,eye),extent=dot(r,heading)*tan(fov/2)
      return abs(dot(r,up))>.81*extent||abs(dot(r,right))>.833*aspect*extent
    })){failure(key+' crop');continue}
    if(hidden(mesh,eye,points)){failure(key+' covered');continue}
    if(!verify(from,points.map(p=>world(owner,p)),eye,points)){failure(key+' route');continue}
    const name=town+'-merchant-'+key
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
function streetLens(key,row,item){
  const {w,i}=row,{piece,f,style,lot,title}=item
  const model=issued(item.id+' ward '+i,w=>{
    if(piece){piece.build(w,true);forecourt(w,theme,piece,true)}
    else addressModel(w,theme,f,style,2)
  })
  const lines=model.lines.filter(l=>l.standard===theme&&l.b<7.36&&l.b>.6&&l.n[2]*(item.rear?-1:1)>.99)
  const signs=lines.filter(l=>item.any?l.r-l.l>.71:item.request==='menu'?l.t<3.18&&l.t-l.b<.16:l.word===item.request)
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
  // Include the machinery that carries the mark. On a cabinet with
  // asymmetric signage, a centred cap alone can crop off the entire
  // counter. Check both menu slips and both pieces of a split fascia.
  const counter=['galley','press','baths','hire'].includes(key)
  const menu=key==='menu',site=key==='street'||key==='arcade'
  for(const row of counter||menu?[signs]:signs.map(s=>[s])){
    const sign=panel(row)
    const span=menu?.882:site?max(4.18,sign.w*1.103):counter?max(3.91,piece.width*.684):
      max(3.08,sign.w*1.074,sign.cap*7.61,sign.center[1]*.849)
    const shift=counter?-.911*dot(sign.center,sign.u):0
    const range=menu?1.963:counter?max(4.49,piece.width*.68):
      max(sign.w*1.031,3.143,(sign.center[1]-1.65)*1.553)
    if(view(key,model,row,lot,{ground:true,verify,span,shift,range,wait:121,
      tilt:theme==='ice'?-.211:.183,aim:menu?-.021:counter?-.216:-.201}))return true
  }
  return false
}
const request={
 'shelter 1':[['bakery','DAY BREAD']],
 'shelter 3':[['dispatch','PARCELS']],
 'porch archive':[['archive','archive']],
 'porch refill':[['refill','drop']],
 'pavilion BATHS':[['baths','BATHS',true]],
 'pavilion BROTH':[['galley','BROTH',true],['menu','menu',true]],
 'pavilion STEAM PRESS':[['press','STEAM PRESS',true]],
 'pavilion TOOL HIRE':[['hire','TOOL HIRE',true]],
 'pavilion CHARGE':[['charge','CHARGE',true]],
 'pavilion FLEET WASH':[['wash','FLEET WASH',true]],
 'porch aid':[['aid','FIRST AID']],
}
const done=new Set(),visits={}
function attempt(row,item,k,word,rear,any=false){
 if(done.has(k)||(visits[k]??0)>=(any?4:10))return
 visits[k]=(visits[k]??0)+1
 item.request=['menu','drop','archive'].includes(word)?word:merchant(theme,word).name;item.rear=rear;item.any=any
 if(streetLens(k,row,item))done.add(k)
}
for(const row of wards){
 if(row.w[10]<1)continue
 for(const item of neighborhood(row).seats){
   for(const [k,word,rear] of request[item.piece?.id]??[])attempt(row,item,k,word,rear)
 }
 for(const item of row.addresses){
   if(item.home)attempt(row,item,'street','',false,true)
   else if(item.f>=90&&item.f<=101)attempt(row,item,'arcade','',false,true)
 }
 if(done.size>=14||catalogue.size>=390)break
}
const missing=[...Object.values(request).flat().map(([k])=>k),'street','arcade'].filter(key=>!done.has(key))
console.log({theme,checked:catalogue.size,visits,rejectedPoses:failures,missing})
writeFileSync('merchantWalk.json',JSON.stringify(plans,null,2)+'\n')
writeFileSync('merchantWalk-survey.json',JSON.stringify(diagnostic,null,2)+'\n')
assert(plans.length>=4)
