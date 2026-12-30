// Hosted only. THEMES=ice node tools/capital/dispatch/rearCrown.mjs [rearBank.json]
// Exercise every fleet slot against the pre-crown tangents. Keep the production
// body selection, optics, paint and running gear, and switch only the original
// end-to-end pane derivative in the in-memory control module.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {registerHooks,stripTypeScriptTypes} from 'node:module'
import {Works,library,root} from '../terrace/load.mjs'

const controls=new Set(['motor/glasshouse','workshop/gtCabin'].map(p=>new URL('citykit/mobility/'+p+'.ts',root).href))
const altered=[]
const hook=registerHooks({load(url,ctx,next){
  if(!controls.has(url))return next(url,ctx)
  const raw=readFileSync(new URL(url),'utf8')
  const instrument=raw.replace(/const tangent=([^\r\n]+)\n( +const normal=nrm\()/,'const tangent=globalThis.__rearRuled ? dv : ($1)\n$2')
    .replace('const turn=8*shoulder*','const turn=globalThis.__rearRuled ? 0 : 8*shoulder*')
  assert.notEqual(instrument,raw,url+' tangent')
  altered.push(url)
  return {format:'module',source:stripTypeScriptTypes(instrument),shortCircuit:true}
}})
const {fleet}=await library('../urban/fleet.ts')
hook.deregister()
assert.equal(altered.length,2,'both optical controls loaded')
const slots=[0,4,10,11,13,17],themes=(process.env.THEMES??'ice').split(',')
let count=0,normals=0,affected=0
function seat(theme,id,lod,control){
  globalThis.__rearRuled=control
  const s=new Works()
  fleet(s,theme,id,lod)
  return s
}
const key=(n,i)=>[n[3*i],n[3*i+1],n[3*i+2]]
for(const theme of themes)for(let id=0;id<18;id++)for(let lod=0;lod<3;lod++){
  const q=theme+'/'+id+'/'+lod
  const old=seat(theme,id,lod,true),now=seat(theme,id,lod,false)
  const a=old.g.content(),b=now.g.content()
  for(const k of ['pos','uv','tint','finish','plate'])assert.deepEqual(b[k],a[k],q+' '+k)
  assert.deepEqual(now.g.idx,old.g.idx,q+' indices')
  assert.deepEqual(now.lamps,old.lamps,q+' lamps')
  assert.equal(a.norm.length,b.norm.length)
  const expected=slots.includes(id)
  const endpoints=[0,0]
  let max=0
  for(let i=0;i<b.norm.length/3;i++){
    normals++
    const u=b.uv[2*i],v=-b.uv[2*i+1]-10
    const rear=u>.25&&u<.5&&v>=0&&v<=1&&b.pos[3*i+2]<-.1&&b.norm[3*i+2]<-.08
    const changed=expected&&rear&&(v===0||v===1)
    if(!changed){
      for(let k=3*i;k<3*i+3;k++)assert.equal(b.norm[k],a.norm[k],q+' unrelated normal '+i)
      continue
    }
    const r=key(a.norm,i),s=key(b.norm,i)
    const d=Math.hypot(...s.map((e,j)=>e-r[j]))
    assert(Math.abs(Math.hypot(...s)-1)<.0001&&d>.035&&d<.125,q+' normal '+i+' '+d)
    assert((1-2*v)*(s[1]-r[1])>.005,q+' crown handedness '+v)
    max=Math.max(max,d)
    endpoints[v]++
    affected++
  }
  if(expected){
    assert(endpoints[0]>=4&&endpoints[0]===endpoints[1],q+' changed edges')
    console.log(q,'endpoints',endpoints[0],endpoints[1],'max turn deg',+(2*Math.asin(max/2)*180/Math.PI).toFixed(3))
  }
  count++
}
delete globalThis.__rearRuled
console.log('geometry controls',{count,normals,affected})
if(process.argv[2]){
 const {reports,faults}=JSON.parse(readFileSync(process.argv[2],'utf8'))
 assert.equal(faults.length,0)
 assert.equal(reports.length,8)
 const before={0:.405,4:.222,10:.433,11:.394,12:0,13:.480,14:0,17:.420}
 for(const row of reports){
   const {id,poses}=row
   assert.equal(poses.length,5,row.name)
   assert(Object.hasOwn(before,id),row.name)
   const best=poses[1],worst=Math.max(...poses.map(p=>p.maxCover))
   console.log(id,row.name,'peak hot',worst,'42m before → after',before[id],best.maxCover)
   if(id===12||id===14||id===4){
     assert(Math.abs(before[id]-row.archive)<.001,row.name+' archive unchanged')
     assert(id===4?worst<.24:worst===0,row.name+' 2x aperture control')
     continue
   }
   for(const p of poses){
     assert(p.samples===93&&p.worst.mean>.025&&Number.isFinite(p.energy),row.name+' visible reflections')
     assert(p.maxCover<.295&&p.over===0,row.name+' full sweep at '+p.distance+' '+p.maxCover)
     assert(p.worst.columns<=3,row.name+' residual bars '+p.worst.columns)
   }
   assert(best.maxCover<before[id]*.70,row.name+' relative benefit')
 }
}
console.log('issues 0')
