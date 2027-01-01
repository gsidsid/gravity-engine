import { equipment, knownVehicle } from '../src/sandbox/avionics/vehicle.ts'
import { themeFor, themeStyle, amber, daylight } from '../src/sandbox/avionics/theme.ts'
// Small deterministic checks for the instrument computer. Real powered
// trajectories, landing contacts and overrides use scripts/kestrel-checks.mjs.
import test from 'node:test'
import assert from 'node:assert/strict'
import { fuelFraction, telemetry } from '../src/sandbox/avionics/telemetry.ts'
import { flightMonitor, standardAlerts, sounding } from '../src/sandbox/avionics/alerts.ts'
import { annunciator, alarmBus } from '../src/sandbox/avionics/chime.ts'
import { paintWarnings } from '../src/sandbox/cockpit/warnings.ts'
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
  let now=0
  const m = flightMonitor(standardAlerts,()=>now)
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
  assert.equal(code(m.sample(sensors({ fuel: 640 }))), undefined)
  now=60_000
  assert.equal(code(m.sample(sensors({ fuel: 640 }))), 'reserve')
  m.reset()
  assert.deepEqual(m.current(), [])
})

test('ordinary cautions reject a short excursion, latch across dropouts and remember silence across recurrences',()=>{
  let now=0
  const m=flightMonitor(standardAlerts,()=>now)
  const indication=(t,opts)=>{
    now=t
    if(opts)m.sample(sensors(opts))
    return m.panel()
  }
  const low={fuel:510}
  assert.deepEqual(indication(0,low),[])
  assert.deepEqual(indication(100,{}),[])
  assert.deepEqual(indication(500,low),[])
  const first=indication(750)
  assert.equal(code(first),'reserve')
  assert.strictEqual(indication(775,low),first)
  assert.equal(code(indication(900,{})),'reserve')
  assert.equal(code(indication(1400,low)),'reserve')
  indication(1600,{})
  const held=indication(2400)
  assert.ok(held[0].cleared)
  assert.equal(code(held),undefined)
  m.silence(held)
  assert.ok(m.panel()[0].acknowledged)
  assert.equal(indication(5249).length,1)
  assert.deepEqual(indication(5250),[])
  indication(5300,low)
  assert.equal(code(indication(5600)),undefined)
  assert.equal(code(indication(5700,{fuel:220})),'critical')
  indication(6000,low)
  assert.equal(code(indication(62_399)),undefined)
  assert.equal(code(indication(62_400)),'reserve')
  m.silence(m.panel())
  assert.equal(code(m.panel()),undefined)
  m.silence(m.panel())
  assert.equal(code(m.panel()),'reserve')
  m.reset()
  assert.deepEqual(m.panel(),[])
})

test('RCS low remains readable until RCS depleted confirms, including sensor bounce',()=>{
  let now=0
  const m=flightMonitor(standardAlerts,()=>now)
  const sample=(time,rcs)=>{
    now=time
    m.sample(sensors({rcs}))
    return m.panel().map(w=>w.code)
  }
  assert.deepEqual(sample(0,7),[])
  assert.deepEqual(sample(230,7),['jets'])
  m.silence(m.panel())
  assert.deepEqual(sample(300,0),['jets'])
  assert.deepEqual(sample(400,1),['jets'])
  assert.equal(code(m.panel()),undefined)
  assert.deepEqual(sample(500,0),['jets'])
  assert.deepEqual(sample(729,0),['jets'])
  assert.deepEqual(sample(730,0),['trim'])
  assert.equal(code(m.panel()),'trim')
})

test('acknowledging a later warning leaves an earlier one on its original timer',()=>{
  let now=0
  const m=flightMonitor(standardAlerts,()=>now)
  m.sample(sensors({fuel:670}))
  now=250
  m.silence(m.panel())
  now=59_000
  m.sample(sensors({fuel:660,rcs:3}))
  now=59_300
  assert.equal(code(m.panel()),'jets')
  m.silence(m.panel())
  assert.equal(code(m.panel()),undefined)
  now=60_250
  assert.equal(code(m.panel()),'reserve')
  assert.equal(m.panel().find(w=>w.code==='jets').acknowledged,true)
  now=119_300
  assert.ok(m.panel().every(w=>!w.acknowledged))
})

test('a second lost control rearms the damage lamp even when the wing still owns the title',()=>{
  let now=0
  const m=flightMonitor(standardAlerts,()=>now)
  const parts=Array.from({length:19},()=>({damage:0}))
  const sample=()=>{
    m.sample({...sensors(),hardware:{parts}})
    return m.panel()
  }
  parts[9].away=parts[13].away=1
  const wing=sample()
  assert.equal(sounding(wing).title,'Left wing lost')
  m.silence(wing)
  now=500
  parts[14].damage=.42
  assert.equal(code(sample()),undefined,'ordinary wear cannot reset the mute')
  parts[14].away=2
  const control=sample()
  assert.equal(control.length,1)
  assert.equal(sounding(control).title,'Left wing lost')
  assert.ok(sounding(control).urgent)
  m.silence(control)
  now=60_000
  assert.equal(code(sample()),undefined,'the first timer cannot expire the second mute')
  now=60_500
  assert.equal(code(m.panel()),'damage')
})

