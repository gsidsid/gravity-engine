import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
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

test('the shader and the plants use the same numbers', () => {
  const glsl = readFileSync(new URL('./arctic.ts', import.meta.url), 'utf8'),
    script = readFileSync(new URL('./frost.ts', import.meta.url), 'utf8')
  const numbers = (text, from, to) =>
    text.slice(text.indexOf(from), text.indexOf(to)).match(/\d*\.\d+/g).map(Number).filter((n) => n !== 0 && n !== 1 && n !== 0.5 && n !== 0.001)
  const drawn = new Set([
    ...numbers(glsl, 'Home homeAt(', 'struct Wedge'),
    ...numbers(glsl, 'float lowland(', '// Straight breaks'),
  ])
  const planted = new Set(numbers(script, 'const hollows', '/** How far the land leans'))
  // The script writes mix(10, 1.7) as 10 - 8.3 of a share.
  if (planted.delete(8.3)) planted.add(1.7)
  assert.deepEqual([...drawn].sort(), [...planted].sort())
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

test('hummocks stand on moist cold ground only, and keep their numbers in the shader', () => {
  const sunk = mounds({})
  const depth = (ground) => share((x, z) => sunk(ground, flat, x, z))
  assert.ok(depth(place(268, 0.5)) > 0.05 && depth(place(268, 0.5)) < 0.25)
  assert.equal(depth(place(285, 0.6, 290)), 0)
  assert.equal(depth(place(268, 0.1)), 0)
  assert.equal(depth(place(250, 0.5, 258)), 0)
  const glsl = readFileSync(new URL('./arctic.ts', import.meta.url), 'utf8')
  const script = readFileSync(new URL('./frost.ts', import.meta.url), 'utf8')
  const shape = glsl.slice(glsl.indexOf('float hummocks('), glsl.indexOf('// Relief that is finer')),
    twin = script.slice(script.indexOf('export function mounds('))
  for (const n of [3.7, 6.3, 0.45, 1.45, 2.1, 0.28, 0.22, 0.3, 263, 270, 0.25, 0.55, 0.72]) {
    const text = new RegExp(`(?<![\\d.])${String(n).replace(/^0/, '0?').replace('.', '\\.')}(?!\\d)`)
    assert.match(shape, text)
    assert.match(twin, text)
  }
})
