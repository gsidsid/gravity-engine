import assert from 'node:assert/strict'
import test from 'node:test'
import { parseArgs } from 'node:util'
import home from '../../../worlds/home.json' with { type: 'json' }
import { course } from '../scripts/flight-paths.mjs'
import { frameCases } from '../scripts/frame-cases.mjs'
import { zoomPlan } from '../scripts/renderer-webgpu.mjs'
import { equipment } from '../src/sandbox/avionics/vehicle.ts'
import { destinations } from '../src/sandbox/simulation/destinations.ts'
import { launchParameters } from '../src/sandbox/simulation/launch.ts'
import { heightRange, MISSIONS, validStart } from '../src/sandbox/simulation/schema.ts'
import { chartSun, localMinutes } from '../src/sandbox/simulation/sun.ts'
import { siteCount, siteFor, validWorld } from '../src/sandbox/simulation/worlds.ts'

const full = frameCases({ suite: 'full' })
const query = ({ site }) => site.startsWith('?') ? site : '?flight=' + site
const launch = job => launchParameters(query(job), 'kestrel')
const motion = full.filter(job => job.kind === 'motion')
const fast = equipment('kestrel').airControl.disengageAboveMps

test('smoke preserves the established low routes and the entire plan shards without duplication', () => {
  const smoke = frameCases()
  assert.ok(smoke.length <= 8)
  assert.deepEqual(full.slice(0, smoke.length), smoke)
  assert.deepEqual(smoke.slice(0, 3).map(j => j.site),
    ['forest', '?start=air&at=25.8012,36.3046,500&heading=205&time=12:45&weather=15&stand=C4', 'dune'])
  for (const j of smoke.slice(0, 3))
    assert.deepEqual([j.profile, j.margin, j.speed, j.steps, j.seed, j.zoom],
      ['contour', 45, fast, 300, 68341, 'ship,distant,close,ship'])
  assert.equal(new Set(full.map(j => j.id)).size, full.length)
  for (const shard of [0, 1, 2, 3, 4])
    assert.deepEqual(frameCases({ suite: 'full', shard, shards: 5 }), full.filter((_, i) => i % 5 === shard))
  for (const options of [{ suite: 'all' }, { shards: 0 }, { shard: -1 }, { shard: 1 }, { shards: 1.5 }])
    assert.throws(() => frameCases(options), RangeError)
})

test('speed and zoom controls cover the same ground in the same order', () => {
  for (const control of frameCases().slice(0, 3)) {
    const base = course(control)
    const passes = motion.filter(j => j.id.startsWith(control.id))
    assert.equal(new Set(passes.map(j => [j.speed, j.zoom].join('/'))).size, 4)
    for (const job of passes) {
      const path = course(job)
      assert.equal(job.site, control.site)
      assert.equal(path.length, base.length)
      assert.ok(path.every((p, i) => Math.hypot(p.east - base[i].east, p.south - base[i].south) < 1e-8))
    }
  }
})

