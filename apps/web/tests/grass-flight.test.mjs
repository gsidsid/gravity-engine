import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera.js'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture.js'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import { Scene } from '@babylonjs/core/scene.js'
import { across, bladeBytes, block, ringEnd, rings, texels, tuftCell } from '../src/sandbox/genesis/pasture.ts'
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

test('a six-job grass queue keeps visible cover on a 535 m/s pass, a reversal and a stop', t => {
  // Exercise the real queue, ring admission, arrival fades and cache.
  // Fixed-size answers isolate demand from machine speed and biome density.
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
  const ms = 1000 / 30, height = 29
  let rises
  engine.getDeltaTime = () => ms
  engine.updateTextureData = (_, data, x, y) => {
    if (y === across * texels.length) rises = data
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
  const chart = { pixels: new Uint8Array(4 * block ** 2), heights: new Float32Array((block / tuftCell) ** 2) }
  function step(x, budget) {
    now += ms
    root.position.x = -x
    visible.clear()
    grass.update(x, height, 0, .00056)
    assert.ok(jobs.length <= 6)
    const field = jobs.some(({ task }) => task.afar)
    while (jobs.length && budget-- > 0) {
      const { worker, task } = jobs.shift()
      const a = task.afar
      const data = task.survey ? { chart: { ...chart, id: task.survey.id } }
        : a ? { plot: { id: a.id, count: 1, level: a.ring, blades: blade.buffer,
            sight: { minimum: a.minimum, counts: new Uint32Array(64).fill(1) } } }
        : { plot: { id: task.sow.id, count: 0, level: task.sow.level } }
      worker.onmessage({ data: { ...data, ms: 1 } })
    }
    return field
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
  for (const sign of [1, -1]) {
    let covered = 0, showing = 0, gap = 0
    for (let i = 1; i <= 95; i++) {
      const x = (sign > 0 ? i : 95 - i) * 535 / 30
      const field = step(x, 6)
      if (i < 48) continue
      // Whole rows of new chart squares arrive together. Even if
      // older grass is still visible the next field needs to start.
      gap = field ? 0 : gap + 1
      assert.ok(gap <= 2, 'three frames without dispatching a field')
      // Mean ground colour and height are carried by the coarsest
      // chart under this point even before blades finish arriving.
      const level = texels.length - 1, width = across / tuftCell
      const col = Math.floor((x + 130) / (texels[level] * tuftCell)) % width
      if (rises[4 * (level * width ** 2 + col) + 1] > 200) covered++
      if (visible.size) showing++
    }
    assert.ok(covered >= 42, `only ${covered}/48 frames of ready ground colour`)
    assert.ok(showing >= 42, `only ${showing}/48 frames with grass in view`)
  }
  assert.deepEqual(settle(), opening)
})
