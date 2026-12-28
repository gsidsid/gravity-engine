// Hosted: THEMES=ice node tools/capital/dispatch/merchantDropWalk.mjs seatplan/live.json
// Pass merchantDropWalk.json as PLAN untouched. Coordinates in absolute
// city metres. Public, banked terminal and service shots use actual
// furnishings and retain the production model hierarchy.
import {readFileSync,writeFileSync} from 'node:fs'
import {registerHooks} from 'node:module'
import assert from 'node:assert/strict'
import {Works,library,root} from '../terrace/load.mjs'

// Watch the production writer. Its callback may project into nested
// translated and mirrored drawings. Measure *final* cap vertices after
// those changes, never the sign-shop's untransformed local coordinates.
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
const id='kiosk-city-post'
assert(kit.entries.has(id),'Post fixture absent from registry')
function fixture(w,seat){
  const {piece:p,turn}=seat,a=turns[turn],b=turns[(turn+3)%4],c=w[6],s=w[7]
  const [x,y,z]=world(w,[seat.x,seat.y,seat.z])
  return {lot:[x,z,p.width*.5,p.depth*.5,y,p.height,c*a-s*b,c*b+s*a],piece:p,id:p.model??p.id}
}

const shots={
 street:{aim:[0,1.252,.121],range:[3.87,4.76,3.45,5.16],angle:[.172,-.228,0],height:1.65},
 scanner:{aim:[.03,1.21,.49],range:[1.656,1.792,1.91,1.574],angle:[-.097,.127,0],height:1.204},
 collect:{aim:[.049,.941,-.528],range:[-1.808,-1.483,-1.35,-2.1],angle:[-.147,.201,0],height:1.65},
 lane:{aim:[0,1.478,.072],range:[6.782,5.736,4.977,7.673],angle:[.527,-.457,.321,-.313],height:1.65},
}
const poses=new Set()
const wards=[]
let sites=0,checked=0
for(const [i,w]of street.wards.entries()){
  if(!w[9])continue
  const rank=min(w[9],16)*.62+min(210,w[2],w[3])*.051-min(15,hypot(w[0]-gx,w[1]-gz)/1620)
  wards.push({i,w,rank})
}
wards.sort((a,b)=>b.rank-a.rank)
const corners=[]
for(const x of [-1.389,1.389])for(const y of [.015,2.507])for(const z of [-.602,.602])corners.push([x,y,z])
const pull=theme==='ice'?[.16,.851,.606]:theme==='badlands'?[.156,.858,.599]:[.19,.86,.589]
const scan=[[-.305,1.454,.558],[.136,1.497,.554],[.243,1.499,.557],
  [-pull[0],pull[1],pull[2]],pull,[-.295,1.148,.513],[.327,1.466,.554]]
const rear=[[0,.977,-.611],[.138,.977,-.61],[-.147,.977,-.611],[.302,.804,-.568]]
function lens(key,item,w,i,model,others){
  const {aim,range,angle,height}=shots[key]
  const {lot}=item,isRear=key==='collect',close=key==='scanner'||isRear
  const pts=close?(isRear?rear:scan):model.lines.flatMap(l=>l.caps)
  if(!pts.length)return failure(key+' missing seal')
  const frame=close?pts:corners
  const targets=pts.map(v=>world(lot,v))
  const near=others.filter(p=>p!==item&&hypot(p.lot[0]-lot[0],p.lot[1]-lot[1])<hypot(p.lot[2],p.lot[3])+11)
  const mesh=ahead(model.g,{center:aim,n:[0,0,isRear?-1:1],d:min(...pts.map(p=>isRear?-p[2]:p[2]))},4)
  for(const z of range)for(const slope of angle){
    const eye=[slope*Math.abs(z),height,z],from=world(lot,eye),at=world(lot,aim)
    const loc=local(w,from)
    if(abs(loc[0])>w[2]-.44||abs(loc[2])>w[3]-.44)continue
    const heading=unit(sub(aim,eye)),right=unit(cross(Y,heading)),up=cross(heading,right)
    let opening=0
    for(const v of frame){
      const a=sub(v,eye)
      opening=max(opening,max(abs(dot(a,up)),abs(dot(a,right))/aspect)/dot(a,heading))
    }
    const fov=max(key==='lane'?.751:key==='street'?.644:.567,2*atan(opening*(close?1.45:1.143)))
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
  const postal=seats.filter(p=>p.piece.id===id||p.id===id)
  if(!postal.length)continue
  sites+=postal.length
  const others=[...seats]
  for(let j=w[8];j<w[8]+w[9];j++){
    const a=address(street,j)
    if(a[4])others.push({lot:building(w,a)})
  }
  for(const item of postal){
    const model=issued(id,s=>{item.piece.build(s,true);forecourt(s,theme,item.piece,true)})
    for(const key of Object.keys(shots))if(!poses.has(key))lens(key,item,w,i,model,others)
  }
  if(poses.size===4)break
}
const missing=Object.keys(shots).filter(k=>!poses.has(k))
console.log(JSON.stringify({theme,checked,sites,missing,rejected:failures,diagnostic},null,2))
writeFileSync('merchantDropWalk.json',JSON.stringify(plans,null,2)+'\n')
writeFileSync('merchantDropWalk-survey.json',JSON.stringify(diagnostic,null,2)+'\n')
assert.equal(missing.length,0)
