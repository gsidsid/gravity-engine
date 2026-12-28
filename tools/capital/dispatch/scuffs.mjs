// Hosted Works proof for deliberately struck or repaired spans. The idle
// stock and bare bend profile are independently covered by camber.mjs,
// interline.mjs and fairing.mjs. No Babylon scene, no browser.
import { readFileSync } from 'node:fs'
import { Works, library } from '../terrace/load.mjs'
import { capture } from '../terrace/check.mjs'
import { skins } from '../terrace/skins.mjs'
import { islands } from '../infrastructure/contact.mjs'
const { incident,trace,routeKey,roll,altered,reach,freightDistricts }=await library('mobility/abrasion/places.ts')
const { deck }=await library('../urban/motorways/deck.ts')
const { profiles }=await library('mobility/ordinary/curvature.ts')
const { workSide }=await library('mobility/ordinary/workSide.ts')
const { route }=await library('../urban/motorways/timetable.ts')
const { approachPlan }=await library('mobility/approach.ts')
const { airport }=await library('mobility/arterial.ts')
const { lines }=await library('mobility/lines.ts')
const { interline }=await library('interline/index.ts')
const { grade }=await library('orbits/grade.ts')
const { fairing }=await library('orbits/fairing.ts')
const { orbits }=await library('orbits/survey.ts')
const { containment }=await library('orbits/containment.ts')
const { deposits,braking,paintedLanes }=await library('orbits/surfacing.ts')
const { streetPlan }=await library('projectors/plan.ts')
const { dot,sub,cross }=await library('../vessel/geometry.ts')
const { prepareWorks }=await library('../port/prepared.ts')
const { bufferBytes }=await library('layers/residency.ts')
const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
const errors=new Set(),eps=.000001
const key=p=>p.map(n=>+n.toFixed(6)).join('/')
const point=(a,i)=>a.slice(i*3,i*3+3)
function test(ok,label,p){
  if(ok)return
  if(errors.size<32&&!errors.has(label))console.log('FAIL',label,p??'')
  errors.add(label)
}
let draws=0,uploads=0,tyres=0,laneRows=0,variants=0
const samples=new Map(),mib=n=>+(n/1048576).toFixed(3)
const budgets=new Map()
function make(theme,mode,lod,bow,event){
  const w=new Works(),done=capture(w)
  if(!mode)deck(w,theme,lod,0,0,bow,event)
  else interline(w,theme,lod,mode,0,event)
  return {w,parts:done()}
}
function size(w,id){
  // prepareWorks releases all authoring buffers on completion.
  const expected=w.g.idx.length,vertices=w.g.pos.length
  const start=performance.now()
  const task=prepareWorks(w,false,true)
  let v=task.next()
  while(!v.done)v=task.next()
  const ms=performance.now()-start
  const {data}=v.value
  test(!v.value.optical&&data.indices.length===expected&&data.position.length===vertices&&
    data.position.every(Number.isFinite),id+' upload',
    [v.value.optical,data.indices.length,expected,data.position.length,vertices])
  uploads++
  return {bytes:bufferBytes(v.value),ms,tris:data.indices.length/3}
}
function check({w,parts},tag,datum,mode,shoal){
  const {pos:p,norm:n,idx}=w.g,seen=new Set()
  const ok=(a,b,c)=>test(a,tag+' '+b,c)
  const near=mode===0,half=near?18:32
  const lanes=near?[2.42,6.18,9.94]:mode===3?[3.35]:[4.5,9.9]
  const width=near?13.18:mode===3?8.25:16
  const rail=[-1,1].map(()=>new Set()),bed=[]
  let area=0
  draws++
  ok(idx.length&&[p,n,w.g.finish,w.g.uv,w.g.tint].every(a=>a.every(Number.isFinite)),'finite')
  for(let i=0;i<p.length;i+=3){
    const x=p[i],y=p[i+1],z=p[i+2],d=Math.abs(z)
    if(shoal){
      ok(d>5.779&&d<6.541,'orbit clearance',[x,y,z])
      continue
    }
    ok(Math.abs(x)<=half+eps&&d<=width+eps&&y<=(near?1.46:2.4),'envelope',[x,y,z])
    if(y>.063)for(const c of lanes)ok(Math.abs(d-c)>1.47,'traffic strike',[x,y,z])
    if(mode===2&&y> -13.99&&y< -7)ok(Math.abs(d-8)>=4.8,'metro strike',[x,y,z])
    if(Math.abs(Math.abs(x)-half)<eps&&y!==0)rail[x>0?1:0].add(key([y,z]))
  }
  for(let i=0;i<idx.length;i+=3){
    const abc=idx.slice(i,i+3),v=abc.map(j=>point(p,j))
    const c=cross(sub(v[1],v[0]),sub(v[2],v[0]))
    ok(Math.hypot(...c)>1e-10&&abc.every(k=>dot(c,point(n,k))<0),'winding',v)
    const sig=v.map(key).sort().join('|')
    ok(!seen.has(sig),'duplicate',sig)
    seen.add(sig)
    if(!shoal&&c[1]<0&&v.every(q=>q[1]===0)){area-=c[1]*.5;bed.push(v)}
  }
  if(!shoal){
    const full=4*half*(near?12.38-.44:mode===3?6.81:12.96)
    ok(Math.abs(area-full)<eps,'coverage',[area,full])
    const ends=rail.map(q=>[...q].sort().join('|'))
    ok(ends.every(e=>e===datum),'open joint',ends.map(e=>e.length))
    for(const x of [-.999,-.53,-.184,.018,.26,.71,.999].map(t=>t*half)){
      for(const lane of lanes)for(const s of [-1,1])for(const k of [-1,1]){
        const z=s*(lane+k*.89)
        const held=bed.some(([p,q,r])=>{
          const a=q[0]-p[0],b=q[2]-p[2],u=r[0]-p[0],v=r[2]-p[2],d=a*v-u*b
          const l=((x-p[0])*v-u*(z-p[2]))/d,h=(a*(z-p[2])-b*(x-p[0]))/d
          return l>=-eps&&h>=-eps&&l+h<=1+eps
        })
        ok(held,'open tyre path',[x,z]);tyres++
      }
    }
  }
  // Intermediate stations moved during manufacture. Use the final
  // deformed bounds, then prove contacts with the bearing plane raised.
  for(const part of parts)for(let k=0;k<3;k++){
    let l=Infinity,h=-Infinity
    for(let j=part.start;j<part.end;j++){
      const x=p[j*3+k]
      l=Math.min(l,x);h=Math.max(h,x)
    }
    part.low[k]=l;part.high[k]=h
  }
  const hits=skins(w.g,parts)
  ok(!hits.length,'overlap',hits.slice(0,4))
  const raised=parts.map(p=>({...p,low:p.low.map((x,i)=>x+(i===1?24:0)),high:p.high.map((x,i)=>x+(i===1?24:0))}))
  const loose=islands({idx,pos:p.map((x,i)=>x+(i%3===1?24:0))},raised)
  ok(!loose.length,'detached',loose.slice(0,4).map(g=>g.slice(0,2).map(p=>p.method+' '+key(p.low))))
}
function sample(theme,mode,lod,bow,event){
  const id=[theme,mode,lod,bow].join('/')
  if(!samples.has(id)){
    const {w}=make(theme,mode,lod,bow),p=w.g.pos,joint=new Set()
    for(let i=0;i<p.length;i+=3)if(p[i]===(mode?32:18)&&p[i+1]!==0)
      joint.add(key([p[i+1],p[i+2]]))
    samples.set(id,{...size(w,id),joint:[...joint].sort().join('|')})
  }
  const tag=id+'/'+event.scar+'/'+event.damage+'/'+event.seed
  const base=samples.get(id)
  const model=make(theme,mode,lod,bow,event)
  check(model,tag,base.joint,mode,false)
  const out=size(model.w,tag)
  const k=[theme,mode,lod].join('/')
  const stats=budgets.get(k)??{hi:0,tris:0,extra:0,time:0,draws:0}
  stats.hi=Math.max(stats.hi,out.bytes)
  stats.tris=Math.max(stats.tris,out.tris)
  stats.extra=Math.max(stats.extra,out.tris-base.tris)
  stats.time+=out.ms
  stats.draws++
  budgets.set(k,stats)
  test(out.tris-base.tris<1300,tag+' incremental triangles',out.tris-base.tris)
}
function rail(theme,lod,type){
  const length=47.3,x=862.46,z=-969.32,key=routeKey(Math.floor(x/631),Math.floor(z/631))
  for(let station=0;station<50000;station+=length){
    const site=incident(theme,key,station+length*.5,length,4,0)
    if(site?.damage!==type)continue
    const a={station,x,z,length,y:32,tangent:-.033,dx:1,dz:0}
    const b={...a,x:x+length,y:32.84,station:station+length,tangent:.024}
    const w=new Works(),done=capture(w)
    const work=fairing(w,a,b,[x,32,z],grade(a,b),lod,false)
    containment(w,theme,lod,a,b,site.hand,work)
    const tag=[theme,'orbital',lod,type,site.seed].join('/')
    check({w,parts:done()},tag,'',0,true)
    return
  }
  test(false,theme+' orbital fixture '+type)
}

