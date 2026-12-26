import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'

// Load the same terminal builders as the browser, without a renderer.
const hooks = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (/^\.\.?\//.test(name) && !/\.(ts|json)$/.test(name)) name += '.ts'
    }
    return next(name, context)
  },
  load(url, context, next) {
    if (url.endsWith('/sandbox/port/layout.json'))
      return {
        format: 'module',
        shortCircuit: true,
        source: 'export default ' + readFileSync(new URL(url), 'utf8'),
      }
    return next(url, context)
  },
})
const {intercityPlan,intercity}=await import('../src/sandbox/metropolis/intercity/index.ts')
const {guideway,deckHalf,railHeight,gauge}=await import('../src/sandbox/metropolis/intercity/survey.ts')
const {service}=await import('../src/sandbox/metropolis/intercity/service.ts')
const {deck,deckSections}=await import('../src/sandbox/metropolis/intercity/structure.ts')
const {bearings,radius}=await import('../src/sandbox/metropolis/intercity/bearings.ts')
const {pitch}=await import('../src/sandbox/dispatch/platforms.ts')
const {initSync,landscape}=await import('../src/pkg/gravity.js')
const {worldFor}=await import('../src/sandbox/simulation/worlds.ts')
const {unpack}=await import('../src/sandbox/simulation/survey.ts')
const {elevation}=await import('../src/sandbox/simulation/relief.ts')
hooks.deregister()

const sample={seed:441,points:[[-950,0],[0,0],[870,0]],stops:[0,1,2]}
const valley={seed:441,points:[[-4840,-2360],[-4400,-1680],[-3990,-765],[-3730,130],[-3300,850],[-2850,1650],[-2470,2870],[-2600,4400],[-2770,5950],[-2810,7200],[-3220,8640]],stops:[0,2,4,7,10]}
const flat=()=>0
const coast=()=>true
const close=(a,b,delta=1e-6)=>assert.ok(Math.abs(a-b)<=delta,a+' != '+b+' (tol '+delta+')')
const level=guideway(sample,flat)
const slope=(x,z)=>.015*x+.019*z+18*Math.sin(x*.0023)+7*Math.cos(z*.0017)
const graded=guideway(valley,slope)
test('platforms are flat, at the surveyed point, and aligned over the whole station',()=>{
 const {stations,clearance}=intercityPlan([sample],flat)
 assert.deepEqual(stations.map(({x,z})=>[x,z]),sample.points)
 close(stations[1].y,railHeight)
 close(stations[1].y+1.166,12.6)
 close(clearance(70,0),-deckHalf)
 close(clearance(12,6.66),.235)
 assert.ok(clearance(17,442)>100)
 for(const g of [level,graded]){
  for(const s of g.stations){
   for(let j=-84;j<=84;j++){
    if(s.distance+j<0||s.distance+j>g.length) continue
    const p=g.at(s.distance+j)
    close(p.x,s.x+j*Math.cos(s.turn))
    close(p.z,s.z+j*Math.sin(s.turn))
    close(p.grade,0)
    close(p.y,s.y)
   }
  }
 }
 assert.throws(()=>guideway({seed:1,points:[[5,0],[5,0]]},flat))
 assert.throws(()=>guideway({seed:1,points:[[5,0],[160,0]]},flat))
 assert.throws(()=>guideway({seed:1,points:[[5,0],[220,0],[5,0]]},flat))
})

test('terrain and both shoulders stay clear across the full surveyed valley on the live WASM world',t=>{
 initSync({module:readFileSync(new URL('../src/pkg/gravity_bg.wasm',import.meta.url))})
 const map=unpack(landscape(JSON.stringify(worldFor({mission:'spaceport'})),false,0,0))
 const ground=(x,z)=>elevation(map,x,z)-180
 const g=guideway(valley,ground)
 let min=Infinity,hi=0,sag=0,rate=0
 for(let d=0;d<g.length;d+=1.3){
  const p=g.at(d),before=g.at(d-.02),after=g.at(d+.02)
  for(const z of [-deckHalf,0,deckHalf]){
    const h=p.y-ground(p.x-p.s*z,p.z+p.c*z)
    min=Math.min(min,h);hi=Math.max(hi,h)
  }
  sag=Math.max(sag,Math.abs(after.grade-before.grade)/.04)
  rate=Math.max(rate,Math.abs(p.grade))
 }
 t.diagnostic(JSON.stringify({length:g.length,min,hi,sag,rate}))
 assert.ok(min>10.1)
 assert.ok(rate<.043)
 assert.ok(sag<.0021)
})

