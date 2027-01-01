// node --test apps/web/tests/propulsion-response.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { Scene } from '@babylonjs/core/scene.js'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera.js'
import { trimPorts } from '../src/sandbox/simulation/installation.ts'
import { vehicles } from '../src/sandbox/avionics/vehicle.ts'
import { airColumn, Airflow, airflowOf, jetLimit } from '../src/sandbox/particles/airflow.ts'
import { streams } from '../src/sandbox/particles/streams.ts'
import { lay, water } from '../src/sandbox/particles/ground.ts'
import { Loose } from '../src/sandbox/particles/loose.ts'
import { expand, mainEngine } from '../src/sandbox/particles/nozzle.ts'

// NullEngine supplies the real scene, camera and particle meshes. It has
// neither a deferred depth target nor a 3D texture upload path.
const hooks = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (/^\.\.?\//.test(name) && !name.endsWith('.ts')) name += '.ts'
    }
    return next(name, context)
  },
  load(url, context, next) {
    if (url.endsWith('/sandbox/light/pipeline.ts'))
      return {
        format: 'module',
        shortCircuit: true,
        source: 'export const pipelineOf = s => s.metadata.light',
      }
    if (url.endsWith('/sandbox/particles/noise.ts'))
      return { format: 'module', shortCircuit: true, source: 'export const turbulenceOf = () => null' }
    return next(url, context)
  },
})
const { createEffects, effectsOf } = await import('../src/sandbox/particles/index.ts')
const { createExhaust } = await import('../src/sandbox/particles/exhaust.ts')
hooks.deregister()

const engines = vehicles.kestrel.engines,
  zero = [0, 0, 0]
function hover(power = 0.7, vanes = [0, 0]) {
  const delivery = { main: 0, lift: power, vanes, jets: zero, trim: zero }
  return {
    ...airColumn(0),
    engines,
    delivery,
    near: true,
    time_s: 0,
    dt_s: 1 / 30,
    origin_m: [0, 10, 0],
    wind_m_s: zero,
    gust_m_s: 0,
    velocity_m_s: zero,
    weight_n: 180000,
    temperature_k: 300,
    ended: false,
    failed: false,
    throttle: 0,
    thrust_n: 0,
    lift: { thrust_n: power * engines.liftN, speed_m_s: engines.liftExhaust, vanes },
    heightAt: () => 0,
    groundAt: () => lay('dune', {}),
  }
}

const close = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) < e, a + ' vs ' + b)

test('pressure, shock spacing and vacuum follow solver telemetry and fall back for older records', () => {
  const density = { density_kg_m3: 1.3, temperature_k: 270 }
  const dense = airColumn(0, density)
  close(dense.pressure_pa, 1.3 * 287 * 270)
  const thin = airColumn(0, { ...density, density_kg_m3: 0.2 })
  const shock = (air) => expand(mainEngine, 0.8, air.pressure_pa)
  assert.ok(shock(dense).cell < shock(thin).cell)
  assert.equal(shock(airColumn(0, { density_kg_m3: 0, temperature_k: 0 })).free, 1)
  assert.equal(airColumn(120000, density).pressure_pa, 0)
  assert.deepEqual(airColumn(2500, { density_kg_m3: NaN, temperature_k: 0 }), airColumn(2500))
})

test('the CPU keeps all active nozzles while wind shaders retain four bounded sources', () => {
  const s = hover(0.8, [0.17, -0.1])
  s.delivery.jets = [1, -1, 1]
  s.delivery.trim = [0, 0.4, 0]
  s.delivery.main = s.throttle = 0.58
  s.thrust_n = s.throttle * engines.mainN
  const flow = streams(s, Matrix.Identity().m)
  const air = new Airflow()
  air.update({ ...s, ...flow, movers: [] })
  assert.equal(flow.outlets.length, 3 + 4 + 8 + 4)
  const pods=flow.outlets.slice(-4)
  close(pods.reduce((sum,pod)=>sum+pod.thrust_n,0),engines.trimN*.4)
  pods.forEach((pod,i)=>{
    assert.deepEqual(pod.at,trimPorts[i].at_m)
    close(pod.along[1],-1)
    close(pod.thrust_n,engines.trimN*.4/4)
  })
  assert.equal(air.burning.length, flow.outlets.length)
  assert.equal(flow.jets.length, jetLimit)
  assert.equal(air.jets.length, jetLimit * 12)
  assert.ok(air.jets.every(Number.isFinite))
  close(
    flow.outlets.slice(0, 3).reduce((sum, j) => sum + j.thrust_n, 0),
    s.thrust_n,
  )
  const lift = flow.outlets.slice(3, 7)
  close(
    lift.reduce((sum, j) => sum + j.thrust_n, 0),
    s.lift.thrust_n,
  )
  assert.equal(new Set(lift.map((j) => j.at.join())).size, 4)
  for (const jet of lift) {
    const { center } = air.scours(jet, 7)
    close(center[0], jet.at[0] - (10 + jet.at[1]) * 0.17)
    close(center[2], jet.at[2] + (10 + jet.at[1]) * 0.1)
  }
  assert.ok(flow.outlets.slice(7).some((j) => air.scours(j, 8)))
  const tail = streams(s, Matrix.RotationZ(Math.PI / 2).m)
  assert.ok(tail.outlets.slice(0, 3).every((j) => j.along[1] < -0.99))
  assert.equal(tail.main.speed_m_s, engines.mainExhaust)
})

