// Run under Node 24 after building the same WASM package as the sandbox.
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { test, after } from 'node:test'
import { initSync } from '../src/pkg/gravity.js'
import { preset, saveFrame, validSave } from '../src/sandbox/simulation/schema.ts'
import { add, mag, scale, sub, zero } from '../src/sandbox/simulation/frames.ts'
import { deviation, pathFrom, residual, suggestion } from '../src/sandbox/maneuver/path.ts'
import { curve, leg, sample, vertices } from '../src/sandbox/maneuver/spline.ts'
import { advanceProgram, loadProgram, nextPulse } from '../src/sandbox/simulation/guidance.ts'
import { relativeFrame } from '../src/sandbox/simulation/neighborhood.ts'
import { stopped, elapsed } from '../src/sandbox/simulation/burn.ts'

const near = (a, b, eps = 1e-7) => assert.ok(mag(sub(a, b)) < eps, `${a} vs ${b}`)
const dogleg = [
  { p: [-730, 267, 562], speed: 9 },
  { p: [-390, -45, 512], speed: 8 },
  { p: [-138, 35, 139], speed: 0 },
]
initSync({ module: readFileSync(new URL('../src/pkg/gravity_bg.wasm', import.meta.url)) })
const before = globalThis.self,
  replies = []
const port = (globalThis.self = { postMessage: (r) => replies.push(structuredClone(r)) })
after(() => {
  if (before === undefined) delete globalThis.self
  else globalThis.self = before
})
await import('../src/sandbox/simulation/flight.worker.ts')
test('every spatial knot is reached with its selected speed, including three-axis stops', () => {
  const points = [...dogleg, { p: [15, 13, -19], speed: 0 }]
  const nodes = vertices({ p: [-1000, 200, 200], time: 1, v: [-1, 0.1, 0.5] }, points)
  const trace = curve(nodes, 12)
  assert.equal(trace.length, 1 + 12 * points.length)
  for (const [i, pt] of points.entries()) {
    const a = nodes[i],
      b = nodes[i + 1]
    assert.ok(b.time > a.time)
    const v = leg(a, b, b.time)
    near(v.p, pt.p)
    near(v.v, b.v)
    near(v.v, sample(nodes, b.time).v)
    near(v.v, trace[12 * (i + 1)].v)
    assert.ok(Math.abs(mag(v.v) - pt.speed) < 1e-8)
    if (!pt.speed) assert.deepEqual(v.v, [0, 0, 0])
    const mid = (a.time + b.time) / 2,
      h = 0.0001
    const u = leg(a, b, mid - h),
      w = leg(a, b, mid + h),
      s = leg(a, b, mid)
    near(scale(sub(w.p, u.p), 0.5 / h), s.v)
    near(scale(sub(w.v, u.v), 0.5 / h), s.a)
  }
  const n = nodes.length - 1
  assert.ok(mag(sample(nodes, (nodes[n - 1].time + nodes[n].time) / 2).v) > 0)
  near(sample(nodes, nodes[n].time + 60).v, zero)
})

async function run(data, kind = data.kind === 'plan' ? 'forecast' : 'tick') {
  await port.onmessage({ data: structuredClone(data) })
  assert.equal(replies.length, 1)
  const r = replies.pop()
  assert.equal(r.kind, kind, r.message)
  return r.tick ?? r
}
const reset = (mission, fuel) =>
  run({ kind: 'reset', setup: { ...preset(mission), ...(fuel ? { fuel } : {}) } })
const plan = (path, extra = {}) => ({
  kind: 'plan',
  spec: { scope: 'local', dv: zero, delay: 0, throttle: 1, path, ...extra },
  revision: 7,
})
const coast = (dt) => run({ kind: 'pilot', dt, axes: zero, assist: true, throttle: 0, samples: false })

