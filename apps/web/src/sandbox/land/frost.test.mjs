import assert from 'node:assert/strict'
import test from 'node:test'
import { boils, frost, homeward, mounds, shore, wedges } from './frost.ts'
import { between, homes, nearestStation, directionOn } from '../simulation/stations.ts'

const flat = () => 0
const frosted = frost({})
const place = (yearly, moist, kelvin = 276) => ({ yearly: () => yearly, moist: () => moist, kelvin: () => kelvin })
const share = (f) => {
  let sum = 0
  for (let i = 0; i < 80; i++) for (let j = 0; j < 80; j++) sum += f(i * 37.3, j * 41.9)
  return sum / 6400
}

test('water stands on frozen ground, more of it where it is wet', () => {
  const water = (moist, grade = 0) => share((x, z) => (shore(x, z, moist, grade) > 0 ? 1 : 0))
  assert.ok(water(0.45) < 0.02)
  assert.ok(water(0.65) > 0.06 && water(0.65) < 0.3)
  assert.ok(water(0.8) > water(0.65))
  assert.ok(water(0.65, 0.03) < 0.3 * water(0.65), 'water runs off a slope')
})

test('bare silt takes a small part of the ground', () => {
  const bare = share((x, z) => (boils(x, z) > 0 ? 1 : 0))
  assert.ok(bare > 0.02 && bare < 0.12, String(bare))
})

test('plants keep off water, silt and ground that never thaws', () => {
  assert.equal(share((x, z) => frosted(place(285, 0.7, 290), flat, x, z)), 0)
  assert.equal(share((x, z) => frosted(place(248, 0.3, 255), flat, x, z)), 1)
  const tundra = share((x, z) => frosted(place(262, 0.65), flat, x, z))
  assert.ok(tundra > 0.1 && tundra < 0.4, String(tundra))
})

test('no field is larger than the distance to its cracks allows', () => {
  let most = 0
  for (let i = 0; i < 3000; i++) most = Math.max(most, wedges(i * 7.7, i * 3.1)[0])
  assert.ok(most > 6 && most < 17, String(most))
})

test('ponds and cracks stay where they are when a flight changes its chart', () => {
  const a = nearestStation(directionOn(undefined, 40000, 7000)),
    b = nearestStation(directionOn(a, 9000, 2000))
  assert.notDeepEqual(a, b)
  const to = between(a, b)
  const first = homes(a, [4000, 1000]),
    second = homes(b, to(4000, 1000))
  let owners = new Set()
  for (let i = 0; i < 400; i++) {
    const x = 500 + (i % 20) * 400,
      z = -1500 + Math.floor(i / 20) * 260
    const here = homeward(first, x, z),
      there = homeward(second, ...to(x, z))
    owners.add(there.at.map((v, k) => Math.round((v - to(x, z)[k]) / 3000)).join())
    // Two flat pictures of a sphere differ by some centimetres.
    assert.ok(Math.hypot(here.at[0] - there.at[0], here.at[1] - there.at[1]) < 0.3, `${here.at} ${there.at}`)
    assert.ok(Math.abs(here.gathers - there.gathers) < 0.002)
  }
  assert.ok(owners.size > 1, 'the places reach over a border')
})

test('hummocks sink the roots only on moist, cold, gentle terrain', () => {
  const sunk = mounds({})
  const depth = (ground) => share((x, z) => sunk(ground, flat, x, z))
  assert.ok(depth(place(268, 0.5)) > 0.05 && depth(place(268, 0.5)) < 0.25)
  assert.equal(depth(place(285, 0.6, 290)), 0)
  assert.equal(depth(place(268, 0.1)), 0)
  assert.equal(depth(place(250, 0.5, 258)), 0)
  assert.equal(share((x,z) => sunk(place(268,.5), (a,b) => a+b, x,z)), 0)
  const ground = place(268,.5)
  // Moving the survey window must preserve root depth in the overlap.
  const placeId = [52068900, -17662900]
  const a = mounds({ place: placeId, at: [0,0] })
  const b = mounds({ place: placeId, at: [256,128] })
  let inside = 0
  for (let x=-160; x<=160; x+=5) for (let z=-160; z<=160; z+=5) {
    const h = a(ground,flat,x,z)
    assert.ok(h >= 0 && h <= .3)
    assert.equal(h,b(ground,flat,x,z))
    if (h>0 && h<.3) inside++
  }
  assert.ok(inside > 100)
})
