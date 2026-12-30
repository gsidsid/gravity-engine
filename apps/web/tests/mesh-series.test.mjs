import assert from 'node:assert/strict'
import test from 'node:test'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { Mesh } from '@babylonjs/core/Meshes/mesh.js'
import { Scene } from '@babylonjs/core/scene.js'
import { SeriesMesh } from '../src/sandbox/renderer/meshSeries.ts'

test('a draw included by another mesh skips only its own camera pass in this frame', t => {
  const engine = new NullEngine()
  t.after(() => engine.dispose())
  const scene = new Scene(engine)
  const mesh = new SeriesMesh('follower', scene)
  const other = new Mesh('replacement', scene)
  const render = t.mock.method(Mesh.prototype, 'render', function () { return this })
  const draw = replacement => mesh.render({}, false, replacement)
  engine.currentRenderPassId = 7
  mesh.skip = true
  assert.equal(draw(), mesh)
  assert.equal(render.mock.callCount(), 0)
  draw(other)
  engine.currentRenderPassId = 9
  draw()
  assert.equal(render.mock.callCount(), 2)
  engine.currentRenderPassId = 7
  draw()
  assert.equal(render.mock.callCount(), 2)
  engine.endFrame()
  draw()
  mesh.skip = true
  mesh.skip = false
  draw()
  assert.equal(render.mock.callCount(), 4)
})
