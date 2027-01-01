// node tests/gpu-meadow.test.mjs --gpu
import assert from 'node:assert/strict'
import test from 'node:test'
import { withGPU } from './gpu-fixture.mjs'
import { globe } from '../src/sandbox/simulation/body.ts'
import { seatOf } from '../src/sandbox/simulation/stations.ts'
import { seasonAt } from '../src/sandbox/land/sere.ts'
import { summerOver } from '../src/sandbox/simulation/sun.ts'
import { siteFor } from '../src/sandbox/simulation/worlds.ts'

if (process.argv.includes('--gpu')) test('meadow colour and relief belong to the planet through weather, zoom and a change of station', async () => {
  const { place } = siteFor('meadow')
  const climate = place => seasonAt(place[0]/1e6,summerOver({globe:true,place}))
  const patch = {
    pasture:[1,0,0,0], field:true, place, earth:[.21,.18,.361,.86], state:[0,0,0,93/127.5],
    moist:.49, season:climate(place),
  }
  // Project one physical spot onto both overlapping charts, as a long
  // flight does. Their east and north (and thus slope axes) differ.
  function move(place,next) {
    const home = seatOf(place).up
    const frame = seatOf(next)
    const projected = axis => axis.reduce((s,x,i) => s + x * home[i],0)
    const scale = globe.radius_m / projected(frame.up)
    return { ...patch, place:next,season:climate(next),east:scale * projected(frame.east),along:-scale * projected(frame.north) }
  }
  const north = [38182437,134500705], equator = [0,179960000]
  // Wet grass in northern winter isolates the annual temperature from
  // the dry-season term, which otherwise already dominates the straw.
  const damp = {...patch,place:north,moist:.86,northSummer:-1,season:seasonAt(north[0]/1e6,-1)}
  const profiles = {
    current:patch, zoom:{...patch,pixel:.08}, high:{...patch,range:3000},
    fresh:{...patch,season:patch.season.map(x => -x),northSummer:-1},
    mild:{...damp,state:[0,0,0,98/127.5]},
    frost:{...damp,state:[0,0,0,78/127.5]},
    moved:move(place,[place[0] + 81000,place[1] + 620000]),
    distant:move(place,[place[0] + 5650000,place[1] + 1010000]),
    north:{...patch,place:north,season:climate(north)}, movedNorth:move(north,[38263437,135120705]),
    equator:{...patch,place:equator,season:climate(equator)}, movedEquator:move(equator,[271000,-179610000]),
  }
  for (let i=0;i<7;i++) {
    const at = { ...patch, east:137 * i - 460, along:83 * i + 18 }
    profiles['near' + i] = at
    profiles['east' + i] = { ...at,east:at.east + 2187 }
    profiles['south' + i] = { ...at,along:at.along + 2187 }
  }
  const rows = await withGPU(async cases => {
    const { exercise } = await import('/tests/gpu-terrain-browser.mjs')
    return exercise(window.fixture,false,cases)
  },profiles)
  const distance = (a,b) => Math.hypot(...a.slice(0,3).map((v,i) => v-b[i]))
  for (const stage of ['tile','contact']) {
    const row = id => rows[stage + '.' + id]
    const home = row('current')
    assert.deepEqual(home.base,row('zoom').base)
    assert.deepEqual(home.base,row('high').base)
    assert.deepEqual(home.slope,row('zoom').slope)
    assert.notDeepEqual(row('frost').base,row('mild').base,stage + ' lost the annual temperature')
    for (const [a,b] of [['current','moved'],['current','distant'],['north','movedNorth'],['equator','movedEquator']])
      assert.ok(distance(row(a).base,row(b).base) < .025,stage + ' field moved with the station at ' + a)
    const straw = row => row.base[0] / row.base[1]
    assert.ok(home.base[0] > row('fresh').base[0] + .04 && straw(home) > straw(row('fresh')) + .05,
      stage + ' dry season lost its straw')
    for (const axis of ['east','south']) {
      let difference = 0
      for (let i=0;i<7;i++) difference += distance(row('near' + i).base,row(axis + i).base)
      assert.ok(difference / 7 > .045,stage + ' repeated the same mineral tile ' + axis)
    }
  }
  for (const id of Object.keys(profiles)) {
    const a = rows['tile.' + id], b = rows['contact.' + id]
    assert.ok(distance(a.base,b.base) <= .01,id + ' changed across the contact rim')
  }
})