test('the worker refuses invalid geometry, speed, mixed commands and a touchdown in space', async () => {
  const t = await reset('station')
  const { anchor } = suggestion(t)
  for (const points of [
    [],
    [...dogleg, ...dogleg, ...dogleg, ...dogleg, ...dogleg],
    [{ p: [1, 2, 3], speed: NaN }],
    [{ p: [1, 2, 3], speed: -1 }],
    [{ p: [1, 2, 3], speed: 1201 }],
    [{ p: [1, 2, Infinity], speed: 1 }],
    [{ p: [0, 0, 0], speed: 0, land: true }],
  ])
    await run(plan({ anchor, points }), 'error')
  for (const bad of [{ dv: [1, 0, 0] }, { scope: 'orbit' }, { delay: 1 }])
    await run(plan(suggestion(t), bad), 'error')
  assert.deepEqual(saveFrame(await coast(0)), saveFrame(t))
})

async function fly(t, path, maxError, dt) {
  const trial = await run(plan(path))
  assert.equal(trial.revision, 7)
  assert.equal(trial.maneuver.reason, undefined)
  assert.equal(trial.maneuver.enough, true)
  assert.ok(trial.track.desired.length > 12)
  assert.ok(trial.track.planned.length > 12)
  assert.ok(trial.maneuver.evaluation.fuel > 0)
  assert.deepEqual(saveFrame(await coast(0)), saveFrame(t), 'forecast debited the live ship')
  const start = t
  let program = loadProgram(trial.maneuver, true, t)
  const course = program.node.course
  let worst = 0
  for (let i = 0; i < 5200 && program && !stopped(t); i++) {
    const pulse = nextPulse(
      t,
      { program, steering: false, assist: false, manual: false, throttle: 0, rate: 50 },
      dt(i),
      zero,
    )
    assert.equal(pulse.missed, false)
    assert.ok(pulse.request.dt <= 0.1 && pulse.request.throttle >= 0 && pulse.request.throttle <= 1)
    const next = await run(pulse.request)
    assert.equal(elapsed(next), next.station.state.time_s)
    assert.ok(elapsed(next) > elapsed(t))
    program = advanceProgram(program, t, next)
    assert.ok(!program?.missed)
    t = next
    worst = Math.max(worst, mag(deviation(t, course).delta))
  }
  assert.ok(!program || stopped(t))
  assert.ok(validSave(saveFrame(t)))
  assert.ok(worst < maxError, `worst error ${worst}`)
  assert.ok(t.pose.rcs_kg < start.pose.rcs_kg)
  assert.ok(t.craft.state.fuel_kg < start.craft.state.fuel_kg)
  return { t, course, trial }
}

test('a curved in-plane and out-of-plane approach stops in the rotating station frame', async () => {
  const start = await reset('station')
  const { t, course } = await fly(
    start,
    pathFrom(start, dogleg),
    1,
    (i) => [0.066, 0.084, 0.097][i % 3],
  )
  const frame = relativeFrame(t, course.anchor)
  near(frame.position(t), dogleg.at(-1).p, 0.18)
  near(frame.velocity(t), zero, 0.1)
  assert.ok(t.complete)
})

test('three-dimensional landing through two speed gates uses finite turns and thrust', async () => {
  const start = await reset('landing')
  const path = pathFrom(start, [
    { p: [6, 113, 6], speed: 10 },
    { p: [-2, 40, 3], speed: 7 },
    { p: [0, 0, 0], speed: 0, land: true },
  ])
  const { t, course } = await fly(start, path, 0.8, (i) => [0.02, 0.056, 0.037][i % 3])
  const miss = residual(t, course)
  assert.ok(t.air.landed && t.air.on_pad)
  assert.ok(miss.error < 0.15 && miss.speedError < 0.1)
  assert.ok(t.craft.speed_m_s > 450)
})

