import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js'
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { Scene } from '@babylonjs/core/scene.js'
import { soilBytes } from '../../src/sandbox/simulation/survey.ts'
import { bed, excavate } from '../../src/sandbox/berths/foundations.ts'
import { decode, tileIndices, quads } from '../../src/sandbox/land/tile.ts'
import { tileBands } from './axis-bands.mjs'

test('banding preserves every oriented quad, touching pair and the full trailing skirt', () => {
  const original = tileIndices(), order = tileBands(original, quads)
  assert.deepEqual(original, tileIndices())
  assert.notDeepEqual(order, original)
  assert.deepEqual(order.subarray(6 * quads * quads), original.subarray(6 * quads * quads))
  const rank = new Int32Array(quads * quads).fill(-1)
  for (let i = 0; i < rank.length; i++) {
    const v = order[6 * i], x = v % (quads + 1), z = Math.floor(v / (quads + 1))
    const k = x + z * quads
    assert.ok(x < quads && z < quads && rank[k] === -1)
    rank[k] = i
    assert.deepEqual(order.subarray(6*i, 6*i+6), original.subarray(6*k, 6*k+6))
  }
  for (let i=0; i<rank.length; i++) {
    const x=i%quads
    if (x) assert.ok(rank[i-1] < rank[i])
    if (i>=quads) for (const dx of [-1,0,1]) {
      if (x+dx>=0 && x+dx<quads) assert.ok(rank[i-quads+dx] < rank[i])
    }
  }
})

test('a diagnostic upload leaves the 2 m cut and restored production order untouched', async t => {
  const hooks=registerHooks({
    resolve(name, context, next) {
      if (context.parentURL?.includes('/src/sandbox/')) {
        if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
        if (/^\.\.?\//.test(name) && !/\.(ts|json)$/.test(name)) name += '.ts'
      }
      return next(name, context)
    },
  })
  t.after(()=>hooks.deregister())
  const { footings } = await import('../../src/sandbox/land/footings.ts')
  const { createTiles } = await import('../../src/sandbox/land/tiles.ts')
  const n=(quads+1)**2
  const bytes=new Uint8Array(12+(24+soilBytes)*n), view=new DataView(bytes.buffer)
  view.setUint32(0,n,true)
  for(let i=1;i<3+n;i++)view.setFloat32(4*i,180,true)
  const terrain=key=>decode(bytes,key,()=>0)
  const engine=new NullEngine(), scene=new Scene(engine)
  engine.updateTextureData=()=>{}
  const root=new TransformNode('terrain',scene), material=new StandardMaterial('terrain',scene)
  const ledger=footings(scene), queue=[], uploads=[]
  let now=1000
  t.mock.method(performance,'now',()=>now)
  const cuts=[bed(56.25,54.5,9.125,7.625,1.125)]
  const source=tileIndices(), trial=tileBands(source,quads)
  // Intercept only the renderer's initial complete-grid array and its
  // restoration. Verify the actual renderer still supplies ordinary rows.
  const create=engine.createIndexBuffer.bind(engine)
  let original
  t.mock.method(engine,'createIndexBuffer',(data,...args)=>{
    original??=data
    if(data!==original)return create(data,...args)
    assert.deepEqual(data,source)
    const uploaded=create(trial,...args)
    uploads.push(uploaded)
    return uploaded
  })
  const tiles=createTiles(scene,root,material,p=>new Float32Array(p.length/3*2),
    key=>queue.push(key),cuts,ledger,undefined,undefined,()=>.002)
  t.after(()=>{tiles.dispose();scene.dispose();engine.dispose()})
  const eye=new Vector3(32,203,96)
  for(let i=0;i<150;i++){
    now+=60
    tiles.update(eye)
    if(tiles.stats.lensReady && tiles.stats.settled)break
    for(const key of queue.splice(0))tiles.receive(key,terrain(key))
  }
  const key={level:-2,x:0,z:0}
  const cut=scene.getMeshByName('Ground -2:0:0')
  const regular=scene.meshes.filter(m=>m.name.startsWith('Ground -2:') && m!==cut)
  assert.ok(cut && regular.length)
  const vertices={position:{data:terrain(key).position,width:3}}
  const reference=excavate({vertices,indices:source},cuts).indices
  const clipped=cut.geometry.getIndexBuffer()
  for(let i=0;i<2;i++){
    if(i)engine.onContextRestoredObservable.notifyObservers(engine)
    assert.equal(uploads.length,i+1)
    assert.notEqual(uploads[i],clipped)
    assert.ok(regular.every(m=>m.geometry.getIndexBuffer()===uploads[i]))
    assert.equal(cut.geometry.getIndexBuffer(),clipped)
    assert.deepEqual(Array.from(cut.getIndices()),Array.from(reference))
  }
  assert.notEqual(uploads[0],uploads[1])
})
