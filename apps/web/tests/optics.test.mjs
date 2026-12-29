// Run with node --test apps/web/tests/optics.test.mjs. Real GPU and flight
// checks run separately through scripts/optics.mjs.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { readFileSync } from 'node:fs'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera.js'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial.js'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { Scene } from '@babylonjs/core/scene.js'
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder.js'
import '@babylonjs/core/Meshes/thinInstanceMesh.js'
import { fixedPlacements } from '../src/sandbox/optics/placements.ts'
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import { ViewImages } from '../src/sandbox/light/images.ts'
import { frameBudget } from '../src/sandbox/optics/budget.ts'

test('slow loading and warmup frames never decrease the starting detail', () => {
  const budget=frameBudget()
  budget.update(1920,1080,17,true,false)
  const initial={...budget.size}
  for(let i=0;i<500;i++)budget.update(1920,1080,70,true,false)
  assert.deepEqual(budget.size,initial)
  budget.update(1920,1080,70,false)
  assert.deepEqual(budget.size,{width:1920,height:1080})
})

test('responds to sustained missed presents, ignores load spikes and recovers slowly',()=>{
  const budget=frameBudget()
  const tick=(t=16.667)=>budget.update(1920,1080,t,true)
  tick()
  const initial=budget.size.width
  for(let i=0;i<64;i++)tick(i%24===11?148:16.67)
  assert.equal(budget.size.width,initial)
  for(const t of [0,1300,NaN,-2,Infinity])tick(t)
  assert.equal(budget.size.width,initial)
  let reductions=0
  for(let i=0;i<220 && reductions<2;i++)if(tick(i%2?33.33:16.67)) reductions++
  assert.equal(reductions,2)
  assert.ok(budget.size.width<initial)
  const low=budget.size.width
  for(let i=0;i<61;i++)tick()
  assert.equal(budget.size.width,low)
  for(let i=0;i<1200;i++)tick()
  assert.equal(budget.size.width,1920)
  assert.equal(budget.size.height,1080)
})

test('long GPU waits cannot indefinitely restart the resolution controller',()=>{
  for (const cadence of [() => 290, i => i % 11 === 10 ? 260 : 55]) {
    const budget=frameBudget()
    for (let i=0;i<64;i++)budget.update(1920,1080,cadence(i),true)
    assert.deepEqual(budget.size,{width:1280,height:720})
  }
  const budget=frameBudget()
  budget.update(1920,1080,0,true)
  const initial={...budget.size}
  for (let i=0;i<32;i++)budget.update(1920,1080,i===29?1300:16.67,true)
  assert.deepEqual(budget.size,initial)
})

test('a burst that has recovered before the decision keeps the current detail',()=>{
  const budget=frameBudget()
  const tick=(ms)=>budget.update(1920,1080,ms,true)
  tick(0)
  const initial=budget.size.width
  for(let i=0;i<6;i++)tick(16.67)
  for(let i=0;i<19;i++)tick(42)
  for(let i=0;i<6;i++)tick(16.67)
  assert.equal(budget.size.width,initial)
  for(let i=0;i<25;i++)tick(42)
  assert.ok(budget.size.width<initial)
})

test('stable viewports use a bounded pool and do not change the presentation dimensions',()=>{
  for(const [width,height] of [[1,1],[390,844],[1440,900],[2560,1304],[2819,1187]]){
    const b=frameBudget()
    const sizes=new Set()
    const {size,light,half,quarter,eighth}=b
    for(let i=0;i<950;i++){
      b.update(width,height,i<200?39:16,true)
      assert.equal(b.size,size)
      sizes.add(size.width)
      for(const s of [size,light,half,quarter,eighth]){
        assert.ok(s.width>0&&s.height>0&&s.width<=width&&s.height<=height)
        assert.ok(Math.abs(s.width*height-s.height*width)<=width+height)
      }
      assert.ok(size.width>=.44*width&&size.height>=.44*height)
    }
    assert.ok(sizes.size<=9)
    b.update(width,height,100,false)
    assert.deepEqual(size,{width,height})
  }
})

test('a slow flight cannot push surface detail below the desktop floor',()=>{
  for(const [width,height] of [[1280,720],[1920,1080],[2560,1304],[800,540]]){
    const b=frameBudget()
    for(let i=0;i<500;i++)b.update(width,height,100,true)
    assert.ok(b.size.width*b.size.height>=Math.min(width*height,921600)-width-height)
    assert.ok(b.size.width>=width*.6-1 && b.size.height>=height*.6-1)
  }
})

