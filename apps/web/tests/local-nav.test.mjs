// node --test tests/local-nav.test.mjs from apps/web with the sandbox WASM built.
import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { readFileSync } from 'node:fs'
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import { initSync } from '../src/pkg/gravity.js'
import { add, mag, sub, zero } from '../src/sandbox/simulation/frames.ts'
import { preset, saveFrame } from '../src/sandbox/simulation/schema.ts'
import { loadProgram, nextPulse, advanceProgram } from '../src/sandbox/simulation/guidance.ts'
import { relativeFrame } from '../src/sandbox/simulation/neighborhood.ts'
import { axesFor, anglesFor, attitudeError, shipAxes } from '../src/sandbox/maneuver/attitude.ts'
import {
  displace,
  lens,
  maxRange,
  minRange,
  planeOf,
  presets,
  projector,
} from '../src/sandbox/maneuver/lens.ts'
import { height, movePoint } from '../src/sandbox/maneuver/chart.ts'
import { atTime, trace, windows } from '../src/sandbox/maneuver/trace.ts'
import { corridor, ribbons } from '../src/sandbox/maneuver/flightpath.ts'
import { destination, suggestion } from '../src/sandbox/maneuver/path.ts'
import { scanner } from '../src/sandbox/view/scan.ts'
import { vertices, sample, validate } from '../src/sandbox/maneuver/spline.ts'

const epsilon = (a, b, tol = 1e-7) => assert.ok(Math.abs(a - b) < tol, a + ' vs ' + b)
const near = (a, b, tol = 1e-7) => epsilon(mag(sub(a, b)), 0, tol)
const rect = { x: 30, y: 153, w: 840, h: 620 }

test('each projection preserves its third coordinate and follows the pointer exactly', () => {
  const at = [90, 120, -185]
  for (const angle of [
    ...Object.values(presets),
    { az: 2.8, el: -0.88 },
    { az: 4.6, el: 0.04 },
    { az: 0, el: -0.22 },
  ]) {
    const m = { ...angle, factor: 2.6 }
    const project = projector(m, [78, 97, -102], rect)
    const old = project(at)
    const plane = planeOf(m)
    const next = add(at, displace(m, 30, -51, plane))
    const q = project(next)
    epsilon(q.x - old.x, 30)
    epsilon(q.y - old.y, -51)
    const constant = { horizontal: 1, front: 2, side: 0 }[plane]
    assert.equal(at[constant], next[constant])
    const lift = movePoint({ p: at, speed: 0 }, true, 11, -35, { ...m, plane })
    assert.equal(lift.p[0], at[0])
    assert.equal(lift.p[2], at[2])
    assert.ok(lift.p[1] > at[1])
  }
})

test('the reference slice changes height, never the flight plan, and honours scanner bounds', () => {
  const view = lens(),
    ship = [120, 4800, 66],
    end = [350, 200, 80]
  const snapshot = () => view.frame(rect, 'surface', ship, 180, true, [ship, end], end)
  const a = snapshot()
  view.command('ground')
  const low = snapshot()
  assert.equal(low.level, 180)
  epsilon(low.project(ship).y, rect.y + rect.h / 2)
  assert.ok(low.project([a.origin[0],180,a.origin[2]]).y>rect.y+rect.h*.5)
  view.command('ship')
  const high = snapshot()
  assert.equal(high.level, 4800)
  epsilon(high.factor, low.factor)
  view.move([10, 2, 0])
  assert.equal(snapshot().origin[0], high.origin[0] + 10)
  view.command('zoom', 1e10)
  assert.equal(view.status().range, maxRange)
  view.command('zoom', 0)
  assert.equal(view.status().range, minRange)
  view.command('level', -1e9)
  assert.ok(view.status().level >= ship[1] - maxRange)
  view.command('fit')
  near(snapshot().origin, a.origin)
  const highShip = [120, 612000, 66]
  view.frame(rect, 'surface', highShip, 180, true, [highShip])
  assert.equal(view.status().measured, false)
  view.command('ground')
  assert.ok(view.status().level >= 612000 - maxRange)
})

test('target height follows the terrace bevel and the actual receiving deck', () => {
  const grid = {
    east: new Float64Array([-200, 200]),
    south: new Float64Array([-200, 200]),
    vertices: new Float32Array(16).fill(180),
  }
  const site = { base: 180, central: [], districts: [], terraces: [[0, 0, 80, 95, 15, 5.5, 40]] }
  const map = { ground: 143, chart: { base: grid, site } }
  assert.equal(height(map, [0, 0, 0]), 185.5)
  epsilon(height(map, [79, 0, 94]), 180)
  assert.equal(height({ ...map, stand: { x: 0, z: 0, radius: 80, deck: -136 } }, [4, 0, 2]), 44)
  const setup = { ...preset('snowport'), stand: 'F4' }
  assert.deepEqual(destination({ setup }), [3020, 44, -2460])
})

