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
import { trimPorts } from '../src/sandbox/simulation/installation.ts'
import { delivered } from '../src/sandbox/optics/nozzles.ts'
import { light, lampLimit } from '../src/sandbox/light/lamps.ts'

function capture() {
  const fields = {}
  const effect = {
    setFloat: (k, x) => { fields[k] = Math.fround(x); return effect },
    setFloat2: (k, ...v) => { fields[k] = v.map(Math.fround); return effect },
    setFloat3: (k, ...v) => { fields[k] = v.map(Math.fround); return effect },
    setFloat4: (k, ...v) => { fields[k] = v.map(Math.fround); return effect },
    setFloatArray4: (k, v) => { fields[k] = v.slice(); return effect },
    setFloatArray3: (k, v) => { fields[k] = v.slice(); return effect },
  }
  return { fields, effect }
}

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

test('all bent exhaust, including ground-clipped and cooling exits, fits the uploaded box', () => {
  const { tick, step, system, matrix } = fixture()
  tick.actuators.main = tick.actuators.ventral = 1
  tick.actuators.trim = [.3, -.41, .18]
  tick.pose.jets = [1, -1, 1]
  step(0)
  for (const [time, height, wind, turn] of [
    [1, 3.1, [88, 0, -103], .53],
    [2, 150, [-181, 0, 188], -1.63],
    [3, 16, [-19, 0, 11], 2.77],
    [3.2, 16, [0, 0, 0], .14],
  ]) {
    tick.craft.altitude_m = tick.air.ground_m + height
    tick.air.environment.wind_m_s = wind
    if (time === 3) tick.hardware = { parts: Array.from({ length: 19 }, (_, i) => ({ away: i === 17 })) }
    if (time > 3) {
      delete tick.hardware
      tick.pose.jets = tick.actuators.trim = [0, 0, 0]
      tick.actuators.main = tick.actuators.ventral = 0
    }
    matrix.copyFrom(Matrix.RotationYawPitchRoll(turn, .34, -.18))
    matrix.setTranslationFromFloats(2, -1, 4)
    step(time)
    const { fields, effect } = capture()
    system.bind(effect)
    const { jetStart: start, jetSpan: span, jetInfo: [count], jetWind: [east, south], jetCenter, jetHalf } = fields
    if (time < 3) assert.equal(count, maxExhaust)
    else if (time === 3) assert.ok(count > 0 && count < maxExhaust)
    else assert.equal(count, 3)
    assert.ok(jetHalf.every(x => x > 0 && x < 42))
    for (let i = 0; i < count * 4; i += 4) {
      const length = Math.hypot(...span.slice(i, i + 3))
      const drift = Math.min(.067, .005 * length)
      // Both extremes bound the linear centre +/- width at every fraction.
      for (const f of [0, 1]) for (let axis = 0; axis < 3; axis++) {
        const at = start[i + axis] + f * (span[i + axis] + [east, 0, south][axis] * drift)
        const width = 1.09 * start[i + 3] + length * .118 * f
        assert.ok(Math.abs(at - jetCenter[axis]) + width < jetHalf[axis])
      }
    }
  }
})

test('lamp bounds cover the final ranked list after nearby pairs displace shielded hoods', () => {
  const point = x => ({ x, y: 1, z: -3 })
  const lamps = Array.from({ length: 12 }, (_, i) => ({
    from: point(30 + i), to: point(38 + i), reach: 18, radius: .27,
    color: [3, 4, 2], shielded: true, splitMedian: true,
  }))
  lamps.unshift({ from: point(0), to: point(-24), reach: 130, radius: 1.2, color: [110, 70, 95] })
  for (const x of [4, 8]) lamps.push({
    from: point(x), to: point(-91), reach: 15, radius: .4, color: [.02, .02, .02],
    opticalPair: Float32Array.of(.8, 0, .9, 1),
  })
  const { fields: f, effect } = capture()
  light(effect, lamps, point(0))
  assert.equal(f.lamps, lampLimit)
  assert.equal(f.lampPair.filter((x, i) => i % 4 === 3 && x !== 0).length, 2)
  assert.ok(f.lampFrom.some((x, i) => i % 4 === 3 && x < 0))
  assert.ok(f.lampBounds[0] > f.lampBounds[1] && f.lampBounds[1] > 0)
  for (let i = 0; i < f.lamps * 4; i += 4) for (const end of [f.lampFrom, f.lampTo]) {
    const reach = Math.hypot(...end.slice(i, i + 3)) + Math.abs(f.lampFrom[i + 3])
    assert.ok(reach * reach < f.lampBounds[i ? 1 : 0])
  }
})

