import test from 'node:test'
import assert from 'node:assert/strict'
import { Matrix } from '@babylonjs/core/Maths/math.vector.js'
import {
  installPropulsion,
  maxExhaust,
  propulsionFor,
  removePropulsion,
} from '../src/sandbox/optics/propulsion.ts'
import { registerDrive } from '../src/sandbox/vessel/driveHeat.ts'
import { delivered } from '../src/sandbox/optics/nozzles.ts'

function fixture() {
  const tick = {
    setup: { seed: 13, mission: 'snowport' },
    craft: { state: { fuel_kg: 800, time_s: 0 }, altitude_m: 184 },
    air: { ground_m: 180, environment: { wind_m_s: [7, 0, -3], turbulence_m_s: 2 } },
    systems: { switches: { rcs: true } },
    actuators: { main: 0, ventral: 0, vanes: [0.17, -0.09], trim: [0, 0, 0] },
    pose: { jets: [0, 0, 0], rcs_kg: 85 },
  }
  const matrix = Matrix.Identity()
  let visible = true,
    power = NaN
  const root = {
    computeWorldMatrix: () => matrix,
    getWorldMatrix: () => matrix,
    isEnabled: () => visible,
    onDisposeObservable: { addOnce() {} },
  }
  registerDrive(root, (_, delivered) => (power = delivered))
  const scene = {},
    lamps = new Set(),
    system = installPropulsion(scene, root, lamps)
  function step(time) {
    tick.craft.state.time_s = time
    system.stage(time, [1, 0, 0])
    system.observe(tick, 1)
    system.flush()
    return [...lamps]
  }
  return {
    scene,
    step,
    tick,
    system,
    lamps,
    matrix,
    hide() {
      visible = false
    },
    get power() {
      return power
    },
  }
}

test('idle, low, full, cutoff, pause and cooling share one record per exit', () => {
  const f = fixture(),
    { tick, step, system } = f
  const energy = (a) => a.reduce((v, x) => v + x.color[2], 0)
  assert.equal(propulsionFor(f.scene), system)
  assert.equal(step(0).length, 0)
  assert.equal(f.power, 0)
  tick.actuators.main = 0.03
  const low = energy(step(0.1))
  tick.actuators.main = 1
  const full = step(3)
  assert.ok(energy(full) > 25 * low && low > 0)
  assert.equal(full.length, 3)
  assert.equal(f.power, 1)
  assert.ok(full.every((l) => l.to.x < l.from.x && l.from.y === 0))
  tick.actuators.main = 0.0003
  assert.equal(step(3.1).length, 3)
  assert.equal(f.power, 0)
  tick.actuators.main = 0
  const cooling = step(3.2)
  assert.ok(cooling.every((l) => l.color[0] > l.color[2]))
  const hot = system.heat
  step(3.2)
  assert.equal(hot, system.heat)
  assert.equal(step(14).length, 0)
  step(1)
  assert.equal(system.heat, 0)
})

test('vanes light the deck above the plane, torque illuminates only signed exits and inactive ships release every lamp', () => {
  const f = fixture(),
    { tick, system, step } = f
  tick.actuators.ventral = 0.74
  const lift = step(0)
  assert.equal(lift.length, 4)
  assert.ok(
    lift.every((l) => l.to.y > -4 && l.to.y < l.from.y && l.to.x < l.from.x && l.to.z > l.from.z),
  )
  tick.actuators.ventral = 0
  tick.pose.jets = [1, -1, 1]
  assert.equal(step(0.1).length, 8)
  tick.actuators.main = 1
  tick.actuators.ventral = 1
  assert.equal(step(0.2).length, maxExhaust)
  const fields = {}
  system.bind({
    setFloat4: (k, ...v) => (fields[k] = v),
    setFloat3: (k, ...v) => (fields[k] = v),
    setFloatArray4: (k, v) => (fields[k] = v),
  })
  assert.equal(fields.jetInfo[0], maxExhaust)
  assert.deepEqual(fields.jetWind, [7, -3, 0.32])
  assert.ok(fields.jetStart.every(Number.isFinite) && fields.jetSpan.every(Number.isFinite))
  tick.systems.switches.rcs = false
  assert.equal(step(0.3).length, 7)
  f.hide()
  assert.equal(step(0.4).length, 0)
  removePropulsion(f.scene, system)
  assert.equal(propulsionFor(f.scene), undefined)
})

test('independent RCS fuel, hardware failure and closed flight suppress stale control state', () => {
  const { tick } = fixture()
  tick.actuators.main = 1
  tick.pose.jets = [-1, 0, 1]
  tick.craft.state.fuel_kg = 0
  assert.equal(delivered(tick, 1).main, 0)
  assert.deepEqual(delivered(tick).jets, [-1, 0, 1])
  tick.craft.state.fuel_kg = 1
  tick.hardware = { failed: true }
  assert.equal(delivered(tick).main, 0)
  assert.deepEqual(delivered(tick).jets, [0, 0, 0])
  tick.hardware.failed = false
  tick.air.landed = true
  assert.equal(delivered(tick).main, 0)
  assert.deepEqual(delivered(tick).jets, [0, 0, 0])
})
