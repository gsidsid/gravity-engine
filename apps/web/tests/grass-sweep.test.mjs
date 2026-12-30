import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera.js'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture.js'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import { Scene } from '@babylonjs/core/scene.js'
import { bladeBytes, block, span, tuftCell } from '../src/sandbox/genesis/pasture.ts'
import { grassSweep, plotIndex, plotWrap } from '../src/sandbox/renderer/grassSweep.ts'

const hooks = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (/^\.\.?\//.test(name) && !/\.(ts|js|json)$/.test(name)) name += '.ts'
    }
    return next(name, context)
  },
})
const { lawn } = await import('../src/sandbox/genesis/lawn.ts')
hooks.deregister()

test('a low parked camera leads the visible edge, holds while short of grass, then fades', () => {
  const track = grassSweep(span)
  const look = { x: 1, y: 0, z: 0 }
  const step = (x, whole = false, parked = true, above = 6, gaze = look) =>
    track(x, 0, above, gaze, .8, 16 / 9, 40, parked, whole)
  assert.equal(step(0), undefined)
  assert.equal(step(.1), undefined)
  const back = step(-6)
  assert.ok(back.moving)
  assert.equal(back.weight, .5)
  assert.ok(back.rank(2, 0, 4, 20) < 0)
  assert.equal(back.rank(2, 52, 4, 20), 20)
  assert.ok(back.rank(6, 0, 16, 20) < back.rank(2, 0, 4, 20))
  const front = step(0)
  assert.ok(front.rank(28, 0, 4, 20) < 0)
  assert.equal(front.rank(2, 0, 4, 20), 20)
  front.ready[0] = 1
  const waiting = step(0)
  assert.equal(waiting.weight, 1)
  assert.equal(waiting.ready, front.ready)
  assert.equal(waiting.ready[0], 0)
  assert.equal(waiting.rank(28, 0, 4, 20), 20)
  assert.equal(waiting.advance, 0)
  assert.ok(step(0, true).weight < 1)
  for (let i = 0; i < 6; i++) step(0, true)
  assert.equal(step(0, true), undefined)
  assert.equal(step(-2, false, false), undefined)
  assert.equal(step(-8, false, true, 23), undefined)
  assert.equal(step(-10, false, true, 6, { x: 0, y: .8, z: .6 }), undefined)
  assert.ok(step(-12))
  assert.equal(step(30), undefined)
  assert.ok(step(26))
  assert.equal(step(27, false, false), undefined)
})

test('the six worker queue shares the light table only on a low orbit', t => {
  const previous = globalThis.Worker, jobs = []
  globalThis.Worker = class {
    postMessage(task) { jobs.push({ worker: this, task }) }
    terminate() {}
  }
  let now = 0
  t.mock.method(performance, 'now', () => now)
  const engine = new NullEngine({ renderWidth: 1504, renderHeight: 846 })
  const scene = new Scene(engine), root = new TransformNode('Meadow', scene)
  const camera = new FreeCamera('Chase', Vector3.Zero(), scene)
  camera.fov = .73
  camera.getDirectionToRef = (_, v) => v.set(.96, -.28, 0)
  const ms = 1000 / 30, height = 12
  let updates = 0, coverage, lights
  engine.getDeltaTime = () => ms
  engine.updateTextureData = (_, data, x, y, w, h) => {
    if (w !== plotWrap ** 2 || h !== 1 || x || y) return
    updates++
    assert.equal(data.length, w * 4)
    const xy = data.filter((_, i) => i % 4 < 2)
    if (!lights) lights = xy
    else assert.deepEqual(lights, xy)
    coverage = data.filter((_, i) => i % 4 === 2)
  }
  const texture = RawTexture.CreateRGBATexture(new Uint8Array(16), 2, 2, scene, false)
  const land = {
    theme: 'meadow', seed: 2026, axis: new Float64Array([-4096, 4096]),
    vertices: Float32Array.from(Array(4).fill([0, .47, .03, 288]).flat()),
  }
  const grass = lawn(root, land, new Float32Array(16), { defines: [], uniforms: [], samplers: [] },
    texture, new Vector3(0, 0, 128), texture, true)
  t.after(() => {
    grass.dispose()
    scene.dispose()
    engine.dispose()
    if (previous) globalThis.Worker = previous
    else delete globalThis.Worker
  })
  camera.isInFrustum = () => true
  const blade = new Uint8Array(bladeBytes)
  blade[4] = 255
  const chart = { pixels: new Uint8Array(4 * block ** 2), heights: new Float32Array((block / tuftCell) ** 2) }
  const empty = new Set()
  let fields = 0, plots = 0
  function step(x) {
    now += ms
    grass.update(x, height, -6, .00056)
    assert.ok(jobs.length <= 6)
    // Reply to one batch. Follow-up work waits for the next frame.
    for (let n = jobs.length; n > 0; n--) {
      const { worker, task } = jobs.shift()
      const a = task.afar, s = task.sow
      if (a?.ring === 0) fields++
      if (s) {
        plots++
        if (s.j === -2) empty.add(s.i)
      }
      const data = task.survey ? { chart: { ...chart, id: task.survey.id } }
        : a ? { plot: { id: a.id, count: 1, level: a.ring, blades: blade.buffer,
            sight: { minimum: a.minimum, counts: new Uint32Array(64).fill(1) } } }
        : { plot: { id: s.id, count: s.j === -2 ? 0 : 1, level: s.level, blades: blade.buffer,
            ranks: new Uint32Array(33).fill(1, 1) } }
      worker.onmessage({ data: { ...data, ms: 1 } })
    }
  }
  for (let k = 0; k < 12; k++) step(0)
  assert.equal(updates, 0)
  fields = plots = 0
  let partial = false, gaps = false, resolved = false
  for (let k = 1; k <= 28; k++) {
    const x = -k * 6
    step(x)
    assert.equal(updates, k)
    assert.ok(coverage.every(v => v >= 0 && v <= 1))
    partial ||= coverage.some(v => v > 0 && v < 1)
    const i = Math.floor(x / span)
    assert.equal(plotIndex(i, -2), (plotWrap - 2) * plotWrap + (i & (plotWrap - 1)))
    // A plot three places beyond the moving eye has not yet been
    // surveyed. A known bare patch near the eye must remain bare.
    if (!empty.has(i - 3) && coverage[plotIndex(i - 3, -2)] === 0) gaps = true
    for (const col of empty)
      if (Math.abs(col - i) < 6 && coverage[plotIndex(col, -2)] === 1) resolved = true
  }
  assert.ok(fields && plots, 'dispatch both forms under continuous motion')
  assert.ok(partial && gaps && resolved, JSON.stringify({ partial, gaps, resolved }))
  for (let k = 0; k < 160 && !grass.stats.whole; k++) step(-168)
  assert.ok(grass.stats.whole)
  for (let k = 0; k < 8; k++) step(-168)
  const stopped = updates
  step(-168)
  assert.equal(updates, stopped)
  step(-162)
  assert.equal(updates, stopped + 1)
  root.position.x = 8
  step(-156)
  assert.equal(updates, stopped + 1)
})
