import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cameraReady, finishCamera } from '../src/gpu/warmup.ts'

test('hidden camera rehearsals wait for the true pipeline layouts and the following grouped mesh frame', () => {
  let linked = false
  const engine = { asynchronousPipelineCreation: true, frameId: 8, _lastPipelineWaitFrameId: 8,
    areAllEffectsReady: () => linked }
  assert.equal(cameraReady(engine), false)
  linked = true
  assert.equal(finishCamera(engine), false)
  assert.equal(engine.asynchronousPipelineCreation, false)
  engine.asynchronousPipelineCreation = true
  engine.frameId++
  assert.equal(finishCamera(engine), false)
  engine.asynchronousPipelineCreation = true
  engine.frameId++
  assert.equal(cameraReady(engine), true)
  linked = false
  assert.equal(cameraReady(engine), false)
  linked = true
  assert.equal(finishCamera(engine), true)
  assert.equal(engine.asynchronousPipelineCreation, false)
})

test('no waiting or omitted draws on a live frame or one-shot capture', () => {
  const engine = { asynchronousPipelineCreation: false, frameId: 80, _lastPipelineWaitFrameId: 80,
    areAllEffectsReady() { throw Error('A live camera was throttled') } }
  assert.equal(cameraReady(engine), true)
  assert.equal(finishCamera(engine), true)
})