test('attitude basis round trips heading, pitch and roll including vertical flight', () => {
  for (const heading of [0, 38, 240, 359]) {
    for (const pitch of [-90, -82, 0, 57, 90]) {
      for (const bank of [-175, -13, 0, 90, 171]) {
        const a = axesFor({ heading, pitch, bank }),
          b = anglesFor(a)
        epsilon(attitudeError(a, axesFor(b)), 0, 0.00001)
        if (Math.abs(pitch) < 90) {
          epsilon(b.heading, heading)
          epsilon(b.pitch, pitch)
          epsilon(b.bank, bank)
        } else assert.equal(b.heading, 0)
      }
    }
  }
})

test('signed derivatives and leg durations agree with the Hermite interpolant', () => {
  const start = { time: 12, p: zero, v: zero }
  const point = { p: [18, 22, 35], velocity: [2, -3, 6], speed: 7, seconds: 22.3 }
  const knots = vertices(start, [point])
  assert.equal(knots[1].time, 34.3)
  near(sample(knots, 34.3).v, point.velocity)
  const half = atTime(knots, 21)
  near(half.p, sample(knots, 21).p)
  near(half.v, sample(knots, 21).v)
})

test('subpixel refinement follows S curves and preserves each thrust boundary', () => {
  const knots = [
    { p: zero, v: [12, 95, 0], time: 0 },
    { p: [120, 0, 0], v: [12, 95, 0], time: 10 },
  ]
  const screen = ([x, y]) => ({ x, y, z: 0.5 })
  const curve = trace(knots, screen, 0)
  assert.ok(curve.length > 8)
  for (let i = 1; i < curve.length; i++) {
    const a = curve[i - 1],
      b = curve[i]
    assert.ok(b.time > a.time)
    const m = atTime(knots, (a.time + b.time) * 0.5).p
    const gap =
      Math.abs((b.x - a.x) * (a.y - m[1]) - (a.x - m[0]) * (b.y - a.y)) /
      Math.hypot(b.x - a.x, b.y - a.y)
    assert.ok(gap <= 0.6)
  }
  const burns = [
    { from: 0.5, to: 2, phase: 'drive', impulse: 3 },
    { from: 4, to: 6, phase: 'brake', impulse: 4 },
  ]
  const draw = ribbons(knots, 1, screen, burns)
  assert.deepEqual(
    draw.map((s) => [s.points[0].time, s.points.at(-1).time, Math.sign(s.drive)]),
    [
      [1, 2, 1],
      [2, 4, 0],
      [4, 6, -1],
      [6, 10, 0],
    ],
  )
  const clipped = trace(knots, ([x, y]) => ({ x, y, z: x < 33 ? 1.5 : 0.7 }), 0)
  assert.ok(clipped.find((p) => p.z < 1).x - 33 < 0.2)
})

test('cockpit coordinates survive Babylon projection and free impulses mark the braking interval', () => {
  const path = [
    { p: zero, v: [0, 0, 1], time: 1 },
    { p: [0, 0, 12], v: [0, 0, 1], time: 13 },
  ]
  const cut = windows({ at: 2, dv: [0, 0, 2], duration: 1, enough: true }, { planned: path })
  assert.deepEqual(cut, [{ from: 2, to: 3, phase: 'brake', impulse: 2 }])
  const view = ([x, y, z]) => new Vector3(x + z, 200 + y, 0.8)
  const line = trace(path, view, 0, cut)
  assert.equal(line[0].z, 0.8)
  assert.equal(line.at(-1).x, 12)
  assert.ok(line.every((p) => Number.isFinite(p.x + p.y + p.z)))
  assert.equal(line.find((p) => p.time === 3).drive, -2)
})

test('guidance gates are anchored in space, even early in a long or vertical flight', () => {
  for (const axis of [0, 1, 2]) {
    const p = [0, 0, 0],
      v = [0, 0, 0]
    p[axis] = 1200
    v[axis] = 10
    const route = [
      { time: 0, p: zero, v },
      { time: 120, p, v },
    ]
    const screen = ([x, y, z]) => ({ x: x + z, y: y + z, z: 0.65 })
    const a = corridor(route, 0, zero, screen, [])
    const b = corridor(route, 0.1, zero, screen, [])
    assert.ok(a.length > 2)
    assert.equal(a[0].time, 5)
    assert.deepEqual(a, b)
    assert.ok(a[0].size > 0)
    assert.ok(a.at(-1).time < 60)
  }
})