test('individual ventral lamps and hot columns follow delivered balance and clear it on reset', () => {
  const { tick, step, system } = fixture()
  tick.actuators.ventral = .5
  const normal = step(0).map(light => light.color[2])
  tick.actuators.balance = [.3, -.2]
  const loads = [1.1, 1.5, .5, .9]
  const flames = step(0)
  assert.equal(flames.length, 4)
  flames.forEach((light, i) => assert.ok(Math.abs(light.color[2] / normal[i] - loads[i]) < 1e-6))
  let spans
  system.bind({
    setFloat4() {},
    setFloat3() {},
    setFloatArray4(key, data) { if (key === 'jetSpan') spans = data },
  })
  loads.forEach((level, i) => assert.ok(Math.abs(spans[i*4+3] - 1.07*.5*level) < 1e-6))
  tick.actuators.balance = [0, 1]
  const right = step(0)
  assert.equal(right.length, 2)
  assert.ok(right.every(light => light.from.z > 0))
  delete tick.actuators.balance
  assert.deepEqual(step(0).map(light => light.color[2]), normal)
  tick.air.landed = true
  assert.equal(step(0).length, 0)
})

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
  assert.equal(step(0.15).length, maxExhaust - 4)
  tick.actuators.trim = [0, .5, 0]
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

test('the live outlet report isolates a single drive, a diagonal pair and a lone attitude jet', () => {
  const { tick, step } = fixture()
  tick.actuators.outlets = {
    main: [.4,0,0], lift: [.8,0,0,.2],
    jets: Array.from({ length:16 },(_,i) => i===15 ? .7 : 0),
  }
  const state = delivered(tick)
  assert.ok(Math.abs(state.main - .4*1.11**2 / (2*1.11**2+.68**2))<1e-12)
  assert.equal(state.lift,.25)
  const lights = step(1)
  assert.equal(lights.length,4)
  assert.equal(lights[0].from.z,4.55)
  assert.ok(lights[1].from.x>0 && lights[1].from.z>0)
  assert.ok(lights[2].from.x<0 && lights[2].from.z<0)
  tick.craft.state.fuel_kg = 0
  assert.equal(step(1).length,1)
  tick.pose.rcs_kg = 0
  assert.equal(step(1).length,0)
})

test('contact transfers flame immediately even with the previous tick’s allocation or a saved collective', () => {
  const {tick} = fixture()
  tick.hardware = {parts:Array.from({length:19},(_,i)=>({away:i===17 || i===3 ? 1 : 0}))}
  tick.actuators.main = tick.actuators.ventral = .6
  tick.pose.jets = [1,1,1]
  const saved = delivered(tick)
  assert.deepEqual(saved.outlets.main,[.6,0,.6])
  assert.deepEqual(saved.outlets.lift,[0,0,.6,.6])
  tick.actuators.outlets = {main:[.4,.5,.6],lift:[.9,.8,.7,.5],jets:new Array(16).fill(1)}
  const split = delivered(tick)
  assert.deepEqual(split.outlets.main,[.4,0,.6])
  assert.deepEqual(split.outlets.lift,[0,0,.7,.5])
  assert.equal(split.outlets.jets[0],0)
  assert.ok(split.outlets.jets.includes(1))
  assert.deepEqual(tick.actuators.outlets.main,[.4,.5,.6])
})

test('translation follows the physical openings, with no glow left on a separated manifold', () => {
  const {tick,step} = fixture()
  tick.actuators.trim = [0,.25,0]
  const all = step(1)
  assert.equal(all.length,4)
  for (const [i,lamp] of all.entries()) {
    const [x,,z] = trimPorts[i].at_m
    assert.equal(lamp.from.x,x)
    assert.equal(lamp.from.z,z)
    assert.ok(lamp.to.y<lamp.from.y && lamp.from.y<0)
  }
  // The same net demand is now carried by exactly one surviving outlet.
  // Applying it again as a throttle would reduce its power by four.
  const k = trimPorts.findIndex(m=>m.part===17)
  assert.ok(k>=0)
  const faint = all[k].color[2]
  tick.actuators.outlets = {main:[],lift:[],jets:[],trim:trimPorts.map((_,i)=>Number(k===i))}
  const single = step(1)
  assert.equal(single.length,1)
  assert.ok(Math.abs(single[0].color[2]/faint-4)<1e-6)
  assert.equal(single[0].from.z,trimPorts[k].at_m[2])
  tick.hardware = {parts:Array.from({length:19},(_,i)=>({away:Number(i===17)}))}
  assert.equal(step(1).length,0)
  delete tick.actuators.outlets
  assert.equal(step(1).length,3)
  tick.pose.rcs_kg = 0
  assert.equal(step(1).length,0)
})