test('common rail profile is closed, has valid normal winding and keeps every join within 15 mm',t=>{
 const spine=deckSections(graded)
 let j=1,worst=0
 for(const p of graded.nodes){
  while(spine[j].d<p.d) j++
  const a=spine[j-1],b=spine[j],k=(p.d-a.d)/(b.d-a.d)
  const error=['x','y','z'].map(key=>p[key]-(a[key]+k*(b[key]-a[key])))
  worst=Math.max(worst,Math.hypot(...error))
 }
 assert.ok(worst<=.015)
 const {idx,pos,norm}=deck(graded).g
 const edges=new Map()
 const corner=i=>pos[i*3]+':'+pos[i*3+1]+':'+pos[i*3+2]
 let rolled=0
 for(let i=0;i<idx.length;i+=3){
  const a=idx[i]*3,b=idx[i+1]*3,c=idx[i+2]*3
  const u=pos[b]-pos[a],v=pos[b+1]-pos[a+1],w=pos[b+2]-pos[a+2]
  const p=pos[c]-pos[a],q=pos[c+1]-pos[a+1],r=pos[c+2]-pos[a+2]
  const dot=(v*r-w*q)*norm[a]+(w*p-u*r)*norm[a+1]+(u*q-v*p)*norm[a+2]
  if(!(dot<-1e-10))rolled++
  for(let k=0;k<3;k++){
   const x=corner(idx[i+k]),y=corner(idx[i+(k+1)%3])
   const key=x<y?x+' '+y:y+' '+x
   if(edges.has(key))edges.delete(key);else edges.set(key,1)
  }
 }
 t.diagnostic(JSON.stringify({triangles:idx.length/3,worst,rolled,openEdges:edges.size}))
 assert.equal(rolled,0)
 assert.equal(edges.size,0)
})

test('station supports leave a centre passage, move around crossing roads and straddle parallel ones',()=>{
 const center=level.stations[1].distance
 const plain=bearings(level,flat,coast)
 const under=plain.filter(x=>Math.abs(x.distance-center)<83)
 assert.deepEqual(under.map(x=>Math.round(x.distance-center)),[-38,38])
 const crossing=plain.find(x=>!x.station).at.x
 const clear=(x,z,r)=>Math.abs(x-crossing)>6+r&&(x<200||x>480||Math.abs(z)>9+r)
 const placed=bearings(level,flat,clear)
 assert.ok(placed.some(b=>b.feet.length===2))
 for(const b of placed)for(const p of b.feet){
  assert.ok(clear(p.x,p.z,radius))
  assert.ok(b.at.y-p.level>7)
 }
 assert.equal(placed.length,plain.length)
 for(const b of bearings(graded,slope,coast))for(const p of b.feet){
  assert.ok(p.level>slope(p.x,p.z))
  assert.ok(p.bottom<slope(p.x,p.z))
 }
})

