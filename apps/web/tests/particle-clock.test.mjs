import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { Scene } from '@babylonjs/core/scene.js'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera.js'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import { vehicles } from '../src/sandbox/avionics/vehicle.ts'
import { airColumn, airflowOf } from '../src/sandbox/particles/airflow.ts'
import { lay } from '../src/sandbox/particles/ground.ts'
import { localTime } from '../src/sandbox/view/localTime.ts'

// Keep the real batches, nozzles and shared airflow. NullEngine lacks a
// deferred depth target and a 3D noise texture.
const hooks = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (name === '../light/pipeline')
        return { shortCircuit: true, url: 'data:text/javascript,export const pipelineOf=s=>s.metadata.light' }
      if (name === './noise')
        return { shortCircuit: true, url: 'data:text/javascript,export const turbulenceOf=()=>null' }
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (/^\.\.?\//.test(name) && !name.endsWith('.ts')) name += '.ts'
    }
    return next(name, context)
  },
})
const { createEffects } = await import('../src/sandbox/particles/index.ts')
const { createLayer } = await import('../src/sandbox/particles/layer.ts')
const { createWreckage } = await import('../src/sandbox/particles/wreckage.ts').finally(() => hooks.deregister())

const zero = [0, 0, 0]
function flight(t) {
  const engine = new NullEngine(), scene = new Scene(engine)
  scene.metadata = { light: {
    frame: { sunward: Vector3.Up(), sun: { r: 1, g: 1, b: 1 } }, lamps: new Set(), soften: () => () => {},
  } }
  const root = new TransformNode('Kestrel', scene)
  const eye = new FreeCamera('chase', new Vector3(0, 1, 35), scene)
  eye.setTarget(Vector3.Zero())
  eye.getViewMatrix(true)
  const clock = localTime(), effects = createEffects(scene, root), air = airflowOf(scene)
  const wreckage = createWreckage(effects, root)
  t.after(() => { effects.dispose(); scene.dispose(); engine.dispose() })
  const engines = vehicles.kestrel.engines
  const state = {
    ...airColumn(10), engines, time_s: 0, ended: false, near: true, failed: false,
    temperature_k: 300, weight_n: 180000, throttle: 0, thrust_n: 0, origin_m: [0, 10, 0],
    velocity_m_s: zero, wind_m_s: zero, gust_m_s: 0, heightAt: () => 0, groundAt: () => lay('dune', {}),
  }
  function frame(t, ended, visible, power = 0, marks) {
    const dt = .125
    state.time_s = clock.read(t, dt, ended, visible)
    state.ended = ended
    const vanes = [0, 0]
    state.delivery = { main: 0, lift: power, jets: zero, trim: zero, vanes }
    state.lift = { thrust_n: power * engines.liftN, speed_m_s: engines.liftExhaust, vanes }
    effects.feed(state)
    if (visible) wreckage.update(dt, marks, 60, undefined, {
      ended, restored: false, density_kg_m3: state.density_kg_m3,
    })
    effects.draw(true)
    return air.wind.w
  }
  return { state, frame, effects, clock, air, wreckage, engine, scene }
}

test('no hidden launch drift, uninterrupted wash at liftoff, and settling after a real stop', t => {
  const { state, frame, effects, air } = flight(t)
  state.wind_m_s = [4, 0, -1]
  for (let i = 0; i < 80; i++) frame(0, true, false)
  assert.equal(air.wind.w, 0)
  for (let i = 0; i < 16; i++) frame(0, true, true)
  assert.equal(air.wind.w, 2)
  assert.equal(frame(.4, false, true, .7), 2.4)
  assert.equal(air.place.x, -9.6)
  for (let i = 1; i <= 12; i++) frame(.4 + i / 20, false, true, .7)
  const { puffs, grains } = effects.loose
  assert.ok(puffs.length > 0 && grains.some(g => g.bounce > 0))
  const dust = puffs[0], age = dust.age
  frame(1, true, false)
  assert.equal(dust.age, age, 'a cancelled transition retains the cloud')
  assert.equal(frame(1, true, true), 3.125)
  assert.equal(dust.age, age + .125)
  assert.equal(frame(1.4, false, true), 3.525)
  assert.ok(puffs.includes(dust) && dust.age > age + .125, 'a second liftoff carries that same dust')
})

test('mist and a low-pass wake survive a pause but an accepted same-time jump starts in clear air', t => {
  const { state, frame, effects, clock, air } = flight(t)
  state.temperature_k = 268
  state.wind_m_s = [16, 0, -4]
  state.velocity_m_s = [115, 0, 0]
  state.groundAt = () => lay('range', { wet: 1 })
  for (let i = 0; i <= 20; i++) frame(i / 20, false, true, .7)
  const { puffs, grains } = effects.loose
  assert.ok(air.wake.some(Boolean) && puffs.some(p => p.lift >= 2.5) && grains.length)
  const old = [puffs.length, grains.length, air.place.x]
  frame(1, false, false)
  assert.deepEqual([puffs.length, grains.length, air.place.x], old)
  state.wind_m_s = state.velocity_m_s = zero
  clock.reset()
  effects.restart()
  frame(1, false, false)
  assert.deepEqual([puffs.length, grains.length, air.place.x], [0, 0, 0])
  assert.ok(!air.wake.some(Boolean) && !air.wakeFlow.some(Boolean))
})

