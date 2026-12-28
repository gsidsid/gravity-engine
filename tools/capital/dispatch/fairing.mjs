// Node 24 on the hosted runner. Exercise generated steel and tread without
// a renderer. Optional live.json arguments measure whole, installed rings.
import {readFileSync} from 'node:fs'
import {Works,library} from '../terrace/load.mjs'
import {capture} from '../terrace/check.mjs'
import {skins} from '../terrace/skins.mjs'
import {islands} from '../infrastructure/contact.mjs'
const {cross,dot,sub}=await library('../vessel/geometry.ts')
const {wearing}=await library('orbits/steel.ts')
const {offset}=await library('orbits/alignment.ts')
const {grade,elevation}=await library('orbits/grade.ts')
const {fairing,edgeTravel}=await library('orbits/fairing.ts')
const {containment}=await library('orbits/containment.ts')
const {radialCut,radialGates}=await library('mobility/interlock.ts')
const {orbits}=await library('orbits/survey.ts')
const {deflections,notices}=await library('orbits/advance.ts')
const {braking}=await library('orbits/surfacing.ts')
const {streetPlan}=await library('projectors/plan.ts')
const themes=(process.env.THEMES||'alpine,ice,badlands').split(',')
const errors=new Set(),probe=new Works()
const pos=(a,i)=>a.slice(3*i,3*i+3)
const near=(a,b,e=1e-6)=>Math.abs(a-b)<e
const fail=(s,info)=>{
  if(!errors.has(s)&&errors.size<25)console.log('FAIL',s,info)
  errors.add(s)
}
const locked=a=>!!(a.opening||radialCut(a,-1)||radialCut(a,1))
const zero=a=>[a.x,a.y,a.z]
const original=(a,b,f,w)=>{
  const x0=a.x-w*Math.sin(a.tangent),x1=b.x-w*Math.sin(b.tangent)
  const z0=a.z+w*Math.cos(a.tangent),z1=b.z+w*Math.cos(b.tangent)
  return [x0+(x1-x0)*f,z0+(z1-z0)*f]
}
let draws=0,tyres=0,sockets=0,rails=0,seats=0,maxEdge=0,maxAngle=0,maxLod=0
const metric=[0,0,0],tally=[0,0,0]
function cuts({a,b},label){
  const road=grade(a,b),through=locked(a)
  const origin=zero(a)
  const plans=[0,1,2].map(l=>fairing(probe,a,b,origin,road,l,through))
  const [low,mid,high]=plans
  for(const [l,plan] of plans.entries()){
    tally[l]+=plan.rows.length-1
    if(plan.rows.length>2&&(through||Math.max(Math.abs(a.dz*Math.cos(a.tangent)-a.dx*Math.sin(a.tangent)),
      Math.abs(a.dz*Math.cos(b.tangent)-a.dx*Math.sin(b.tangent)))<1e-5))fail(label+' unlocked or oversplit',a.station)
  }
  if(mid.rows.length!==high.rows.length)fail(label+' LOD count',a.station)
  for(const {f} of high.rows)for(const w of [-6.4,0,6.4]){
    const [x,z]=original(a,b,f,w)
    const at=high.position(f,w,0)
    const shift=Math.hypot(x-a.x-at[0],z-a.z-at[2])
    const jump=Math.hypot(...sub(low.position(f,w,0),at))
    maxLod=Math.max(jump,maxLod)
    maxEdge=Math.max(shift,maxEdge)
    if(shift>edgeTravel+1e-7||jump>edgeTravel+.0001)fail(label+' margin',[a.station,f,w,shift,jump])
    if(Math.hypot(...sub(mid.position(f,w,0),at))>1e-6)fail(label+' near transition',a.station)
    if(f!==0&&f!==1)continue
    sockets++
    const k=f?b:a,t=high.basis(f)
    if(shift>1e-7||!near(at[1],k.y-a.y)||!near(t[0],Math.cos(k.tangent))||!near(t[2],Math.sin(k.tangent)))
      fail(label+' seat',[a.station,f,w])
    if(through)continue
    const q=high.position(high.rows[f?high.rows.length-2:1].f,w,0)
    const [u,,v]=f?sub(at,q):sub(q,at)
    const angle=Math.abs(Math.atan2(t[0]*v-t[2]*u,t[0]*u+t[2]*v))
    maxAngle=Math.max(maxAngle,angle)
    if(angle>.01746)fail(label+' cut kink',[a.station,f,w,angle])
  }
}
function hit([x,z],[p,q,r]){
  const u=q[0]-p[0],v=q[2]-p[2],h=r[0]-p[0],k=r[2]-p[2],d=u*k-h*v
  if(Math.abs(d)<1e-13)return
  const s=((x-p[0])*k-(z-p[2])*h)/d,t=(u*(z-p[2])-v*(x-p[0]))/d
  if(s>=-1e-7&&t>=-1e-7&&s+t<=1.0000001)return p[1]+(q[1]-p[1])*s+(r[1]-p[1])*t
}
function run(span,theme,lod,key){
  const {a,b}=span,w=new Works(),finish=capture(w),g=w.g
  const id=[key,theme,lod].join('/'),origin=zero(a),road=grade(a,b)
  const head=theme==='ice'?2.194:theme==='badlands'?2.121:2.108
  wearing(w,theme,[span],origin,lod)
  const parts=finish(),hits=skins(g,parts),floor=[],seams=new Set()
  metric[lod]+=g.idx.length/3
  if(hits.length)fail(id+' overlap',hits.slice(0,3))
  if(lod&&!span.web){
    const uprights=parts.filter(p=>p.method==='loft'&&near(p.high[1]-p.low[1],7.158))
    if(uprights.length!==2*Math.max(1,Math.round(a.length/17)))fail(id+' missing uprights',uprights.length)
    for(const p of uprights){
      for(let j=p.start;j<p.end;j++){
        const [x,y,z]=pos(g.pos,j),h=y+a.y-elevation(road,x+a.x,z+a.z)
        const toe=near(y,p.low[1])
        if(toe?h< -8.213||h> -7.82:h< -1.06||h> -.64)fail(id+' girder seat',[x,y,z,h])
      }
      seats++
    }
  }
  if(![g.pos,g.idx,g.norm,g.finish,g.tint,g.uv].every(a=>a.every(Number.isFinite)))fail(id+' streams')
  if(!lod){
    const stock=new Float32Array(g.pos.length/3*4)
    w.chartStock(g.pos,stock)
    for(let i=1;i<stock.length;i+=4)if(!(stock[i]>0&&stock[i]<16777216))fail(id+' packing',stock[i])
  }
  for(let i=0;i<g.idx.length;i+=3){
    const abc=g.idx.slice(i,i+3),v=abc.map(j=>pos(g.pos,j)),m=abc[0]*2
    const n=cross(sub(v[1],v[0]),sub(v[2],v[0]))
    if(Math.hypot(...n)<1e-10||abc.some(j=>dot(n,pos(g.norm,j))>=0))fail(id+' normals',v)
    if(g.finish[m+1]===76&&g.finish[m]===.801&&v.every(([x,y,z])=>near(y,elevation(road,a.x+x,a.z+z)-a.y)))floor.push(v)
  }
  for(let j=0;j<g.pos.length;j+=3){
    const [x,y,z]=g.pos.slice(j,j+3),h=y+a.y-elevation(road,x+a.x,z+a.z)
    if(h<.08)continue
    const side=z*a.dx-x*a.dz,d=Math.abs(side),hand=Math.sign(side)
    if(a.opening&&side<0){
      // The TWO existing six-lane divider end caps belong on the
      // exact terminal planes. Their hazard paint stands 19 mm proud.
      const u=x*a.dx+z*a.dz,station=Math.min(Math.abs(u),Math.abs(a.length-u))
      const host=offset-d
      const end=near(station,0)&&near(h,1.34)&&(near(host,12.65)||near(host,13.04))
      const hazard=near(station,.019)&&h<=1.20701&&(near(host,12.69)||near(host,12.977))
      if(!end&&!hazard)fail(id+' merge blocked',[x,y,z,station,host])
      continue
    }
    if(d<5.779-1e-5||d>6.541+.0001||h>2.34+.001)fail(id+' envelope',[x,y,z,d,h])
    if(!near(h,head,.0001))continue
    for(const [k,t] of [a,b].entries()){
      if(Math.abs((x+a.x-t.x)*Math.cos(t.tangent)+(z+a.z-t.z)*Math.sin(t.tangent))<.0001)seams.add(hand+':'+k)
    }
  }
  for(const hand of [-1,1]){
    const gap=radialCut(a,hand)
    if(a.opening&&hand<0||gap)continue
    for(const k of [0,1])if(!seams.has(hand+':'+k))fail(id+' rail end',[hand,k])
  }
  for(const f of [.013,.09,.28,.5,.743,.92,.989])for(const width of [-4.92,-3.76,-1.09,0,1.09,3.76,4.92]){
    const [x,z]=original(a,b,f,width)
    const y=elevation(road,x,z)-a.y
    if(!floor.some(t=>near(hit([x-a.x,z-a.z],t),y,.00005)))fail(id+' tyre',[f,width,y,floor.length])
    tyres++
  }
  if(!locked(a)){
    // Draw just one side above ground to keep the real airborne contact
    // test independent of the deliberate 2–24 mm paint/decal offsets.
    const kit=new Works(),done=capture(kit)
    const work=fairing(kit,a,b,[a.x,a.y-25,a.z],road,lod,false)
    containment(kit,theme,lod,a,b,1,work)
    const hardware=done(),loose=islands(kit.g,hardware)
    if(!hardware.some(p=>p.method==='box'))fail(id+' no shoes')
    if(loose.length)fail(id+' detached',loose.slice(0,3).map(r=>r.slice(0,2).map(p=>[p.method,p.low])))
    rails++
  }
  draws++
}
function sample(key,length,heading,incoming,outgoing,rise,web=false,open=false){
  const dx=Math.cos(heading),dz=Math.sin(heading)
  const a={x:-10019.24,z:6802.452,y:825.6,tangent:heading+incoming,station:14.332,length,dx,dz}
  if(open){a.opening={};a.t=-55}
  const b={...a,x:a.x+length*dx,z:a.z+length*dz,y:a.y+rise*length,tangent:heading+outgoing,
    station:a.station+length,opening:undefined,t:open?55:undefined}
  const span={a,b,web:web?{start:true,end:true}:undefined}
  cuts(span,key)
  for(const theme of themes)for(let lod=0;lod<3;lod++)run(span,theme,lod,key)
}
sample('tangent',123,.7,0,0,.06)
sample('r137',10.89,.16,-.0398,.0398,.093)
sample('r948',104,-3.14,.0549,-.0549,-.104)
sample('inflection',49,1.34,.037,.047,.05,true)
sample('merge',110,.541,0,0,0,false,true)
for(const path of process.argv.slice(2)){
  const data=JSON.parse(readFileSync(path,'utf8')),city=streetPlan(data.capital??data)
  const {loops}=orbits(city),gates=radialGates(city,loops)
  const [gx,gz,gy,,gc,gs,region]=city.gate
  const theme=['alpine','badlands','ice'][region],tag=['range','copper','frost'][region]
  const cameras=new Map(),sampled=new Set()
  for(const [i,route] of loops.entries()){
    const signs=notices(route,gates,i),targets=deflections(route).map(b=>b.start)
    braking(route.marks,route.length,targets)
    let curves=0,open=0
    for(const span of route.spans){
      const {a,b}=span
      cuts(span,tag+'/'+i)
      const turn=Math.atan2(Math.sin(b.tangent-a.tangent),Math.cos(b.tangent-a.tangent))
      if(Math.abs(turn)>.001)curves++
      if(locked(a))open++
      const kind=radialCut(a,-1)||radialCut(a,1)?'radial':a.opening?'join':
        span.web?'steel':Math.abs(turn)>.055?(a.length<14?'short':'long'):''
      if(kind&&!sampled.has(kind)){
        sampled.add(kind)
        for(const lod of [0,1,2])run(span,theme,lod,tag+'/'+kind)
      }
      if(!['short','long'].includes(kind)||locked(a))continue
      const d=Math.hypot(a.x-gx,a.z-gz),hand=-Math.sign(turn)
      const camera=(name,from,at,fov)=>{
        if((cameras.get(name)?.d??Infinity)<=d)return
        const p=([u,h,v])=>{
          const x=a.x+u*a.dx-v*hand*a.dz-gx,z=a.z+u*a.dz+v*hand*a.dx-gz
          return [x*gc-z*gs,a.y+u*(b.y-a.y)/a.length+h-gy,z*gc+x*gs].map(n=>+n.toFixed(4))
        }
        cameras.set(name,{d,v:[tag+'-'+name,p(from),p(at),fov]})
      }
      if(kind==='short'){
        camera('coping',[.32,1.643,4.13],[6.21,1.536,6.13],.713)
        camera('reverse-road',[-16.9,8.34,2.12],[16.4,.97,.75],.823)
      }else camera('long-rail',[-6.75,3.16,10.03],[14.7,.35,5.88],.668)
    }
    console.log(tag,i,'spans',route.spans.length,'turns',curves,'fixed',open,'signs',signs.length)
  }
  if(!loops.length)fail(tag+' no loops')
  console.log('fairingViews',JSON.stringify([...cameras.values()].map(p=>p.v)))
}
console.log('cuts by detail',tally,'tris',metric,'max edge mm',+(maxEdge*1000).toFixed(3),
  'max far swap mm',+(maxLod*1000).toFixed(3),'max endpoint error deg',+(maxAngle*180/Math.PI).toFixed(4))
console.log('draws',draws,'tyres',tyres,'sockets',sockets,'rail contacts',rails,'seated posts',seats,'flagged',errors.size)
if(errors.size&&process.env.STRICT!=='0')process.exitCode=1