test('the two lift streams preserve four exit forces and first moments under asymmetric thrust', () => {
  const total = jets => jets.reduce((n, j) => n + j.thrust_n, 0)
  const moment = (jets, i) => jets.reduce((n, j) => n + j.thrust_n * j.at[i], 0)
  for (const balance of [[.3,-.2], [-.7,.3], [1,0], [0,-1], [.5,.5], [0,0]]) {
    const s = hover(.5, [.13, -.08])
    const [x,z] = balance
    s.delivery.balance = balance
    const loaded = streams(s, Matrix.Identity().m)
    // Predicted independently from each exit's signs, including a
    // missing pair at full pitch trim and a missing side at full roll.
    const factors = [x+z, x-z, -x+z, -x-z].map(v => 1 + v).filter(k => k > 0)
    assert.equal(loaded.outlets.length, factors.length)
    loaded.outlets.forEach((j, i) => {
      close(j.thrust_n, factors[i] * s.lift.thrust_n / 4)
      close(j.power, .5 * factors[i])
    })
    assert.equal(loaded.jets.length, Math.abs(x) === 1 ? 1 : 2)
    for (const m of [Matrix.Identity(), Matrix.RotationYawPitchRoll(.4, .23, -.2)]) {
      const { jets, outlets } = streams(s, m.m)
      close(total(jets), s.lift.thrust_n)
      close(total(outlets), s.lift.thrust_n)
      for (let i = 0; i < 3; i++) {
        close(moment(jets, i), moment(outlets, i))
        for (const jet of jets) close(jet.along[i], outlets[0].along[i])
      }
    }
    // A particle-only update can carry the same command without an
    // optical record of the differential.
    delete s.delivery.balance
    s.lift.balance = balance
    assert.deepEqual(streams(s, Matrix.Identity().m), loaded)
    s.near = false
    const placement = ({ at, along, power, thrust_n }) => ({ at, along, power, thrust_n })
    assert.deepEqual(streams(s, Matrix.Identity().m).jets.map(placement), loaded.jets.map(placement))
  }
})

test('the gust field retains the solver RMS speed horizontally and a lower vertical variance', () => {
  const air = new Airflow(),
    sums = [0, 0, 0],
    count = 3000
  air.update({ ...hover(), wind_m_s: zero, gust_m_s: 3, jets: [], movers: [] })
  for (let i = 0; i < count; i++) {
    const gust = air.at([i * 57.51, i * 36.27, i * 47.69])
    for (let j = 0; j < 3; j++) sums[j] += gust[j] * gust[j]
  }
  for (let i = 0; i < 3; i++) close(Math.sqrt(sums[i] / count), i === 1 ? 1.35 : 3, 0.17)
})

test('the wall jet follows the local slope and its strongest flow goes downhill', () => {
  const s = hover()
  s.heightAt = (e, z) => 0.45 * z
  const flow = streams(s, Matrix.Identity().m)
  const air = new Airflow()
  air.update({ ...s, ...flow, movers: [] })
  const down = air.at([3.2, -14.5, -10]),
    up = air.at([3.2, -5.5, 10])
  assert.ok(down[1] < 0 && up[1] > 0 && -down[2] > up[2])
  close(down[1] / down[2], 0.45, 0.03)
  assert.ok(flow.jets.every((j) => j.normal[2] < 0))
})

test('dry deposits run out locally and cannot hide fresh ground, wet films or new snow', () => {
  const bed = new Loose(),
    apron = lay('dune', { deck: true }),
    sand = lay('dune', {})
  const exhaust = (x, g) =>
    Array.from({ length: 60 }, () => bed.lift(x, 0, g.stock, 0)).filter(Boolean).length
  const paved = exhaust(0, apron)
  assert.ok(paved > 0 && paved < exhaust(8, sand))
  assert.equal(exhaust(0, apron), 0)
  assert.equal(exhaust(0, lay('meadow', { wet: 1 })), 60)
  assert.equal(exhaust(0, lay('ice', { deep: 0.2 })), 60)
  assert.equal(exhaust(640, apron), paved)
  bed.clear()
  assert.equal(exhaust(640, apron), paved)
})

function sceneFor(t) {
  const engine = new NullEngine()
  const scene = new Scene(engine)
  scene.metadata = {
    light: {
      frame: { sunward: Vector3.Up(), sun: { r: 1, g: 1, b: 1 } },
      lamps: new Set(),
      soften: () => () => {},
    },
  }
  const root = new TransformNode('hull', scene)
  const camera = new FreeCamera('test', new Vector3(0, 1, 35), scene)
  camera.setTarget(Vector3.Zero())
  camera.getViewMatrix(true)
  const effects = createEffects(scene, root)
  t.after(() => {
    effects.dispose()
    assert.equal(effectsOf(scene), undefined)
    scene.dispose()
    engine.dispose()
  })
  function step(s, frames = 1) {
    for (let i = 0; i < frames; i++) {
      effects.feed(s)
      effects.draw(true)
      s.time_s += s.dt_s
    }
  }
  return { root, scene, air: airflowOf(scene), effects, step }
}