test('existing steam columns are present on the first parked draw without ageing under the panel', t => {
  const { frame, effects, state } = flight(t)
  state.heatAt = () => 1
  frame(0, true, false)
  const first = effects.loose.puffs.map(p => [p.x, p.y, p.z, p.age])
  assert.ok(first.length > 5)
  for (let i = 0; i < 10; i++) frame(0, true, false)
  assert.deepEqual(effects.loose.puffs.map(p => [p.x, p.y, p.z, p.age]), first)
  frame(0, true, true)
  assert.ok(effects.loose.puffs.some((p, i) => first[i] && p.age > first[i][3]))
})

test('a stopped wreck emits on impact, smokes over time and strikes again in a new run', t => {
  const { frame, effects, clock, wreckage } = flight(t)
  const marks = [{ at_m: zero, way: [0, 1, 0], size_m: 2, speed_m_s: 60, part: 0 }]
  const { puffs, grains } = effects.loose
  for (let run = 0; run < 2; run++) {
    if (run) { clock.reset(); effects.restart(); wreckage.restart() }
    for (let i = 0; i < 20; i++) frame(0, true, false, 0, marks)
    // First visible state is a cold checkpoint. Only a new impact
    // after that state can seed smoke, one plume per struck surface.
    frame(0, false, true)
    assert.equal(puffs.length + grains.length, 0)
    frame(0, true, true, 0, marks)
    assert.equal(puffs.length, 1)
    assert.ok(grains.length > 0)
    for (let i = 0; i < 4; i++) frame(0, true, true, 0, marks)
    assert.equal(puffs.length, 2)
    assert.equal(puffs[0].age, .625)
  }
})

test('same-location snow to bare soil refreshes every dust texel on the first stir only', t => {
  const { scene, engine, air } = flight(t)
  // Reconstruct each resident RGBA32F field from its actual WebGPU writes.
  // A stable refresh must leave every texel intact without another transfer.
  const caps = engine.getCaps()
  caps.textureHalfFloatRender = caps.textureHalfFloatLinearFiltering = true
  const data = new Map()
  let bytes = 0
  engine.createMultipleRenderTarget = () => ({ textures: [{}, {}, {}], dispose() {} })
  engine.updateTextureWrappingMode = engine.bindFramebuffer = () => {}
  engine.updateTextureData = (texture, cells, x, y, width, height) => {
    assert.equal(cells.length, width * height * 4)
    assert.ok(x >= 0 && y >= 0 && x + width <= 80 && y + height <= 80)
    bytes += cells.byteLength
    if (!data.has(texture)) data.set(texture, new Float32Array(80 * 80 * 4).fill(NaN))
    const out = data.get(texture)
    for (let row = 0; row < height; row++)
      out.set(cells.subarray(row * width * 4, (row + 1) * width * 4), ((y + row) * 80 + x) * 4)
  }
  const layer = createLayer(scene)
  t.after(() => layer.dispose())
  air.density_kg_m3 = 1
  let count = 0
  function stir(ground, level) {
    bytes = count = 0
    layer.step(.05, air, true, 0, () => level, () => { count++; return ground })
    assert.equal(data.size, 2)
    const land = layer.marks.land.getInternalTexture()
    const tone = [...data.keys()].find(texture => texture !== land)
    return [data.get(land).slice(), data.get(tone).slice()]
  }
  const snow = lay('range', { deep: .2 }), rock = lay('badlands', {})
  const exact = stir(rock, 20)
  assert.equal(bytes, 2 * 6400 * 16)
  assert.ok(exact.every(map => map.every(Number.isFinite)))
  assert.equal(count, 6400)
  layer.clear()
  const white = stir(snow, 0)
  assert.equal(bytes, 2 * 6400 * 16)
  for (let k = 0; k < 6400; k++) {
    assert.equal(white[0][k * 4], 0)
    assert.equal(white[1][k * 4], Math.fround(snow.tone[0]))
    assert.equal(exact[0][k * 4], 20)
    assert.equal(exact[1][k * 4], Math.fround(rock.tone[0]))
  }
  layer.clear()
  const bare = stir(rock, 20)
  assert.equal(count, 6400)
  assert.equal(bytes, 2 * 6400 * 16)
  assert.deepEqual(bare, exact)
  assert.deepEqual(stir(rock, 20), exact)
  assert.equal(count, 400)
  assert.equal(bytes, 0)
})