test('every declared mission, World bookmark, authored land site, lot and listed stand actually resolves', () => {
  const live = full.filter(j => j.kind === 'live')
  assert.deepEqual(live.filter(j => !j.plot && !launch(j).setup.start).map(j => j.mission).sort(), Object.keys(MISSIONS).sort())
  assert.equal(launch(live.find(j => j.id === 'live-raise')).band, 'ship')
  assert.deepEqual(live.filter(j => j.plot), [full.at(-1)])
  assert.equal(full.at(-1).id, 'live-raise-plot')
  assert.equal(launch(full.at(-1)).band, 'maneuver')
  assert.equal(full.at(-2).id, 'canopy-light')
  assert.deepEqual(live.map(j => launch(j).setup).filter(s => s.start === 'orbit').map(s => s.height), heightRange.orbit)
  assert.deepEqual(new Set(live.map(j => launch(j).band)), new Set(['cockpit', 'maneuver', 'ship', 'orbit']))
  for (const job of full) {
    const { setup, problem } = launch(job)
    const params = new URLSearchParams(query(job))
    assert.equal(problem, undefined, job.id)
    assert.equal(setup.mission, job.mission, job.id)
    assert.ok(validStart(setup) && validWorld(setup), job.id)
    if (params.has('stand')) assert.equal(setup.stand, params.get('stand'), job.id)
    if (params.has('weather')) assert.equal(setup.weather, Number(params.get('weather')), job.id)
    if (params.has('at')) assert.equal(setup.height, Number(params.get('at').split(',')[2]), job.id)
    if (job.kind === 'live') assert.equal(job.site.split('&')[0], setup.mission)
    else assert.ok(setup.globe && setup.place, job.id)
  }
  // A World launch near a port uses that port's survey and retains the
  // requested coordinates separately. Test the actual starting position.
  const locations = new Set(motion.map(j => {
    const { setup } = launch(j)
    return String(setup.startPlace ?? setup.place)
  }))
  for (const p of home.places)
    assert.ok(locations.has(String(p.at.map(v => Math.round(v * 1e6)))), p.id)
  for (const d of destinations) {
    const rows = motion.filter(j => j.destination === d.id).map(j => launch(j).setup)
    const primary = d.kind === 'Terrain' && String(d.place) === String(siteFor(d.mission).place)
    const lots = primary ? siteCount(d.mission) : 1
    assert.equal(rows.length, Math.max(8, lots, d.stands?.length ?? 0))
    const places = new Set(rows.map(r => String(r.place)))
    assert.equal(places.size, lots)
    assert.ok(places.has(String(d.place)), d.id)
    for (let i = 0; i < lots && primary; i++)
      assert.ok(places.has(String(siteFor(d.mission, i).place)), d.id)
    for (const s of d.stands ?? []) assert.ok(rows.some(r => r.stand === s.id), d.id + '-' + s.id)
  }
})

test('all seven binary factors cover every pair twice per bookmark, including actual polar sun direction', () => {
  for (const d of destinations) {
    const rows = motion.filter(j => j.destination === d.id).slice(0, 8).map(j => {
      const { setup: s } = launch(j)
      const minutes = localMinutes(s.place, s.noon)
      assert.equal(chartSun(s.place, s.noon, s.day)[1] > 0, minutes === 720, j.id)
      assert.ok([160, fast].includes(j.speed))
      return [j.width, j.margin, j.speed, j.profile, j.zoom, minutes, s.weather]
    })
    for (let i = 0; i < 7; i++) for (let k = 0; k < i; k++) {
      const counts = new Map()
      for (const row of rows) {
        const key = JSON.stringify([row[i], row[k]])
        counts.set(key, (counts.get(key) ?? 0) + 1)
      }
      assert.deepEqual([...counts.values()], [2, 2, 2, 2], d.id + ' factors ' + i + '/' + k)
    }
  }
})

test('timing and picture jobs have separate CLI flags and replay the same requested course and camera', () => {
  const s = { type: 'string' }, flag = { type: 'boolean' }
  const liveArgs = { width:s, height:s, ms:s, capture:flag, inspect:flag, reload:flag }
  const motionArgs = { width:s, profile:s, speed:s, margin:s, seed:s, steps:s, rate:s, camera:s, zoom:s,
    noFilm:flag, 'align-phase':flag, plates:s, realtime:flag, telemetry:flag }
  const pictures = frameCases({ suite: 'full', visual: true })
  const stops = new Set()
  for (const [i, job] of full.entries()) {
    const { args, ...control } = job, { args: shots, ...photo } = pictures[i]
    assert.deepEqual(photo, control)
    const live = job.kind === 'live'
    const options = live ? liveArgs : motionArgs
    assert.equal(job.script, live ? 'scripts/renderer.mjs' : 'scripts/renderer-motion.mjs')
    const parse = args => {
      const { values, positionals } = parseArgs({ args, options, allowPositionals: true })
      assert.deepEqual(positionals, [job.site])
      assert.equal(Number(values.width), job.width)
      return values
    }
    const { reload, realtime, telemetry, ...timed } = parse(args)
    const { capture, inspect, noFilm, plates, 'align-phase': align, ...visual } = parse(shots)
    assert.deepEqual(timed, visual)
    if (live) {
      assert.ok(reload && capture && inspect)
      assert.equal(Number(timed.height), job.height)
      continue
    }
    assert.ok(realtime && telemetry && noFilm && align)
    const { profile, camera, zoom } = timed
    assert.ok(['default', 'chase'].includes(camera))
    for (const stop of zoomPlan(zoom)) stops.add(stop.name)
    const steps = Number(timed.steps), speed = Number(timed.speed)
    const path = course({ seed: Number(timed.seed), profile, steps, speed, rate: Number(timed.rate) })
    assert.equal(Number(timed.rate), job.rate)
    assert.ok(speed > 0 && path.every((p, i) => !i || p.seconds > path[i - 1].seconds))
    if (profile === 'hold') assert.ok(!job.speed && path.every(p => !p.east && !p.south && !p.up))
    else assert.equal(speed, job.speed)
    assert.ok(plates.split(',').every(index => path[index]))
  }
  assert.deepEqual(stops, new Set(['cockpit', 'ship', 'close', 'overlook', 'distant', 'orbit', 'farOrbit']))
  assert.deepEqual(new Set(motion.map(j => j.profile)),
    new Set(['contour', 'sweep', 'hold', 'climb', 'cloud', 'return', 'entry', 'orbit']))
})

