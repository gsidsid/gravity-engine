import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { trackFlight } from '../src/sandbox/renderer/motionDetail.ts'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera.js'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture.js'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import { Scene } from '@babylonjs/core/scene.js'
import { bladesOf } from '../src/sandbox/genesis/bladeBatch.ts'
import { bladeBytes } from '../src/sandbox/genesis/pasture.ts'
import { grassFlight, overlapGrass } from '../src/sandbox/renderer/grassFlight.ts'
import { advance, finish } from '../src/sandbox/view/slices.ts'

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

test('only the opening batch fills the gap between parked fields and full flight lead', () => {
  const track = grassFlight()
  const at = (x, height = 30, pose = { x: .96, y: -.28, z: 0 }) =>
    track({ x: -x, z: 0 }, x, 0, height, pose, .73, 16 / 9, 50)
  assert.equal(at(0), undefined)
  const opening = at(18), live = at(36)
  assert.ok(Number.isFinite(opening.field(90 - opening.leadX, 0, 32, 96)))
  assert.equal(live.field(90 - live.leadX, 0, 32, 96), Infinity)
  assert.ok(at(18).leadX < 0)
  assert.ok(at(36, 30, { x: .18, y: -.98, z: 0 }))
  assert.equal(at(36), undefined)
  assert.equal(at(140), undefined)
  const resumed = at(158)
  assert.ok(Number.isFinite(resumed.field(90 - resumed.leadX, 0, 32, 96)))
})

test('a moving zoom tracks the eye, while a stationary pan or teleport cannot predict flight', () => {
  const track = grassFlight()
  const at = (ship, x) => track({ x: -ship, z: 0 }, x, 0, 55, { x: .96, y: -.28, z: 0 }, .73, 16 / 9, 50)
  assert.equal(at(0, 0), undefined)
  assert.equal(at(18, 11).leadX, 11 * 4.6)
  assert.equal(at(36, 36).leadX, 25 * 4.6)
  assert.equal(at(36, 42), undefined)
  assert.equal(at(54, -96), undefined)
})

test('a handoff resumes as soon as coverage or safety changes, with both time and frame bounds', t => {
  let frame = 0, now = 0, needed = true
  t.mock.method(performance, 'now', () => now)
  const waiting = () => overlapGrass(() => frame, () => needed)
  const first = waiting()
  assert.equal(advance(first, 1), false)
  needed = false
  assert.equal(advance(first, 1), true)
  needed = true
  const fast = waiting()
  for (; frame < 11; frame++) assert.equal(advance(fast, 1), false)
  assert.equal(advance(fast, 1), true)
  const slow = waiting()
  assert.equal(advance(slow, 1), false)
  now = 680
  assert.equal(advance(slow, 1), true)
  finish(overlapGrass(() => 0, () => assert.fail('a synchronous build must not wait')))
})

