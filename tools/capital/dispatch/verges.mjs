// Hosted Node. Exercise actual joints on both test layouts. The guard
// section and the painted layer have independent acceptance criteria.
import {readFileSync} from 'node:fs'
import {Works,library} from '../terrace/load.mjs'
import {capture} from '../terrace/check.mjs'
import {skins} from '../terrace/skins.mjs'
import {islands} from '../infrastructure/contact.mjs'
const {orbits}=await library('orbits/survey.ts')
const {wearing}=await library('orbits/steel.ts')
const {containment}=await library('orbits/containment.ts')
const {notices,deflections}=await library('orbits/advance.ts')
const {braking,deposits,paintedLanes}=await library('orbits/surfacing.ts')
const {radialGates,radialCut}=await library('mobility/interlock.ts')
const {streetPlan}=await library('projectors/plan.ts')
const {dot,cross,sub}=await library('../vessel/geometry.ts')
const {prepareWorks}=await library('../port/prepared.ts')
const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
const key=p=>p.map(v=>+v.toFixed(6)).join(',')
const point=(a,i)=>a.slice(3*i,3*i+3)
const name=p=>p.method+' '+key(p.low.map((v,i)=>(v+p.high[i])*.5))
const errors=new Set()
function fail(label,p=''){
  if(!errors.has(label)&&errors.size<38)console.log('FAIL',label,p)
  errors.add(label)
}
let cases=0,built=0,sampled=0
function check(w,parts,label,scan=true){
  const g=w.g,n=g.idx.length/3,seen=new Set()
  if(![g.pos,g.norm,g.tint,g.finish,g.uv].every(a=>a.every(Number.isFinite)))fail(label+' streams')
  for(let i=0;i<g.idx.length;i+=3){
    const ids=g.idx.slice(i,i+3),v=ids.map(j=>point(g.pos,j))
    const c=cross(sub(v[1],v[0]),sub(v[2],v[0]))
    if(Math.hypot(...c)<1e-10||ids.some(j=>dot(c,point(g.norm,j))>=0))fail(label+' winding',v)
    const hash=v.map(key).sort().join('/')
    if(seen.has(hash))fail(label+' repeat',hash)
    seen.add(hash)
  }
  if(scan){
    const overlap=skins(g,parts)
    if(overlap.length)fail(label+' planes',overlap.slice(0,3))
  }
  built+=n
  cases++
}
function straight(theme,lod){
  const a={station:0,length:47.25,x:0,z:0,y:0,dx:1,dz:0,tangent:0}
  const b={...a,x:a.length,station:a.length}
  const w=new Works(),done=capture(w)
  const cut=(mark,v,h)=>[mark.x,h,v]
  const label=theme+'/'+lod
  for(const s of [-1,1]){
    w.g.box([0,0,1],[a.length*.5,.63,s*6.24],[a.length,1.292,.326])
    containment(w,theme,lod,a,b,s,cut)
  }
  const parts=done()
  check(w,parts,label+'/fence')
  if(lod){
    const loose=islands(w.g,parts)
    if(loose.length)fail(label+' detached',loose.slice(0,3).map(q=>q.slice(0,2).map(name)))
    for(let i=0;i<w.g.pos.length/3;i++){
      const [x,y,z]=point(w.g.pos,i)
      if(y>2.34||x<0||x>a.length||Math.abs(Math.abs(z)-6.16)>.38)fail(label+' rail space',[x,y,z])
    }
  }
  const span=new Works(),scan=capture(span)
  wearing(span,theme,[{a,b}], [0,0,0],lod)
  check(span,scan(),label+'/complete')
  const bake=prepareWorks(span,false,lod!==0)
  let step=bake.next()
  while(!step.done)step=bake.next()
  const out=step.value
  if(!out.data.indices.length||out.optical||!out.data.position.every(Number.isFinite))fail(label+' upload')
  console.log(label,out.data.indices.length/3,'triangles')
}
for(const theme of themes)for(const lod of [0,1,2])straight(theme,lod)
for(const path of process.argv.slice(2)){
  const data=JSON.parse(readFileSync(path,'utf8')),city=streetPlan(data.capital??data)
  const {loops}=orbits(city),gates=radialGates(city,loops)
  const [gx,gz,gy,,gc,gs,region]=city.gate,theme=['alpine','badlands','ice'][region]
  const tag=['range','copper','frost'][region]
  const views=new Map()
  let depositsSeen=0,joints=0,markings=0,guarded=0,turnouts=0,arms=0
  for(const [i,route] of loops.entries()){
    const {spans,marks,length}=route
    const bends=deflections(route)
    braking(marks,length,bends.map(r=>r.start))
    const signs=notices(route,gates,i)
    const covered=new Set()
    for(const {a,b} of spans){
      const p=(u,h,k)=>{
        const x=a.x+u*a.dx-k*a.dz-gx,z=a.z+u*a.dz+k*a.dx-gz
        return [x*gc-z*gs,a.y+h-gy,x*gs+z*gc].map(v=>+v.toFixed(6))
      }
      const lens=(id,from,at,fov)=>{
        const d=Math.hypot(a.x-gx,a.z-gz)
        if(d<(views.get(id)?.d??Infinity))views.set(id,{d,frame:[tag+'-'+id,from,at,fov]})
      }
      const validate=(m,x,h,z,dx,dz,s=0)=>{
        if(x<-.001||x+dx>a.length+.001||dz<=0||dx<=0||h<=0||
          Math.max(Math.abs(z),Math.abs(z+dz),Math.abs(z+s),Math.abs(z+s+dz))>=5.96)fail(path+' marking bounds',[x,h,z,dx,dz,s])
        if(h===.002)joints++
        markings++
      }
      paintedLanes(a,validate,2)
      let total=0
      deposits(a,(...args)=>{total++;validate(...args)},2)
      if(total){
        depositsSeen++
        if(a.length>24){
          const fwd=a.length*.32
          lens('scars',p(fwd-12,3.85,-2.1),p(fwd+3,0,-.6),.946)
        }
      }
      if(a.length>38&&!a.opening&&!radialCut(a,1)&&!radialCut(a,-1)){
        lens('edge',p(3,1.96,4.22),p(13,1.41,6.086),.667)
      }
      const ramp=radialCut(a,-1)||radialCut(a,1)
      const label=ramp?'arm':a.opening?'slip':total?'brake':a.t!=null?'reverse':
        Math.abs(a.y-b.y)>.14?'grade':a.length>150?'long':'ordinary'
      if(a.opening)turnouts++
      if(ramp)arms++
      guarded++
      if(covered.has(label)&&!ramp)continue
      if(a.length>260&&!ramp)continue
      covered.add(label)
      for(const lod of [0,1,2]){
        const w=new Works(),take=capture(w)
        wearing(w,theme,[{a,b}],[a.x,a.y,a.z],lod)
        const parts=take()
        check(w,parts,theme+'/'+i+'/'+label+'/'+lod,a.length<128)
        sampled++
      }
    }
    if(signs.length===0)fail(path+' unsignalled',i)
  }
  console.log(theme,path,{depositsSeen,joints,markings,guarded,turnouts,arms})
  if(!markings||!joints||!guarded||!turnouts)fail(path+' empty')
  if(path.endsWith('live.json'))console.log('edgeViews',JSON.stringify([...views.values()].map(v=>v.frame)))
}
console.log({cases,built,sampled,errors:errors.size})
if(errors.size&&process.env.STRICT!=='0')process.exitCode=1