test('clear forest inspects both directions through the midrange', () => {
  const job = motion.find(j => j.id === 'canopy-light')
  const { setup } = launch(job)
  assert.equal(setup.weather, 0)
  const [ship, mid, far, returning] = zoomPlan(job.zoom)
  assert.ok(ship.level < mid.level && mid.level < far.level)
  assert.equal(mid.level, returning.level)
})

test('braking flights include a sustained fast pass and a stopped close inspection', async () => {
  const { course, followSurvey } = await import('../scripts/flight-paths.mjs')
  const { speedBands } = await import('../scripts/frame-suite.mjs')
  const { trackFlight } = await import('../src/sandbox/renderer/motionDetail.ts')
  const jobs = frameCases({suite:'braking'})
  assert.deepEqual(jobs.map(j => j.id), ['low-forest-brake','low-dustport-brake','low-dune-brake'])
  for (const job of jobs) {
    assert.ok(job.args.includes('--brake') && job.zoom.endsWith(',close'))
    const scene = {}, path = followSurvey(course(job), (x,z) => 120+Math.cos(x/140)*50+z*.02,
      174, job.speed, job.margin, undefined, true)
    let previous = job.speed
    const frames = path.slice(1).map((p,i) => {
      const a = path[i], dt = p.seconds - a.seconds
      assert.ok(dt > 0 && Number.isFinite(dt))
      const motionDetail = {...trackFlight(scene, p.seconds,
        [(p.east-a.east)/dt, (p.up-a.up)/dt, (p.south-a.south)/dt])}
      assert.ok(Math.abs(motionDetail.speed-p.targetMps)<1e-6)
      assert.ok(motionDetail.speed <= previous+1e-6)
      assert.ok(previous-motionDetail.speed <= 44*dt+1e-6)
      previous = motionDetail.speed
      return {sim:p.seconds, motionDetail, submittedIntervalMs:i===384?190:25}
    })
    const bands = speedBands(frames, false)
    assert.deepEqual(bands.map(b => b.tier), [2,1,0])
    assert.ok(bands.slice(1).every(b => b.prefetchSeconds > .5))
    assert.equal(bands[2].stalls,1)
    assert.equal(bands[2].worstMs,190)
    assert.equal(speedBands(frames,true)[2].worstMs,undefined)
    assert.ok(frames.slice(-60).every(f => f.motionDetail.speed === 0))
    assert.equal(speedBands([{}],false),undefined)
  }
})

test('a close hold and lateral camera expose the same two handoffs without an intervening zoom', () => {
  const timed = frameCases({suite:'inspection'})
  const pictures = frameCases({suite:'inspection',visual:true})
  assert.equal(timed.length,6)
  for (const [i,job] of timed.entries()) {
    assert.equal(job.camera,i%2?'chase':'side')
    assert.equal(job.zoom,i%2?'close':'ship')
    assert.ok(job.brake)
    const {args,...plan} = job, {args:visual,...selected} = pictures[i]
    assert.deepEqual(plan,selected)
    assert.ok(args.includes('--realtime') && !visual.includes('--realtime'))
    assert.ok(visual.includes('--brake') && visual.includes(job.camera))
  }
})
