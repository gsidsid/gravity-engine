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
import { Observable } from '@babylonjs/core/Misc/observable.js'
import { flightPixelRatio, frameBudget } from '../src/sandbox/optics/budget.ts'
import { temporalHistory } from '../src/sandbox/optics/history.ts'
import { frameTargets } from '../src/sandbox/optics/targets.ts'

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

test('sustained four fps lowers detail, isolated slow frames and tab switches do not',()=>{
  const b=frameBudget()
  const tick=ms=>b.update(1920,1080,ms,true)
  tick(0)
  const initial={...b.size}
  for(let i=0;i<64;i++)tick(i%24===11?250:16.67)
  assert.deepEqual(b.size,initial)
  for(let i=0;i<100;i++)tick(i%20===0?1300:250)
  assert.deepEqual(b.size,initial)
  for(let i=0;i<32;i++)tick(250)
  assert.deepEqual(b.size,{width:1280,height:720})
  for(let i=0;i<160;i++)tick(16.67)
  assert.ok(b.size.width>1280)
})

test('the flight pixel cap lowers Retina output without changing the normal detail floor',()=>{
  const ratio=cap=>flightPixelRatio(1440,810,2,cap)
  const original=Math.sqrt(3340000/(1440*810))
  for(const cap of [null,'','bad','Infinity','921599','950000.1','3340001'])assert.equal(ratio(cap),original)
  assert.equal(flightPixelRatio(400,300,1,'921600'),1)
  assert.equal(flightPixelRatio(400,300,3,null),2)
  for(const [cap,width,height] of [[null,2436,1370],['2073600',1920,1080],['921600',1280,720]]){
    const dpr=ratio(cap)
    assert.deepEqual([Math.floor(1440*dpr),Math.floor(810*dpr)],[width,height])
    const b=frameBudget()
    for(let i=0;i<64;i++)b.update(width,height,250,true)
    assert.deepEqual(b.size,cap?{width:1280,height:720}:{width:1503,height:845})
  }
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

function harness(){
  const textures=[]
  const engine={
    onContextRestoredObservable:new Observable(),
    createRenderTargetTexture({width,height},options){
      assert.equal(options.generateDepthBuffer,false)
      const texture={width,height,disposed:0}
      textures.push(texture)
      return {texture,dispose(){texture.disposed++}}
    },
  }
  const camera={getWorldMatrix:()=>Matrix.Identity()}
  const hull=Matrix.Identity()
  const projection=Matrix.PerspectiveFovRH(.81,1.8,.12,52000)
  // An off-centre frame must keep its lens shift when jittered.
  projection.setRowFromFloats(2,.014,-.11,projection.m[10],projection.m[11])
  const scene={
    activeCamera:camera,
    getEngine:()=>engine,
    postProcessesEnabled:true,
    getTransformNodeByName:()=>({getWorldMatrix:()=>hull,isEnabled:()=>true}),
    getViewMatrix:()=>Matrix.Identity(),
    lens:projection,
    getProjectionMatrix(){return this.lens},
    setTransformMatrix(_,matrix){this.lens=matrix},
    onBeforeDrawPhaseObservable:new Observable(),
    onAfterDrawPhaseObservable:new Observable(),
  }
  const target={restoreDefaultInputTexture(){delete this.inputTexture}}
  const history=temporalHistory(scene,camera,target)
  const medium={anchor:Vector3.Zero(),time:0}
  let width=1440
  function render(air=medium,deck){
    const input={}
    const effect={
      setMatrix(k,m){input[k]=m.clone()},
      setFloat2(k,...args){input[k]=args},
      setFloat4(k,...args){input[k]=args},
      setFloat(k,v){input[k]=v},
      _bindTexture(k,tex){input[k]=tex},
    }
    history.begin(air,width,900,880,550,false)
    scene.onBeforeDrawPhaseObservable.notifyObservers(scene)
    assert.notDeepEqual(scene.lens.asArray(),projection.asArray())
    assert.ok(Math.abs(scene.lens.m[8]-projection.m[8])<=1/880)
    assert.ok(Math.abs(scene.lens.m[9]-projection.m[9])<=1/550)
    scene.onAfterDrawPhaseObservable.notifyObservers(scene)
    assert.equal(scene.lens,projection)
    if(deck!==undefined)history.trackDeck(deck)
    history.bind(effect)
    assert.notEqual(target.inputTexture.texture,input.memory)
    assert.equal(input.memory.disposed,0)
    return input
  }
  return {render,scene,engine,medium,textures,history,target,hull,projection,resize(w){width=w}}
}

test('history separates site translation from hull motion, and restores the picking projection',()=>{
  const {render,medium,history,projection,hull}=harness()
  const first=render()
  assert.equal(first.resolve[2],0)
  medium.anchor.set(9.25,-4.5,.125)
  medium.time=.02
  hull.setTranslationFromFloats(1,0,0)
  const next=render()
  assert.equal(next.resolve[2],1)
  assert.notEqual(next.memory,first.memory)
  assert.deepEqual(next.previousWorld.asArray(),Matrix.Translation(9.25,-4.5,.125).multiply(projection).asArray())
  assert.deepEqual(next.previousShip.asArray(),projection.asArray())
  assert.equal(next.shipLocal.m[12],-1)
  assert.deepEqual(render().previousShip.asArray(),hull.multiply(projection).asArray())
  history.dispose()
})

test('subpixel accumulation follows an unchanged camera, time and berth',()=>{
  const {render,medium,projection,hull,history}=harness()
  assert.equal(render().stillFrames,0)
  for(let i=0;i<72;i++)render()
  assert.equal(render().stillFrames,48)
  projection.setRowFromFloats(2,.013,-.11,projection.m[10],projection.m[11])
  assert.equal(render().stillFrames,0)
  assert.equal(render().stillFrames,1)
  medium.time+=.01
  assert.equal(render().stillFrames,0)
  hull.setTranslationFromFloats(0,.001,0)
  assert.equal(render().stillFrames,0)
  medium.anchor.x+=.001
  assert.equal(render().stillFrames,0)
  assert.equal(render(medium,-1).stillFrames,0)
  assert.equal(render(medium,-1).stillFrames,1)
  assert.equal(render(medium,-1.001).stillFrames,0)
  history.reset()
  assert.equal(render().resolve[2],0)
  history.dispose()
})

test('the moving table inherits only its own displacement during a lift or seek',()=>{
  const {render,history,medium}=harness()
  assert.deepEqual(render(medium,-13).liftMotion,[-13,0])
  medium.anchor.y+=2
  const motion=render(medium,-12.75)
  assert.deepEqual(motion.liftMotion,[-12.75,-2.25])
  medium.time=3
  assert.deepEqual(render(medium,-12.75).liftMotion,[-12.75,0])
  assert.deepEqual(render().liftMotion,[0,0])
  history.dispose()
})

test('seek, world swap, resize and restored context invalidate history without sampling stale images',()=>{
  const {render,history,textures,resize,engine,medium,target}=harness()
  render()
  assert.equal(render().resolve[2],1)
  for(const t of [.8,.55,.1]){
    medium.time=t
    assert.equal(render().resolve[2],0)
  }
  medium.anchor.x=205
  assert.equal(render().resolve[2],0)
  assert.equal(render().resolve[2],1)
  engine.onContextRestoredObservable.notifyObservers(engine)
  assert.equal(render().resolve[2],0)
  assert.equal(render({...medium}).resolve[2],0)
  resize(1600)
  assert.equal(render().resolve[2],0)
  assert.equal(textures[0].disposed,1)
  assert.equal(textures[1].disposed,1)
  assert.equal(textures.length,4)
  history.begin(undefined,1440,900,1440,900,true)
  assert.equal(target.inputTexture,undefined)
  assert.ok(textures.every(t=>t.disposed===1))
  assert.equal(render().resolve[2],0)
  history.dispose()
  assert.ok(textures.every(t=>t.disposed===1))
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
const {lensLight,sceneOptics}=await import('../src/sandbox/view/lensLight.ts')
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

test('a live resize keeps one colour buffer per stage and moves one depth attachment between stages',()=>{
  let live=0, created=0, depthCount=0
  const engine={
    version:2,getCaps:()=>({depthTextureExtension:true}),
    createRenderTargetTexture({width,height},options){
      live++
      created++
      return {width,height,
        createDepthStencilTexture(compare,filter,stencil,samples){
          assert.ok(options.generateDepthBuffer)
          assert.deepEqual([compare,filter,stencil,samples],[0,false,false,1])
          this.depthStencilTexture={id:++depthCount}
        },
        dispose(){assert.ok(!this.disposed); this.disposed=true;live--}
      }
    },
  }
  const size={width:1480,height:857}, half={width:740,height:428}
  const targets=frameTargets(engine,2,size)
  const pass=()=>({restoreDefaultInputTexture(){delete this.inputTexture}})
  const sky=pass(),glow=pass(),extractor=pass(),film=pass(),port=pass()
  for(const p of [sky,glow,port])targets.register(p,p===glow?half:size)
  const chain=[sky,glow,film]
  // The last stage always reads a separately managed temporal history.
  film.inputTexture={history:true}
  targets.prepare(chain)
  const original=sky.inputTexture
  assert.equal(targets.depth,original.depthStencilTexture)
  for(let i=0;i<120;i++)targets.prepare(chain)
  assert.equal(created,2)
  targets.prepare(chain,extractor)
  assert.equal(extractor.inputTexture,original)
  assert.notEqual(sky.inputTexture,original)
  assert.equal(live,3)
  targets.prepare([port,glow,film])
  assert.equal(port.inputTexture,original)
  assert.equal(extractor.inputTexture,undefined)
  assert.equal(sky.inputTexture,undefined)
  assert.equal(live,2)
  for(let i=0;i<80;i++){
    const leading=i%2?extractor:sky
    size.width++
    targets.prepare(chain,i%2?extractor:undefined)
    assert.ok(!leading.inputTexture.disposed)
    assert.ok(!sky.inputTexture.disposed)
    assert.equal(leading.inputTexture.depthStencilTexture,targets.depth)
    assert.equal(leading.inputTexture.width,size.width)
    assert.equal(glow.inputTexture.width,half.width)
    assert.equal(live,i%2?3:2)
    assert.equal(film.inputTexture.history,true)
  }
  assert.equal(depthCount,81)
  targets.dispose()
  assert.equal(live,0)
  assert.equal(targets.depth,null)
})

test('surface and orbital chains retain bounded slots and release their history and observers',async ()=>{
  const engine=new NullEngine()
  engine._webGLVersion=2
  // The NullEngine exposes the render target wrapper but no GL depth
  // texture implementation. Actual depth is exercised in --check.
  engine.createDepthStencilTexture=()=>({dispose(){}})
  Object.assign(engine.getCaps(),{textureHalfFloatRender:true,textureHalfFloatLinearFiltering:true,depthTextureExtension:true})
  const scene=new Scene(engine)
  scene.useRightHandedSystem=true
  const camera=new FreeCamera('observer',Vector3.Zero(),scene)
  const mat=new ShaderMaterial('Horizon',scene,{vertexSource:'void main(){}',fragmentSource:'void main(){}'},{})
  mat.getActiveTextures=()=>[{is3D:true,name:'Drifting vapour'}]
  const lens=lensLight(scene,camera)
  const sun=new Vector3(.5,.6,0)
  const air=valleyAir(scene,camera,{east:[],vertices:[],sea:0},'alpine',sun)
  const update=active=>{
    air.update(active,{seconds:0},Vector3.Zero(),sun,10,120,-100)
    lens.update(.125)
  }
  // The NullEngine links the post-process effects asynchronously.
  for(let i=0;i<100&&!sceneOptics(scene).history;i++){
    await new Promise(resolve=>setTimeout(resolve,5))
    update(true)
  }
  for(let i=0;i<20;i++){
    const active=i%2===0
    update(active)
    assert.equal(!!sceneOptics(scene).history,active)
    const passes=camera._postProcesses.filter(Boolean)
    assert.equal(camera._postProcesses.length,7)
    assert.equal(passes.length,active?7:4)
    assert.equal(passes.at(-1).name,active?'Lens response':'Film response')
  }
  update(true)
  for(let i=0;i<5;i++){
    engine.onContextRestoredObservable.notifyObservers(engine)
    assert.equal(sceneOptics(scene).history,undefined)
    assert.equal(camera._getFirstPostProcess(),null)
    update(true)
    assert.equal(camera._postProcesses.length,7)
  }
  air.dispose()
  lens.dispose()
  assert.equal(airFor(scene),undefined)
  assert.equal(sceneOptics(scene),undefined)
  assert.equal(camera._getFirstPostProcess(),null)
  assert.equal(engine.postProcesses.length,0)
  scene.dispose()
  engine.dispose()
})

test('a new weather survey can be cancelled or handed over without an airless frame',()=>{
  const engine=new NullEngine()
  engine._webGLVersion=2
  engine.getCaps().textureHalfFloatRender=false
  const scene=new Scene(engine)
  const camera=new FreeCamera('observer',Vector3.Zero(),scene)
  const mat=new ShaderMaterial('Horizon',scene,{vertexSource:'void main(){}',fragmentSource:'void main(){}'},{})
  mat.getActiveTextures=()=>[{is3D:true,name:'Drifting vapour'}]
  const region=(middle,sea)=>({east:[middle],south:[middle+1],vertices:[],sea})
  const sun=new Vector3(.5,.6,0)
  const air=valleyAir(scene,camera,region(100,5),'alpine',sun)
  try {
    air.update(true,{seconds:0,wind_m_s:[0,0,0]},Vector3.Zero(),sun,100,300,101)
    const field=airFor(scene), changes=[]
    let floor,centre
    const effect=new Proxy({
      setTexture(k,v){if(k==='bottom')floor=v},
      setFloat2(k,...xy){if(k==='surveyed')centre=xy},
    },{get:(o,k)=>o[k]??(()=>{})})
    field.bind(effect)
    const previous=floor
    floor.update=pixels=>changes.push([...pixels.subarray(0,4)])
    const abandoned=air.prepare(region(400,50))
    assert.equal(abandoned.next().done,false)
    abandoned.return()
    const work=air.prepare(region(-200,3))
    let result=work.next(),steps=0
    while(!result.done){steps++;result=work.next()}
    assert.ok(steps>=8)
    field.bind(effect)
    assert.deepEqual(centre,[100,101])
    assert.equal(changes.length,0)
    result.value()
    field.bind(effect)
    assert.equal(airFor(scene),field)
    assert.equal(floor,previous)
    assert.deepEqual(centre,[-200,-199])
    assert.deepEqual(changes,[[0,48,0,255]])
    assert.equal(air.prepare({...region(600,2),site:{base:2}}).next().value,undefined)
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
  p.engine={createMultipleRenderTarget:create,createRenderTargetTexture:create}
  p.budget=frameBudget()
  p.budget.update(1920,1080,16,true)
  const next=()=>p.targets=p.allocate(1920,1080,p.free(1920,1080))
  const initial=next(),live=allocated.size
  p.reset=p.freshPaths=false
  for(let i=0;i<100;i++)p.budget.update(1920,1080,32,true)
  const low=next()
  assert.ok(low.w<initial.w)
  for(const key of ['image','meter','glow','wide'])assert.equal(low[key],initial[key])
  assert.notEqual(low.main,initial.main)
  assert.notEqual(low.past,initial.past)
  assert.equal(p.reset,false)
  assert.equal(p.freshPaths,true)
  assert.equal(allocated.size,live)
  assert.equal(p.free(1918,1080),undefined)
  assert.equal(p.reset,true)
  assert.equal(allocated.size,0)
  next()
  p.free()
  assert.equal(allocated.size,0)
})
