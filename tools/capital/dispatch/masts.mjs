// Hosted Node. Real stock, emitter extraction, day switch, vehicle
// headings and surveyed locations. No renderer, bake or GPU.
import { readFileSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
import { Works,library,root } from '../terrace/load.mjs'
import { capture } from '../terrace/check.mjs'
import { skins } from '../terrace/skins.mjs'
import { islands,contact } from '../infrastructure/contact.mjs'
const {spanLight}=await library('roadlights/mast.ts')
const {high,low,mastSchedule,mastBoxes,postHalf,postRadius,beamHalf,beamReach,beamDrop}=await library('roadlights/survey.ts')
const {roadLighting}=await library('roadlights/install.ts')
const {roadSwitch}=await library('roadlights/switch.ts')
const {deck}=await library('../urban/motorways/deck.ts')
const {motorwayBoxes}=await library('../urban/motorways/section.ts')
const {streetPlan}=await library('projectors/plan.ts')
const {orbits}=await library('orbits/survey.ts')
const {route,first,pitch}=await library('../urban/motorways/timetable.ts')
const {spec}=await library('../urban/fleet/schedule.ts')
const {workSide}=await library('mobility/ordinary/workSide.ts')
const {cross,dot,sub}=await library('../vessel/geometry.ts')
const {cartridge}=await library('roadlights/heads.ts')
const {metal}=await library('../port/metalwork.ts')
const {Kindling,EMBER,placeEmbers,candelaOf}=await library('../light/embers.ts')
function section(file,from,to){
  const t=readFileSync(new URL(file,root),'utf8')
  const i=t.indexOf(from),j=t.indexOf(to,i+1)
  if(i<0||j<0)throw Error('missing '+from)
  return stripTypeScriptTypes(t.slice(i,j).replace('export ',''))
}
const {appendSignLights}=await library('companies/spectrum.ts')
const sources=Function('appendSignLights','Kindling','EMBER','placeEmbers','candelaOf',section('urban/illuminance.ts','export function sources','type Point=')+';return sources')(appendSignLights,Kindling,EMBER,placeEmbers,candelaOf)
const position=Function(section('urban/motorways/timetable.ts','function position(','function model(')+';return position')()
const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
const eps=.000001
const at=(v,i)=>v.slice(3*i,3*i+3)
const key=p=>p.map(v=>+v.toFixed(5)).join(',')
const name=p=>p.method+' '+key(p.low.map((x,k)=>(x+p.high[k])/2))
const issues=new Set()
function fail(label,item=''){
  if(issues.has(label))return
  if(issues.size<36)console.log(label,item)
  issues.add(label)
}

function extract(w,kind,lod,label,expected=6){
  const {pos,idx,norm,tint,finish}=w.g
  const portFace=new Float32Array(pos.length*4/3)
  for(let j=0;j<pos.length/3;j++){
    portFace[4*j+2]=finish[2*j+1]
    portFace[4*j+3]=finish[2*j]
  }
  const key='Expressway street lantern '+kind+'/'+lod
  const d={position:pos,normal:norm,color:tint,portFace}
  let dispose
  const mesh={name:'Urban • '+key,getVerticesData:k=>d[k],getIndices:()=>idx,
    setVerticesData(k,data,mutable,stride){if(!mutable||stride!==4)fail(label+' buffer');d[k]=data},
    updateVerticesData(k,data){d[k]=data},onDisposeObservable:{addOnce:f=>dispose=f}}
  const light=roadSwitch(),full=sources(mesh,w.lamps)
  if(!full||full.length!==expected*EMBER)throw Error(label+' emitter count '+full?.length/EMBER)
  const model={key,mesh,sources:full}
  function check(on){
    const lamps=d.portFace.filter((v,i)=>i%4===2&&v===70).length
    if(lamps!==(on?4*expected:0))fail(label+' lens stock '+on)
    if((model.sources?.length??0)!==(on?expected*EMBER:0))fail(label+' emission '+on)
  }
  light.install(model)
  check(false)
  if(light.update(.6)||light.update(-.004))fail(label+' day')
  if(!light.update(-.12))fail(label+' dusk')
  check(true)
  if(light.update(-.001)||!light.update(.003))fail(label+' hysteresis')
  check(false)
  dispose?.()
  if(light.update(-.96))fail(label+' disposal')
  return full
}

function piece(theme,small,lod){
  const w=new Works(),g=w.g,done=capture(w),h=small?low:high
  const label=[theme,small?'underpass':'span',lod].join('/')
  spanLight(w,theme,lod,small)
  const parts=done(),boundary=parts.length,tri=g.idx.length/3,seen=new Set()
  for(const p of parts)for(let k=p.start;k<p.end;k++){
    const [x,y,z]=at(g.pos,k)
    const mid=Math.abs(x)<=postHalf&&Math.abs(z)<=postRadius
    if(!(mid||y>=h-beamDrop)||Math.abs(z)>beamReach||Math.abs(x)>beamHalf||y<1.035||y>h)
      fail(label+' out of survey',name(p)+' '+key([x,y,z]))
  }
  if(![g.pos,g.norm,g.tint,g.finish,g.uv].every(a=>a.every(Number.isFinite)))fail(label+' stream')
  for(let i=0;i<g.idx.length;i+=3){
    const ids=g.idx.slice(i,i+3),v=ids.map(j=>at(g.pos,j))
    const n=cross(sub(v[1],v[0]),sub(v[2],v[0]))
    if(Math.hypot(...n)<=1e-10||ids.some(j=>dot(n,at(g.norm,j))>=0))fail(label+' winding',v)
    const signature=v.map(key).sort().join('/')
    if(seen.has(signature))fail(label+' repeat',signature)
    seen.add(signature)
  }
  const lamps=extract(w,small?'underpass':'span',lod,label)
  deck(w,theme,lod)
  done()
  const overlay=skins(g,parts)
  const shift=(v,i)=>i%3===1?v+14:v
  const mapped=parts.map((p,i)=>({...p,i,low:p.low.map(shift),high:p.high.map(shift)}))
  const loose=islands({idx:g.idx,pos:g.pos.map(shift)},mapped)
  const feet=mapped.slice(0,boundary).filter(p=>parts[p.i].low[1]<1.18&&
    mapped.slice(boundary).some(q=>q.tris.some(m=>p.tris.some(n=>contact(m,n))))).length
  if(overlay.length)fail(label+' planes',overlay.slice(0,8))
  if(loose.length)fail(label+' loose',loose.slice(0,8).map(group=>group.slice(0,2).map(p=>name(parts[p.i]))))
  if(feet!==1)fail(label+' median seats',feet)
  console.log(label,'tri',tri,'lights',lamps.length/EMBER,'feet',feet,'planes',overlay.length,'loose',loose.length)
  return lamps
}

function placed(stock,{x,y,z,c=1,s=0,stretch=1}){
  const out=[]
  placeEmbers(stock,[c,0,-s,0,0,1,0,0,s*stretch,0,c*stretch,0,x,y,z,1],0,out)
  return out
}
// Direct horizontal illuminance (lux) of the actual installed sources,
// no reflected light, occlusion, exposure, fog or runtime light budget.
function lux(lamps,x,y,z){
  let sum=0
  for(let i=0;i<lamps.length;i+=EMBER){
    const a=x-lamps[i],b=y-lamps[i+1],c=z-lamps[i+2]
    const sq=a*a+b*b+c*c
    const dir=a*lamps[i+8]+b*lamps[i+9]+c*lamps[i+10]
    sum+=Math.max(0,dir)*Math.max(0,-b)*lamps[i+3]/(sq*sq)
  }
  return sum
}
const stocks=new Map()
for(const theme of themes){
  const lamps=[]
  for(const small of [false,true])for(const lod of [0,1,2]){
    const q=piece(theme,small,lod)
    if(lod&&!q.every((v,i)=>Math.abs(v-lamps[+small][i])<.0001))fail(theme+' changing throw')
    lamps[+small]=q
  }
  stocks.set(theme,lamps)
  const former=new Works()
  for(const s of [-1,1])for(const z of [3.992,6.747])
    cartridge(former,0,0,17.18-1.921,s*z,theme==='ice'?1.743:theme==='badlands'?2.171:1.913,
      z>5?1.663:1.327,.556,metal.optic(),metal.satin())
  const old=extract(former,'span',0,'original',4)
  const estimate=(row,gap)=>{
    const poles=[-1,1].flatMap(s=>placed(row,{x:s*gap*.5,y:0,z:0}))
    return [-12.19,-9.94,-6.18,-2.42,2.42,6.18,9.94,12.19].map(z=>lux(poles,0,0,z))
  }
  const initial=estimate(old,69),latest=estimate(lamps[0],55)
  if(latest.some((v,i)=>v<initial[i]))fail(theme+' six lanes dimmer')
  console.log(theme,'midpoint lux before',key(initial),'after',key(latest))
}

// Positive separation on any vehicle/tower axis implies clearance.
// Expand each vehicle by the half-step between tangent samples.
function margin(A,B){
  const [x,z,u,v,,,c,s]=A,[a,b,r,t,,,m,n]=B
  const f=Math.abs(c*m+s*n),k=Math.abs(s*m-c*n),dx=x-a,dz=z-b
  return Math.max(Math.abs(dx*c-dz*s)-u-r*f-t*k,Math.abs(dx*s+dz*c)-v-r*k-t*f,
    Math.abs(dx*m-dz*n)-r-u*f-v*k,Math.abs(dx*n+dz*m)-t-u*k-v*f)
}
function obstacles(boxes){
  const map=new Map()
  const key=(x,z)=>Math.floor(x/96)+','+Math.floor(z/96)
  for(const {box} of boxes){
    const [x,z,u,v,,,c,s]=box
    const a=Math.abs(u*c)+Math.abs(v*s)+12,b=Math.abs(v*c)+Math.abs(u*s)+12
    for(let i=Math.floor((x-a)/96);i<=Math.floor((x+a)/96);i++)
    for(let j=Math.floor((z-b)/96);j<=Math.floor((z+b)/96);j++){
      const k=i+','+j
      let q=map.get(k)
      if(!q)map.set(k,q=[])
      q.push(box)
    }
  }
  return (x,z)=>map.get(key(x,z))??[]
}
const length=Math.max(...spec.map(s=>s[0]))*.5+.185,half=Math.max(...spec.map(s=>s[1]))*.5+.06
function inspect(city,label,theme){
  const schedule=mastSchedule(city),boxes=[...mastBoxes(city)]
  const all=[...motorwayBoxes(city)]
  const cells=obstacles(all.slice(boxes.length))
  const {joins}=orbits(city)
  const any=stocks.get(theme)
  const rendered=new Map()
  const lights=roadLighting(city,{
    visible:()=>true,stand:(model,x,y,z,c,s,u,h,v)=>rendered.set(key([x,y,z]),[model,x,y,z,c,s,u,h,v]),
  },key=>()=>key)
  let n=0,nLow=0,skew=0,work=0,matched=0,traffic=0,gap=0,dark=0
  let clearance=Infinity,smallest=Infinity,below=Infinity
  let tunnelGap=0,tunnel=0,tunnelLux=Infinity
  const row=[],wrench=[]
  let view,best=Infinity
  const [gx,gz,gy,,gc,gs,region]=city.gate
  for(const [road,groups] of schedule){
    const path=route(city,road),seats=groups.flat()
    const lamps=seats.map(q=>placed(any[+q.low],q))
    for(let i=1;i<road.length;i++){
      const p=road[i-1],q=road[i],len=path.intervals[i]-path.intervals[i-1]
      const m=Math.max(1,Math.ceil(len/3900))
      for(let j=0;j<m;j++)lights.span(road,i,path.c,path.s,{
        x:p[0]+(q[0]-p[0])*(j+.5)/m,y:path.y,z:p[2]+(q[2]-p[2])*(j+.5)/m})
      if(joins.get(road)?.get(i))continue
      const cuts=Math.max(1,Math.round(len/36))
      for(let j=1;j+1<cuts;j++){
        const side=workSide(road[0][3],i,j,cuts,len/cuts)
        if(!side)continue
        work++
        const at=path.intervals[i-1]+len*(j+.5)/cuts
        const k=seats.findIndex(q=>q.repair===side&&Math.abs(q.station-at)<.06)
        if(k>=0)matched++
        const mast=seats[k]
        if(mast&&!mast.low&&mast.stretch>.9999&&len>180){
          const distance=Math.hypot(mast.x-gx,mast.z-gz)
          const cost=Math.abs(distance-4770)+Math.max(0,70-Math.min(at-path.intervals[i-1],path.intervals[i]-at))*20
          if(cost<best){best=cost;view=mast}
        }
        for(const d of [-12,-4,0,10]){
          const loc=position(path,at+side*d*len/(36*cuts),side,side*12.197)
          const v=lamps.reduce((sum,bank,j)=>Math.abs(seats[j].station-at)<104?
            sum+lux(bank,loc.x,path.y,loc.z):sum,0)
          wrench.push(v)
          if(v<5)fail(label+' dark work bay',[road[0],i,j,d,v])
        }
      }
    }
    for(const [k,q] of seats.entries()){
      const {x,y,z,c,s,stretch,station}=q
      const draw=rendered.get(key([x,y,z]))
      const kind=q.low?'street lantern underpass':'street lantern span'
      if(!draw||draw[0]!==kind||draw[4]!==c||draw[5]!==s||draw[8]!==stretch)
        fail(label+' placement',q)
      const a=boxes[2*n]?.box,b=boxes[2*n+1]?.box
      if(!a||!b||key(a)!==key(all[2*n].box)||key(b)!==key(all[2*n+1].box))throw Error('collision order')
      if(a[0]!==x||a[1]!==z||a[6]!==c||a[7]!==s||a[3]>.22*stretch||
        b[3]>12.35*stretch||b[4]<y+5.4||Math.abs(b[4]+b[5]-y-(q.low?low:high))>eps)
        fail(label+' wrong survey',q)
      n++
      if(q.low)nLow++
      if(stretch<.99999)skew++
      if(Math.abs(Math.hypot(c,s)-1)>eps)fail(label+' turn basis',q)
      const loc=position(path,station,1,0)
      if(Math.hypot(loc.x-x,loc.z-z)>.001)fail(label+' median seat',q)
      for(const g of cells(x,z)){
        // The local deck includes the median in its closed flight box.
        if(g[4]+g[5]<=y+1.46+eps)continue
        for(const box of [a,b])if(g[4]<box[4]+box[5]-eps&&g[4]+g[5]>box[4]+eps&&margin(box,g)<-eps)
          fail(label+' overhead collision',key(box)+' / '+key(g))
      }
      for(const side of [-1,1])for(let j=0;j<3;j++){
        const offset=side*(first+j*pitch)
        for(let sample=-15;sample<=15;sample++){
          const car=position(path,station+sample/3,side,offset)
          const d=margin(a,[car.x,car.z,length,half,0,0,car.dx,-car.dz])
          clearance=Math.min(clearance,d)
          if(d<=0)fail(label+' traffic contact',[q,sample,j,d])
          traffic++
        }
        if(!k)continue
        const prev=seats[k-1],w=station-prev.station
        gap=Math.max(gap,w)
        smallest=Math.min(smallest,w)
        if(w<12-eps)fail(label+' nested poles',[q,prev])
        const car=position(path,station-w*.5,side,offset)
        const luxAt=lux(lamps[k-1],car.x,path.y,car.z)+lux(lamps[k],car.x,path.y,car.z)
        row.push(luxAt)
        if(luxAt<1)dark++
        if(w<57)below=Math.min(below,luxAt)
        if(q.low&&prev.low&&!road.some((v,i)=>v[4]&&path.intervals[i]>prev.station&&path.intervals[i]<station)){
          tunnel++
          tunnelLux=Math.min(tunnelLux,luxAt)
          tunnelGap=Math.max(tunnelGap,w)
          if(w>31)fail(label+' long low pair',[q,prev])
        }
      }
    }
  }
  const summary=v=>{
    v.sort((a,b)=>a-b)
    return [0,.05,.5,.95,1].map(x=>+v[Math.floor((v.length-1)*x)]?.toFixed(2))
  }
  if(!n||!traffic||rendered.size!==n||2*n!==boxes.length)fail(label+' no survey',{n,traffic})
  console.log(label,{n,nLow,skew,traffic,clearance,smallest,gap,work,matched,dark,below,
    tunnel,tunnelGap,tunnelLux,
    'paired lx min-p5-p50-p95-max':summary(row),'work lx':summary(wrench)})
  if(view&&label.endsWith('live.json')){
    const {x,y,z,c,s,repair:r}=view
    const p=(u,h,v)=>{
      const a=x+r*(u*c+v*s)-gx,b=z+r*(v*c-u*s)-gz
      return [a*gc-b*gs,y+h-gy,a*gs+b*gc].map(v=>+v.toFixed(5))
    }
    const tag=['range','copper','frost'][region]
    console.log('lanternViews',JSON.stringify([
      [tag+'-gantry',p(-26,2.87,6.22),p(1,9.18,1.1),.93],
      [tag+'-crew',p(-16.42,2.25,9.75),p(-5.54,.972,11.57),.777],
      [tag+'-crown',p(-20,25,-19),p(.3,13.21,1.8),.889],
    ]))
  }
}
let plans=0
for(const path of process.argv.slice(2).filter(p=>p.endsWith('.json'))){
  const data=JSON.parse(readFileSync(path,'utf8')),city=streetPlan(data.capital??data)
  const theme=['alpine','badlands','ice'][city.gate[6]]
  if(!themes.includes(theme))continue
  inspect(city,theme+'/'+path,theme)
  plans++
}
console.log({plans,issues:[...issues]})
if(issues.size&&process.env.STRICT!=='0')process.exitCode=1
