import test from 'node:test'
import assert from 'node:assert/strict'
import { rollingBed } from '../light/bed.wgsl.ts'
import {
  adopt,
  chain,
  covers,
  fading,
  follow,
  grain,
  look,
  reach,
  seen,
  sharpen,
  sharpness,
  stays,
} from './detail.ts'

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6 * Math.max(1, Math.abs(b)), `${a} is not ${b}`)
test.beforeEach(() => {
  look(0.8, 1080)
  sharpen(1)
})

test('a thing goes by its size on the screen', () => {
  // A metre a hundred metres away, on 1080 lines through a lens of 0.8 rad.
  near(covers(1, 100), 1080 / (200 * Math.tan(0.4)))
  near(covers(0.5, reach(0.5, 7)), 7)
  assert.equal(stays(1, reach(1, fading.from) * 0.999), 1)
  assert.equal(stays(1, reach(1) * 1.001), 0)
  let before = 1
  for (let d = 100; d < 1000; d += 10) {
    assert.ok(stays(1, d) <= before)
    before = stays(1, d)
  }
})

test('the output lens controls detail through zoom, Retina and a hidden tab', () => {
  const wide = reach(1)
  look(0.4, 1080)
  assert.ok(reach(1) > 2 * wide)
  look(0.8, 2160)
  near(reach(1), 2 * wide)
  look(0.8, 0)
  look(0, 720)
  look(3.2, 720)
  look(NaN, 720)
  near(reach(1), 2 * wide)
  look(0.8, 540)
  near(reach(1), wide / 2)
})

test('one setting moves every distance', () => {
  const van = chain(
    'van',
    [
      { name: 'full', until: 40 },
      { name: 'box', until: 2 },
    ],
    'nothing',
  )
  const full = van.span(0, 2.5),
    box = van.span(1, 2.5)
  assert.equal(full[1], box[0])
  assert.deepEqual(
    [full[0], van.at(2.5, 1), van.at(2.5, box[0] + 1), van.at(2.5, box[1] + 1)],
    [0, 0, 1, 2],
  )
  sharpen(0.5)
  near(van.span(1, 2.5)[1], box[1] / 2)
  sharpen(NaN)
  sharpen(-1)
  assert.equal(sharpness(), 0.5)
})

test('one form blends into the next, and nothing is missing between them', () => {
  const grass = chain(
    'grass',
    [
      { name: 'blades', until: 24 },
      { name: 'tufts', until: 8 },
      { name: 'cards', until: 2 },
    ],
    'the colour of the turf',
  )
  let before = 0
  for (let d = 1; d < reach(0.8); d += 0.5) {
    const shares = [0, 1, 2].map((k) => grass.share(k, 0.8, d))
    near(
      shares.reduce((a, b) => a + b),
      stays(0.8, d),
    )
    assert.ok(Math.abs(shares[0] - before) < 0.2 || d === 1)
    before = shares[0]
    shares.forEach((share, k) => {
      const [from, to] = grass.span(k, 0.8, true)
      assert.ok(share === 0 || (d >= from && d <= to), 'it is drawn wherever it has a share')
    })
  }
})

test('a worker can take over what the picture knows', () => {
  look(0.3, 700)
  sharpen(0.7)
  const job = structuredClone(seen()),
    here = reach(1)
  look(0.8, 1080)
  sharpen(1)
  assert.notEqual(reach(1), here)
  adopt(job)
  assert.equal(reach(1), here)
})

test('a chain that ends in plain sight is refused', () => {
  assert.throws(() => chain('grass', [{ name: 'blades', until: 24 }], 'soil'), /can still be seen/)
  assert.throws(() => chain('grass', [{ name: 'blades', until: 4 }], 'soil'), /can still be seen/)
  assert.throws(() => chain('grass', [{ name: 'blades', until: 2 }], ''), /follows/)
  assert.throws(() => chain('grass', [], 'soil'), /needs a form/)
  assert.throws(
    () =>
      chain(
        'grass',
        [
          { name: 'a', until: 3 },
          { name: 'b', until: 3 },
        ],
        'soil',
      ),
    /smaller/,
  )
})

test('shaders get the same number', () => {
  const told = {}
  let bind
  follow({
    onBindObservable: { add: (f) => (bind = f) },
    getEffect: () => ({ setFloat: (k, v) => (told[k] = v) }),
  })
  sharpen(0.25)
  bind()
  near(told.detailGrain, grain())
  assert.ok(rollingBed.includes('smoothstep(2.0,4.0,size/max(1e-6,d*uniforms.detailGrain))'))
})

test('the cube uses its own pixel scale and leaves the next flight draw on the display lens', () => {
  let draw, value, reflection = 0
  const material = {
    onBindObservable: { add(f) { draw = f } },
    getEffect: () => ({ setFloat(key, v) { assert.equal(key,'detailGrain'); value = v } }),
  }
  const displayed = seen()
  follow(material, () => reflection || grain())
  draw()
  near(value,grain())
  reflection = 1 / 128
  draw()
  near(value,reflection)
  assert.deepEqual(seen(),displayed)
  reflection = 0
  look(.43,1600)
  draw()
  near(value,2*Math.tan(.43/2)/1600)
})
