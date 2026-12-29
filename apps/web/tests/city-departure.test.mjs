import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { test } from 'node:test'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { Mesh } from '@babylonjs/core/Meshes/mesh.js'
import { Scene } from '@babylonjs/core/scene.js'

const loader = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/light/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (name.startsWith('./') && !name.endsWith('.ts')) name += '.ts'
    }
    return next(name, context)
  },
})
const { openWeb } = await import('../src/sandbox/light/web.ts')
loader.deregister()

test('publishing once preserves every ray texel, including moving and late city placements', t => {
  function assemble(hold) {
    const engine = new NullEngine(), scene = new Scene(engine)
    t.after(() => { scene.dispose(); engine.dispose() })
    const web = openWeb(scene)
    const positions = [0,0,0, 1,0,0, 1,0,1, 0,0,1]
    const indices = [0,1,2, 2,3,0]
    const pose = x => Float32Array.of(1,0,0,0, 0,1,0,0, 0,0,1,0, x,0,0,1)
    const pigment = (_i, _index, out) => { out.g = 0.5 }
    function panel(name) {
      const mesh = new Mesh(name, scene)
      mesh.setVerticesData('position', positions)
      mesh.setIndices(indices)
      return mesh
    }
    const original = engine.createRawTexture.bind(engine)
    let uploads = 0
    engine.createRawTexture = (...args) => { uploads++; return original(...args) }
    function step() {
      if (hold) web.stageForLaunch(Infinity)
      assert.equal(web.update(Infinity, true, hold), !hold)
      assert.equal(web.complete, !hold)
      if (hold) {
        assert(!web.texture && !web.usable)
        assert.equal(uploads, 0)
      }
    }
    const ship = pose(11)
    web.follow(panel('ship'), ship, () => 1, pigment)
    step()
    const port = panel('port')
    web.hide(port)
    const deck = panel('deck')
    deck.parent = port
    web.fix(deck, pose(13), pigment)
    for (const _ of web.prepare(port)) { /* complete the hidden tree */ }
    web.show(port)
    step()
    const cancelled = panel('cancelled street')
    web.fix(cancelled, pose(9), pigment)
    web.fix(panel('city'), pose(14), pigment)
    web.follow(panel('train'), pose(16), () => 1, pigment, { position: positions, index: indices })
    if (hold) web.stageForLaunch(Infinity)
    cancelled.dispose()
    ship[12] = 32
    assert(web.update(Infinity, true))
    assert(web.usable && web.complete && web.hasStatic)
    assert.equal(uploads, hold ? 1 : 3)
    assert.equal(web.triangles, 8)
    return { data: web.data, root: web.root, moving: web.moving }
  }
  assert.deepEqual(assemble(true), assemble(false))
})
