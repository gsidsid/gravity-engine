// Hosted Node 24. Low A1 banks tested with the real highway shoulder and
// divider on all permitted grades. No renderer, scene or GPU required.
import { readFileSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
import { Works,library,root } from '../terrace/load.mjs'
import { capture } from '../terrace/check.mjs'
import { skins } from '../terrace/skins.mjs'
import { islands,contact } from '../infrastructure/contact.mjs'
const {motorpost}=await library('interline/motorpost.ts')
const {motorpostBoxes}=await library('interline/motorpostSurvey.ts')
const {roadSwitch}=await library('roadlights/switch.ts')
const {interline}=await library('interline/index.ts')
const {cross,dot,sub}=await library('../vessel/geometry.ts')
const {Kindling,EMBER,placeEmbers,candelaOf}=await library('../light/embers.ts')
const source=readFileSync(new URL('urban/illuminance.ts',root),'utf8')
const method=source.slice(source.indexOf('export function sources'),source.indexOf('type Point=')).replace('export ','')
const {appendSignLights}=await library('companies/spectrum.ts')
const sources=Function('appendSignLights','Kindling','EMBER','placeEmbers','candelaOf',stripTypeScriptTypes(method)+';return sources')(appendSignLights,Kindling,EMBER,placeEmbers,candelaOf)
const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
const detail=process.env.DETAIL??'012',eps=1e-6
const at=(a,i)=>a.slice(3*i,3*i+3)
const key=a=>a.map(v=>+v.toFixed(5)).join(',')
const label=p=>p.method+' '+key(p.low.map((v,i)=>(v+p.high[i])/2))

function lighting(w,lod,route,fail) {
  const {pos,idx,norm,tint,finish}=w.g
  const portFace=new Float32Array(pos.length*4/3)
  const down=[],signal=[]
  for(let j=0;j<pos.length/3;j++){
    portFace[4*j+2]=finish[2*j+1]
    portFace[4*j+3]=finish[2*j]
    if(finish[2*j+1]===70)(norm[3*j+1]<-.99?down:signal).push(4*j)
  }
  if(down.length!==16)fail.add('expected 4 optical quads, found '+down.length+' vertices')
  if(route){
    for(const s of [-1,1])for(const lane of [4.5,9.9]){
      const points=signal.filter(j=>Math.abs(pos[j/4*3+2]-s*lane)<1.08)
      if(!points.some(j=>norm[j/4*3+1]>.98))fail.add('missing crown indicator '+s*lane)
      if(!points.some(j=>s*norm[j/4*3]<-.98))fail.add('missing lane indicator '+s*lane)
    }
  }
  const key='Interurban A1 street lantern '+'approach'+'/'+lod
  const d={position:pos,normal:norm,color:tint,portFace}
  let dispose
  const mesh={name:'Urban • '+key,getVerticesData:k=>d[k],getIndices:()=>idx,
    setVerticesData(k,data,mutable,stride){if(!mutable||stride!==4)fail.add('buffer');d[k]=data},
    updateVerticesData(k,data){d[k]=data},onDisposeObservable:{addOnce:f=>dispose=f}}
  const light=roadSwitch(),full=sources(mesh,w.lamps)
  if(!full||full.length<4*EMBER){fail.add('missing streetlights');return 0}
  const model={key,mesh,sources:full}
  for(let i=0;i<4;i++){
    const q=i*EMBER
    const lane=pos[3*down[i*4]/4+2]
    const y=full[q+1],z=full[q+2],dy=full[q+9],dz=full[q+10],cd=full[q+3]
    if(!(cd>0&&dy<-.44&&Math.abs(lane-z)<.38&&full[q+11]===-1))fail.add('source order '+i)
    const target=Math.sign(z)*(Math.abs(z)>7?9.9:4.5)
    if(Math.abs(z-y*dz/dy-target)>.003)fail.add('wrong beam aim '+i)
    // Conservative geographic coverage. Two adjacent banks at maximum
    // pitch, on the same lane, before spill from the opposite fixture.
    const coverage=(x)=>{
      const dist=Math.hypot(x,target-z,y)
      const cos=(-dy*y+dz*(target-z))/dist
      return cd*cos*y/dist**3
    }
    const crest=coverage(0),between=2*coverage(6.4)
    if(crest<18||between<4)fail.add('dim lux '+[i,crest,between].join('/'))
    if(lod===2&&!i)console.log('Projected incident lux',Math.round(crest),Math.round(between))
  }
  function check(on){
    const target=on?70:71
    if(!down.every(i=>d.portFace[i+2]===target))fail.add('lens stock '+on)
    if(!signal.every(i=>d.portFace[i+2]===70))fail.add('traffic controls switched off')
    const expected=on?full:full.subarray(4*EMBER)
    if(expected.length!==(model.sources?.length??0)||!expected.every((v,j)=>model.sources?.[j]===v))
      fail.add('source loss '+on)
  }
  light.install(model)
  check(false)
  if(light.update(.79)||light.update(-.002))fail.add('day hysteresis')
  if(!light.update(-.06))fail.add('dusk')
  check(true)
  if(light.update(-.001))fail.add('night hysteresis')
  if(!light.update(.002))fail.add('dawn')
  check(false)
  dispose?.()
  if(light.update(-.8))fail.add('stale disposal')
  return full.length/EMBER-4
}

let errors=0,draws=0
for(const theme of themes)for(const digit of detail)for(const route of [false])for(const slope of [-.025,0,.025]){
  const lod=+digit,id=[theme,lod,'approach',slope].join('/')
  const w=new Works(),g=w.g,done=capture(w),issues=new Set(),seen=new Set()
  motorpost(w,theme,lod,route,true)
  const solids=done(),end=solids.length,n=g.pos.length/3,tri=g.idx.length/3
  const live=lighting(w,lod,route,issues)
  const clear=([x,y,z])=>Math.abs(z)<=.706&&y-slope*x<3.21||Math.abs(z)>=14&&y-slope*x<4.16
  const rooms=Array.from(motorpostBoxes(137,-412,820,.6,.8,route,true),({box})=>{
    const [x,z,u,v,h,t,c,s]=box,a=.6*(x-137)+.8*(z-820),b=.6*(z-820)-.8*(x-137)
    if(c!==.6||s!==-.8||Math.min(u,v,t)<=0)issues.add('survey basis')
    for(const j of [-1,1])for(const k of [-1,1])
      if(!clear([a+u*j,h+412,b+v*k]))issues.add('blocked survey')
    return {low:[a-u,h+412,b-v],high:[a+u,h+t+412,b+v]}
  })
  for(const part of done()){
    for(let j=part.start;j<part.end;j++){
      const p=at(g.pos,j)
      if(Math.abs(p[0])>4.2||Math.abs(p[2])>16||p[1]<1||p[1]>22)issues.add('outside '+label(part))
      if(!clear(p))issues.add('blocked '+label(part))
      if(!rooms.some(r=>p.every((v,k)=>v>=r.low[k]-eps&&v<=r.high[k]+eps))){
        issues.add('no survey '+label(part)+' '+key(p))
        break
      }
    }
    if(part.low[2]<14&&part.high[2]>-14&&(part.low[2]<-.706||part.high[2]>.706))
      issues.add('crosses traffic '+label(part))
  }
  if(!n||![g.pos,g.norm,g.tint,g.finish,g.uv].every(a=>a.every(Number.isFinite)))issues.add('stream')
  for(let i=0,k=0;i<g.idx.length;i+=3){
    while(k+1<end&&solids[k].end<=g.idx[i])k++
    const p=solids[k],ids=g.idx.slice(i,i+3),v=ids.map(j=>at(g.pos,j))
    const normal=cross(sub(v[1],v[0]),sub(v[2],v[0]))
    if(Math.hypot(...normal)<=1e-10||ids.some(j=>dot(normal,at(g.norm,j))>=0))issues.add('winding '+label(p))
    const signature=v.map(key).sort().join('/')
    if(seen.has(signature))issues.add('repeat '+label(p))
    seen.add(signature)
  }
  interline(w,theme,lod,1)
  const parts=done()
  for(const p of parts.slice(end)){
    p.method='A1 '+p.method
    p.low[1]=Infinity;p.high[1]=-Infinity
    for(let j=p.start;j<p.end;j++){
      g.pos[j*3+1]+=slope*g.pos[j*3]
      p.low[1]=Math.min(p.low[1],g.pos[j*3+1])
      p.high[1]=Math.max(p.high[1],g.pos[j*3+1])
    }
  }
  const overlap=skins(g,parts)
  const lift=(v,i)=>i%3===1?v+16:v
  const contacts=parts.map((p,i)=>({...p,i,low:p.low.map(lift),high:p.high.map(lift)}))
  const groups=islands({idx:g.idx,pos:g.pos.map(lift)},contacts)
  const loose=groups.map(a=>a.length+' '+a.slice(0,3).map(p=>label(parts[p.i])).join(' / '))
  const feet=contacts.slice(0,end).filter(p=>parts[p.i].low[1]<2.04&&
    contacts.slice(end).some(q=>p.low.every((v,j)=>v<q.high[j]+eps&&p.high[j]>q.low[j]-eps)&&
      p.tris.some(m=>q.tris.some(n=>contact(m,n))))).length
  if(feet<5)issues.add('foot count '+feet)
  console.log(id,'tri',tri,'feet',feet,'lights',4,'always-on',live,'fit',issues.size,'overlap',overlap.length,'loose',loose.length)
  for(const [kind,list] of [['fit',[...issues]],['overlap',overlap],['loose',loose]])
    for(const item of list.slice(0,+(process.env.LIMIT??20)))console.log(id,kind,item)
  if(issues.size+overlap.length+loose.length)errors++
  draws++
}
console.log({draws,errors})
if(errors&&process.env.STRICT!=='0')process.exitCode=1
