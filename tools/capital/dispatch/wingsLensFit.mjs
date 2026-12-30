// Hosted Node 24, no client. Exercise the exact body of the injected camera,
// including its first frames, a pending batch and the contact gate after upload.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {stripTypeScriptTypes} from 'node:module'
import {root,library,Works} from '../terrace/load.mjs'
import * as street from './wingsLens.mjs'
const {spec,rolling,axles,fleet}=await library('../urban/fleet.ts')
const {chassis,coachSlot,coachworks}=await library('mobility/workshop/identity.ts')
const {coupeHalf,coupeHeight}=await library('mobility/workshop/coupePlan.ts')
const {registerDye,roadDye}=await library('mobility/workshop/dyes.ts')
const {cutLights}=await library('mobility/motor/transmission.ts')
const source=readFileSync(new URL('urban/carriageways.ts',root),'utf8')
const r=[[-250,550,0,1],[250,550,0,1]]
const theme=(process.env.THEMES??'alpine').split(',')[0]
const deps={spec,rolling,photoAxles:axles,chassis,coachSlot,coachworks,roadDye,
  photoCoupeHalf:coupeHalf,photoCoupeHeight:coupeHeight}
function compiled(code,args){
  const params={...deps,...args}
  return Function(...Object.keys(params),'"use strict";'+code)(...Object.values(params))
}
globalThis.__cityTarget=500
globalThis.__cityN=0
let tests=0
// Simulate the unloaded branch's absent attribute only when the source
// actually contains the later buffer registration (and vice versa).
for(const [adapter,control] of [[street,false]]){
  const batch=control?source.replaceAll('motorLoad','baselineBuffer'):source+'\n// motorLoad\n'
  const src=adapter.fleetSource(batch)
  stripTypeScriptTypes(src)
  const block=src.indexOf('(function convoy(')
  const end=src.indexOf(' }\n    },',block)
  const band=src.indexOf('const sheet = cutLights(g,id,lod);')
  const stop=src.indexOf('const mesh = yield',band)
  assert(block>0&&end>block&&band>0&&stop>band,'observer injection changed')
  const observe=src.slice(block,end)
  const shots=adapter.fleetViews({r,gate:[]})
  for(const cam of shots){
    const local=cam.fleet.lane==='street'
    globalThis.__cityReview=cam
    const slot=cam.fleet.id,id=chassis(slot),key=slot+'/2'
    const number=Array.from({length:230},(_,i)=>i+1).find(n=>coachSlot(id,n,!local)===slot)
    assert(number)
    const deflection=control?0:.0119
    const p={x:0,y:550+(control?.014:.0004-deflection),z:local?2.35:2.42,dx:1,dz:0,bank:0,grade:0,bend:0}
    const car={p,id,number,range:29,local,contactBed:local?1:0,...(control?{}:{deflection})}
    const locations=Array.from({length:6+coachworks.length},()=>[])
    locations[slot].push({p,number})
    locations.sections=[{a:r[0],u:500,v:0,span:500,s:0,c:1,ward:0,road:r}]
    locations.cells=new Map([[0,[0]]])
    locations.wards=[[0,0,250,100,550,0,1,0]]
    const root={},eye={x:0,y:550,z:0}
    const frame=(observations,pending)=>compiled(observe,{
      time:1,observations,express:local?[]:observations.map(q=>q[0]),eye,root,
      loading:slot,pending,photoAddresses:locations})
    for(let i=0;i<7;i++){
      frame([],true)
      assert(!cam.proof&&[...cam.from,...cam.at,cam.fov].every(Number.isFinite),cam.name+' pending')
    }
    assert.equal(cam.at[0],p.x)
    assert.equal(cam.at[2],p.z)
    const g=new Works()
    fleet(g,theme,slot,2)
    registerDye(g,slot)
    compiled(src.slice(band,stop),{g,id:slot,lod:2,cutLights})
    assert.equal(globalThis.__convoyBands[key].length,4)
    const [length,width]=spec[id],[radius,track]=rolling[id]
    const a=width/2,b=slot===17?coupeHalf:length/2
    const data={position:[],contactBed:[0,1,2,3].map(()=>car.contactBed),car:[a,b,track,radius],stations:[...axles[id],axles[id][1],0]}
    for(const f of [-1,1])for(const hand of [-1,1])
      data.position.push(p.x+f*(b+.68),p.y+.008+deflection-.0069*car.contactBed,p.z-hand*(a+.68))
    root.getScene=()=>({meshes:[{isVisible:true,parent:root,name:'Urban • tyre contact',
      subMeshes:[{indexCount:6,effect:{isReady:()=>true}}],getVerticesData:k=>data[k]}]})
    const matrix=new Float32Array(16)
    matrix[13]=p.y
    const active={isVisible:true,thinInstanceCount:1,metadata:{parked:0},
      isVerticesDataPresent:k=>!control&&k==='motorLoad',subMeshes:[{effect:{defines:control?'':'#define MOTOR_LOAD'}}]}
    globalThis.__bodyMeshes={[key]:active}
    globalThis.__convoyGeometry={[key]:{triangles:1200}}
    globalThis.__convoyRide={[key]:{matrix,load:control?null:Float32Array.of(deflection)}}
    globalThis.__convoyDye={}
    frame([[car,2,slot]],false)
    assert(!cam.proof,'missing attributes must not qualify')
    globalThis.__convoyDye[key]=[.216,-.381,roadDye(slot,number),1]
    for(let k=0;k<2;k++)frame([[car,2,slot]],false)
    assert(cam.proof?.footprint.valid,cam.name+' '+JSON.stringify(cam.track))
    assert.equal(!!cam.proof.footprint.control,control)
    assert.equal(cam.proof.contact.discrepancy,0)
    assert(cam.proof.contact.maxTyreErrorMM<.01)
    assert.equal(cam.proof.contact.support,car.contactBed)
    console.log(cam.name,control?'control':'loaded',cam.proof.footprint.touch.map(p=>p.heightMM))
    assert(cam.proof.geometry.triangles>0&&cam.proof.detail===2)
    assert(Math.max(...cam.proof.fill)<.952&&Math.max(...cam.proof.fill)>.65,'fit '+cam.name)
    if(cam.fleet.focus){
      const [from,at]=cam.fleet.focus
      const point=([x,y,z])=>[p.x+z,p.y+y,p.z-x]
      assert.deepEqual(cam.proof.from,point(from))
      assert.deepEqual(cam.proof.at,point(at))
      assert.equal(cam.proof.locus.eye[0],from[0])
      data.contactBed[2]+=.01
      frame([[car,2,slot]],false)
      assert(!cam.proof,'contactBed discrepancy')
      data.contactBed[2]=car.contactBed
      // A second vehicle sitting at the eye must reject the entire
      // frame even when the selected vehicle remains inside its window.
      const [x,y,z]=point(from)
      const obstacle={...car,local,p:{...p,x,y:p.y,z},number:car.number+1,id:1}
      frame([[car,2,slot],[obstacle,0,coachSlot(1,obstacle.number,!local)]],false)
      assert(!cam.proof&&!cam.track,'blocked fixture '+cam.name)
      frame([[car,2,slot]],false)
      frame([[car,2,slot]],false)
      assert(cam.proof?.footprint.valid,'no recovery '+cam.name)
    }
    if(!control){
      active.subMeshes[0].effect.defines=''
      frame([[car,2,slot]],false)
      assert(!cam.proof,'missing MOTOR_LOAD must not qualify')
    }
    tests++
  }
}
assert(tests>0)
if(!process.env.COACH_MACRO)assert.equal(tests,6)
console.log('Moving Sumi and Vesper',tests,'cameras with occlusion, contact and aperture checks')
