// Hosted Node. Use the shipping prepared port mesh, optics collector
// and daylight switch, including the in-flight resident fallback key.
import { readFileSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
import { Works, library, root } from '../terrace/load.mjs'
import { capture } from '../terrace/check.mjs'
import { skins } from '../terrace/skins.mjs'
import { islands } from '../infrastructure/contact.mjs'
const { lantern }=await library('../urban/lantern.ts')
const { prepareWorks }=await library('../port/prepared.ts')
const { roadSwitch }=await library('roadlights/switch.ts')
const { cross,dot,sub }=await library('../vessel/geometry.ts')
const { Kindling,EMBER,placeEmbers,candelaOf }=await library('../light/embers.ts')
const { appendSignLights }=await library('companies/spectrum.ts')
const code=readFileSync(new URL('urban/illuminance.ts',root),'utf8')
const source=code.slice(code.indexOf('export function sources'),code.indexOf('type Point=')).replace('export ','')
const sources=Function('appendSignLights','Kindling','EMBER','placeEmbers','candelaOf',stripTypeScriptTypes(source)+';return sources')(
  appendSignLights,Kindling,EMBER,placeEmbers,candelaOf)
const heads={
  ice:[[0,7.17,2.25,.58,1.19],[0,7.30,3.77,.51,1.13],[0,3.94,-1.22,.44,.84]],
  alpine:[[-.093,8.13,2.44,.42,1.09],[.061,8.2,3.83,.53,1.22],[0,4.11,-1.33,.45,.78]],
  badlands:[[0,8.41,2.27,.64,1.1],[0,8.54,3.84,.71,1.21],[0,4.51,-1.26,.51,.92]]
}
const themeList=(process.env.THEMES??'alpine,ice,badlands').split(',')
const failures=new Set(),references=new Map()
const p3=(a,j)=>a.slice(3*j,3*j+3),coords=v=>v.map(x=>+x.toFixed(5)).join(' ')
const description=p=>p.method+' '+coords(p.low.map((v,i)=>(v+p.high[i])/2))
let models=0,apertures=0,daySwitches=0,legends=0
function inspect(theme,lod) {
  const id=theme+'/'+lod
  const fail=(key,...data)=>{
    if(failures.has(id+' '+key))return
    failures.add(id+' '+key)
    if(failures.size<=30)console.log(id,'FAIL',key,...data)
  }
  const w=new Works(),g=w.g,done=capture(w)
  lantern(w,theme,lod)
  const op=done(),tris=g.idx.length/3
  if(!tris||tris>[650,3850,22500][lod])fail('cost',tris)
  const {pos:p,norm:n,idx}=g
  if(![p,n,g.tint,g.finish,g.uv].every(x=>x.every(Number.isFinite)))fail('stream')
  const seen=new Set()
  let low=99,signed=0
  for(let i=0,k=0;i<idx.length;i+=3) {
    while(idx[i]>=op[k].end)k++
    const ids=idx.slice(i,i+3),v=ids.map(j=>p3(p,j)),[a,b,c]=v
    const normal=cross(sub(b,a),sub(c,a))
    if(Math.hypot(...normal)<1e-11||ids.some(j=>dot(normal,p3(n,j))>=0))
      fail('winding',description(op[k]),i,v)
    const hash=v.map(coords).sort().join('/')
    if(seen.has(hash))fail('repeat',description(op[k]),v)
    seen.add(hash)
    for(const [x,y,z] of v) {
      low=Math.min(y,low)
      if(Math.abs(x)>.53||y<0||y>10.5||z>4.62||z< -1.8)fail('envelope',description(op[k]),x,y,z)
      if(y<3.5&&Math.abs(z)>.44)fail('walk',description(op[k]),x,y,z)
      if(y<6.04&&z>.44)fail('truck',description(op[k]),x,y,z)
    }
    if([90,91].includes(g.finish[2*ids[0]+1])) {
      signed++
      if(v.some(([x])=>Math.abs(Math.abs(x)-.244)>1e-8))fail('sign recess',v)
    }
  }
  if(low!==0||signed!==4)fail('base and direction',low,signed)
  legends+=signed/2
  const overlaps=skins(g,op)
  if(overlaps.length)fail('surface',overlaps.length,overlaps.slice(0,8))
  const loose=islands(g,op)
  if(loose.length)fail('attachment',loose.length,loose.slice(0,8).map(row=>[row.length,row.slice(0,3).map(description)]))
  const work=prepareWorks(w,false,true)
  let result=work.next()
  while(!result.done)result=work.next()
  const {data,panel,lamps}=result.value
  const key=['civic silhouette','fixture','hardware'][lod]+' street lantern'
  const active={...data,portFace:panel}
  let dispose
  const mesh={
    name:'Urban • '+key,getVerticesData:k=>active[k],getIndices:()=>data.indices,
    setVerticesData(k,v){active[k]=v},updateVerticesData(k,v){active[k]=v},
    onDisposeObservable:{addOnce:f=>dispose=f}
  }
  const full=sources(mesh,lamps),light=roadSwitch(),model={key,mesh,sources:full}
  if(full?.length!==3*EMBER)fail('optics count',full?.length)
  const ref=references.get(theme)
  if(ref&&!ref.every((v,j)=>Math.abs(v-full?.[j])<.001))fail('photometry changed with LOD',ref,full)
  if(full&&!ref)references.set(theme,full)
  if(full)for(const [j,[x,y,z,w,h]] of heads[theme].entries()){
    const i=j*EMBER,r=Math.sqrt(.76*w*.844*h/Math.PI)
    const dist=Math.hypot(full[i]-x,full[i+1]-y+.092,full[i+2]-z,full[i+7]-r)
    if(dist>.00001||full[i+9]>-.95||full[i+11]!==-1)fail('aperture',j,dist,full.slice(i,i+EMBER))
    apertures++
  }
  const verify=on=>{
    let lenses=0
    for(let i=0;i<panel.length;i+=4) {
      const source=panel[i+2]
      if(source===70)lenses++
      if(active.portFace[i+2]!==(!on&&source===70?71:source))fail('relay face',i,on)
    }
    if(lenses!==12||model.sources!==(on?full:undefined))fail('relay',lenses,on,model.sources?.length)
    daySwitches++
  }
  light.install(model);verify(false)
  light.update(-.003);verify(false)
  light.update(-.22);verify(true)
  light.update(-.002);verify(true)
  light.update(.645);verify(false)
  dispose?.()
  if(light.update(-.73))fail('stale')
  models++
  console.log(id,'triangles',tris,'overlap',overlaps.length,'loose',loose.length,
    'candela',full&&heads[theme].map((_,i)=>Math.round(full[i*EMBER+3])))
}
for(const theme of themeList)for(const lod of [0,1,2])inspect(theme,lod)
console.log({models,legends,apertures,daySwitches,flags:failures.size})
if(failures.size)process.exitCode=1