test('excessive approach speed and empty tanks cannot author a successful stop', async () => {
  const start = await reset('landing')
  const path = pathFrom(start, [
    { p: [6, 113, 6], speed: 210 },
    { p: [0, 0, 0], speed: 0, land: true },
  ])
  const crash = await run(plan(path))
  assert.equal(crash.maneuver.enough, false)
  assert.equal(crash.track.end, 'failure')
  assert.equal(crash.maneuver.reason, 'impact')
  const empty = await reset('landing', 10)
  const result = await run(plan(suggestion(empty)))
  assert.equal(result.maneuver.reason, 'fuel')
  assert.deepEqual(saveFrame(await coast(0)), saveFrame(empty))
})

test('wave velocity determines splashdown speed and the live forecast never adjusts the clock', async () => {
  const start = await reset('ocean')
  const path = suggestion(start)
  const { t, course, trial } = await fly(start, path, 0.85, (i) => (i % 2 ? 0.08 : 0.07))
  assert.ok(t.air.landed && t.air.environment.water)
  assert.ok(t.air.environment.speed_m_s < 0.12)
  assert.ok(trial.maneuver.evaluation.speedError < 0.12)
  const v = relativeFrame(t, course.anchor).velocity(t)
  near(v, [0, t.air.environment.wave_speed_m_s, 0], 0.12)
})

test('an impossible intermediate velocity vetoes a feasible final hold', async () => {
  const t = await reset('station')
  const target = suggestion(t)
  const p = relativeFrame(t).position(t)
  const trial = await run(
    plan({ ...target, points: [{ p: add(p, [2, 1, 0]), speed: 10 }, ...target.points] }),
  )
  const n = trial.maneuver
  assert.ok(n.evaluation.settled, 'must exercise a physically successful final stop')
  assert.ok(n.evaluation.error < 0.65 && n.evaluation.speedError < 0.18)
  assert.equal(n.evaluation.gate.index, 1)
  assert.ok(n.evaluation.gate.speedError > 5)
  assert.equal(n.reason, 'precision')
  assert.equal(n.enough, false)
  assert.throws(() => loadProgram(n, true, t))
  assert.deepEqual(saveFrame(await coast(0)), saveFrame(t))
  const duplicate = await run(plan(pathFrom(t, [{ p, speed: 1 }])))
  assert.equal(duplicate.maneuver.reason, 'precision')
  assert.equal(duplicate.maneuver.evaluation.gate.index, 1)
})

test('stick and main engine commands override route thrust on the very next interval', async () => {
  const t = await reset('landing')
  const { maneuver } = await run(plan(suggestion(t)))
  const program = loadProgram(maneuver, true, t)
  const c = { program, manual: false, throttle: 0.32, rate: 1, assist: false, steering: false }
  assert.ok(nextPulse(t, c, 0.04, zero).request.throttle > 0)
  const turn = nextPulse(t, c, 0.04, [1, 0, 0])
  assert.deepEqual(turn.request.axes, [1, 0, 0])
  assert.equal(turn.request.throttle, 0)
  assert.equal(turn.ignition, false)
  const fire = nextPulse(t, { ...c, manual: true }, 0.04, zero)
  assert.deepEqual(fire.request.axes, zero)
  assert.equal(fire.request.throttle, 0.32)
  assert.equal(fire.request.assist, false)
  assert.equal(fire.ignition, false)
})

test('early contact does not skip a leg, stale launch clearance is invalidated', async () => {
  const t = await reset('landing')
  const early = await run(
    plan(
      pathFrom(t, [
        { p: [0, -0.01, 0], speed: 0 },
        { p: [0, 30, 0], speed: 0 },
        { p: [0, 0, 0], speed: 0, land: true },
      ]),
    ),
  )
  assert.equal(early.maneuver.enough, false)
  assert.equal(early.maneuver.evaluation.landed, true)
  assert.ok(early.maneuver.evaluation.speedError < 0.5)
  assert.equal(early.maneuver.reason, 'impact')
  const fresh = await run(plan(suggestion(t)))
  const later = await coast(0.7)
  assert.throws(() => loadProgram(fresh.maneuver, true, later))
  assert.ok(Math.abs(elapsed(later) - 0.7) < 1e-12)
})
