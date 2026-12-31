import assert from 'node:assert/strict'
import { test } from 'node:test'
import { goTo, globe } from '../src/sandbox/simulation/body.ts'
import { add, cross, scale } from '../src/sandbox/simulation/frames.ts'
import { portAhead } from '../src/sandbox/simulation/portCourse.ts'
import { directionOn, nearestStation, vectorOn } from '../src/sandbox/simulation/stations.ts'
import { siteFor, worldFor } from '../src/sandbox/simulation/worlds.ts'
import { cityApproach } from '../src/sandbox/view/cityApproach.ts'

goTo({ globe: true })
function low(mission, x, speed, time = 0) {
  const site = siteFor(mission)
  const up = directionOn(site.place, x, 0)
  const start = nearestStation(up)
  const turn = ([x,y,z]) => {
    const theta = globe.spin_rad_s * time, c = Math.cos(theta), s = Math.sin(theta)
    return [x*c-y*s, x*s+y*c, z]
  }
  const position_m = turn(scale(up, globe.radius_m + 900))
  const velocity_m_s = add(cross([0,0,globe.spin_rad_s], position_m), turn(vectorOn(start, [speed,0,0])))
  return { setup: { mission: 'station', globe: true, place: start },
    craft: { state: { time_s: time, position_m, velocity_m_s } } }
}

test('the rotating ground path distinguishes approach, passing a neighbour and a turn away', () => {
  for (const name of ['spaceport', 'snowport', 'dustport']) {
    const port = worldFor({ mission: name, ...siteFor(name) })
    for (const time of [0, 12354]) {
      const toward = low(name, -175000, 2000, time), original = structuredClone(toward)
      assert(!worldFor(toward.setup).town)
      assert.deepEqual(portAhead(toward, true), port)
      assert.deepEqual(toward, original)
      const edge = low(name, -177000, 1200, time)
      assert.deepEqual(portAhead(edge), port, 'the next chart needs road cuts')
      assert.equal(portAhead(edge, true), undefined, 'a road cut alone should not warm all walls')
      assert.equal(portAhead(low(name, -159000, -2400, time)), undefined)
      assert.equal(portAhead({ ...toward, air: { landed: true } }), undefined)
      assert.equal(portAhead({ ...toward, setup: { ...toward.setup, seed: 9 } }), undefined)
    }
  }
})

test('one destination survives a brief course correction and hands off to the arriving chart', async () => {
  const began = [], stopped = []
  const offer = cityApproach(async theme => {
    began.push(theme)
    return () => stopped.push(theme)
  })
  offer.watch(low('snowport', -175000, 2000))
  offer.watch(low('snowport', -174000, 2000, .5))
  offer.watch(low('snowport', -173000, -2000, 1))
  offer.watch(low('snowport', -174000, 2000, 2))
  await Promise.resolve()
  assert.deepEqual(began, ['ice'])
  assert.deepEqual(stopped, [])
  offer.watch(low('dustport', -175000, 2000, 5))
  assert.deepEqual(stopped, ['ice'])
  const arriving = low('dustport', -110000, 2000, 37)
  arriving.setup.place = siteFor('dustport').place
  offer.watch(arriving)
  offer.clear()
  await Promise.resolve()
  assert.deepEqual(began, ['ice', 'badlands'])
  assert.deepEqual(stopped, ['ice'], 'the live chart owns its worker')
})

test('abandoned predictions cannot publish later or retain their worker across a rewind', async () => {
  const checks = [], stopped = []
  const offer = cityApproach(async (theme, current) => {
    checks.push(current)
    return () => stopped.push(theme)
  })
  offer.watch(low('spaceport', -175000, 2000, 100))
  offer.watch(low('spaceport', -173000, -2000, 103))
  offer.watch(low('snowport', -175000, 2000, 104))
  offer.watch(low('spaceport', -175000, 2000, 5))
  assert.deepEqual(checks.map(current => current()), [false, false, true])
  offer.clear()
  await Promise.resolve()
  assert.deepEqual(stopped, ['alpine','ice','alpine'])
})
