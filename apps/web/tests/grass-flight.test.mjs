import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera.js'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture.js'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import { Scene } from '@babylonjs/core/scene.js'
import { bladeBytes, lawnReach, longest, ringEnd, ringStart, rings, stretchFor, tallestTuft } from '../src/sandbox/genesis/pasture.ts'
import { passingGround } from '../src/sandbox/land/motionDetail.ts'
import { adopt, look, seen } from '../src/sandbox/view/detail.ts'
import { grassFlight } from '../src/sandbox/renderer/grassFlight.ts'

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
const { cameraEdges } = await import('../src/sandbox/genesis/sight.ts')
hooks.deregister()

test('lookahead follows the ship and resets on a parked orbit, a zoom jump or a close landing', () => {
  const flight = grassFlight()
  const chase = { x: .96, y: -.28, z: 0 }, down = { x: 0, y: -1, z: 0 }
  const at = (ship, eye = ship, high = 29, gaze = chase, ms = 1000 / 30) =>
    flight({ x: -ship, z: 0 }, eye, 0, high, gaze, .73, 16 / 9, ms)
  assert.equal(at(0), undefined)
  assert.equal(at(0, 18), undefined)
  assert.equal(at(0, -18), undefined)
  assert.equal(at(18), undefined)
  assert.equal(at(36, 36, 4), undefined)
  assert.equal(at(54, 54, 18, down), undefined)
  assert.equal(at(72, 72, 520), undefined)
  assert.equal(at(600), undefined)
  const fast = at(670)
  assert.ok(fast.leadX > 0 && fast.leadX <= 128)
  assert.ok(at(652).leadX < 0)
  assert.equal(at(652), undefined)
  // A long frame still advances the arrival by only 50 ms.
  const delayed = at(670, 670, 29, chase, 120)
  assert.ok(delayed.leadX >= 4 * 18 && delayed.leadX <= 6 * 18)
})

