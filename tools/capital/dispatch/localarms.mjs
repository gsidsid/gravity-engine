// Hosted Node 24. Use live and alternate plans as arguments. No GPU.
import { readFileSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
import { Works,library,root } from '../terrace/load.mjs'
import { capture } from '../terrace/check.mjs'
import { skins } from '../terrace/skins.mjs'
import { islands,contact } from '../infrastructure/contact.mjs'

const {regionalPost,localArms}=await library('roadlights/regional.ts')
const {regionalLampBoxes,regionalSeats}=await library('roadlights/regionalSurvey.ts')
const {lines,pointOn}=await library('mobility/lines.ts')
const {approachPlan}=await library('mobility/approach.ts')
const {regionalBoxes,viaductBoxes}=await library('mobility/survey.ts')
const {streetPlan}=await library('projectors/plan.ts')
const {airport}=await library('mobility/arterial.ts')
const {highwayBoxes}=await library('mobility/highwaySurvey.ts')
const {orbitBoxes}=await library('orbits/survey.ts')
const {motorwayBoxes}=await library('../urban/motorways/section.ts')
const {timetable}=await library('../urban/fleet/servicePath.ts')
const {liftX,trunk,spur}=await library('interline/bayframe.ts')
const {spec}=await library('../urban/fleet/schedule.ts')
const {campSpec}=await library('../urban/fleet/bodyworkCampFrame.ts')
const vehicle=[...spec,...campSpec]
const {roadSwitch}=await library('roadlights/switch.ts')
const {interline}=await library('interline/index.ts')
const {cross,dot,sub}=await library('../vessel/geometry.ts')
const {Kindling,EMBER,placeEmbers,candelaOf}=await library('../light/embers.ts')
const source=readFileSync(new URL('urban/illuminance.ts',root),'utf8')
const method=source.slice(source.indexOf('export function sources'),source.indexOf('type Point=')).replace('export ','')
const {appendSignLights}=await library('companies/spectrum.ts')
const sources=Function('appendSignLights','Kindling','EMBER','placeEmbers','candelaOf',stripTypeScriptTypes(method)+';return sources')(appendSignLights,Kindling,EMBER,placeEmbers,candelaOf)
const assembly=readFileSync(new URL('citykit/mobility/regional.ts',root),'utf8')
const stock=assembly.slice(assembly.indexOf('export function supplies'),assembly.indexOf('export function regionals')).replace('export ','')
const supplies=Function(stripTypeScriptTypes(stock)+';return supplies')()
const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
const detail=process.env.DETAIL??'012',eps=1e-6
const at=(a,i)=>a.slice(3*i,3*i+3)
const key=a=>a.map(v=>+v.toFixed(5)).join(',')
const label=p=>p.method+' '+key(p.low.map((v,i)=>(v+p.high[i])/2))


const issues=new Set()
function fail(label,item=''){
  if(issues.has(label))return
  if(issues.size<36)console.log(label,item)
  issues.add(label)
}


function kind({reading,district,mode}){
  return 'regional street lantern '+mode+'/'+reading+(district?'-'+district:'')
}
function lights(w,lod,q,id) {
  const {mode,reading}=q
  const lanes=mode===3?spur:trunk,n=lanes.length
  const {pos,idx,norm,tint,finish}=w.g
  const portFace=new Float32Array(pos.length*4/3)
  const down=[],signal=[]
  for(let j=0;j<pos.length/3;j++){
    portFace[4*j+2]=finish[2*j+1]
    portFace[4*j+3]=finish[2*j]
    if(finish[2*j+1]===70)(norm[3*j+1]<-.99?down:signal).push(4*j)
  }

  if(down.length!==n*4)fail(id+' optical quads',down.length)
  if(reading!=='lamp'&&!signal.some(i=>pos[3*i/4+1]>(mode===3?12.51:14.88)&&norm[3*i/4]<-.98))
    fail(id+' backlit title')
  if(reading!=='lamp')for(const lane of lanes.filter(v=>v>0)){
    const points=signal.filter(j=>Math.abs(pos[j/4*3+2]-lane)<.8)
    if(!points.some(j=>norm[j/4*3]<-.98))fail(id+' missing lane indicator '+lane)
  }
  const key='Interurban '+kind(q)+'/'+lod
  const d={position:pos,normal:norm,color:tint,portFace}
  let dispose
  const mesh={name:'Urban • '+key,getVerticesData:k=>d[k],getIndices:()=>idx,
    setVerticesData(k,data,mutable,stride){if(!mutable||stride!==4)fail(id+' buffer');d[k]=data},
    updateVerticesData(k,data){d[k]=data},onDisposeObservable:{addOnce:f=>dispose=f}}
  const light=roadSwitch(),full=sources(mesh,w.lamps)
  if(!full||full.length<n*EMBER){fail(id+' missing streetlights');return new Float32Array(n*EMBER)}
  const model={key,mesh,sources:full}
  for(let i=0;i<n;i++){
    const q=i*EMBER
    const lane=pos[3*down[i*4]/4+2]
    if(!(full[q+3]>0&&full[q+9]<-.91&&Math.abs(lane-full[q+2])<1.2))
      fail(id+' source order '+i)
  }
  function check(on){
    const target=on?70:71
    if(!down.every(i=>d.portFace[i+2]===target))fail(id+' lens stock '+on)
    if(!signal.every(i=>d.portFace[i+2]===70))fail(id+' traffic controls switched off')
    const expected=on?full:full.subarray(n*EMBER)
    if(expected.length!==(model.sources?.length??0)||!expected.every((v,j)=>model.sources?.[j]===v))
      fail(id+' source loss '+on)
  }
  light.install(model)
  check(false)
  if(light.update(.79)||light.update(-.002))fail(id+' day hysteresis')
  if(!light.update(-.06))fail(id+' dusk')
  check(true)
  if(light.update(-.001))fail(id+' night hysteresis')
  if(!light.update(.002))fail(id+' dawn')
  check(false)
  dispose?.()
  if(light.update(-.8))fail(id+' stale disposal')

  return full.slice(0,n*EMBER)
}
const fixtures=new Map()
function piece(theme,lod,mode,reading,district,slope){
  const id=[theme,mode,lod,reading,district,slope].join('/')
  const road={x:0,y:0,z:0,profile:[0,0],length:4010,dx:1,dz:0,from:0,to:1,purpose:5,mode}
  const atSign=regionalSeats(road).findIndex(q=>(q.reading==='lamp')===(reading==='lamp'))
  const post=regionalSeats(road)[atSign],room=[...regionalLampBoxes(road)].slice(atSign*2,atSign*2+2)
  const narrow=mode===3
  const w=new Works(),g=w.g,done=capture(w),seen=new Set()
  regionalPost(w,theme,lod,mode,reading,district)
  const solids=done(),end=solids.length,tri=g.idx.length/3
  const lamps=lights(w,lod,{mode,reading,district},id)
  const arr=fixtures.get(theme+mode)
  if(!arr)fixtures.set(theme+mode,lamps)
  else if(!arr.every((v,j)=>Math.abs(v-lamps[j])<.0001))fail(id+' changing beam')
  const boxes=room.map(({box:[x,z,u,v,h,l,c,s]})=>{
    if(c!==post.direction||s!==0||Math.min(u,v,l)<=0)fail(id+' survey basis')
    return {x:(x-post.x)*c,z:z*c,u,v,h,l}
  })
  for(const part of solids){
    for(let i=part.start;i<part.end;i++){
      const [x,y,z]=at(g.pos,i)
      const clear=narrow?Math.abs(z)>6.9:Math.abs(z)<.706
      if(!clear&&y-slope*x<9.5)fail(id+' road blocked',label(part))
      if(!boxes.some(b=>Math.abs(x-b.x)<=b.u+eps&&Math.abs(z-b.z)<=b.v+eps&&y>=b.h-eps&&y<=b.h+b.l+eps)){
        fail(id+' survey',[label(part),x,y,z])
        break
      }
    }
  }
  if(!g.pos.length||![g.pos,g.norm,g.tint,g.finish,g.uv].every(a=>a.every(Number.isFinite)))fail(id+' stream')
  for(let i=0,k=0;i<g.idx.length;i+=3){
    while(k+1<end&&solids[k].end<=g.idx[i])k++
    const p=solids[k],ids=g.idx.slice(i,i+3),v=ids.map(j=>at(g.pos,j))
    const normal=cross(sub(v[1],v[0]),sub(v[2],v[0]))
    if(Math.hypot(...normal)<=1e-10||ids.some(j=>dot(normal,at(g.norm,j))>=0))fail(id+' winding '+label(p))
    const signature=v.map(key).sort().join('/')
    if(seen.has(signature))fail(id+' repeat '+label(p))
    seen.add(signature)
  }
  interline(w,theme,lod,mode)
  const parts=done()
  for(const p of parts.slice(end)){
    p.method='span '+p.method
    p.low[1]=Infinity;p.high[1]=-Infinity
    for(let j=p.start;j<p.end;j++){
      g.pos[j*3+1]+=slope*g.pos[j*3]
      p.low[1]=Math.min(p.low[1],g.pos[j*3+1])
      p.high[1]=Math.max(p.high[1],g.pos[j*3+1])
    }
  }
  const overlap=skins(g,parts)
  const lift=(v,i)=>i%3===1?v+24:v
  const contacts=parts.map((p,i)=>({...p,i,low:p.low.map(lift),high:p.high.map(lift)}))
  const groups=islands({idx:g.idx,pos:g.pos.map(lift)},contacts)
  const loose=groups.map(a=>a.length+' '+a.slice(0,3).map(p=>label(parts[p.i])).join(' / '))
  const feet=contacts.slice(0,end).filter(p=>parts[p.i].low[1]<1.35&&
    contacts.slice(end).some(q=>p.low.every((v,j)=>v<q.high[j]+eps&&p.high[j]>q.low[j]-eps)&&
      p.tris.some(m=>q.tris.some(n=>contact(m,n))))).length

  if(feet!==1)fail(id+' mounting seats',feet)
  if(overlap.length)fail(id+' surface',overlap.slice(0,5))
  if(loose.length)fail(id+' loose',loose.slice(0,5))
  console.log(id,'tri',tri,'feet',feet,'lights',lamps.length/EMBER,'skins',overlap.length,'loose',loose.length)
}
for(const theme of themes)for(const digit of detail){
  const lod=+digit
  for(const mode of [1,2,3]){
    piece(theme,lod,mode,'lamp',0,-.08)
    piece(theme,lod,mode,'lift',8,0)
    piece(theme,lod,mode,'route',5,.08)
    if(mode!==3)piece(theme,lod,mode,'repair',0,.023)
    if(lod===2&&mode!==2)for(const k of [1,2,3,4,6,7])piece(theme,lod,mode,'lift',k,-.044)
  }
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

function inspect(city,label,theme){
  const all=lines(city),a1=airport(city).roads
  if(!all.length){
    console.log(label,'no regional trunks in plan, fixture geometry only')
    return
  }
  const covered=new Set(Array.from(regionalBoxes(city),({box})=>key(box)))
  const cross=obstacles([...orbitBoxes(city),...motorwayBoxes(city),...highwayBoxes(city)])
  for(const r of a1)if(regionalSeats(r).length)fail(label+' A1 double seat')
  const totals={modes:[0,0,0],fittings:0,turns:0,repairs:0,readings:0,traffic:0,cross:0}
  let maxGap=0,minGap=Infinity,leastLight=Infinity,smallest=Infinity,grade=0
  const [gx,gz,gy,,gc,gs,region]=city.gate,views=[]
  const snap=(line,q,t)=>{
    const {dx,dz}=line
    const point=(u,h,v)=>{
      const x=q.x+(u*dx-v*dz)*q.direction-gx,z=q.z+(u*dz+v*dx)*q.direction-gz
      return [x*gc-z*gs,q.y+h-gy,x*gs+z*gc].map(x=>+x.toFixed(4))
    }
    const tag=['range','copper','frost'][region]+'-district-'+line.mode
    const z=line.mode===3?3.35:7.2
    if(t===0)views.push([tag+'-lift',point(-34,2.476,z+.577),point(.02,12.78,z),.764])
    if(t===1)views.push([tag+'-shelf',point(-13.91,19.448,-16.357),point(1,11.67,.439),.98])
    if(t===2)views.push([tag+'-warning',point(-21.7,4.15,9.87),point(.069,13.45,z),.863])
  }
  for(const [index,line] of all.entries()){
    const {mode,dx,dz,length}=line,feeder=mode===3
    const q=regionalSeats(line),survey=[...regionalLampBoxes(line)]
    if(!q.length||survey.length!==q.length*2)fail(label+' seat inventory '+index)
    const rendered=new Map(),prepared=new Set()
    let startup=true,show=true,throwBehind=false
    const streets={
      visible:()=>show,
      part(name){if(startup)prepared.add(name);return name},
      request:()=>false,
      stand(part,x,y,z,c,s){
        const k=key([x,y,z])
        if(!prepared.has(part))fail(label+' unrequested fallback '+index,part)
        if(!show){if(k===key([q[0].x,q[0].y,q[0].z]))throwBehind=true;return}
        rendered.set(k,{part,x,y,z,c,s})
      },
    }
    const draw=localArms(line,theme,streets,supplies(streets))
    startup=false
    const n=Math.max(1,Math.ceil(length/6000))
    for(let j=0;j<n;j++){
      const at=length*(j+.5)/n
      const [x,y,z]=pointOn(line,at)
      draw({x,y,z},at)
    }
    show=false
    draw({x:q[0].x+dx*68,y:q[0].y+2,z:q[0].z+dz*68},q[0].at+68)
    if(!throwBehind)fail(label+' view lost source '+index)
    if(rendered.size!==q.length)fail(label+' drawing '+index,[rendered.size,q.length])
    const others=obstacles(all.filter(v=>v!==line).flatMap(v=>[...viaductBoxes(v),...regionalLampBoxes(v)]))
    const schedule=timetable(line,index),lamps=[]
    const {lanes,grade:road}=schedule
    const exits=q.filter(p=>p.reading==='lift')
    if(exits.length!==2||exits[0].direction!==-1||exits[1].direction!==1||
       exits[0].district!==line.purpose||exits[1].district!==8)fail(label+' destination '+index,exits)
    for(const bay of approachPlan(line).course){
      grade=Math.max(grade,Math.abs(bay.rise/bay.length))
      if(!bay.works)continue
      totals.repairs++
      const warning=q.find(p=>p.reading==='repair'&&Math.abs((bay.at-p.at)*bay.works-106)<eps)
      if(!warning||warning.direction!==bay.works||!q.some(p=>p.reading==='lamp'&&Math.abs(p.at-bay.at)<eps))
        fail(label+' warning '+index,bay)
      if(warning&&totals.repairs===1)snap(line,warning,2)
    }
    if(!totals.modes[mode-1]&&exits.length){
      snap(line,exits[0],0)
      snap(line,exits.at(-1),1)
    }
    totals.modes[mode-1]++
    totals.fittings+=q.length
    for(const [j,p] of q.entries()){
      const {x,y,z,direction,at}=p,c=dx*direction,s=-dz*direction
      if(p.reading!=='lamp')totals.readings++
      if(direction<0)totals.turns++
      const placement=rendered.get(key([x,y,z]))
      if(placement?.part!=='Interurban '+kind(p)+'/0'||Math.abs(c-placement.c)>eps||Math.abs(s-placement.s)>eps)
        fail(label+' placement '+index,[p,placement])
      if(at<28||length-at<28||key(pointOn(line,at))!==key([x,y,z]))fail(label+' bearing '+index,p)
      const [mast,beam]=survey.slice(j*2,j*2+2).map(({box})=>box)
      for(const box of [mast,beam]){
        if(!covered.has(key(box)))fail(label+' missing survey '+index,box)
        for(const B of [...cross(box[0],box[1]),...others(box[0],box[1])]){
          if(B[4]>=box[4]+box[5]||box[4]>=B[4]+B[5]||margin(box,B)>0)continue
          totals.cross++
          fail(label+' crossing '+index,[p,box,B])
        }
      }
      for(const lane of lanes){
        for(const delta of [-4.2,0,4.2]){
          const d=road.arc(at+delta)
          const age=lane.road.when((lane.direction>0?d:road.extent-d)-liftX)
          for(const model of new Set(lane.mix)){
            const v=lane.vehicle(0,age,model)
            const [l,w,h]=vehicle[v.model]
            const [cx,,cz]=pointOn(line,v.x,v.z)
            const check=[cx,cz,l/2+.1,w/2+.06,v.y,h,dx,-dz]
            const clearance=Math.min(margin(mast,check),beam[4]-v.y-h-l*.5*Math.abs(v.slope))
            smallest=Math.min(smallest,clearance)
            if(clearance<.42||Math.abs(v.x-at-delta)>.001)fail(label+' vehicle '+index,[p,v,clearance])
            totals.traffic++
          }
        }
      }
      lamps.push(placed(fixtures.get(theme+mode),{x,y,z,c,s}))
      if(j){
        const prev=q[j-1],gap=at-prev.at
        maxGap=Math.max(maxGap,gap)
        minGap=Math.min(minGap,gap)
        if(gap>53.001||gap<23)fail(label+' pitch '+index,[p,prev])
        for(const track of feeder?spur:trunk){
          const pos=pointOn(line,at-.5*gap,track)
          const value=lux(lamps[j-1],...pos)+lux(lamps[j],...pos)
          leastLight=Math.min(leastLight,value)
          if(value<5)fail(label+' lane lighting '+index,[p,prev,track,value])
        }
      }
    }
  }
  if(grade>.08+eps)fail(label+' grade exceeds tested mounting range',grade)
  console.log(label,{...totals,minGap,maxGap,grade,leastLight,smallest})
  if(label.endsWith('live.json'))console.log('localarmViews',JSON.stringify(views))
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