test('real particle batches respond to gusts, wet mist and cold steam, then settle at cutoff', (t) => {
  const { scene, air, step, effects } = sceneFor(t)
  const s = hover()
  s.wind_m_s = [16, 0, -4]
  s.steady_m_s = [4, 0, -1]
  s.gust_m_s = 3
  s.temperature_k = 268
  s.groundAt = () => lay('range', { wet: 1 })
  step(s, 25)
  assert.equal(air.wind.x, 4)
  assert.equal(air.place.w, 3)
  const { puffs, grains } = effects.loose
  assert.ok(puffs.length > 5 && grains.length > 10)
  assert.ok(
    puffs.some((p) => p.lift >= 2.5),
    'condensed steam',
  )
  assert.ok(
    grains.every((g) => g.bounce === 0),
    'water film produces drops',
  )
  const material = scene.getMaterialByName('Dust, steam and smoke')
  assert.ok(material._vectors3.flameLight.y > 0, 'lift illuminates the cloud')
  const stop = hover(0)
  stop.time_s = s.time_s
  step(stop, 340)
  assert.equal(puffs.length, 0)
  assert.equal(grains.length, 0)
  assert.equal(air.burning.length, 0)
})

test('a hover over water leaves its spray to the ocean but a fast low pass still drags a wake', (t) => {
  const { step, effects } = sceneFor(t)
  const s = hover()
  s.groundAt = () => water
  step(s, 20)
  assert.equal(effects.loose.puffs.length, 0)
  assert.equal(effects.loose.grains.length, 0)
  s.velocity_m_s = [115, 0, 0]
  step(s, 15)
  assert.ok(effects.loose.puffs.length > 0)
  assert.ok(effects.loose.grains.length > 0)
})

test('in vacuum the jets throw ballistic dust without gusts, steam or a wing wake', (t) => {
  const { air, step, effects } = sceneFor(t)
  const s = {
    ...hover(),
    density_kg_m3: 0,
    pressure_pa: 0,
    temperature_k: 150,
    wind_m_s: [23, 0, -12],
    gust_m_s: 9,
  }
  s.velocity_m_s = [140, 0, 0]
  step(s, 20)
  const { puffs, grains } = effects.loose
  assert.ok(puffs.length > 10 && grains.length > 10)
  assert.ok(puffs.every((p) => p.lift === 0))
  assert.ok(grains.every((g) => g.drag === 0))
  assert.deepEqual(air.at([0, 0, 0]), [0, 0, 0, 0])
  assert.equal(air.peak, 0)
  assert.ok(air.wake.every((v) => v === 0))
  s.time_s = 0
  step(s)
  assert.deepEqual([puffs.length, grains.length], [0, 0])
})

test('main exhaust changes its shader cell and width with pressure and is disabled at zero', (t) => {
  const { scene, root } = sceneFor(t)
  const exhaust = createExhaust(scene, root, 'engine test', mainEngine, [
    { at: [-12, 0, 0], radius: 1.11, direction: [-1, 0, 0] },
  ])
  const material = exhaust.mesh.material
  exhaust.update(0, 0.3, airColumn(0))
  const small = material._vectors4.gas.y
  exhaust.update(0.6, 1, airColumn(0))
  assert.ok(material._vectors4.gas.y > small)
  const narrow = material._vectors4.box.y
  exhaust.update(1, 1, airColumn(170000))
  assert.equal(material._vectors4.gas.w, 1)
  assert.ok(material._vectors4.box.y > narrow)
  exhaust.update(2, 0, airColumn(0))
  assert.equal(exhaust.mesh.isEnabled(), false)
  exhaust.dispose()
})

test('asymmetric surviving outlets conserve total exhaust and all horizontal moments', async () => {
  const { delivered } = await import('../src/sandbox/optics/nozzles.ts')
  for (const lift of [[.77,0,0,.25],[0,.26,0,.1],[0,.2,.83,0],[.9,0,0,0]]) {
    const source = hover()
    const exits = { main:[0,.7,0], lift, jets:[] }
    const state = delivered({ craft:{ state:{fuel_kg:80} }, pose:{rcs_kg:0}, actuators:{ outlets:exits } })
    source.delivery = state
    source.throttle = state.main
    source.thrust_n = state.main*engines.mainN
    source.lift.thrust_n = state.lift*engines.liftN
    const flow = streams(source,Matrix.Identity().m)
    assert.equal(flow.outlets.length,1+lift.filter(Boolean).length)
    assert.equal(flow.main.at[2],-4.55)
    for (const i of [-1,0,2]) {
      const moment = jets=>jets.reduce((sum,j)=>sum+j.thrust_n*(i<0 ? 1 : j.at[i]),0)
      close(moment(flow.jets),moment(flow.outlets))
    }
  }
})
