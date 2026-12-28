// Hosted only. THEMES=badlands node tools/capital/dispatch/diningProcess.mjs seatplan/live.json
// PLAN consumes diningProcess.json. Every pose is fixed at walking height
// and checks actual rays to registered service hardware.
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {Works,library} from '../terrace/load.mjs'
const {inventory,furnish}=await library('../urban/fittings.ts')
const {forecourt}=await library('layers/forecourt.ts')
const {address,building}=await library('../urban/chart.ts')
const {streetPlan}=await library('projectors/plan.ts')
const {interchanges}=await library('mobility/interchanges.ts')
const {sub,dot,cross,unit}=await library('../vessel/geometry.ts')
const signed=JSON.parse(readFileSync(process.argv[2],'utf8'))
const city=signed.capital??signed.site.capital
const [gx,gz,,,,,code]=city.gate
const theme=['alpine','badlands','ice'][code],town=['range','copper','frost'][code]
if(process.env.THEMES)assert(process.env.THEMES.split(',').includes(theme),'seatplan climate mismatch')
const street=streetPlan(city),kit=inventory(theme),turns=[1,0,-1,0]
interchanges(street)
const {abs,min,max,hypot,atan}=Math
const plans=[],diagnostic=[],poses=new Set(),failures={}
const round=p=>p.map(v=>+v.toFixed(5))
const failure=k=>{failures[k]=(failures[k]??0)+1;return false}
function world([a,b,,,floor,,c,s],[x,y,z]){return [a+x*c+z*s,floor+y,b-x*s+z*c]}
function local([x,z,,,y,,c,s],[u,a,v]){return [(u-x)*c-(v-z)*s,a-y,(u-x)*s+(v-z)*c]}
function fixture(w,{piece:p,x,y,z,turn}){
  const a=turns[turn],b=turns[(turn+3)%4],c=w[6],s=w[7]
  const [X,Y,Z]=world(w,[x,y,z])
  return {lot:[X,Z,p.width*.5,p.depth*.5,Y,p.height,c*a-s*b,c*b+s*a],piece:p,id:p.model??p.id}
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


const rooms=new Map(),cached=new Map()
// Intersect both sides of the full installed building. Working in the
// signed drawing frame keeps far-away ward coordinates out of the ray.
function walls(item,view){
  const id=item.id
  if(rooms.has(id))return rooms.get(id)
  const t=new Works()
  item.piece.build(t,true);forecourt(t,theme,item.piece,true)
  const {pos,idx}=t.g,polys=[]
  const at=k=>pos.slice(k,k+3)
  const {front,n,range}=view
  for(let i=0;i<idx.length;i+=3){
    const a=idx[i]*3,j=idx[i+1]*3,k=idx[i+2]*3
    if(max(pos[a],pos[j],pos[k])<range[0]-1||min(pos[a],pos[j],pos[k])>range[1]+1||
      min(pos[a+1],pos[j+1],pos[k+1])>4.82||max(pos[a+1],pos[j+1],pos[k+1])<.14||
      max(n*pos[a+2],n*pos[j+2],n*pos[k+2])<front*n-2.89)continue
    const x=at(a),u=sub(at(j),x),v=sub(at(k),x),face=cross(u,v)
    polys.push({x,u,v,face})
  }
  const result={triangles:polys.length,first(eye,b){
    const d=sub(b,eye)
    let time=Infinity
    for(const {x,u,v,face} of polys){
      const det=dot(d,face)
      if(abs(det)<1e-10)continue
      const a=sub(x,eye),t=dot(a,face)/det
      if(t<.000001||t>=time)continue
      const b=cross(a,d)
      const r=dot(v,b)/det,s=-dot(u,b)/det
      if(r>=0&&s>=0&&r+s<=1)time=t
    }
    return Number.isFinite(time)?abs(d[2])*(time-1):-999
  }}
  rooms.set(id,result)
  return result
}

// Survey the actual installed returns case rather than extrapolating
// from the sign centre, which is very high and often asymmetrical.
const ice=theme==='ice',dry=theme==='badlands'
function pairOfViews(id,keys,d,equipment){
  const p=kit.entries.get(id).window
  const station=i=>p.span*((p.bars[i]+p.bars[i+1])*.5-.5)
  const [x,y,w,h,patches]=equipment(station,p)
  const targets=patches.map(([u,v,z,w,h,back])=>[-u,v,p.liner-z,w,h,back])
  const near={focus:[-x,y,p.glass+.173],w,h,d,key:keys[0],patches:targets,id}
  const high=kit.entries.get(id).height+.083
  const wide={focus:[0,high*.5,p.glass],w:p.span+1.13,h:high+.091,d:max(high*1.22,p.span*.856),
    key:keys[1],patches:targets,id}
  return [near,wide]
}
const order=[
  ...pairOfViews('pavilion STEAM PRESS',['press-roll','press-works'],2.945,u=>{
    // Spring nip, drive cheek and cloth where it wraps the front roller.
    const a=u(ice?1:dry?4:2)
    return [a,1.807,2.569,2.084,[
      [a,1.763,.289,.476,.371,.096],[a,1.154,.26,.546,.286,.144],
    ]]
  }),
  ...pairOfViews('pavilion BATHS',['basin','bath-works'],2.779,u=>{
    const a=u(1),s=dry?-1:1
    return [a,1.856,2.811,2.463,[
      [a-.167*s,1.026,.327,.244,.174,.107],
      [a+.349*s,(ice?2.201:dry?2.411:2.042)-.296,.268,.138,.29,.084],
    ]]
  }),
  ...pairOfViews('pavilion TOOL HIRE',['rebuild','hire-works'],2.883,(u,p)=>{
    const a=u(1),q=a+(ice?.172:dry?-.183:-.226)
    return [a,1.964,2.898,2.457,[
      [q,dry?1.645:p.head-.098-(ice?.435:.554),dry?.28:.236,.445,.146,.117],
      [a,.954,.259,.844,.135,.104],
    ]]
  }),
]
function lens(spec,item,w,i,others){
  const {lot}=item,{key,focus,patches}=spec
  const [x,y,z]=focus
  const corners=[-1,1].flatMap(u=>[-1,1].map(v=>[x+spec.w*u*.5,y+spec.h*v*.5,z]))
  const close=others.filter(a=>a!==item&&a.lot[4]<lot[4]+4.23&&a.lot[4]+a.lot[5]>lot[4]+.58&&
    hypot(a.lot[0]-lot[0],a.lot[1]-lot[1])<hypot(lot[2],lot[3])+hypot(a.lot[2],a.lot[3])+16)
  for(const gain of [1,1.163,.91,1.387])for(const tilt of [.365,-.441,.228,-.217,.059]){
    const d=spec.d*gain,eye=[x+d*tilt,1.65,z-d],from=world(lot,eye),at=world(lot,focus),here=local(w,from)
    if(abs(here[0])>w[2]-.372||abs(here[2])>w[3]-.372||abs(here[1]-1.65)>.086||
      -eye[2]<lot[3]+.169){failure(key+' off street');continue}
    const f=unit(sub(focus,eye)),r=unit(cross([0,1,0],f)),up=cross(f,r)
    let fov=.556
    const safety=corners.map(p=>world(lot,p))
    for(const p of corners){
      const a=sub(p,eye)
      fov=max(fov,2*atan(1.057*max(abs(dot(a,r))/1.674,abs(dot(a,up)))/dot(a,f)))
    }
    if(fov>1.173){failure(key+' crops');continue}
    if(close.some(a=>inBox(a.lot,from,from,.322)||safety.some(v=>inBox(a.lot,from,v,.034)))){
      failure(key+' neighbor');continue
    }
    const mesh=walls(item,{n:-1,front:item.piece.window.glass,range:[-lot[2],lot[2]]})
    const cache=key+'/'+gain+'/'+tilt
    const coverage=cached.get(cache)??[]
    if(!coverage.length)for(const [u,v,q,width,height,reach] of patches){
      let hits=0
      for(let j=-3;j<=3;j++)for(let k=-2;k<=2;k++){
        const depth=mesh.first(eye,[u+j*width/6,v+k*height/4,q])
        if(abs(depth)<reach)hits++
      }
      coverage.push(hits)
    }
    cached.set(cache,coverage)
    const limits=[20,19]
    if(coverage.some((c,j)=>c<limits[j])){failure(key+' hidden '+coverage.join('/'));continue}
    const name=town+'-process-'+key
    plans.push({name,from:round(from),at:round(at),fov:+fov.toFixed(5),metric:true,wait:178})
    diagnostic.push({name,owner:item.id,ward:i,lot:round(lot),eye:round(eye),coverage,total:35,
      triangles:mesh.triangles,height:+here[1].toFixed(5)})
    poses.add(key)
    return true
  }
}
const rows=[]
for(const [i,w] of street.wards.entries())if(w[9]){
  const rank=min(w[9],16)*.62+min(210,w[2],w[3])*.051-min(15,hypot(w[0]-gx,w[1]-gz)/1620)
  rows.push({i,w,rank})
}
rows.sort((a,b)=>b.rank-a.rank)
for(const {w,i} of rows){
  const all=furnish(w,street,kit).filter(o=>o.y<17).map(s=>fixture(w,s))
  const targets=all.filter(t=>order.some(o=>o.id===t.id&&!poses.has(o.key)))
  if(!targets.length)continue
  for(let j=w[8];j<w[8]+w[9];j++){
    const a=address(street,j)
    if(a[4])all.push({lot:building(w,a)})
  }
  for(const item of targets)for(const o of order)
    if(o.id===item.id&&!poses.has(o.key))lens(o,item,w,i,all)
  if(poses.size===order.length)break
}
const missing=order.map(o=>o.key).filter(k=>!poses.has(k))
console.log(JSON.stringify({theme,missing,rejected:failures,diagnostic},null,2))
writeFileSync('diningProcess.json',JSON.stringify(plans,null,2)+'\n')
writeFileSync('diningProcess-survey.json',JSON.stringify(diagnostic,null,2)+'\n')
assert.equal(missing.length,0)