// Hold the real queues at the boundary. The two surveys get visibly
// different records, even on the same square. An empty packet is definitive.
function fixture(t) {
  const previous = globalThis.Worker, engine = new NullEngine({ renderWidth: 1504, renderHeight: 846 })
  const scene = new Scene(engine), camera = new FreeCamera('Chase', Vector3.Zero(), scene)
  const texture = RawTexture.CreateRGBATexture(new Uint8Array(16), 2, 2, scene, false)
  camera.fov = .73
  camera.getDirectionToRef = (_, v) => v.set(.96, -.28, 0)
  camera.isInFrustum = () => true
  let now = 0, target
  engine.getDeltaTime = () => 50
  engine.updateTextureData = () => {}
  t.mock.method(performance, 'now', () => now)
  globalThis.Worker = class {
    queue = target
    postMessage(task) { this.queue.push({ worker: this, task }) }
    terminate() {}
  }
  function survey(name, seed = 2026, count = 1) {
    const jobs = [], root = new TransformNode(name, scene)
    const data = { theme: 'meadow', seed, globe: true, axis: new Float64Array([-4096, 4096]),
      vertices: Float32Array.from(Array(4).fill([0, .47, .03, 288]).flat()) }
    const grass = lawn(root, data, new Float32Array(16), { defines: [], uniforms: [], samplers: [] },
      texture, new Vector3(0, 0, 128), texture)
    const blade = new Uint8Array(bladeBytes)
    blade[4] = 255
    blade[8] = name === 'active' ? 41 : 82
    const fields = () => root.getChildMeshes().filter(m => m.name === 'Lawn field')
    function drain(countdown = Infinity) {
      target = jobs
      while (jobs.length && countdown-- > 0) {
        const { worker, task } = jobs.shift()
        const a = task.afar
        const result = a ? { plot: { id: a.id, count, level: a.ring, blades: blade.buffer,
              sight: { minimum: a.minimum, counts: new Uint32Array(64).fill(count) } } }
          : { plot: { id: task.sow.id, count: 0, level: task.sow.level } }
        worker.onmessage({ data: { ...result, ms: 1 } })
      }
    }
    function step(x, hold = false) {
      target = jobs
      now += 50
      root.position.x = -x
      grass.update(x, 30, 0, .00056)
      assert.ok(jobs.length <= 6)
      if (!hold) drain()
    }
    function settle(x) {
      for (let n = 0; n < 100; n++) {
        step(x)
        if (grass.stats.whole) return fields().map(m => [m.material.name, m.position.x, m.position.z,
          bladesOf(m).count, bladesOf(m).buffer.getData()[8]].join('/')).sort()
      }
      assert.fail('unsettled field after draining all work')
    }
    function dispose() {
      root.dispose()
      grass.dispose()
      drain() // Late worker messages must not populate an obsolete survey.
    }
    return { root, grass, fields, step, settle, dispose, drain, jobs }
  }
  t.after(() => {
    scene.dispose()
    engine.dispose()
    if (previous) globalThis.Worker = previous
    else delete globalThis.Worker
  })
  return { scene, survey }
}

test('only a visible, fully faded-in field can release the hidden stand', t => {
  const { survey } = fixture(t), next = survey('next')
  next.root.setEnabled(false)
  for (let i = 0; i < 5; i++) {
    next.step(i * 18, true)
    assert.equal(next.grass.overlap.ready, false)
  }
  let ready = false
  for (let i = 5; i < 25; i++) {
    next.step(i * 18)
    if (i < 8) assert.equal(next.grass.overlap.ready, false)
    if (next.grass.overlap.ready) assert.ok(next.grass.overlap.visible)
    ready ||= next.grass.overlap.ready
  }
  assert.ok(ready)
  next.dispose()
})

for (const count of [1, 0]) test('a borrowed field survives disposal then yields to ' +
  (count ? 'its own worker packet' : 'bare ground'), t => {
  const { scene, survey } = fixture(t)
  const old = survey('active')
  old.settle(0)
  old.step(18, true)
  assert.ok(old.grass.overlap.visible)
  const before = old.fields().filter(m => m.isEnabled())
  assert.ok(before.length)
  const unrelated = survey('other', 91)
  unrelated.root.setEnabled(false)
  unrelated.step(18, true)
  unrelated.grass.overlap.inherit(old.grass.overlap.offer)
  assert.equal(unrelated.fields().length, 0)
  unrelated.dispose()
  assert.ok(before.every(m => m.parent === old.root && m.isEnabled()))
  const next = survey('next', 2026, count)
  next.root.setEnabled(false)
  next.step(18, true)
  next.grass.overlap.inherit(old.grass.overlap.offer)
  const inherited = next.fields()
  assert.ok(inherited.length)
  assert.ok(inherited.every(m => before.includes(m) && !m.isEnabled(false)))
  next.root.setEnabled(true)
  old.dispose()
  next.step(36, true)
  assert.ok(inherited.some(m => m.isEnabled() && !m.isDisposed() && next.grass.materials.includes(m.material)))
  assert.equal(next.grass.stats.whole, false)
  const later = survey('later')
  later.root.setEnabled(false)
  later.step(36, true)
  later.grass.overlap.inherit(next.grass.overlap.offer)
  assert.equal(later.fields().length, 0, 'a field cannot be lent twice')
  later.dispose()
  const settled = next.settle(36)
  assert.ok(inherited.every(m => m.isDisposed()))
  if (count) assert.ok(settled.length && settled.every(key => key.endsWith('/82')))
  else assert.deepEqual(settled, [])
  next.step(720)
  next.settle(0)
  next.dispose()
  assert.equal(scene.meshes.length, 0)
  const direct = survey('direct', 2026, count)
  direct.root.setEnabled(false)
  direct.step(18, true)
  direct.root.setEnabled(true)
  direct.step(36, true)
  assert.deepEqual(direct.settle(36), settled)
  direct.dispose()
})

