import test from 'node:test'
import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'
import {Matrix,Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js'
import {local} from '../../src/sandbox/simulation/frames.ts'
import {RADIUS,goTo} from '../../src/sandbox/simulation/body.ts'
import {framing,matrixPoint,programme} from './suite-plan.mjs'
import {scoreCell} from './suite-score.mjs'

// Check the independent offline scorer against the actual in-game dolly.
const hook=registerHooks({resolve(name,context,next){
  if(name==='@babylonjs/core/Maths/math.vector')name+='.js'
  if(name==='../simulation/schema')name='../simulation/body.ts'
  if(['./orbitalZoom','./terrainCamera','./navigation','../simulation/frames'].includes(name))name+='.ts'
  return next(name,context)
}})
const {dolly,mapLens}=await import('../../src/sandbox/view/dolly.ts')
hook.deregister()

function space(view){
  const levels=view.startsWith('at')?[+view.slice(2)/1000]:[]
  const o=programme('raise',{suite:'full',steps:16,select:['space-'+view+'-0'],levels})
  const c=o.schedule[0],run={launch:{time:0}},aspect=o.width/o.height
  const frames=Array.from({length:o.steps+1},(_,i)=>{
    const {level}=framing(c.view,i/o.steps,.38),altitude=160000
    const track={alpha:1.3,beta:1,radius:60,roll:0,fov:.72}
    const {seat,orbit,fov,range,view:v}=dolly(level,track,mapLens(),local([1,0,0]),Quaternion.Identity(),
      altitude,altitude,Vector3.Zero(),aspect,false)
    const band=level<1.48?'cockpit':level>=3.54?'orbit':'ship'
    return {i,turn:i,ms:100+i*35,dt:i?35:null,cpu:8,time:0,seconds:0,requested:level,level,band,
      deck:band==='orbit'?'map':'flight',mode:band==='cockpit'?'pilot':'track',cockpit:'ready',
      seat,orbit,range,fov,trackRadius:60,bodyRadius:RADIUS,altitude,position:[RADIUS+altitude,0,0],
      eye:v.eye.asArray(),view:Array.from(Matrix.LookAtRH(v.eye,v.eye.add(v.nose),v.roof).m),
      projection:Array.from(Matrix.PerspectiveFovRH(fov,aspect,.1,52000).m),
      mapped:true,mapInView:true,globeShare:1,mainCamera:true,skyPath:2,cabinDrawn:seat>0,
      sun:[1,0,0],output:[1280,720],render:[1280,720],
      jitter:[0,0],phase:i,ready:true,calls:41}
  })
  const cell={...c,viewProof:1,frames,warm:{ready:true,frames:o.warm,ms:400}}
  return {cell,frames,score:()=>scoreCell(o,c,cell,run)}
}

test('real dolly across both body scales, partial seats and the full orbital span',()=>{
  try{
    for(const world of [undefined,{globe:true}]){
      goTo(world)
      for(const view of ['seam','aloft','return','orbit','at3127','at3540','at3811','at4640']){
        const result=space(view).score()
        assert(result.eligible,view+' '+JSON.stringify([result.errors,result.notes]))
      }
    }
  }finally{goTo()}
})

test('reject matched but wrong orbit scale, missing body evidence and unmapped full orbit',()=>{
  for(const change of [
    f=>f.range=5*RADIUS,f=>f.bodyRadius=undefined,f=>f.bodyRadius+=10,
    f=>f.fov=.72,f=>f.projection[5]*=.97,f=>f.orbit=.8,f=>f.deck='flight',
    f=>{f.mapped=false;f.mapInView=false},f=>f.skyPath=0,f=>f.mainCamera=false,f=>f.view[12]+=200,
  ]){
    const {frames,score}=space('at4640')
    change(frames[5])
    assert(!score().eligible,String(change))
  }
})

test('active seat and planet submission cannot be certified by old rehearsal or map flags',()=>{
  const seat=space('cockpit')
  delete seat.frames[4].cockpit
  assert(seat.score().eligible)
  seat.frames[5].cabinDrawn=false
  assert.equal(seat.score().examples.missingCabin,5)
  for(const name of ['orbit','cockpit','native']){
    const s=space(name)
    delete s.cell.viewProof
    assert.equal(s.score().eligible,name==='native')
  }
  const orbit=space('orbit')
  orbit.frames[1].skyPath=1
  assert(orbit.score().eligible)
  orbit.cell.warm.globe={expired:true}
  assert(!orbit.score().eligible)
})

test('chase uses the actual ship profile and keeps a bounded port clearance override',()=>{
  const o=programme('spaceport',{suite:'full',steps:16})
  const run={launch:{time:0,place:[0,0]},paths:{low:{length:200,pitch:.38,yaw:0,evidence:{addresses:12},
    points:[-100,100].map(east=>({east,south:0,ground:0,altitude:250}))}}}
  const cases=o.schedule.filter(c=>c.route==='low'&&c.speed===100&&['chase','chasezoom'].includes(c.view))
  assert.equal(cases.length,2)
  for(const c of cases){
    const {frames}=space('orbit')
    for(const [i,f] of frames.entries()){
      const {level}=framing(c.view,i/o.steps,.38),p=matrixPoint(o,c,run.paths,i)
      const track={alpha:1,beta:1,radius:i===1?40:50,roll:0,fov:.73}
      const {range,fov,seat,orbit}=dolly(level,track,mapLens(),local([1,0,0]),Quaternion.Identity(),
        250,250,Vector3.Zero(),16/9,false)
      Object.assign(f,{level,requested:level,range,fov,seat,orbit,trackRadius:track.radius,mode:'chase',deck:'flight',
        band:'ship',time:i/o.rate,seconds:i/o.rate,speed:100,airSpeed:100,pose:[p.east,250,0],focus:[p.east,0],
        position:[RADIUS+250,0,0],altitude:250,projection:f.projection.with(5,1/Math.tan(fov/2)),low:true,
        active:true,scene:'alpine',chart:[0,0],observer:[0,250,0],terrain:0,floor:0,port:true,share:1,globeShare:0,
        lighting:true,shadows:'ready',whole:true,tiles:{covered:true,focused:true,lensReady:true}})
    }
    const score=()=>scoreCell(o,c,{...c,frames,warm:{ready:true,frames:o.warm,ms:400}},run)
    assert(score().eligible,JSON.stringify(score().errors))
    for(const change of [{mode:undefined,deck:undefined},{mode:'track'},{deck:'map'},{trackRadius:65},{range:61}]){
      const original=frames[0]
      frames[0]={...original,...change}
      assert(!score().eligible)
      frames[0]=original
    }
  }
})
