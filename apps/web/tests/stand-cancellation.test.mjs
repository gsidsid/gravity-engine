import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { Scene } from '@babylonjs/core/scene.js'
import { grid } from '../src/sandbox/land/field.ts'
import { finish } from '../src/sandbox/view/slices.ts'

// Substitute just the survey worker reply and the presence of the deferred
// renderer. Run the actual geometry, texture, material and handoff builders.
const hooks = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (name.endsWith('.json')) return {...next(name,context),importAttributes:{type:'json'}}
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (/^\.\.?\//.test(name) && !/\.(ts|json)$/.test(name)) name += '.ts'
    }
    return next(name, context)
  },
  load(url, context, next) {
    const mod = next(url, context)
    if (url.endsWith('/land/sowing.ts')) return {...mod,source:`
      export function* sow(){
        return {patches:[{x:0,z:0,yMin:179,yMax:200,
          trees:Float32Array.of(0,180,0,16,.2,.3,.37,1)}],
          shade:new Uint8Array(16),size:2,atlas:new Uint8Array(4),
          shoots:new Uint8Array(8),alpha:new Uint8Array(1)}
      }`}
    if (url.endsWith('/light/pipeline.ts')) return {...mod,source:String(mod.source).replace(
      '=> pipelines.get(scene)', '=> ({mantle:[0,0,0,0]})')}
    if (url.endsWith('/land/index.ts')) return {...mod,source:String(mod.source).replaceAll('import.meta.env.DEV','false')}
    return mod
  },
})
const { createLand } = await import('../src/sandbox/land/index.ts')
const { sprigmap } = await import('../src/sandbox/genesis/sprigmap.ts')
hooks.deregister()

test('leaving at every planting yield releases only the abandoned survey', async t => {
  const original = {Worker:globalThis.Worker,window:globalThis.window}
  const workers = new Set()
  globalThis.window = Object.assign(new EventTarget(), {setTimeout,clearTimeout,navigator})
  globalThis.Worker = class {
    constructor(url) { this.name = url.pathname.split('/').at(-1); workers.add(this) }
    postMessage() { if (this.name === 'sprigs.worker.ts') this.onmessage({data:new Uint8Array(0)}) }
    terminate() { workers.delete(this) }
  }
  const engine = new NullEngine(), scene = new Scene(engine)
  t.after(() => {
    scene.dispose()
    engine.dispose()
    for (const [name,value] of Object.entries(original))
      if (value === undefined) delete globalThis[name]
      else globalThis[name] = value
  })
  Object.defineProperty(engine,'version',{value:2})
  Object.assign(engine.getCaps(),{textureFloat:true,maxVertexTextureImageUnits:16,
    maxTexturesImageUnits:16,maxCombinedTexturesImageUnits:32})
  engine.createRawTexture2DArray = (data,w,h,layers,...options) => engine.createRawTexture(data,w,h,...options)
  engine.updateTextureData = () => {}
  // Owned for the lifetime of this scene, even when no stand uses it.
  sprigmap(scene)
  const axis = Float64Array.of(-480,0,480)
  const vertices = Float32Array.from(Array(9).fill([180,.65,.17,283]).flat())
  const data = {theme:'meadow',seed:15,axis,vertices,globe:true,at:[0,0]}
  const seat = {step:16, heights:new Float32Array(9).fill(180),cover:new Uint8Array(9*27)}
  const paint = Object.fromEntries(['veins','skin','roof','climates','crags','gravel'].map(k=>[k,new Uint8Array(4)]))
  const made = {geometry:grid(data),paint}
  const create = () => createLand(scene,{...data},undefined,undefined,undefined,undefined,made)
  const live = () => ({
    meshes:scene.meshes.length, geometry:scene.geometries.length, nodes:scene.transformNodes.length,
    materials:scene.materials.length, textures:scene.textures.length, workers:workers.size,
    observers:scene.onBeforeActiveMeshesEvaluationObservable.observers.filter(o=>!o._willBeUnregistered).length,
  })
  const atlas = () => scene.textures.filter(tex=>['Woods • bodies','Woods • branches'].includes(tex.name))
  const baseline = live()
  const active = create()
  const opening = active.plant(seat)
  let slices = 0
  while (!opening.next().done) slices++
  active.unveil()
  const established = live()
  const borrowed = atlas()
  assert.equal(borrowed.length,2)
  assert.ok(slices>30 && established.workers>=3 && established.observers>baseline.observers)
  assert.ok(scene.materials.some(m=>m.name==='Lawn 0'))
  assert.ok(scene.materials.some(m=>m.name==='Dead wood'))
  assert.equal(active.plants.length,1)
  // Cancel a fresh chart and a same-chart replacement at every yield.
  // The caller closes the generator, then disposes its root as surface.ts does.
  for (const inherited of [undefined,active.plants]) {
    for (let stop=1;stop<=slices;stop++) {
      const trial=create(), work=trial.plant(seat,inherited)
      for(let n=0;n<stop;n++)assert.equal(work.next().done,false)
      work.return()
      trial.dispose()
      const label=(inherited?'borrowed':'independent')+' stand at yield '+stop
      assert.deepEqual(live(),established,label)
      assert.ok(borrowed.every(tex=>scene.textures.includes(tex)&&tex.getInternalTexture()),label)
      if(stop%6===0)await new Promise(done=>setTimeout(done,0))
    }
  }
  const next = create()
  finish(next.plant(seat,active.plants))
  assert.equal(atlas().length,2,'successor acquired the original textures after repeated cancellations')
  next.unveil()
  active.dispose()
  assert.deepEqual(live(),established)
  assert.ok(borrowed.every(tex=>scene.textures.includes(tex)&&tex.getInternalTexture()))
  next.dispose()
  assert.deepEqual(live(),baseline)
  t.diagnostic(JSON.stringify({slices,cancellations:slices*2,baseline,established,after:live()}))
})