test('cancelling a hidden survey leaves the original live; a jump evicts borrowed meshes', t => {
  const { scene, survey } = fixture(t)
  const live = survey('active')
  live.settle(0)
  const shown = live.fields().filter(m => m.isEnabled())
  const barren = survey('empty', 2026, 0)
  barren.root.setEnabled(false)
  barren.settle(0)
  barren.grass.overlap.inherit(live.grass.overlap.offer)
  assert.deepEqual(barren.fields(), [])
  barren.dispose()
  const cancelled = survey('cancelled')
  cancelled.root.setEnabled(false)
  cancelled.step(0, true)
  cancelled.dispose()
  assert.ok(shown.length && shown.every(m => m.isEnabled() && m.parent === live.root))
  const next = survey('next')
  next.root.setEnabled(false)
  next.step(0, true)
  next.grass.overlap.inherit(live.grass.overlap.offer)
  const borrowed = next.fields()
  assert.ok(borrowed.length)
  next.root.setEnabled(true)
  live.dispose()
  next.step(-2400, true)
  assert.ok(borrowed.every(m => m.isDisposed()))
  next.dispose()
  assert.equal(scene.meshes.length, 0)
})

test('stopping over an incoming survey finishes the first visible field before switching', t => {
  const { survey } = fixture(t)
  const next = survey('next')
  next.root.setEnabled(false)
  for (let i = 0; i < 11; i++) {
    next.step(0, true)
    next.drain(18)
  }
  assert.equal(next.grass.overlap.ready, true)
  next.dispose()
})

test('only a central plot can come forward alongside the other ring', () => {
  for (const [u, v] of [[1, 0], [0, -1], [.6, .8], [-.8, .6]]) {
    const flight = grassFlight()
    const at = (t, gaze = { x: u, y: 0, z: v }) =>
      flight({ x: -t, z: 0 }, t, 0, 40, gaze, .73, 16 / 9, 50)
    assert.equal(at(0), undefined)
    for (const p of [at(18), at(0)]) {
      const centre = offset => p.centred(p.leadX + u * 102 + v * offset, p.leadZ + v * 102 - u * offset, 64)
      assert.equal(centre(31), true)
      assert.equal(centre(33), false)
    }
    const high = at(18, { x: 0, y: -1, z: 0 })
    assert.equal(high.centred(high.leadX, high.leadZ, 64), false)
  }
})

test('the two middle rings share the six flight slots under frequent chart turnover', t => {
  const { survey } = fixture(t)
  const live = survey('active')
  live.settle(0)
  const step = 24
  const gap = [0, 0]
  for (let i = 1; i <= 96; i++) {
    live.step(i * step, true)
    const tasks = live.jobs.map(({ task }) => task)
    // Both middle rings get through at least once
    // while the camera crosses a 64 m field, even at 24 m per frame.
    const served = [1, 2].map(r => tasks.some(t => t.afar?.ring === r))
    for (let j = 0; j < served.length; j++) {
      gap[j] = served[j] ? 0 : gap[j] + 1
      assert.ok(gap[j] * step < 64, 'missed a full field of travel')
    }
    live.drain()
  }
  live.dispose()
})

test('a speed reversal retires obsolete lawn work and exposes warm tufts only at cruise', t => {
  const { scene, survey } = fixture(t)
  const live = survey('active')
  live.step(0, true)
  assert.ok(live.jobs.length)
  trackFlight(scene, 0, [300, 0, 0])
  live.step(0)
  assert.equal(live.grass.stats.plots, 0)
  assert.equal(live.fields().length, 0, 'late replies cannot resurrect evicted plots')
  live.step(1, true)
  assert.equal(live.jobs.length, 0)
  trackFlight(scene, .25, [190, 0, 0])
  live.settle(2)
  assert.ok(live.fields().length)
  assert.ok(live.fields().every(m => !m.isEnabled()))
  trackFlight(scene, 3, [120, 0, 0])
  live.settle(2)
  assert.ok(live.fields().some(m => m.isEnabled()))
  assert.equal(live.grass.stats.plots, 0)
  trackFlight(scene, 4, [0, 0, 0])
  live.settle(2)
  assert.ok(live.grass.stats.plots)
  live.dispose()
})
