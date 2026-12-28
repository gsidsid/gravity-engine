// Hosted Node 24. Isolate the physical upper containment on both
// carriageway edges, 25 m above the contact check's ground plane.
import {readFileSync} from 'node:fs'
import {Works,library} from '../terrace/load.mjs'
import {capture} from '../terrace/check.mjs'
import {skins} from '../terrace/skins.mjs'
import {islands} from '../infrastructure/contact.mjs'
const {add,sub,cross,mul,dot}=await library('../vessel/geometry.ts')
const {grade,elevation}=await library('orbits/grade.ts')
const {fairing}=await library('orbits/fairing.ts')
const {containment}=await library('orbits/containment.ts')
const {incident,roll,routeKey}=await library('mobility/abrasion/places.ts')
const {orbits}=await library('orbits/survey.ts')
const {radialCut,radialGates}=await library('mobility/interlock.ts')
const {streetPlan}=await library('projectors/plan.ts')
const themes=(process.env.THEMES||'alpine,ice,badlands').split(',')
const flags=new Set()
const fail=(key,info)=>{
  if(!flags.has(key)&&flags.size<50)console.log('FAIL',key,info)
  flags.add(key)
}
const pt=(a,i)=>a.slice(3*i,3*i+3)
const text=q=>q.map(v=>+v.toFixed(6))
const centre=p=>mul(add(p.low,p.high),.5)
const part=p=>p.method+'('+text(centre(p)).join(',')+')'
const budget={}
let calls=0,arms=0,joints=0,rays=0,bent=0,spliced=0,faces=0,near=0
const key=a=>routeKey(Math.floor(a.x/631),Math.floor(a.z/631))
const pitch=theme=>theme==='ice'?4.9:theme==='badlands'?5.7:6.8
const count=(a,theme)=>Math.max(1,Math.round(a.length/pitch(theme)))
const event=(theme,a)=>theme==='ice'||count(a,theme)<3?undefined:
  incident(theme,key(a),a.station+.5*a.length,a.length,4,0)

function optical(t,eye,ray){
  const [u,v]=[sub(t.b,t.a),sub(t.c,t.a)],q=cross(ray,v),d=dot(u,q)
  if(Math.abs(d)<1e-12)return
  const o=sub(eye,t.a),n=cross(o,u)
  const a=dot(o,q)/d,b=dot(ray,n)/d,h=dot(v,n)/d
  if(a>=0&&b>=0&&a+b<=1&&h>1e-7&&h<.999997)return h
}
function sight(id,parts,glass,origin,road,a,s){
  const p=centre(glass),u=[a.dx,0,a.dz],n=[-s*a.dz,0,s*a.dx]
  const lane=sub(p,mul(n,dot(p,n)-3.76))
  for(const range of [5.27,12.6]){
    const eye=sub(lane,mul(u,range))
    eye[1]=elevation(road,eye[0]+origin[0],eye[2]+origin[2])-origin[1]+1.654
    const targets=[p,add(p,mul(sub(glass.tris[0].a,p),.33)),add(p,mul(sub(glass.tris[1].b,p),.29))]
    for(const target of targets){
      const ray=sub(target,eye)
      const hit=parts.find(q=>q!==glass&&q.low.every((x,i)=>x<=Math.max(eye[i],target[i])
        &&q.high[i]>=Math.min(eye[i],target[i]))&&q.tris.some(t=>optical(t,eye,ray)!==undefined))
      if(hit)fail(id+' aperture',[text(eye),part(glass),part(hit)])
      rays++
    }
  }
}