for (const forecast of [false, true]) test('a six-job grass queue keeps visible cover on a 535 m/s pass, a reversal and a stop ' +
  (forecast ? 'with a swept view' : 'with a free camera'), t => {
  // Exercise the real queue, ring admission, arrival fades and cache.
  // Fixed-size answers isolate demand from machine speed and biome density.
  const previous = globalThis.Worker, jobs = []
  let sent = 0
  globalThis.Worker = class {
    postMessage(task, transfer) {
      const sample = (task.sow ?? task.afar ?? task.strew).ground
      if (task.afar) sent++
      jobs.push({ worker: this, task: structuredClone(task, { transfer }) })
      assert.equal(sample.byteLength, 0, 'each job must transfer its own samples')
    }
    terminate() {}
  }
  let now = 0
  t.mock.method(performance, 'now', () => now)
  const engine = new NullEngine({ renderWidth: 1504, renderHeight: 846 })
  const scene = new Scene(engine), root = new TransformNode('Meadow', scene)
  const camera = new FreeCamera('Chase', Vector3.Zero(), scene)
  camera.setTarget(new Vector3(.96, -.28, 0))
  camera.fov = .73
  const previousLens = seen()
  t.after(() => adopt(previousLens))
  look(camera.fov, engine.getRenderHeight())
  const { pixel } = seen()
  camera.getDirectionToRef = (_, v) => v.set(.96, -.28, 0)
  const ms = 1000 / 30, height = 29
  engine.getDeltaTime = () => ms
  const texture = RawTexture.CreateRGBATexture(new Uint8Array(16), 2, 2, scene, false)
  const land = {
    theme: 'meadow', seed: 2026, axis: new Float64Array([-4096, 4096]),
    vertices: Float32Array.from(Array(4).fill([0, .47, .03, 288]).flat()),
  }
  const grass = lawn(root, land, new Float32Array(16), { defines: [], uniforms: [], samplers: [] },
    texture, new Vector3(0, 0, 128), texture)
  t.after(() => {
    grass.dispose()
    scene.dispose()
    engine.dispose()
    if (previous) globalThis.Worker = previous
    else delete globalThis.Worker
  })
  const visible = new Set()
  camera.isInFrustum = mesh => {
    if (mesh.name !== 'Lawn field') return false
    const ring = Number(mesh.material.name.split(' ').at(-1)), side = rings[ring].side
    const x = mesh.position.x + root.position.x, z = mesh.position.z
    const margin = .5 + side / 128
    const near = Math.hypot(Math.max(0, x - margin, -x - side - margin), Math.max(0, z - margin, -z - side - margin))
    const wide = Math.sqrt(ringEnd(ring) ** 2 - height ** 2) + margin
    assert.ok(near <= wide && x <= wide && x + side >= -wide, 'no early draw beyond this ring')
    if (x + side < 44 || x > 185 || z > 38 || z + side < -38) return false
    visible.add([ring, mesh.position.x, z].join('/'))
    return true
  }
  const blade = new Uint8Array(bladeBytes)
  blade[4] = 255
  const passage = passingGround({ seat: { heights: new Float32Array(385 ** 2), step: 16 } }, 128)
  const edges = cameraEdges(camera, new Float64Array(12))
  let lastX = 0, requested = 0, skipped = 0
  function rank(i, j, side, over, slack, reach, detail) {
    assert.equal(detail.height, tallestTuft)
    assert.equal(detail.pixel, seen().pixel)
    assert.equal(detail.rampMs, 180)
    assert.ok(reach > 0 && reach <= detail.fadeEnd && detail.fadeEnd > detail.fadeFrom)
    const result = passage.priority(i, j, side, over, slack, reach, detail)
    requested++
    if (!result) skipped++
    return result
  }
  function step(x, budget) {
    const before = sent
    now += ms
    root.position.x = -x
    visible.clear()
    passage.course({ x: (x - lastX) * 1000 / ms, y: 0, z: 0 })
    lastX = x
    const moving = forecast && passage.move(x, height, 0, edges)
    grass.update(x, height, 0, pixel, moving ? rank : undefined)
    assert.ok(jobs.length <= 6)
    const field = jobs.some(({ task }) => task.afar)
    while (jobs.length && budget-- > 0) {
      const { worker, task } = jobs.shift()
      const a = task.afar
      const data = a ? { plot: { id: a.id, count: 1, level: a.ring, blades: blade.buffer,
            sight: { minimum: a.minimum, tallest: longest, thin: 0, counts: new Uint32Array(65).fill(1) } } }
        : { plot: { id: task.sow.id, count: 0, level: task.sow.level } }
      worker.onmessage({ data: { ...data, ms: 1 } })
    }
    return forecast ? sent > before : field
  }
  function settle() {
    for (let i = 0; i < 100; i++) {
      step(0, 1000)
      if (grass.stats.whole) return [...visible].sort()
    }
    assert.fail('work did not drain at the original pose')
  }
  const opening = settle()
  assert.ok(opening.length > 0)
  // The rectangle includes fields which the shader has already faded
  // out. Sample the ground it covers in the actual lens, weighting by
  // projected area and the same two ramps as the blade shader.
  const samples = [], stretch = stretchFor(pixel)
  const smooth = (a, b, d) => {
    const u = Math.min(1, Math.max(0, (d - a) / (b - a)))
    return u * u * (3 - 2 * u)
  }
  let totalWeight = 0
  for (let u = 46; u < 185; u += 4) for (let z = -36; z < 38; z += 4) {
    const depth = .96 * u + .28 * height, half = Math.tan(camera.fov / 2) * depth
    if (Math.abs(.28 * u - .96 * height) > half || Math.abs(z) > half * 16 / 9) continue
    const d = Math.hypot(u, z, height)
    for (const [ring, { side, full }] of rings.entries()) {
      const from = ringStart(ring, stretch), next = ring + 1 < rings.length ? ringStart(ring + 1, stretch) : 2 * from
      const weight = smooth(from, ring ? full : lawnReach(stretch), d) *
        (1 - smooth(next, ringEnd(ring), d)) / depth ** 3
      if (weight) {
        samples.push({ ring, u, side, z: side * Math.floor(z / side), weight })
        totalWeight += weight
      }
    }
  }
  const legs = []
  for (const sign of [1, -1]) {
    let showing = 0, gap = 0, longest = 0, minimum = Infinity, total = 0, ready = 0, least = 1
    const byRing = rings.map(() => 0)
    const first = sent
    for (let i = 1; i <= 95; i++) {
      const x = (sign > 0 ? i : 95 - i) * 535 / 30
      const field = step(x, 6)
      if (i < 48) continue
      // The next field must be on its way before the current one expires.
      gap = field ? 0 : gap + 1
      longest = Math.max(longest, gap)
      minimum = Math.min(minimum, visible.size)
      total += visible.size
      for (const field of visible) byRing[Number(field.split('/')[0])]++
      let weight = 0
      for (const s of samples)
        if (visible.has([s.ring, s.side * Math.floor((x + s.u) / s.side), s.z].join('/'))) weight += s.weight
      ready += weight / totalWeight
      least = Math.min(least, weight / totalWeight)
      if (visible.size) showing++
    }
    legs.push({ sign, showing, longest, minimum, total, byRing, ready: ready / 48, least, sent: sent - first })
  }
  assert.deepEqual(settle(), opening)
  t.diagnostic(JSON.stringify({ legs, requested, skipped }))
  for (const { showing, longest, minimum, ready, least } of legs) {
    // A free camera preloads in every direction. On a confirmed pass
    // an idle queue is desirable, provided *every* frame has cover.
    if (forecast) assert.ok(minimum > 0, 'a swept frame had no grass in view')
    else assert.ok(longest <= 2, 'three frames without dispatching a field')
    assert.ok(showing >= 42, `only ${showing}/48 frames with grass in view`)
    assert.equal(least, 1, 'the central lens lost a visible ring')
    assert.equal(ready, 1)
  }
  if (forecast) {
    assert.ok(requested > 100 && skipped && skipped < requested)
    // The free camera serves this meadow with 412 jobs. Sweeping the
    // full frustum must not duplicate requests at handover.
    assert.ok(legs[0].sent <= 412)
  }
})