function laneWear(theme){
  const marks=Array.from({length:160},(_,i)=>({station:i*13,length:13}))
  braking(marks,2080,Array.from({length:20},(_,i)=>107*i))
  const strokes=[]
  for(const a of marks){
    const put=(_,x,h,z,dx,dz,v=0)=>{
      const last=Math.max(...[z,z+dz,z+v,z+dz+v].map(Math.abs))
      test(x>=-eps&&x+dx<=13+eps&&h>0&&dx>0&&dz>0&&last<5.96,theme+' orbital strike',[x,h,z,dx,dz,v])
      laneRows++
      if(h===.01)strokes.push(key([z,dz,v]))
    }
    paintedLanes(a,put,2,theme)
    deposits(a,put,2,theme)
  }
  if(theme!=='ice')test(strokes.length>0&&new Set(strokes).size>strokes.length*.85,theme+' tyre variance',strokes.length)
}
function exercise(theme){
  const groups=theme==='ice'?['seam']:['dent','splice','patch','seam','scrub']
  const cases=new Map()
  for(let seed=1;seed<=1500&&cases.size<groups.length;seed++){
    const site=trace(theme,seed,seed%3!==0)
    const key=site.damage==='none'?site.scar:site.damage
    if(!cases.has(key))cases.set(key,site)
  }
  test(cases.size===groups.length,theme+' missing classes',[...cases.keys()])
  for(const lod of [1,2]){
    for(const mode of [0,1,2,3]){
      let j=0
      for(const site of cases.values()){
        if(mode===2&&site.damage==='none'&&theme!=='ice')continue
        const code=mode?0:[-7,6,0,-2,1][j++]
        sample(theme,mode,lod,code,{...site,hand:lod===1?-1:1})
      }
    }
    if(theme!=='ice')for(const kind of ['splice','dent'])rail(theme,lod,kind)
  }
  laneWear(theme)
  for(const [k,v] of budgets)if(k.startsWith(theme+'/'))console.log(k,{
    cases:v.draws,peakTriangles:v.tris,added:v.extra,MiB:mib(v.hi),meanBakeMs:+(v.time/v.draws).toFixed(2)})
}
// No hidden stock at startup. Verify fallback while a transient is queued,
// then request the new level and make the old one eligible for eviction.
for(const near of [162,286]){
  let asks=0,ready=false
  const load={request:(_,d)=>{asks++;test(Number.isFinite(d),'invalid distance');return ready},
    part:(key,draw,temp)=>{test(temp,'permanent stock');return key}}
  const use=d=>altered(load,'probe',d,near,()=>test(false,'eager bake'))
  test(!use(reach)&&!asks,'distant stock')
  test(!use(near-1)&&asks===1,'fallback')
  ready=true
  test(use(near)==='probe/1'&&use(near-1)==='probe/2'&&asks===3,'resolution')
}
for(const theme of themes)exercise(theme)

