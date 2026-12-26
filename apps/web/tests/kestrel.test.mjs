import { equipment, knownVehicle } from '../src/sandbox/avionics/vehicle.ts'
import { themeFor, themeStyle, amber, daylight } from '../src/sandbox/avionics/theme.ts'
// Small deterministic checks for the instrument computer. Real powered
// trajectories, landing contacts and overrides use scripts/kestrel-checks.mjs.
import test from 'node:test'
import assert from 'node:assert/strict'
import { fuelFraction, telemetry } from '../src/sandbox/avionics/telemetry.ts'
import { flightMonitor, standardAlerts, sounding } from '../src/sandbox/avionics/alerts.ts'
import { annunciator } from '../src/sandbox/avionics/chime.ts'
import { shapeApproach } from '../src/sandbox/avionics/approach.ts'
import { orbitPoint, shapeOrbit, nextCircuit } from '../src/sandbox/avionics/orbit.ts'
import { sample, trajectory, validate, vertices } from '../src/sandbox/maneuver/spline.ts'
import { gearTime } from '../src/sandbox/flightdeck/regulation.ts'
import { mainExhaust, liftExhaust } from '../src/sandbox/avionics/propellant.ts'
import { exhaust, mag, sub } from '../src/sandbox/simulation/frames.ts'

const sensors = ({ time = 0, fuel = 1350, rcs = 100, height = 80, ground = 140, rate = 0, down = true, gear = Number(down), speed = 0 } = {}) => ({
  setup: { vehicle: 'kestrel', pod: 'survey', fuel: 1350 },
  craft: { altitude_m: height + ground + 4, state: { time_s: time, fuel_kg: fuel } },
  air: { vertical_m_s: rate, horizontal_m_s: speed, ground_m: ground, support_m: 4 },
  pose: { rcs_kg: rcs },
  systems: { gear, switches: { down } },
})
const close = (a, b, tolerance = 1e-6) => assert.ok(Math.abs(a-b) <= tolerance, a + ' vs ' + b)
const code = w => sounding(w)?.code

test('real tank fraction, independent trim reserve and escalation after silence', () => {
  const m = flightMonitor()
  close(fuelFraction(sensors()), .27)
  assert.deepEqual(m.sample(sensors()), [])
  assert.equal(code(m.sample(sensors({ fuel: 749 }))), 'reserve')
  assert.equal(code(m.silence()), undefined)
  assert.equal(code(m.sample(sensors({ fuel: 780 }))), undefined)
  assert.equal(m.current()[0].acknowledged, true)
  assert.equal(code(m.sample(sensors({ fuel: 245 }))), 'critical')
  assert.equal(code(m.silence()), undefined)
  assert.equal(code(m.sample(sensors({ fuel: 0 }))), 'dry')
  assert.equal(code(m.sample(sensors({ rcs: 6 }))), 'jets')
  assert.equal(code(m.sample(sensors({ rcs: 0 }))), 'trim')
  assert.equal(code(m.sample(sensors({ fuel: 640 }))), 'reserve')
  m.reset()
  assert.deepEqual(m.current(), [])
})

test('radar altitude, stable flare, gear lock time, rising terrain and hysteresis', () => {
  const m = flightMonitor()
  assert.equal(code(m.sample(sensors({ height: 35, down: false }))), 'gear')
  m.silence()
  assert.equal(code(m.sample(sensors({ height: 6, down: false, rate: -3 }))), 'terrain')
  assert.equal(code(m.sample(sensors({ height: 6, gear: .1, rate: -3 }))), 'terrain')
  const stable = m.sample(sensors({ height: 6, rate: -.8 }))
  assert.equal(code(stable), undefined)
  assert.equal(stable[0].code, 'low')
  assert.equal(code(m.sample(sensors({ height: 33, speed: 12 }))), 'low')
  assert.deepEqual(m.sample(sensors({ height: 44 })), [])
  assert.equal(code(m.sample(sensors({ height: 29, rate: -15 }))), 'terrain')
  m.reset()
  m.sample(sensors({ height: 35, speed: 90 }))
  assert.equal(code(m.sample(sensors({ time: .4, ground: 149, height: 26, speed: 90 }))), 'terrain')
  assert.deepEqual(m.sample({ ...sensors(), air: undefined }), [])
})

test('audio cadence uses the audio clock and cancels scheduled tones', () => {
  const sounds = []
  const ctx = {
    state: 'suspended', currentTime: 10,
    createOscillator() {
      return {
        frequency: {}, connect: value => value, disconnect() {},
        start(time) { sounds.push({ time, voice: this }) },
        stop(time) { this.ends = time },
      }
    },
    createGain: () => ({
      gain: { setValueAtTime(){}, linearRampToValueAtTime(){}, exponentialRampToValueAtTime(){},
        cancelScheduledValues(){}, setTargetAtTime(){} },
      connect: value => value, disconnect(){},
    }),
  }
  const panel = annunciator(ctx, {})
  const low = { code: 'reserve', urgent: false }
  panel.sound(low)
  assert.equal(sounds.length, 0)
  ctx.state = 'running'
  panel.sound(low)
  panel.sound(low)
  assert.equal(sounds.length, 2)
  ctx.currentTime += .1
  panel.sound({ code: 'terrain', urgent: true })
  assert.equal(sounds.length, 5)
  assert.ok(sounds[1].voice.ends < sounds[1].time)
  assert.notEqual(sounds[0].voice.frequency.value, sounds[2].voice.frequency.value)
  panel.sound()
  assert.ok(sounds.at(-1).voice.ends < sounds.at(-1).time)
  panel.sound({ ...low, acknowledged: true })
  assert.equal(sounds.length, 5)
  ctx.currentTime += 1
  panel.sound(low)
  assert.equal(sounds.length, 7)
  panel.stop()
})