test('dwell, sliding plugs and wheel positions remain coherent through stops, bends and rewinds',t=>{
 let maxGap=0,top=0,accel=0
 for(const side of [-1,1]){
  const train=service(graded,side,true)
  assert.equal(train.body.length,5)
  assert.equal(train.calls.length,2*(graded.stations.length-1))
  for(const call of train.calls){
   const s=graded.stations[call.stop],m=call.centre
   const p=train.body[2](m)
   close(p[0],s.x-side*gauge*Math.sin(s.turn))
   close(p[1],s.y)
   close(p[2],s.z+side*gauge*Math.cos(s.turn))
   for(let j=0;j<train.body.length;j++){
     const pos=train.body[j](m)
     const at=train.body[j](m+2)
     for(let k=0;k<3;k++)close(pos[k],at[k])
     for(const group of train.doors){
      const moving=group[j](m)
      close((moving[2]-pos[2])*Math.cos(s.turn)-(moving[0]-pos[0])*Math.sin(s.turn),side*.176)
      const shut=group[j](m+.5*call.dwell-.65)
      for(let k=0;k<3;k++)close(pos[k],shut[k])
     }
   }
  }
  for(let m=-.37;m<train.period;m+=.31){
   const pos=train.body.map(fn=>fn(m))
   for(let j=1;j<pos.length;j++){
     const a=pos[j-1],b=pos[j]
     maxGap=Math.max(maxGap,Math.abs(Math.hypot(a[0]-b[0],a[2]-b[2],a[1]-b[1])-pitch))
   }
   const v=train.body[2]
   const p=v(m),a=v(m-.1),b=v(m+.1),later=v(m+train.period)
   for(let j=0;j<3;j++)close(p[j],later[j])
   top=Math.max(top,Math.hypot(...[0,1,2].map(j=>(b[j]-a[j])*5)))
   accel=Math.max(accel,Math.hypot(...[0,1,2].map(j=>(b[j]+a[j]-2*p[j])*100)))
   assert.deepEqual(p,v(m))
  }
 }
 t.diagnostic(JSON.stringify({maxGap,top,accel}))
 assert.ok(top<=53.08&&top>38)
 assert.ok(accel<2.4)
 assert.ok(maxGap<.009)
})

test('the renderer selects local mechanical detail, keeps both tracks on replay and releases its own draws',async t=>{
 const {NullEngine}=await import('@babylonjs/core/Engines/nullEngine.js')
 const {Scene}=await import('@babylonjs/core/scene.js')
 const {TransformNode}=await import('@babylonjs/core/Meshes/transformNode.js')
 const {FreeCamera}=await import('@babylonjs/core/Cameras/freeCamera.js')
 const {Vector3}=await import('@babylonjs/core/Maths/math.vector.js')
 const {StandardMaterial}=await import('@babylonjs/core/Materials/standardMaterial.js')
 const engine=new NullEngine()
 const scene=new Scene(engine)
 const root=new TransformNode('test',scene)
 const material=new StandardMaterial('station metal',scene)
 const camera=new FreeCamera('trackside',new Vector3(0,13,-9),scene)
 camera.setTarget(new Vector3(34,13,-4))
 const start=scene.meshes.length
 const line=intercity(scene,root,[sample],flat,coast,{material,apron:material,street:material})
 try {
   assert.equal(line.runs.length,2)
   assert.equal(line.stations.length,3)
   line.update(0,camera.position)
   const draw=name=>scene.meshes.find(m=>m.name.includes(name))
   const clamp=draw('rail anchors')
   assert.ok(clamp.isVisible&&clamp.thinInstanceCount>60)
   const limit=clamp.thinInstanceCount
   const active=scene.meshes.filter(m=>m.isVisible&&m.name.startsWith('Intercity'))
   t.diagnostic(JSON.stringify(active.map(m=>[m.name.split(' • ')[1],m.thinInstanceCount,m.getTotalIndices()/3])))
   assert.ok(active.length<26)
   camera.position.set(0,1432,-1370)
   line.update(240.2,camera.position)
   assert.equal(clamp.isVisible,false)
   camera.position.set(0,13,-9)
   line.update(0,camera.position)
   assert.equal(clamp.isVisible,true)
   assert.equal(clamp.thinInstanceCount,limit)
 } finally {
   line.dispose()
   assert.equal(scene.meshes.length,start)
   assert.ok(scene.materials.includes(material))
   assert.equal(root.isDisposed(),false)
   scene.dispose()
   engine.dispose()
 }
})
