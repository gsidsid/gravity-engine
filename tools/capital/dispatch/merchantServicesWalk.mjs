// Hosted only. THEMES=ice node tools/capital/dispatch/merchantServicesWalk.mjs seatplan/live.json
// PLAN receives merchantServicesWalk.json. The second group looks
// along the grouped reader and collection targets used by postAccess.
import {readFileSync,writeFileSync} from 'node:fs'
import {registerHooks} from 'node:module'
import assert from 'node:assert/strict'
import {Works,library,root} from '../terrace/load.mjs'

// Watch the production writer. Its callback may project into nested
// translated and mirrored drawings. Measure *final* cap vertices after
// those changes, never the sign-shop's untransformed local coordinates.
const commercial=new URL('citykit/merchants/lettering.ts',root).href
const civic=new URL('citykit/merchants/postal.ts',root).href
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
  if(url===commercial){
    const src=typeof f.source==='string'?f.source:new TextDecoder().decode(f.source)
    const text=src.replace('export function signature(','function issuePlate(')
    assert.notEqual(text,src)
    return {...f,source:text+'\nexport function signature(...args){return globalThis.collectType(issuePlate,args)}\n'}
  }
  if(url===civic){
    const src=typeof f.source==='string'?f.source:new TextDecoder().decode(f.source)
    const text=src.replace('export function cityPost(','function issueMark(')
    assert.notEqual(text,src)
    return {...f,source:text+'\nexport function cityPost(...args){return globalThis.collectType(()=>issueMark(...args),[args[0],{name:args[8]??"full",theme:args[1]}])}\n'}
  }
  return f
}})
const {inventory,furnish}=await library('../urban/fittings.ts')
const {forecourt}=await library('layers/forecourt.ts')
const {address,building}=await library('../urban/chart.ts')
const {streetPlan}=await library('projectors/plan.ts')
const {add,sub,dot,mul,cross,unit}=await library('../vessel/geometry.ts')
hook.deregister()
const signed=JSON.parse(readFileSync(process.argv[2],'utf8'))
const city=signed.capital??signed.site.capital
const [gx,gz,gy,,gc,gs,code]=city.gate
const theme=['alpine','badlands','ice'][code],town=['range','copper','frost'][code]
if(process.env.THEMES)assert(process.env.THEMES.split(',').includes(theme),'seatplan climate mismatch')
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

const street=streetPlan(city),kit=inventory(theme),turns=[1,0,-1,0]
const {interchanges}=await library('mobility/interchanges.ts')
interchanges(street)
const {postAccess}=await library('merchants/postAccess.ts')
const served=p=>postAccess(theme,p.piece.id)??postAccess(theme,p.id)
const include=p=>['courier','branch'].includes(served(p)?.kind)
function fixture(w,seat){
  const {piece:p,turn}=seat,a=turns[turn],b=turns[(turn+3)%4],c=w[6],s=w[7]
  const [x,y,z]=world(w,[seat.x,seat.y,seat.z])
  return {lot:[x,z,p.width*.5,p.depth*.5,y,p.height,c*a-s*b,c*b+s*a],piece:p,id:p.model??p.id}
}

const shots=['branch','branch-handover','courier','courier-handover']
const poses=new Set()
const wards=[]
let sites=0,checked=0
for(const [i,w]of street.wards.entries()){
  if(!w[9])continue
  const rank=min(w[9],16)*.62+min(210,w[2],w[3])*.051-min(15,hypot(w[0]-gx,w[1]-gz)/1620)
  wards.push({i,w,rank})
}
wards.sort((a,b)=>b.rank-a.rank)
function lens(key,item,w,i,model,others){
  const {lot}=item
  const site=served(item),close=key.endsWith('-handover'),height=close?1.194:1.65
  const corners=[]
  for(const x of [-lot[2],lot[2]])for(const y of [0,lot[5]])for(const z of [-lot[3],lot[3]])
    corners.push([x,y,z])
  const pts=close?site.points.map(p=>[p.target[0],p.target[1],p.target[2]+.009]):model.lines.flatMap(l=>l.caps)
  if(!pts.length)return failure(key+' lacks sign')
  const aim=close?mul(pts.reduce(add,[0,0,0]),1/pts.length):[0,lot[5]*.495,.146]
  const range=close?[1.731,1.873,2.143,1.506,2.431]:[3.938,4.517,3.562,4.945]
  const angle=close?[.037,-.121,.131,0]:[.185,-.229,.011]
  const frame=close?pts:corners
  const targets=pts.map(v=>world(lot,v))
  const near=others.filter(p=>p!==item&&hypot(p.lot[0]-lot[0],p.lot[1]-lot[1])<hypot(p.lot[2],p.lot[3])+11)
  const mesh=ahead(model.g,{center:aim,n:[0,0,1],d:min(...pts.map(p=>p[2]))},4)
  for(const z of range)for(const slope of angle){
    const eye=[aim[0]+slope*Math.abs(z),height,z],from=world(lot,eye),at=world(lot,aim)
    const loc=local(w,from)
    if(abs(loc[0])>w[2]-.44||abs(loc[2])>w[3]-.44)continue
    const heading=unit(sub(aim,eye)),right=unit(cross(Y,heading)),up=cross(heading,right)
    let opening=0
    for(const v of frame){
      const a=sub(v,eye)
      opening=max(opening,max(abs(dot(a,up)),abs(dot(a,right))/aspect)/dot(a,heading))
    }
    const fov=max(close?.715:.677,2*atan(opening*(close?1.45:1.143)))
    if(fov>1.235){failure(key+' crop');continue}
    if(hidden(mesh,eye,pts)){failure(key+' obscured');continue}
    if(near.some(p=>inBox(p.lot,from,from,.267)||targets.some(q=>inBox(p.lot,from,q,.019)))){
      failure(key+' blocked by neighbor');continue
    }
    const name=town+'-post-'+key
    plans.push({name,from:round(from),at:round(at),fov:+fov.toFixed(5),metric:true,wait:137})
    diagnostic.push({name,owner:item.id,ward:i,lot:round(lot),height:eye[1],
      tested:pts.length,clearance:.267,others:near.length,mesh:mesh.length,eye:round(eye)})
    poses.add(key)
    return true
  }
}
for(const {i,w}of wards){
  const seats=furnish(w,street,kit).map(p=>fixture(w,p))
  checked++
  const postal=seats.filter(include)
  if(!postal.length)continue
  sites+=postal.length
  const others=[...seats]
  for(let j=w[8];j<w[8]+w[9];j++){
    const a=address(street,j)
    if(a[4])others.push({lot:building(w,a)})
  }
  for(const item of postal){
    const kind=served(item).kind
    if(poses.has(kind)&&poses.has(kind+'-handover'))continue
    const model=issued(item.id,s=>{item.piece.build(s,true);forecourt(s,theme,item.piece,true)})
    for(const key of [kind,kind+'-handover'])if(!poses.has(key))lens(key,item,w,i,model,others)
  }
  if(poses.size===4)break
}
const missing=shots.filter(k=>!poses.has(k))
console.log(JSON.stringify({theme,checked,sites,missing,rejected:failures,diagnostic},null,2))
writeFileSync('merchantServicesWalk.json',JSON.stringify(plans,null,2)+'\n')
writeFileSync('merchantServicesWalk-survey.json',JSON.stringify(diagnostic,null,2)+'\n')
assert.equal(missing.length,0)