test('approach knots preserve user gate indices and allow mechanical extension', () => {
  const start = { p:[0,30,0], v:[0,0,0], time:17 }
  const land = { p:[100,4.1,30], speed:0, land:true }
  const nodes = vertices(start, [land])
  shapeApproach(start, nodes[1], land, 0)
  assert.equal(nodes.length, 2)
  const [origin, over, end] = trajectory(nodes)
  assert.ok(over.time-origin.time > gearTime)
  assert.ok(over.p[1] > end.p[1])
  for (const axis of [0,2]) {
    close(over.p[axis],end.p[axis])
    close(over.v[axis],0)
    close(sample(nodes,(over.time+end.time)/2).p[axis],end.p[axis])
  }
  const short = { time:18, p:[0,28,0], v:[0,0,0] }
  shapeApproach(start,short,land,0)
  assert.ok(short.time-start.time > gearTime)
  const locked = { ...short, time:18 }
  shapeApproach(start,locked,{...land,seconds:1},0)
  assert.equal(locked.time,18)
})

test('powered clockwise and counterclockwise circuits meet continuously for three laps', () => {
  const start = { p:[-170,50,42], v:[0,0,0], time:13 }
  for (const clockwise of [false,true]) {
    const point = orbitPoint('surface',start.p,{p:[6,3,9],land:true})
    point.orbit.clockwise=clockwise
    const nodes=vertices(start,[point])
    shapeOrbit(start,nodes[1],point,false)
    let course={ nodes, points:[point] }
    const { radius }=point.orbit
    for (let lap=0;lap<3;lap++) {
      const end=course.nodes[1]
      const period=2*Math.PI*radius/point.speed
      for(let i=0;i<=200;i++){
        const k=sample(course.nodes,end.time-(i/200)*period)
        const r=sub(k.p,point.p)
        close(mag(r),radius,.00002*radius)
        close(mag(k.v),point.speed,.002)
        assert.equal(r[0]*k.v[2]-r[2]*k.v[0]>0,clockwise)
      }
      const next=nextCircuit(course)
      close(next.nodes[1].time-end.time,period)
      assert.deepEqual(next.nodes[0].p,end.p)
      assert.deepEqual(next.nodes[0].v,end.v)
      course=next
    }
    point.orbit.repeat=false
    assert.equal(nextCircuit(course),undefined)
    assert.throws(()=>validate([point,point]))
    assert.throws(()=>validate([{...point,speed:0}]))
    assert.throws(()=>validate([{...point,land:true}]))
    assert.throws(()=>validate([{...point,orbit:{...point.orbit,radius:Infinity}}]))
  }
})

test('only the fitted Kestrel has the high impulse main and lift feeds', () => {
  for(const setup of [{},{vehicle:'lander'}]){
    close(mainExhaust(setup),exhaust)
    close(liftExhaust(setup),345*9.80665)
  }
  const kestrel={vehicle:'kestrel'}
  const dv=mainExhaust(kestrel)*Math.log(13900/8900)
  assert.ok(dv>9000&&dv<9800)
  assert.ok(liftExhaust(kestrel)>3*liftExhaust({vehicle:'lander'}))
})

test('readouts and thresholds can vary without changing saved state or physical ratings', () => {
  const start = sensors({ height: 44, down: false, fuel: 1150 })
  const copy = structuredClone(start)
  const alternate = flightMonitor({ ...standardAlerts, fuel: [.25, .29], lowM: [60, 70] })
  assert.deepEqual(flightMonitor().sample(start), [])
  assert.deepEqual(alternate.sample(start).map(w => w.code), ['reserve', 'low'])
  assert.equal(telemetry(start).gear.requested, false)
  assert.equal(telemetry(start).gear.extension, 0)
  assert.equal(telemetry(start).clearanceM, 44)
  assert.equal(telemetry(start).fraction, .23)
  assert.equal(telemetry({...start, setup:{...start.setup,vehicle:'lander'}}).gear, undefined)
  assert.deepEqual(start, copy)
  assert.equal(knownVehicle('__proto__'),false)
  assert.throws(()=>equipment('unknown'))
  assert.equal(themeFor('unknown'),daylight)
  assert.equal(themeFor('amber'),amber)
  assert.notEqual(themeStyle(amber)['--ice'], themeStyle(daylight)['--ice'])
  assert.notDeepEqual(amber.terrain.contour,daylight.terrain.contour)
  assert.equal(amber.terrain.hazard,daylight.terrain.hazard)
})
