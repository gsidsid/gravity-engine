import assert from 'node:assert/strict'
import test from 'node:test'
import { flightPressure } from '../src/sandbox/land/pressure.ts'
import { flightArc } from '../src/sandbox/land/route.ts'
import { cell, quads, top } from '../src/sandbox/land/tile.ts'
import { supported } from '../src/sandbox/land/nearby.ts'

const side = cell * quads
const reach = { four: side, two: side / 2 }
const sky = { x: 0, y: 1, z: 0 }
const east = { x: 2140, y: 0, z: 0 }

function sweep(eye, course = east, gaze = sky, turn = 0, drop = 0, ground = () => 0, lookup) {
  const families = new Map()
  flightPressure(eye, course, gaze, reach, turn, drop, ground, (level, x, z, rank) => {
    const name = [level, x, z].join('/')
    assert(!families.has(name), name)
    assert(Number.isFinite(rank))
    assert(level >= -1 && level <= 4)
    if (level <= 0) assert(supported(level, x, z, false))
    families.set(name, rank)
  }, lookup)
  return families
}

const pending = { asked: true }
const resident = { mesh: {}, asked: false }

test('the 4 m crossing can overlap the last arriving 8 m sibling, never an unsent one', () => {
  const eye = { x: 0, y: 340, z: 0 }
  const first = '0/1/0', parent = '1/0/0'
  const ordinary = sweep(eye)
  const early = sweep(eye, east, sky, 0, 0, undefined, () => pending)
  assert(early.get(first) < ordinary.get(first))
  assert(early.get(parent) < early.get(first))
  assert.deepEqual([...early.keys()], [...ordinary.keys()])
  for (let i = 0; i < 4; i++) {
    const missing = sweep(eye, east, sky, 0, 0, undefined,
      (_, x, z) => x === (i & 1) && z === (i >> 1) ? undefined : pending)
    assert.equal(missing.get(first), ordinary.get(first))
  }
  const low = { ...eye, y: 120 }
  const contacts = forecast => [...forecast].filter(([name]) => name.startsWith('-1/'))
  assert(contacts(sweep(low)).length > 0)
  assert.deepEqual(contacts(sweep(low, east, sky, 0, 0, undefined, () => resident)), contacts(sweep(low)))
})

test('the longer 8 m lead needs a confirmed parent and a steady forward bearing', () => {
  const eye = { x: 0, y: 900, z: 0 }
  for (const sign of [-1, 1]) {
    const course = { ...east, x: sign * east.x }
    // Pitch above the horizon to isolate the direct line from the cone.
    const ahead = { x: sign, y: .5, z: 0 }
    const i = sign > 0 ? 3 : -4, next = '1/' + i + '/0'
    const plan = (lookup, gaze = ahead, rate = 0) => sweep(eye, course, gaze, rate, 0, undefined, lookup)
    const support = (_, x, z) => x === i && !z ? resident : pending
    assert(!plan().has(next))
    assert(!plan(() => pending).has(next))
    assert(!plan((level, x, z) => x === (i ^ 1) && z === 1 ? undefined : support(level, x, z)).has(next))
    assert(plan(support).has(next))
    assert(!plan(support, { ...ahead, x: -sign }).has(next))
    assert(!plan(support, { x: 0, y: .5, z: 1 }).has(next))
    assert.deepEqual(plan(assert.fail, ahead, .2), plan(undefined, ahead, .2))
  }
})

test('steady flight keeps the flank requests and reads only supported cells at the chart edge', () => {
  const radius = side << top
  for (let k = 0; k < 128; k++) {
    const angle = k * 2.399963
    const gaze = { x: Math.sin(angle), y: -.32, z: Math.cos(angle) }
    const course = { x: east.x * gaze.x, y: -220, z: east.x * gaze.z }
    const eye = { x: radius * Math.cos(k), y: 860, z: radius * Math.sin(k * .1) }
    const before = sweep(eye, course, gaze)
    const after = sweep(eye, course, gaze, 0, 0, undefined, (level, x, z) => {
      assert(level === 0 || level === 1)
      for (const i of [x, z]) assert(Math.max(-i, i + 1) * side * 2 ** level <= radius)
      return resident
    })
    assert(after.size < 128)
    for (const name of before.keys()) assert(after.has(name), name)
  }
})

test('a hover, an ordinary Kestrel pass and a pause leave the existing queue alone', () => {
  for (const x of [0, 535, 2 * side]) {
    const here = { x: -640, y: 330, z: 940 }
    assert.equal(sweep(here, { x, y: -20, z: 0 }, sky, 0, 0, assert.fail).size, 0)
  }
  const arc = flightArc(), next = { x: 2110, y: -90, z: 140 }
  for (const stop of [0, 4200, -1]) {
    assert(arc.follow(east, next, 140))
    assert(arc.rate > 0 && arc.drop > 0)
    assert(!arc.follow(next, stop < 0 ? { ...east, x: -2140 } : next, Math.abs(stop)))
    assert.equal(arc.rate, 0)
    assert.equal(arc.drop, 0)
  }
})

test('a bank predicts the actual outside flank even with the camera looking backwards', () => {
  for (const sign of [-1, 1]) {
    const eye = { x: -10, y: 700, z: sign * 860 }
    const straight = sweep(eye)
    const bank = sweep(eye, east, { x: -1, y: -.46, z: 0 }, sign * .4)
    const next = '1/2/' + (sign > 0 ? 1 : -2)
    assert(!straight.has(next))
    assert(bank.has(next))
    assert([...bank.keys()].some(name => name.split('/')[1] < 0))
  }
})

test('8 metre approach requests the diagonal support block at a four-way corner', () => {
  for (const i of [-1, 1]) for (const j of [-1, 1]) {
    const a = i > 0 ? 0 : -1, b = j > 0 ? 0 : -1
    const eye = { x: i * 5, y: 840, z: j * 5 }
    const course = { ...east, x: i * 1800 }
    const forecast = sweep(eye, course)
    const support = [4, -1 - a, -1 - b].join('/')
    const crossing = [4, a, b].join('/')
    assert(forecast.has(support))
    assert(forecast.get(crossing) < forecast.get(support))
    assert(!sweep({ ...eye, y: 2600 }, course).has(support))
  }
})

test('turn and descent never promote invalid ground or unbounded work', () => {
  const radius = side << top
  let max = 0
  for (let k = 0; k < 512; k++) {
    const angle = k * 2.399963, speed = 1070 + k * 1070 / 512
    const eye = { x: radius * Math.cos(k), y: (k * 113) % 3400, z: radius * Math.sin(k * .1) }
    const course = { x: speed * Math.sin(angle), y: -345, z: speed * Math.cos(angle) }
    const gaze = { x: Math.cos(k), y: -Math.abs(Math.sin(k * .2)), z: Math.sin(k) }
    const forecast = sweep(eye, course, gaze, .44 * Math.sin(angle), 132)
    max = Math.max(max, forecast.size)
    for (const name of forecast.keys()) {
      const [level, x, z] = name.split('/').map(Number)
      for (const i of [x, z]) assert(Math.max(-i, i + 1) * side * 2 ** level <= radius)
    }
  }
  assert(max > 8 && max < 128, String(max))
})