test('a paused scan reuses its plate across pan and zoom, invalidating child motion and refits', () => {
  const { document, ImageData } = globalThis
  let scans = 0
  const context = {
    putImageData(image) {
      assert.ok(image.data.some(Boolean))
      scans++
    },
    save() {},
    restore() {},
    translate() {},
    drawImage() {},
  }
  try {
    globalThis.ImageData = class {
      data = new Uint8ClampedArray(256 * 256 * 4)
    }
    globalThis.document = { createElement: () => ({ getContext: () => context }) }
    const layer = scanner()
    const m = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]
    const hull = {
      uniqueId: 1,
      name: 'Kestrel • flight chassis',
      computeWorldMatrix: () => ({ m }),
      getVerticesData: () => [0, 0, 0, 8, 0, 0, 0, 8, 1],
      getIndices: () => [0, 1, 2],
    }
    const root = { position: Vector3.Zero(), scaling: Vector3.One(), getChildMeshes: () => [hull] }
    const draw = (size, t) =>
      layer.draw(
        context,
        root,
        zero,
        ([x, y, z]) => ({ x: 12 + size * x, y: 74 - size * y, z }),
        size * 20,
        t,
        false,
      )
    draw(1, 0)
    draw(2, 0)
    assert.equal(scans, 1)
    m[12] = 0.4
    draw(2, 0)
    assert.equal(scans, 2)
    draw(2, 1)
    assert.equal(scans, 3)
    hull.uniqueId = 2
    draw(2, 1)
    assert.equal(scans, 4)
  } finally {
    if (document === undefined) delete globalThis.document
    else globalThis.document = document
    if (ImageData === undefined) delete globalThis.ImageData
    else globalThis.ImageData = ImageData
  }
})

// The rest of the checks run the real pilot, including propellant and
// atmosphere, behind the same message boundary as the client.
initSync({ module: readFileSync(new URL('../src/pkg/gravity_bg.wasm', import.meta.url)) })
const previous = globalThis.self,
  replies = []
const worker = (globalThis.self = { postMessage: (reply) => replies.push(structuredClone(reply)) })
await import('../src/sandbox/simulation/flight.worker.ts')
after(() => {
  if (previous === undefined) delete globalThis.self
  else globalThis.self = previous
})
async function send(data, status = data.kind === 'plan' ? 'forecast' : 'tick') {
  await worker.onmessage({ data: structuredClone(data) })
  assert.equal(replies.length, 1)
  const response = replies.pop()
  assert.equal(response.kind, status, response.message)
  return response.tick ?? response
}
const reset = (mission) => send({ kind: 'reset', setup: preset(mission) })
const plan = (path, state) =>
  send(
    { kind: 'plan', spec: { scope: 'local', dv: zero, delay: 0, throttle: 1, path }, revision: 12 },
    state,
  )
const coast = (dt) => send({ kind: 'pilot', dt, throttle: 0, axes: zero, assist: true, samples: false })

test('invalid constraints and missed gates cannot debit or arm the live vehicle', async () => {
  const start = await reset('raise')
  const path = suggestion(start),
    point = path.points[0]
  for (const bad of [
    { seconds: -1 },
    { seconds: NaN },
    { seconds: 1201 },
    { velocity: [10, 0] },
    { velocity: [0, 0, 0] },
    { pose: { heading: 32, pitch: 90, bank: NaN } },
    { pose: { heading: 364, pitch: 90, bank: 20 } },
    { pose: { heading: 32, pitch: -95, bank: 20 } },
    { pose: { heading: 32, pitch: 90, bank: 191 } },
  ])
    await plan({ ...path, points: [{ ...point, ...bad }] }, 'error')
  const bad = await plan({
    ...path,
    points: [{ ...point, seconds: 0.35, pose: { heading: 275, pitch: -72, bank: 92 } }],
  })
  assert.equal(bad.maneuver.enough, false)
  assert.equal(bad.maneuver.reason, 'precision')
  assert.throws(() => loadProgram(bad.maneuver, true, start))
  assert.deepEqual(saveFrame(await coast(0)), saveFrame(start))
  const ok = await plan(path)
  assert.equal(ok.maneuver.enough, true)
  const rotated = { ...start, pose: { ...start.pose, attitude_xyzw: [0, 0, 1, 0] } }
  assert.throws(() => loadProgram(ok.maneuver, true, rotated))
  assert.throws(() =>
    loadProgram(ok.maneuver, true, { ...start, pose: { ...start.pose, omega_rad_s: [0, 0.4, 0] } }),
  )
  assert.throws(() =>
    loadProgram(ok.maneuver, true, {
      ...start,
      craft: { ...start.craft, state: { ...start.craft.state, time_s: 4 } },
    }),
  )
})