test('shadow outlines and moving placements keep independent bindings across a context rebuild', ()=>{
  for (const separate of [false,true]) {
    const engine=new NullEngine(),scene=new Scene(engine)
    const data=Float32Array.from([...Matrix.Identity().m,...Matrix.Translation(10,2,30).m])
    const live=CreateBox('Tower • launch facilities',{},scene)
    live.metadata={gravityMobile:true}
    live.thinInstanceSetBuffer('matrix',data,16,false)
    const original=live._thinInstanceDataStorage.matrixBuffer
    const shadow=live.clone('Tower • outline • launch facilities',null,true)
    if(separate)shadow.makeGeometryUnique()
    shadow.metadata={shadowOnly:true}
    shadow.thinInstanceSetBuffer('matrix',data.slice(),16,true)
    live.thinInstanceCount=1
    const release=fixedPlacements(scene)
    assert.notEqual(live.geometry,shadow.geometry)
    if(separate)assert.equal(live._thinInstanceDataStorage.matrixBuffer,original)
    assert.equal(live.thinInstanceCount,1)
    assert.equal(shadow.thinInstanceCount,2)
    data[12]=77
    live.thinInstanceBufferUpdated('matrix')
    const previous=live._thinInstanceDataStorage.matrixBuffer.getBuffer()
    scene._rebuildGeometries()
    assert.notEqual(live._thinInstanceDataStorage.matrixBuffer.getBuffer(),previous)
    for(const m of [live,shadow])for(let i=0;i<4;i++)
      assert.equal(m.getVertexBuffer('world'+i).getWrapperBuffer(),m._thinInstanceDataStorage.matrixBuffer)
    assert.equal(shadow._thinInstanceDataStorage.matrixData[12],0)
    assert.equal(live._thinInstanceDataStorage.matrixData[12],77)
    assert.equal(live.getTotalIndices(),shadow.getTotalIndices())
    release()
    scene.dispose()
    engine.dispose()
  }
})

test('static placement bounds match a full walk during rebases and release on replacement', ()=>{
  const engine=new NullEngine(),scene=new Scene(engine)
  const data=new Float32Array(48*16)
  for(let i=0;i<48;i++){
    const m=Matrix.Scaling(3+i*.02,.25,2).multiply(Matrix.RotationY(i*.35))
    m.setTranslationFromFloats(31*(i%8),i,25*Math.floor(i/8))
    m.copyToArray(data,i*16)
  }
  const mesh=(fixed=true)=>{
    const m=CreateBox('Quays • launch facilities',{size:2},scene)
    m.thinInstanceSetBuffer('matrix',data.slice(),16,fixed)
    return m
  }
  const staticBatch=mesh(),moving=mesh(false)
  const reference=mesh(),other=mesh()
  reference.name='ordinary model'
  const release=fixedPlacements(scene)
  assert.equal(staticBatch.doNotSyncBoundingInfo,true)
  assert.equal(moving.doNotSyncBoundingInfo,false)
  assert.equal(reference.doNotSyncBoundingInfo,false)
  const update=(m,i)=>{
    m.position.set(135-i,2*i-101,400-3*i)
    m.rotation.y=i*.09
    m.computeWorldMatrix(true)
    const b=m.getBoundingInfo()
    return [b.boundingBox.minimumWorld.asArray(),b.boundingBox.maximumWorld.asArray(),b.boundingSphere.centerWorld.asArray(),b.boundingSphere.radiusWorld]
  }
  for(let i=0;i<15;i++)assert.deepEqual(update(staticBatch,i),update(reference,i))
  // Changing buffer type invalidates the cached cluster. New placements
  // must be included in the bounds before the next frustum query.
  data[12]=6700
  for(const m of [staticBatch,reference])m.thinInstanceSetBuffer('matrix',data.slice(),16,false)
  assert.deepEqual(update(staticBatch,40),update(reference,40))
  assert.equal(staticBatch.doNotSyncBoundingInfo,false)
  other.dispose()
  assert.equal(other.doNotSyncBoundingInfo,false)
  release()
  scene.dispose()
  engine.dispose()
})

