// node --test apps/web/tests/concourse.test.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { readFileSync } from 'node:fs'
import { stands } from '../src/sandbox/berths/operations.ts'
const hooks = registerHooks({
  resolve(specifier, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (specifier.startsWith('@babylonjs/core/') && !specifier.endsWith('.js')) specifier += '.js'
      if (/^\.\.?\//.test(specifier) && !/[.](ts|json)$/.test(specifier)) specifier += '.ts'
    }
    return next(specifier, context)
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
const { Yard } = await import('../src/sandbox/port/fabrication.ts')
const { raiseAtOnce } = await import('../src/sandbox/port/raise.ts')
const { Works } = await import('../src/sandbox/port/kit.ts')
const { uploadWorks } = await import('../src/sandbox/port/upload.ts')
const { concourse, surveyConcourse, concoursePlan, concourseRail, concourseFloor, foundations } =
  await import('../src/sandbox/metropolis/concourse/index.ts')
const { intercityPlan, railHeight, deckHalf } =
  await import('../src/sandbox/metropolis/intercity/survey.ts')
const { traction } = await import('../src/sandbox/motorpool/traction.ts')
hooks.deregister()
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { Scene } from '@babylonjs/core/scene.js'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera.js'
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { Mesh } from '@babylonjs/core/Meshes/mesh.js'
import '@babylonjs/core/Meshes/thinInstanceMesh.js'

const local = {x:0,z:0,turn:0,base:0,seed:641,links:[true,true]}
const designs=Object.keys(concoursePlan)
const levels=['near','far']
function station(site,level) {
 const yard=new Yard(new Works())
 concourse(yard,[site],level)
 return [...yard.parts()]
}
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' != '+b)

test('The terminal uploads its final metre bounds and equipment tags once', t => {
  const engine = new NullEngine()
  t.after(() => engine.dispose())
  const scene = new Scene(engine)
  const root = new TransformNode('platform', scene)
  const material = new StandardMaterial('housing', scene)
  const works = new Works()
  works.articulated(-1.82, () => works.box(0x89ca34, [842, -14, 23], [4, 2, 6]))
  const channels = new Map()
  const write = Mesh.prototype.setVerticesData
  t.mock.method(Mesh.prototype, 'setVerticesData', function (kind, data, ...args) {
    assert.ok(!channels.has(kind), 'duplicate upload of ' + kind)
    channels.set(kind, data.slice())
    return write.call(this, kind, data, ...args)
  })
  const mesh = uploadWorks(works, material, root, 'platform')
  for (const kind of ['position', 'normal', 'color', 'uv', 'uv2']) {
    assert.ok(channels.has(kind))
    assert.deepEqual(channels.get(kind), mesh.getVerticesData(kind))
  }
  const box = mesh.getBoundingInfo().boundingBox
  assert.deepEqual(box.center.asArray(), [842, -14, 23])
  channels.get('uv').forEach((value, i) => close(value, i % 2 ? -1.82 : .09))
})

test('Malformed surveys are rejected atomically, even when the first site was valid',()=>{
 const site={...local,design:'arcade'}
 const yard=new Yard(new Works())
 for(const bad of [{design:'__proto__'},{x:Infinity},{z:NaN},{links:[true]},{links:[true,1]},{links:[]},{links:null},{turn:null},{seed:NaN},{embed:0},{embed:Infinity},{base:Infinity}]){
  assert.throws(()=>concourse(yard,[site,{...site,...bad}],'near'),RangeError)
 }
 assert.throws(()=>concourse(yard,[site],'medium'),RangeError)
 assert.deepEqual([...yard.parts()],[])
})

test('Rail grade remains fixed on hillsides, with independent footings and a cut/fill veto',()=>{
 const stop={...local,y:railHeight+4,turn:.829}
 const c=Math.cos(stop.turn),s=Math.sin(stop.turn)
 for(const design of designs){
  const flat=surveyConcourse(stop,design,()=>3.9)
  close(flat.site.base,4)
  assert.equal(flat.site.embed,1)
  assert.equal(flat.fit,true)
  const hillside=surveyConcourse(stop,design,(x,z)=>3.75-.28*Math.abs(z*c-x*s))
  assert.equal(hillside.fit,true)
  close(hillside.clearance,.25)
  close(hillside.drop,.25+.28*concoursePlan[design].halfZ)
  assert.equal(hillside.site.embed,Math.ceil(hillside.drop+.5))
  const footings=station(hillside.site,'far').find(p=>p.name.endsWith('footings'))
  assert.ok(footings)
  const low=Math.min(...footings.g.g.pos.filter((_,i)=>i%3===1))
  assert.ok(footings.poses[0][1]+low*footings.poses[0][5]<4-hillside.drop)
  const pit=surveyConcourse(stop,design,()=>-73)
  assert.equal(pit.fit,false)
  assert.equal(pit.site.embed,40)
  const {x,z}=foundations(design).at(-1)
  const ridge=surveyConcourse(stop,design,(e,n)=>Math.hypot(e*c+n*s-x,n*c-e*s-z)<1?7:3.5)
  assert.equal(ridge.fit,false,'detect a ridge below the tower, well outside the track reserve')
  close(ridge.clearance,-3)
  close(ridge.site.base,4)
  assert.throws(()=>surveyConcourse(stop,design,()=>NaN),RangeError)
 }
})

// Check actual triangles, including the close-up replacements. A spanning
// face can intersect the track even if all three vertices sit outside it.
function envelope(parts,design) {
 const {halfX,halfZ,height}=concoursePlan[design]
 let high=-Infinity,triangles=0
 for(const {g,poses,detail,name} of parts){
  triangles+=poses.length*g.g.idx.length/3
  const models=[g]
  if(detail){
    const hero=new Works()
    detail.create(hero)
    models.push(hero)
  }
  for(const model of models){
    const {pos,idx,norm}=model.g
    assert.ok(pos.length>0&&pos.length===norm.length&&pos.every(Number.isFinite)&&norm.every(Number.isFinite),name)
    assert.ok(idx.every(i=>i>=0&&i*3<pos.length),name)
    for(const [x,y,z,turn,sx,sy,sz] of poses){
      const c=Math.cos(turn*Math.PI/2),s=Math.sin(turn*Math.PI/2)
      const points = new Float64Array(pos.length)
      for(let j=0;j<pos.length;j+=3){
        const u=points[j]=x+sx*c*pos[j]+sz*s*pos[j+2]
        const h=points[j+1]=y+sy*pos[j+1]
        const v=points[j+2]=z+sz*c*pos[j+2]-sx*s*pos[j]
        if(Math.abs(u)>halfX+1e-6||Math.abs(v)>halfZ+1e-6||h>height)assert.fail(name+' out of bounds: '+[u,h,v])
        high=Math.max(high,h)
      }
      for(let j=0;j<idx.length;j+=3){
       const a=idx[j]*3,b=idx[j+1]*3,d=idx[j+2]*3
       const bottom=Math.min(points[a+1],points[b+1],points[d+1])
       const top=Math.max(points[a+1],points[b+1],points[d+1])
       const left=Math.min(points[a+2],points[b+2],points[d+2])
       const right=Math.max(points[a+2],points[b+2],points[d+2])
       if(top>=railHeight-4.52 && bottom<=railHeight+5.3 && left<=deckHalf+.025 && right>=-deckHalf-.025)
         assert.fail(name+' intersects guideway or train')
       if(top>.21&&bottom<5.9&&Math.min(points[a],points[b],points[d])<7&&Math.max(points[a],points[b],points[d])>-7)
         assert.fail(name+' obstructs the street-level pedestrian passage')
      }
    }
  }
 }
 assert.ok(high>height-2)
 return {high,triangles}
}

test('Both skyline and street models fit the station, train, pier and through-walk envelopes',t=>{
 close(concourseRail,railHeight)
 close(concourseFloor,railHeight+1.166)
 for(const design of designs){
   let peak
   for(const level of levels){
    const parts=station({...local,design},level)
    const {high,triangles}=envelope(parts,design)
    const lamps=parts.reduce((sum,p)=>sum+p.g.lamps.length*p.poses.length,0)
    t.diagnostic(design+' '+level+' '+JSON.stringify({triangles,parts:parts.length,high,lamps}))
    if(level==='near'){
      peak=high
      assert.ok(triangles<72000&&parts.length<40&&lamps>40)
      assert.ok(parts.some(p=>p.g.faces.length))
    }else{
      assert.ok(Math.abs(high-peak)<.2)
      assert.ok(triangles<3200&&parts.length<=7&&lamps===0)
      assert.ok(parts.every(p=>!p.detail&&!p.g.faces.length))
    }
   }
 }
})

test('Three rotated intercity lines align real stops, bridges and doors outside every port landing reserve',t=>{
 let count=0
 for(const [i,theme] of ['ice','badlands','alpine'].entries()){
  const heading=i*1.33-.48,c=Math.cos(heading),s=Math.sin(heading)
  const point=(along,across)=>[c*along-s*across,s*along+c*across]
  const ground=(x,z)=>-Math.abs(z*c-x*s-5300)*.08-.25
  const plan=intercityPlan([{seed:16+i,points:[point(-950,5300),point(0,5300),point(870,5300)],stops:[0,1,2]}],ground)
  const sites=plan.stations.map((stop,j)=>{
    const design=designs[(i+j)%2]
    const survey=surveyConcourse(stop,design,ground,[true,true])
    assert.ok(survey.clearance>-.000001)
    const site=survey.site
    const {halfX,halfZ}=concoursePlan[site.design]
    for(const stand of stands(theme))assert.ok(Math.hypot(site.x-stand.x,site.z-stand.z)>Math.hypot(halfX,halfZ)+stand.radius+100,stand.id)
    const parts=station(site,'far')
    const [x,y,z,turn]=parts.find(p=>p.name.endsWith('crossing')).poses[0]
    close(x,stop.x);close(z,stop.z);close(turn,-2*heading/Math.PI);close(y+concourseFloor,stop.y+1.166)
    for(const [u,h,v] of parts.find(p=>p.name.endsWith('promenade')).poses) {
     close(h,stop.y+1.166)
     close(Math.abs((u-x)*c+(v-z)*s),(64+halfX)/2)
     close((v-z)*c-(u-x)*s,13.2)
    }
    return site
  })
  const yard=new Yard(new Works())
  concourse(yard,sites,'far')
  assert.equal([...yard.parts()].length,13)
  count+=sites.length
 }
 assert.equal(count,9)
 t.diagnostic(count+' stops sampled at real rail height in three synthetic corridors')
})

test('Shared Yard disposes the distant network and resident close-up station detail with its root',t=>{
 const engine=new NullEngine(),scene=new Scene(engine)
 try{
  const camera=new FreeCamera('inspection',new Vector3(20,14,14),scene)
  scene.activeCamera=camera
  const mat=new StandardMaterial('concourse',scene)
  for(const level of levels){
    const yard=new Yard(new Works())
    const root=new TransformNode('station region',scene)
    const sites=Array.from({length:level==='far'?120:2},(_,i)=>({...local,x:430*i,z:206*i,turn:i*.43,design:designs[i%2],seed:i}))
    concourse(yard,sites,level)
    const standing=raiseAtOnce(yard,root,{material:mat,apron:mat,street:mat})
    for(const point of [[20,14,14],[-24,17,-15],[12,1200,6],[22,13,16]]){
      camera.position.set(...point)
      camera.getViewMatrix(true)
      standing.update(3,true)
    }
    const models=root.getChildMeshes()
    if(level==='far')assert.equal(models.length,13)
    else assert.ok(models.some(m=>m.name.includes('close')))
    t.diagnostic(level+' '+sites.length+' stations, '+models.length+' meshes including resident and shadow models')
    root.dispose(false,false)
    assert.equal(scene.meshes.length,0)
    assert.equal(scene.transformNodes.length,0)
    assert.equal(scene.geometries.length,0)
    assert.ok(scene.materials.includes(mat),'regional material remains owned by the host')
  }
  mat.dispose()
  camera.dispose()
 }finally{
  scene.dispose()
  engine.dispose()
 }
})

test('Yard sends changed placement and drive bytes even after a seek or buffer replacement', () => {
  const engine = new NullEngine(), scene = new Scene(engine)
  try {
    const camera = new FreeCamera('inspection', new Vector3(80, 0, 0), scene)
    const root = new TransformNode('station', scene)
    const material = new StandardMaterial('body', scene)
    material.isReadyForSubMesh = () => true
    const yard = new Yard(new Works())
    const box = g => g.box(0xffa900, [0, 0, 0], [1, 2, 3])
    yard.order('stop', box, [0, 0, 0], [30, 0, 0], [-30, 0, 0])
    yard.detail('stop', box, 10)
    const track = time => [time === 2 ? -0 : 0, 0, 30]
    traction(track, 'tug', time => time)
    yard.motion('tug', box, track)
    const standing = raiseAtOnce(yard, root, {material, apron: material, street: material})
    const stop = root.getChildMeshes().find(m => m.name.startsWith('stop'))
    const tug = root.getChildMeshes().find(m => m.name.startsWith('tug'))
    const sent = new Map()
    engine.updateDynamicVertexBuffer = (gpu, src, start, size = src.byteLength) =>
      sent.set(gpu, src.slice(0, size / 4))
    function update(x, time) {
      sent.clear()
      camera.position.x = x
      camera.getViewMatrix(true)
      standing.update(time)
    }
    const gpu = (mesh, kind = 'world0') => mesh.getVertexBuffer(kind).getBuffer()
    update(80, 0)
    update(80, 0)
    assert.equal(sent.size, 0)
    update(80, 1)
    assert.ok(sent.has(gpu(tug, 'motorPhase')))
    assert.ok(sent.has(gpu(tug, 'motorDemand')))
    assert.ok(!sent.has(gpu(tug)) && !sent.has(gpu(stop)))
    update(-30, 1)
    assert.equal(stop.thinInstanceCount, 2)
    assert.ok(!sent.has(gpu(stop)), 'shrinking an unchanged prefix needs no upload')
    update(0, 1)
    assert.deepEqual([...sent.get(gpu(stop))].filter((_, i) => i % 16 === 12), [30, -30])
    update(80, 0)
    assert.deepEqual([...sent.get(gpu(stop))].filter((_, i) => i % 16 === 12), [0, 30, -30])
    assert.ok(sent.has(gpu(tug, 'motorPhase')))
    update(80, 2)
    assert.equal(sent.get(gpu(tug))[12], -0, 'compare stored words, including signed zero')
    update(80, 0)
    stop.thinInstanceSetBuffer('matrix', stop._thinInstanceDataStorage.matrixData, 16, false)
    update(80, 0)
    assert.deepEqual([...sent.keys()], [gpu(stop)])
  } finally {
    scene.dispose()
    engine.dispose()
  }
})