function inspect(city,path,theme){
  const roles=freightDistricts(city),{joins}=orbits(city)
  const [gx,gz,gy,,gc,gs,id]=city.gate
  const counts={},sites=[],cameras=new Map()
  const stats=(mode)=>counts[mode]??={all:0,worn:0,dent:0,splice:0,skid:0,freight:0}
  function record(mode,mark,x,y,z,span,tx,tz,c,s,rise=0,bow=0){
    const count=stats(mode)
    count.all++
    if(!mark)return
    count.worn++;count.freight+=+mark.freight
    if(mark.damage!=='none')count[mark.damage]++
    count.skid+=+(mark.scar==='scrub')
    test(theme!=='ice'||mark.damage==='none'&&mark.scar==='seam','frost wear',mark)
    const part={mode,x,y,z,mark}
    sites.push(part)
    const side=mark.hand
    const shoulder=mode===3?7.194:mode?14.918:12.46
    const n=mode===3||theme==='badlands'?8:10
    const bay=mode?(1+Math.floor(roll(mark.seed,60)*(n-1)))*64/n-32:
      [2,6,-2,-6,14,-14][Math.floor(roll(mark.seed,60)*(bow?4:6))]
    const lean=(roll(mark.seed,33)-.5)*.12*(mode?64/n:4)
    const rail=(bay+lean)*span/(mode?64:36),level=mode===3?1.86:mode?1.92:.72
    const v=(i,b,h)=>{
      const u=x+i*tx+s*h*side-gx,r=z+i*tz+c*h*side-gz
      return [u*gc-r*gs,y+b-gy+i*rise/span,u*gs+r*gc].map(q=>+q.toFixed(4))
    }
    const rank=Math.abs(span-(mode?64:36))*56+Math.hypot(x-gx,z-gz)
    const add=(key,A,B,fov)=>{
      if((cameras.get(key)?.rank??Infinity)<=rank)return
      cameras.set(key,{rank,frame:[['range','copper','frost'][id]+'-'+key,A,B,fov]})
    }
    if(mark.damage!=='none'){
      const name=(mode===3?'ore-':mode?'line-':'trunk-')+mark.damage
      add(name,v(rail-3.81*side,level+.658,shoulder-1.636),v(rail,level,shoulder-.046),.647)
    }
    const track=mode===3?3.35:mode?
      (mark.damage==='dent'||roll(mark.seed,8)<.58?9.9:4.5):
      2.42+3.76*(mark.damage==='dent'?2:Math.floor(roll(mark.seed,8)*3))
    if(mode!==2)add('road-'+mark.scar,v(-side*span*.29,span*.282,track-1.91),
      v(0,0,track),.944)
  }
  for(const road of city.motorways??[]){
    const {c,s,intervals,lifts}=route(city,road)
    const codes=profiles(road,c,s),key=routeKey(road[0][0],road[0][2])
    for(let i=1;i<road.length;i++){
      const [x,y,z]=road[i-1],[X,,Z,owner]=road[i]
      const len=intervals[i]-intervals[i-1],n=Math.max(1,Math.round(len/36)),span=len/n
      if(joins.get(road)?.get(i))continue
      for(let j=0;j<n;j++){
        if(lifts&&(i===1&&!j||i===road.length-1&&j===n-1))continue
        if(workSide(road[0][3],i,j,n,span))continue
        const f=(j+.5)/n,purpose=roles[owner||road[i-1][3]||road[0][3]]
        const event=incident(theme,key,intervals[i-1]+f*len,span,purpose,0)
        record(0,event,x+(X-x)*f,y,z+(Z-z)*f,span,(X-x)/len,(Z-z)/len,c,s,0,codes[i])
      }
    }
  }
  for(const line of [...lines(city),...airport(city).roads]){
    const {mode,dx,dz,purpose}=line,key=routeKey(line.x,line.z)
    for(const p of approachPlan(line).course){
      if(p.works||p.control||p.wearing>=5)continue
      record(mode,incident(theme,key,p.at,p.length,purpose,mode),p.x,p.y,p.z,p.length,dx,dz,dx,-dz,p.rise)
    }
  }
  let peak=0,draws=0,tris=0
  const seen=new Set()
  for(const q of sites){
    const id=[q.mode,q.mark.seed].join('/')
    if(!seen.has(id))variants++
    seen.add(id)
    let bytes=0,demand=0,mesh=0
    for(const p of sites){
      const square=(p.x-q.x)**2+(p.y-q.y)**2+(p.z-q.z)**2
      if(square>=reach**2)continue
      const lod=square<(p.mode?286:162)**2?2:1
      const measured=budgets.get([theme,p.mode,lod].join('/'))
      bytes+=measured.hi;mesh+=measured.extra;demand++
    }
    peak=Math.max(peak,bytes)
    tris=Math.max(tris,mesh)
    draws=Math.max(draws,demand)
  }
  test(seen.size===sites.length,'repeated marks',[sites.length,seen.size])
  console.log(theme,path,counts,{sites:sites.length,distinct:seen.size,peakReplacements:draws,
    maxAddedTriangles:tris,peakActiveMiB:mib(peak)})
  if(cameras.size&&path.endsWith('live.json'))console.log('scuffViews',
    JSON.stringify([...cameras.values()].map(q=>q.frame)))
}
for(const path of process.argv.slice(2)){
  const data=JSON.parse(readFileSync(path,'utf8'))
  const city=streetPlan(data.capital??data)
  inspect(city,path,['alpine','badlands','ice'][city.gate[6]])
}
console.log({draws,uploads,tyres,laneRows,variants,flagged:errors.size})
if(errors.size&&process.env.STRICT!=='0')process.exitCode=1