// Compare a dent directly with its specified maximum displacement, not
// an approximate bounding box that would also pass an untouched rail.
function incidentAt(id,theme,a,s,work,points,hit){
  if(!hit||hit.hand!==s||hit.damage==='none')return
  const period=a.length/count(a,theme)
  const r=i=>roll(hit.seed,i),at=(1+Math.floor(r(60)*(count(a,theme)-1)))*period
  const middle=at+(r(33)-.5)*.12*period,span=period*(.256+.09*r(35))
  const dry=theme==='badlands'
  const has=p=>points.some(q=>Math.hypot(...sub(q,p))<.00005)
  if(hit.damage==='dent'){
    const x=middle+(s>0?.09:.07)*span
    const w=(dry?6.317:6.343)+(dry?.122:.066)*(.58+.42*r(37))
    const h=(dry?2.095:2.058)-(dry?.048:.031)*(.55+.45*r(38))
    const point=work.position(x/a.length,s*w,h)
    if(!has(point))fail(id+' missing strike',text(point))
    bent++
  }else{
    // Both ends of the replacement panel are cut from the original
    // stock. Check the old and new folds meet the same two cut stations.
    for(const x of [middle-span,middle+span]){
      const point=work.position(x/a.length,s*(dry?6.058:6.104),dry?2.032:1.953)
      if(!has(point))fail(id+' replacement drift',text(point))
    }
    spliced++
  }
}
function draw(theme,tag,{a,b},s,lod,measure=false){
  const id=[theme,tag,s,lod].join('/'),w=new Works(),done=capture(w),g=w.g
  const origin=[a.x,a.y-25,a.z],road=grade(a,b),work=fairing(w,a,b,origin,road,lod,false)
  containment(w,theme,lod,a,b,s,work)
  const parts=done(),length=a.length,N=count(a,theme)
  if(!parts.length)return fail(id+' empty')
  const groups=islands(g,parts)
  for(const group of groups)fail(id+' airborne',group.slice(0,4).map(part))
  for(const issue of skins(g,parts))fail(id+' coplanar',issue)
  const t=g.idx.length/3,points=Array.from({length:g.pos.length/3},(_,i)=>pt(g.pos,i))
  const u=[a.dx,0,a.dz],n=[-a.dz*s,0,a.dx*s]
  if(![g.norm,g.idx,g.pos,g.tint,g.finish,g.uv].every(a=>a.every(Number.isFinite)))fail(id+' invalid buffers')
  for(const [x,y,z] of points){
    const h=y+origin[1]-elevation(road,x+a.x,z+a.z),d=dot([x,y,z],n)
    const l=x*Math.cos(a.tangent)+z*Math.sin(a.tangent)
    const r=(b.x-a.x-x)*Math.cos(b.tangent)+(b.z-a.z-z)*Math.sin(b.tangent)
    if(l<-.0001||r<-.0001||d<5.7789||d>6.5411||h<1.14||h>2.3401)
      fail(id+' certified envelope',text([x,y,z,h,d,l,r]))
  }
  for(let k=0;k<g.idx.length;k+=3){
    const ids=g.idx.slice(k,k+3),[a,b,c]=ids.map(i=>points[i]),normal=cross(sub(b,a),sub(c,a))
    if(Math.hypot(...normal)<1e-10||ids.some(i=>dot(pt(g.norm,i),normal)>=0))fail(id+' winding',text(a))
    faces++
  }
  // Every occupied socket bites into the coping. Test hub coordinates,
  // not just that one shoe reaches the surface on the entire assembly.
  for(let i=0;i<N;i++){
    if(!lod&&i%4!==Math.min(1,N-1))continue
    const foot=work.position((i+.5)/N,s*6.22,1.276)
    if(!parts.some(p=>p.method==='box'&&p.low[1]<foot[1]&&p.high[1]>foot[1]
      &&Math.abs(dot(sub(centre(p),foot),u))<.045))fail(id+' missing foot',[i,text(foot)])
    arms++
  }
  if(lod===2){
    const glass=parts.filter(p=>p.method==='face'&&p.end-p.start===4&&
      [64,69,70].includes(g.finish[p.start*2+1])&&dot(pt(g.norm,p.start),u)<-.81)
    if(glass.length!==N)fail(id+' missing reflector',[N,glass.length])
    for(const p of glass){
      if(g.finish[p.start*2+1]===70)joints++
      if(measure)sight(id,parts,p,origin,road,a,s)
    }
    near++
  }
  if(lod)incidentAt(id,theme,a,s,work,points,event(theme,a))
  if(measure){
    const level=(budget[theme]??=[[0,0],[0,0],[0,0]])[lod]
    level[0]+=t;level[1]+=N
  }
  calls++
}
function run(theme,name,span,measure=false){
  for(const s of [-1,1])for(const lod of [0,1,2])draw(theme,name,span,s,lod,measure)
}
function chord(length,rise,station,turn=0,heading=.621){
  const dx=Math.cos(heading),dz=Math.sin(heading)
  const a={x:8453.17,y:722.91,z:-1512.061,dx,dz,tangent:heading-turn,length,station}
  const b={...a,x:a.x+length*dx,z:a.z+length*dz,y:a.y+length*rise,tangent:heading+turn,station:station+length}
  return {a,b}
}
for(const theme of themes){
  // Explicitly cover horizontal faces, grade extremes and opposite
  // deflections. Use different maintenance seeds for the sign of grade.
  for(const [i,rise] of [0,-.104,.093,0,.069].entries()){
    const span=chord(112.73,rise,15.23+i*123.2,0,i?.621:0)
    for(let trial=0;trial<48&&(event(theme,span.a)?.damage??'none')!=='none';trial++)span.a.station+=210.28
    span.b.station=span.a.station+span.a.length
    run(theme,'plain'+i,span,true)
  }
  run(theme,'tight',chord(10.89,-.094,23.67,.0398))
  run(theme,'curve',chord(104,.082,13381.22,-.0549,-3.14))
  if(theme!=='ice'){
    const need=new Set(['dent/-1','dent/1','splice/-1','splice/1'])
    for(let i=0;i<30000&&need.size;i++){
      const span=chord(54.28,.058,71.4+i*175)
      const hit=event(theme,span.a),name=hit&&hit.damage+'/'+hit.hand
      if(need.delete(name))run(theme,name,span)
    }
    if(need.size)fail(theme+' missing event sample',[...need])
  }
}
for(const path of process.argv.slice(2)){
  const data=JSON.parse(readFileSync(path,'utf8')),city=streetPlan(data.capital??data)
  const {loops}=orbits(city)
  radialGates(city,loops)
  const [gx,gz,gy,,gc,gs,region]=city.gate
  const theme=['alpine','badlands','ice'][region],tag=['range','copper','frost'][region]
  const selected=new Map(),damage={none:0,splice:0,dent:0},views=[]
  let meters=0
  for(const route of loops)for(const span of route.spans){
    const {a,b}=span
    if(a.opening||radialCut(a,-1)||radialCut(a,1)||a.length<7)continue
    const hit=event(theme,a),name=hit?.damage??'none'
    damage[name]++
    meters+=a.length*2
    if(a.length<23||span.web)continue
    const d=Math.hypot(a.x-gx,a.z-gz)
    if((selected.get(name)?.d??Infinity)<=d)continue
    selected.set(name,{span,d,s:hit?.hand??1})
  }
  for(const [name,{span,s}] of selected){
    const {a,b}=span,road=grade(a,b),work=fairing(new Works(),a,b,[gx,gy,gz],road,2,false)
    const period=a.length/count(a,theme),ev=event(theme,a)
    let x=(Math.floor(count(a,theme)/2)+.5)*period
    if(ev&&name!=='none')x=(1+Math.floor(roll(ev.seed,60)*(count(a,theme)-1)))*period
    const gate=(offset,y,z)=>{
      const [x0,h,z0]=work.position((x+offset)/a.length,s*z,y)
      return text([x0*gc-z0*gs,h,z0*gc+x0*gs])
    }
    views.push([tag+'-guard-'+name,gate(-2.74,1.714,4.856),gate(.376,1.736,6.202),.64])
    if(name==='none')views.push([tag+'-guard-road',gate(-5.11,1.684,3.81),gate(3.16,1.696,5.971),.731])
    run(theme,name+'/'+path,span)
  }
  console.log(theme,path,'length',Math.round(meters),'incident count',damage,'guardViews',JSON.stringify(views))
}
for(const [name,levels] of Object.entries(budget)){
  const rate=levels.map(([t,n])=>+(t/n).toFixed(3))
  console.log(name,'triangles per bay on straight sections',rate)
  if(rate[0]>5||rate[1]>24||rate[2]>188)fail(name+' cost',rate)
}
if(!near||!joints||!rays)fail('unexercised drawings')
console.log({calls,near,faces,arms,joints,bent,spliced,rays,issues:flags.size})
if(flags.size&&process.env.STRICT!=='0')process.exitCode=1