// Resolve the sandbox's browser-style imports in Node, as in the
// existing port and extraction tests.
const loader=registerHooks({
 resolve(name, context, next){
   if(context.parentURL?.includes('/src/sandbox/')){
     if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js'))name+='.js'
     if (/^\.\.?\//.test(name)&&!/[.](ts|json|js)$/.test(name))name+='.ts'
   }
   return next(name,context)
 },
 load(url,context,next){
  if(url.endsWith('/sandbox/port/layout.json'))return {format:'module',shortCircuit:true,source:'export default '+readFileSync(new URL(url),'utf8')}
  return next(url,context)
 },
})
const {flow}=await import('../src/sandbox/extraction/flow.ts')
const {stands,serviceFrame,apronDatum,rise}=await import('../src/sandbox/berths/operations.ts')
const {Pipeline}=await import('../src/sandbox/light/pipeline.ts')
const {airFor,valleyAir}=await import('../src/sandbox/view/weather.ts')
const {lighting}=await import('../src/sandbox/land/atmosphere.ts')
const {fragmentSource}=await import('../src/sandbox/land/slopes.ts')
const {shadeGround}=await import('../src/sandbox/optics/geology.ts')
loader.deregister()

test('the sealed room follows the lift after ventilation stops on both deck sizes',()=>{
 for(const theme of ['ice','badlands'])for(const bay of stands(theme).filter(b=>b.type==='bay')){
   const altitude=apronDatum+bay.deck
   const r=6371000+altitude
   const tick={
     setup:{mission:theme==='ice'?'snowport':'dustport',stand:bay.id},
     craft:{altitude_m:altitude,state:{time_s:24,position_m:[r,0,0],velocity_m_s:[0,0,0],fuel_kg:1100}},
     pose:{attitude_xyzw:[0,0,0,1]},
     air:{vertical_m_s:-1.3,landed:true,thrust_n:0,
          environment:{offset_m:[bay.x,bay.z],wind_m_s:[1,0,-1]}}
   }
   const open=flow(tick,0,true)
   assert.equal(open.clearance,0)
   assert.equal(open.deck,bay.deck)
   assert.equal(open.open,1)
   for(let i=0;i<31*8;i++)serviceFrame(tick,.125,true)
   assert.equal(flow(tick,0),undefined)
   const secured=flow(tick,1,true)
   assert.equal(secured.deck,bay.deck+(bay.capital?.hoist??rise))
   assert.equal(secured.open,0)
   assert.equal(secured.strength,0)
   assert.equal(secured.current,0)
   assert.equal(secured.cloud,undefined)
   assert.equal(secured.aperture,1)
   tick.air.crashed=true
   assert.equal(flow(tick,0,true),undefined)
 }
})

test('level landings follow four lift jets, gear support and vane deflection without sliding belly shade',()=>{
  const bay=stands('ice').find(b=>b.id==='F1')
  const altitude=apronDatum+bay.deck+4.1, r=6371000+altitude
  const tick={
    setup:{vehicle:'kestrel',mission:'snowport',stand:bay.id},
    craft:{altitude_m:altitude,state:{time_s:18,position_m:[r,0,0],velocity_m_s:[-1,0,0],fuel_kg:4100}},
    pose:{attitude_xyzw:[0,0,-Math.SQRT1_2,Math.SQRT1_2]},
    air:{support_m:4.1,vertical_m_s:-1,landed:false,thrust_n:200000,
      environment:{offset_m:[bay.x,bay.z],wind_m_s:[0,0,0]}},
    actuators:{ventral:0,vanes:[0,0]}
  }
  const idle=flow(tick,1,true)
  assert.equal(idle.belly,true)
  assert.ok(idle.clearance<1e-6)
  assert.equal(idle.strength,0)
  assert.ok(Math.abs(idle.jetForeX+3.2)<1e-5)
  assert.ok(Math.abs(idle.jetZ+1.03)<1e-5)
  tick.actuators.ventral=.6
  tick.actuators.vanes=[.15,-.18]
  const swept=flow(tick,0,true)
  assert.ok(swept.strength>0)
  assert.ok(Math.abs(swept.x0-1.45*.15)<1e-5)
  assert.ok(Math.abs(swept.z0+1.45*.18)<1e-5)
  assert.equal(swept.hullX,idle.hullX)
  assert.equal(swept.hullZ,idle.hullZ)
})

test('the survey gets one lighting correction while unrelated shaders stay untouched',()=>{
  const engine=new NullEngine(), scene=new Scene(engine)
  const material=(name,vertexSource,fragmentSource)=>new ShaderMaterial(name,scene,{vertexSource,fragmentSource},{})
  const land=material('survey',lighting,fragmentSource)
  const foliage=material('wood',lighting,'leaves')
  const other=material('other','authored','authored')
  const original=other.shaderPath
  shadeGround(scene)
  assert.equal(other.shaderPath,original)
  assert.equal(foliage.shaderPath.fragmentSource,'leaves')
  assert.notEqual(foliage.shaderPath.vertexSource,lighting)
  assert.notEqual(land.shaderPath.fragmentSource,fragmentSource)
  const installed=land.shaderPath
  shadeGround(scene)
  assert.equal(land.shaderPath,installed)
  scene.dispose()
  engine.dispose()
})

test('a camera cut invalidates temporal rendering without discarding the live snow or simulation', () => {
  const p=Object.create(Pipeline.prototype)
  p.snow={restart(){throw Error('camera movement reset surface weather')}}
  p.frame={site:'approach'}
  p.reset=false
  p.cut()
  assert.equal(p.reset,true)
  assert.equal(p.frame.site,'approach')
})

test('a new weather survey can be cancelled or handed over without an airless frame',()=>{
  const engine=new NullEngine()
  engine.getCaps().textureHalfFloatRender=false
  const scene=new Scene(engine)
  const camera=new FreeCamera('observer',Vector3.Zero(),scene)
  const mat=new ShaderMaterial('Horizon',scene,{vertexSource:'void main(){}',fragmentSource:'void main(){}'},{})
  mat.getActiveTextures=()=>[{is3D:true,name:'Drifting vapour'}]
  const region=(middle,sea)=>({east:[middle],south:[middle+1],vertices:[],sea})
  const sun=new Vector3(.5,.6,0)
  const changes=[]
  const allocate=()=>({texture:{},schedule:produce=>changes.push(produce),dispose(){}})
  const air=valleyAir(scene,camera,region(100,5),'alpine',sun,allocate)
  try {
    air.update(true,{seconds:0,wind_m_s:[0,0,0]},Vector3.Zero(),sun,100,300,101)
    const field=airFor(scene)
    let floor,centre
    const effect=new Proxy({
      setTexture(k,v){if(k==='bottom')floor=v},
      setFloat2(k,...xy){if(k==='surveyed')centre=xy},
    },{get:(o,k)=>o[k]??(()=>{})})
    field.bind(effect)
    const previous=floor
    assert.equal(changes.shift()()[0][1],5)
    const abandoned=air.prepare(region(400,50))
    assert.equal(typeof abandoned,'function')
    const commit=air.prepare(region(-200,3))
    field.bind(effect)
    assert.deepEqual(centre,[100,101])
    assert.equal(changes.length,0)
    commit()
    field.bind(effect)
    assert.equal(airFor(scene),field)
    assert.equal(floor,previous)
    assert.deepEqual(centre,[-200,-199])
    assert.deepEqual(changes.map(produce=>produce()[0][1]),[3])
    assert.equal(air.prepare({...region(600,2),site:{base:2}}),undefined)
  }finally{air.dispose();scene.dispose();engine.dispose()}
})

test('inner resolution changes keep every output texture but invalidate the half-scale ray paths',()=>{
  const allocated=new Set()
  const create=(_,options)=>{
    const t={textures:Array(options.textureCount??1), dispose(){
      assert.ok(allocated.delete(t),'a target was freed twice')
    }}
    allocated.add(t)
    return t
  }
  const p=Object.create(Pipeline.prototype)
  let width=1920,dt=16
  p.engine={createMultipleRenderTarget:create,createRenderTargetTexture:create,
    getRenderWidth:()=>width,getRenderHeight:()=>1080,getDeltaTime:()=>dt,
    getRenderingCanvas:()=>({dataset:{state:'ready'}})}
  p.images=new ViewImages(p.engine,{denoise:true,resolve:true,glare:true},4)
  p.budget=frameBudget()
  const next=()=>p.resize()
  const initial=next(),live=allocated.size
  p.reset=p.freshPaths=false
  dt=32
  for(let i=0;i<100;i++)next()
  const low=next()
  assert.ok(low.w<initial.w)
  for(const key of ['image','meter','glow','wide'])assert.equal(low[key],initial[key])
  assert.notEqual(low.main,initial.main)
  assert.notEqual(low.past,initial.past)
  assert.equal(p.reset,false)
  assert.equal(p.freshPaths,true)
  assert.equal(allocated.size,live)
  width=1918
  const wide=next()
  assert.equal(p.reset,true)
  assert.notEqual(wide.image,low.image)
  assert.equal(allocated.size,live)
  p.images.dispose()
  assert.equal(allocated.size,0)
})