test('predicted roll and signed velocity reproduce in live worker flight', async () => {
  let t = await reset('raise')
  const old = suggestion(t),
    pose = { heading: 90, pitch: 0, bank: 22 }
  const path = { ...old, points: [{ ...old.points[0], pose }] }
  const trial = await plan(path)
  assert.deepEqual(saveFrame(await coast(0)), saveFrame(t))
  const node = trial.maneuver,
    report = node.evaluation
  assert.equal(node.reason, undefined, JSON.stringify(report.arrivals))
  assert.ok(report.firings.length > 0)
  assert.ok(report.firings.every((f) => f.impulse > 0 && f.peak > 0 && f.from < f.to && f.leg === 0))
  epsilon(
    report.firings.reduce((sum, f) => sum + f.fuel, 0),
    report.fuel,
  )
  const arrival = report.arrivals[0]
  epsilon(arrival.pose.bank, pose.bank, 1)
  let program = loadProgram(node, true, t)
  for (let n = 0; n < 150 && program; n++) {
    const pulse = nextPulse(
      t,
      { program, steering: false, assist: false, manual: false, throttle: 0, rate: 1 },
      0.1,
      zero,
    )
    const next = await send(pulse.request)
    program = advanceProgram(program, t, next)
    assert.ok(!program?.missed)
    t = next
  }
  assert.ok(!program)
  const frame = relativeFrame(t, path.anchor)
  near(frame.velocity(t), arrival.velocity, 0.0001)
  epsilon(attitudeError(shipAxes(t, frame.basis(t)), axesFor(arrival.pose)), 0, 0.0001)
  epsilon(t.craft.state.time_s, arrival.time, 0.0001)
})

test('fast surface passes are previewed with atmosphere and contact enabled', async () => {
  for (const mission of ['snowport', 'badlands', 'ice', 'spaceport']) {
    const start = await reset(mission)
    assert.ok(start.air.dynamic_pressure_pa > 0)
    const disabled = {
      ...start,
      hardware: { ...start.hardware, thrust_fraction: 0 },
      air: { ...start.air, dynamic_pressure_pa: 0 },
    }
    assert.doesNotThrow(() => validate(suggestion(disabled).points))
    const planNow = await plan(suggestion(start))
    assert.equal(planNow.maneuver.reason, undefined, mission)
    const result = planNow.maneuver.evaluation
    assert.ok(result.error < 2.2 && result.speedError < 1.75 && result.fuel > 0, mission)
    assert.deepEqual(saveFrame(await coast(0)), saveFrame(start))
  }
  const entry = await reset('entry')
  assert.equal((await plan(suggestion(entry))).maneuver.enough, false)
})

test('a fitted Kestrel flies the forecast pass and lands level on its ventral drive', async () => {
  for (const mission of ['snowport', 'dustport']) {
    const start = await send({ kind: 'reset', setup: { ...preset(mission), vehicle: 'kestrel' } })
    const landing = mission === 'dustport'
    const path = suggestion(start)
    const { maneuver } = await plan(path)
    assert.equal(maneuver.reason, undefined, mission)
    const report = maneuver.evaluation
    assert.equal(report.landed, landing)
    assert.ok(report.firings.length > 0)
    assert.equal(
      report.firings.some((f) => f.phase === 'lift'),
      landing,
    )
    epsilon(
      report.firings.reduce((sum, f) => sum + f.fuel, 0),
      report.fuel,
    )
    if (landing) {
      const stowed = {
        ...start,
        systems: { ...start.systems, switches: { ...start.systems.switches, down: false } },
      }
      assert.throws(() => loadProgram(maneuver, true, stowed))
      assert.ok(report.firings[0].delta[1] > 100)
      assert.ok(Math.abs(report.arrivals[0].pose.pitch) < 1)
    }
    let t = start,
      program = loadProgram(maneuver, true, start)
    const intervals = [0.017, 0.062, 0.044, 0.1, 0.029]
    for (let n = 0; n < 640 && program; n++) {
      const { request } = nextPulse(
        t,
        { program, steering: false, assist: false, manual: false, throttle: 0, rate: 1 },
        intervals[n % intervals.length],
        zero,
      )
      assert.equal(request.instruments?.inhibit, true)
      if (landing) assert.ok(request.instruments.ventral > 0)
      const next = await send(request)
      program = advanceProgram(program, t, next)
      assert.ok(!program?.missed, mission)
      t = next
    }
    assert.ok(!program)
    assert.equal(t.air.landed, landing)
    assert.ok(!t.air.crashed)
    assert.ok(t.craft.state.fuel_kg < start.craft.state.fuel_kg)
    if (landing) {
      assert.equal(t.systems.gear, 1)
      epsilon(t.craft.altitude_m, t.air.ground_m + t.air.support_m, 0.05)
      assert.ok(Math.abs(t.air.vertical_m_s) < 0.5)
      assert.ok(t.air.tilt_deg < 1)
    } else {
      const frame = relativeFrame(t, path.anchor)
      near(frame.position(t), path.points[0].p, 2.2)
      near(frame.velocity(t), path.points[0].velocity, 1.75)
    }
  }
})
