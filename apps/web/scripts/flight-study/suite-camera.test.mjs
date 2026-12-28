// Node 24. Drive the serialized matrix hooks, actual navigation, dolly,
// optical shift and Babylon view matrices. No browser or GPU.
import test from 'node:test'
import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'
import {Matrix,Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js'
import {navigation,smooth} from '../../src/sandbox/view/navigation.ts'
import {local} from '../../src/sandbox/simulation/frames.ts'
import {RADIUS} from '../../src/sandbox/simulation/body.ts'
import {matrixPage} from './suite-page.mjs'
import {visibleTerrain,terrainExcused,sunCache} from './suite-visible.mjs'
import {framing,matrixPoint,programme} from './suite-plan.mjs'

const hooks=registerHooks({resolve(name,context,next){
  if(name==='@babylonjs/core/Maths/math.vector')name+='.js'
  // dolly only imports the radius, which schema reexports from body.
  if(name==='../simulation/schema')name='../simulation/body.ts'
  if(['./orbitalZoom','./terrainCamera','./navigation','../simulation/frames'].includes(name))name+='.ts'
  return next(name,context)
}})
const {dolly,frameAbove,mapLens}=await import('../../src/sandbox/view/dolly.ts')
const {orbitArc}=await import('../../src/sandbox/view/orbitalZoom.ts')
hooks.deregister()

async function replay(id,{late=false,freeze=false,lost=false,levels=[],mapDelay=0,miss}={}){
  const o=programme('spaceport',{select:[id],suite:'full',steps:48,warm:4,levels})
  const chase=id.includes('-chase')
  const ctrl={running:false,view:'flight',camera:'track'}
  const route=navigation(),arc=orbitArc(),basis=local([1,0,0]),ship=Quaternion.Identity()
  let flight,first,view,observer
  const window={__matrixCell:cell=>{flight=cell}}
  const engine={_drawCalls:{current:0},_gl:{getExtension:()=>null,getParameter:()=>'mock',isContextLost:()=>false}}
  const scene={getEngine:()=>engine,meshes:[],getActiveMeshes:()=>[]}
  const camera={alpha:1,beta:1,radius:61,fov:.75,getScene:()=>scene,getViewMatrix:()=>view,
    getProjectionMatrix:()=>Matrix.PerspectiveFovRH(camera.fov,16/9,.1,1e7)}
  const ctx={camera,ctrl,route,radius:RADIUS,spin:0,matrixPose:()=>null,
    directionOn:(_,x,z)=>[1,x/RADIUS,z/RADIUS],vectorOn:(_,v)=>v}
  const sample={setup:{place:[0,0]},craft:{state:{time_s:0}},air:{environment:{}}}
  const f={scene,camera,mapped:true,trackRadius:chase?50:61,canvas:{width:1280,height:720,dataset:{state:'ready'}},
    describe:()=>({mission:'spaceport',world:'alpine',time:0}),
    planetScene:{whole:true,auditPort:true,auditActive:true,auditTiles:{covered:true,lensReady:true,focused:true}},
    lumen:{targets:{w:1280,h:720},count:0,historyAge:24,jitter:[0,0],web:{usable:true},
      frame:{sunward:Vector3.Up()}},portShare:1,low:true}
  const worldPath=()=>({low:{yaw:0,pitch:.62,length:3200,points:Array.from({length:161},(_,i)=>
    ({east:i*20,south:0,altitude:713,ground:300}))}})
  let now=1000
  const install=new Function('window','document','addEventListener','o','a','performance','('+matrixPage+')(o,a)')
  install(window,{visibilityState:'visible'},()=>{},o,{framing,matrixPoint,worldPath,visibleTerrain,terrainExcused,sunCache},{now:()=>now})
  for(let n=0;n<6;n++)window.__afterFlightFrame(f)
  for(let i=-o.warm;i<=o.steps+450;i++){
    now+=20
    // Reproduce the old one-render lag in the sandbox's React orders.
    ctrl.camera=late&&i===13?'pilot':'track'
    ctrl.view=late&&i===14?'map':'flight'
    const original={...ctrl}
    const next=window.__beforeFlightFrame(sample,ctx)
    assert.ok(next,window.__matrix.errors.join())
    assert.equal(ctrl.camera,chase?'chase':route.band==='cockpit'?'pilot':'track')
    assert.equal(ctrl.view,route.band==='orbit'?'map':'flight')
    const {level}=route.step(1/30)
    const target={alpha:camera.alpha,beta:camera.beta,radius:f.trackRadius,fov:chase?.73:.75,roll:0}
    const actual=dolly(level,target,{...mapLens(),alpha:target.alpha,beta:target.beta},basis,ship,
      713,413,Vector3.Zero(),16/9,false,undefined,undefined,arc)
    first??=actual
    const lens=freeze?first:actual
    f.mapped=(i+o.warm)*20>=mapDelay&&i!==miss
    f.skyPath=1;f.mainCamera=true;f.cabinDrawn=lens.seat>0
    f.mapInView=lens.range>=14100
    f.share=lens.range>=14100?1:0
    f.low=f.planetScene.auditActive=lens.range<14100
    const shift=(ctrl.camera==='track'?.048:.045)*smooth(1.62,2,level)*(1-smooth(2,2.86,level))
    const pose=frameAbove(lens.view,lens.fov,shift)
    view=Matrix.LookAtRH(pose.eye,pose.eye.add(pose.nose),pose.roof)
    camera.fov=lens.fov
    f.lens=lens;f.sample=next;f.t=next.craft.state.time_s
    f.focus=next.air.environment.offset_m
    observer=[f.focus[0]+pose.eye.x,713+pose.eye.y,pose.eye.z]
    window.__probeLand({observer,active:true,focus:f.focus,sampleLand:()=>[300]})
    f.lumen.count++;engine._drawCalls.current++
    if(lost&&i===13)engine._gl.isContextLost=()=>true
    window.__afterFlightFrame(f)
    assert.deepEqual(ctrl,original,'injected controls escaped submission at '+i)
    if(window.__matrix.done||flight)break
  }
  await new Promise(resolve=>setImmediate(resolve))
  assert.ok(window.__matrix.done)
  return {flight,errors:window.__matrix.errors}
}

test('braking, settling and both camera transitions move the real dolly',async()=>{
  for(const name of ['hold','brake','seam','aloft']){
    const {errors,flight}=await replay('low-'+name+'-100')
    assert.deepEqual(errors,[],name)
    assert.ok(flight.camera.levels>2)
    if(name==='brake'){
      assert.equal(flight.frames[0].speed,100)
      assert.ok(flight.frames.slice(24).every(f=>!f.speed&&!f.airSpeed))
      assert.deepEqual(flight.frames[24].pose,flight.frames.at(-1).pose)
    }
  }
})

test('first orbit allows a cold map by elapsed warm time, never by delaying timed samples',async()=>{
  const cold=await replay('low-orbit-0',{mapDelay:3400})
  assert(cold.flight.warm.ready)
  assert.equal(cold.flight.warm.globe.waitMs,3400)
  assert.equal(cold.flight.warm.stable,4)
  assert(cold.flight.frames.every(f=>f.ready))
  const lost=await replay('low-orbit-0',{miss:7})
  assert.equal(lost.flight.frames[7].ready,false)
  assert.equal(lost.flight.frames[7].dt,20)
  const expired=await replay('low-orbit-0',{mapDelay:8020})
  assert.equal(expired.flight.warm.globe.waitMs,8000)
  assert(expired.flight.warm.globe.expired)
  assert.equal(expired.flight.warm.ready,false)
})

test('chase and chase zoom select the ship-relative camera and restore UI controls',async()=>{
  for(const speed of [0,100,535])for(const view of ['chase','chasezoom']){
    const {errors,flight}=await replay('low-'+view+'-'+speed)
    assert.deepEqual(errors,[])
    assert.ok(flight.frames.every(f=>f.mode==='chase'&&f.speed===speed))
    assert.equal(flight.frames[0].range,50)
    if(view==='chasezoom'){
      assert.ok(flight.frames.some(f=>f.range<25))
      assert.ok(flight.frames.some(f=>f.range>=5799))
    }
  }
})

test('cockpit exit restores the exact submitted view despite stale React pilot or map orders',async()=>{
  const clean=await replay('low-switch-100'),late=await replay('low-switch-100',{late:true})
  assert.deepEqual(clean.errors,[])
  assert.deepEqual(late.errors,[])
  const frames=late.flight.frames
  assert.equal(frames[13].uiMode,'pilot')
  assert.equal(frames[13].mode,'track')
  assert.equal(frames[14].uiDeck,'map')
  assert.equal(frames[14].deck,'flight')
  assert.ok(late.flight.camera.uiLag>clean.flight.camera.uiLag)
  assert.equal(frames[6].seat,1)
  assert.equal(frames[13].range,61)
  for(const [i,v] of frames.entries()){
    assert.deepEqual(v.eye,clean.flight.frames[i].eye)
    assert.deepEqual(v.view,clean.flight.frames[i].view)
    assert.deepEqual(v.projection,clean.flight.frames[i].projection)
  }
})
test('actual continuous dolly, drag and orbital sweeps have distinct optical and angular signatures',async()=>{
  for(const id of ['low-zoom-535','low-drag-100','low-orbit-0','low-return-0']){
    const {flight,errors}=await replay(id)
    assert.deepEqual(errors,[],id)
    const c=flight.camera
    assert.ok(c.maxEyeDelta>1,id)
    if(id.includes('orbit')){
      assert.ok(c.maxTurnRad>.1)
      assert.equal(c.levels,1)
    }else assert.ok(c.levels>12)
    if(id.includes('drag')){
      assert.ok(c.maxTurnRad>1)
      assert.equal(c.fov[0],c.fov[1])
    }
    if(id.includes('zoom')){
      assert.ok(c.fov[1]-c.fov[0]>.05)
      assert.ok(Math.abs(c.range[1]-5800)<.01)
      assert.equal(flight.frames[24].level,1.72)
    }
  }
})
test('moving fixed-distance cameras translate in chart space even with the same ship-relative eye',async()=>{
  for(const name of ['follow','cockpit','wide','close','middle','reverse','far','overhead']){
    const {flight,errors}=await replay('low-'+name+'-100')
    assert.deepEqual(errors,[],name)
    assert.ok(Math.abs(flight.camera.maxObserverDelta-160)<.01,name)
    assert.equal(flight.camera.levels,1)
  }
})
test('frozen output fails even when every requested level was applied',async()=>{
  const r=await replay('low-zoom-535',{freeze:true})
  assert.ok(r.flight.camera.levels>12)
  assert.match(r.errors.join(),/Frozen dolly/)
})
test('context loss does not leak synthetic orders into UI',async()=>{
  const r=await replay('low-switch-100',{late:true,lost:true})
  assert.match(r.errors.join(),/GL lost/)
})
test('a stable globe can start in the narrow band after terrain retires and before camera units change',async()=>{
  // The standalone camera test starts on the legacy planet radius.
  const level=Math.round(1000*(3+.74*Math.log(14300/5800)/Math.log(1.152*RADIUS/5800)))
  const {flight,errors}=await replay('low-at'+level+'-0',{levels:[level/1000]})
  assert.deepEqual(errors,[])
  assert.ok(flight.warm.ready)
  assert.ok(flight.frames.every(f=>f.range>=14100&&f.range<14500&&!f.low&&f.ready))
})
