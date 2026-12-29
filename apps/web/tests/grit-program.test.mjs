import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera.js'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import { Scene } from '@babylonjs/core/scene.js'

const hooks = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (/^\.\.?\//.test(name) && !/\.(ts|json)$/.test(name)) name += '.ts'
    }
    return next(name, context)
  },
})
const { createGrit } = await import('../src/sandbox/particles/grit.ts')
hooks.deregister()

test('the prepared grit program is reused when the first drops and sparks fly', t => {
  const engine = new NullEngine(), scene = new Scene(engine)
  const camera = new FreeCamera('pilot', new Vector3(0, 0, -3), scene)
  scene.activeCamera = camera
  engine.currentRenderPassId = camera.renderPassId
  const grit = createGrit(scene)
  t.after(() => { grit.dispose(); scene.dispose(); engine.dispose() })
  const mesh = scene.getMeshByName('Flying grit')
  const part = mesh.subMeshes[0]
  scene.fogMode = Scene.FOGMODE_EXP2
  scene.render()
  const effect = part.effect
  assert.ok(effect)
  assert.match(effect.defines, /#define FOG\b/)
  assert.match(effect.defines, /#define INSTANCES\b/)
  assert.match(effect.defines, /#define THIN_INSTANCES\b/)
  assert.equal(mesh.forcedInstanceCount, 0)
  assert.equal(mesh.isEnabled(), false)
  assert.equal(grit.live.length, 0)
  const grain = { x: 1, y: 0, z: 3, size: 0.1, vx: 2, vy: 3, vz: 4, age: 0, life: 2, tone: [1, 1, 1], hot_k: 0 }
  for (const n of [1, 67, 0, 34]) {
    grit.clear()
    for (let i = 0; i < n; i++) grit.add({ ...grain, x: i, hot_k: i % 2 ? 1200 : 0 })
    grit.draw({ origin: [0, 0, 0] }, [0, 0, 0])
    scene.render()
    assert.equal(mesh.isEnabled(), n > 0)
    if (n) assert.equal(mesh.forcedInstanceCount, n)
    assert.ok(part.effect === effect)
  }
})