test('the overhead lamp follows the sounding hazard when a silenced emergency overlaps a caution',()=>{
  let now=0
  const m=flightMonitor(standardAlerts,()=>now)
  const approach={height:5,rate:-16,down:true}
  const lines=()=>{
    const labels=[]
    paintWarnings({createLinearGradient(){return {addColorStop(){}}},fillRect(){},
      fillText(text){labels.push(text)}},m.panel())
    return labels
  }
  m.sample(sensors(approach))
  assert.equal(code(m.panel()),'terrain')
  m.silence(m.panel())
  now=100
  m.sample(sensors({...approach,fuel:620}))
  now=350
  assert.equal(code(m.panel()),'reserve')
  assert.equal(m.panel()[0].code,'reserve')
  assert.deepEqual(lines().slice(-2),['FUEL LOW','MUTED · PULL UP'])
  assert.ok(lines().includes('CAUT'))
  // Recheck the mute deadline even when no fresh telemetry arrives.
  now=60_000
  assert.equal(code(m.panel()),'terrain')
  assert.equal(m.panel()[0].code,'terrain')
  assert.deepEqual(lines().slice(-2),['PULL UP','FUEL LOW'])
  assert.ok(lines().includes('WARN'))
})

test('a pull-up command appears immediately, stays readable and can be silenced during a gap',()=>{
  let now=500
  const m=flightMonitor(standardAlerts,()=>now)
  const danger=()=>sensors({height:5,rate:-16,down:false})
  m.sample(danger())
  assert.equal(code(m.panel()),'terrain')
  now=700
  m.sample(sensors())
  m.silence(m.panel())
  now=950
  m.sample(danger())
  assert.equal(code(m.panel()),undefined)
  now=1200
  m.sample({...danger(),craft:sensors({height:5,fuel:0}).craft})
  assert.equal(code(m.panel()),'dry')
  now=1300
  m.sample(sensors())
  now=5100
  assert.deepEqual(m.panel().map(w=>w.code).sort(),['dry','gear'])
  now=5700
  assert.deepEqual(m.panel(),[])
})

test('a one-sample ground spike with spare braking margin does not sound or latch',()=>{
  let now=0
  const m=flightMonitor(standardAlerts,()=>now)
  const spike=sensors({height:14,rate:-5.2,down:true})
  assert.equal(code(m.sample(spike)),'terrain')
  assert.deepEqual(m.panel(),[])
  now=30
  m.sample(sensors())
  now=300
  assert.deepEqual(m.panel(),[])
  m.sample(spike)
  now=390
  assert.equal(code(m.panel()),'terrain')
})

test('the shallow bed needs a gear-down hover rather than an ocean approach',()=>{
  const m=flightMonitor()
  const pool=opts=>{
    const t=sensors({height:19,rate:-1,...opts})
    t.air.environment={pool_m:.4,water:true,wave_speed_m_s:0}
    return m.sample(t)
  }
  assert.equal(code(pool({speed:30,down:false})),'shoalBrake')
  assert.equal(code(pool({down:false})),'shoalGear')
  assert.equal(pool({})[0].code,'shoal')
  assert.equal(code(pool({})),undefined)
})

test('a camera change attenuates playing alarms gradually on the existing audio bus',()=>{
  const changes=[]
  const param=()=>({value:0,setTargetAtTime(...args){changes.push(args)}})
  const volume={gain:param(),connect(){return this}}
  const filter={frequency:param(),Q:param(),connect(other){assert.equal(other,volume);return other}}
  const ctx={currentTime:12,createBiquadFilter:()=>filter,createGain:()=>volume}
  const bus=alarmBus(ctx,{})
  const exterior=volume.gain.value
  assert.equal(filter.type,'lowpass')
  assert.ok(filter.frequency.value<1000&&exterior>0)
  bus.listen(false)
  assert.equal(changes.length,0)
  bus.listen(true)
  bus.listen(true)
  assert.equal(changes.length,2)
  assert.ok(changes[0][0]>5000)
  assert.ok(changes[1][0]>exterior*10)
  bus.listen(false)
  assert.equal(changes[3][0],exterior)
  assert.ok(changes.every(([,when,ramp])=>when===12&&ramp>0&&ramp<.1))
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

test('pull-up uses the remaining lift margin and cannot count thrust from an empty tank',()=>{
  const falling={height:80,rate:-20}
  const alarm=(fuel,integrity)=>code(flightMonitor().sample({
    ...sensors({...falling,fuel}),hardware:{pod:{integrity}},
  }))
  assert.equal(alarm(1350,1),undefined)
  assert.equal(alarm(1350,.4),'terrain')
  assert.equal(alarm(0,1),'terrain')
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
