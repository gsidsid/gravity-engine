import assert from 'node:assert/strict'
import test from 'node:test'
import { passingGround } from './motionDetail.ts'

// Square camera looking along +Z. Its lowest ray descends 3/4 m per metre.
const forward = Float64Array.of(.8, 0, .6, -.8, 0, .6, 0, .8, .6, 0, -.8, .6)
const level = () => ({ seat: { step: 8, heights: new Float32Array(65 * 65) } })
const run = (data = level(), z = 535, y = 0) => {
  const gate = passingGround(data, .5 * 128)
  gate.course({ x: 0, y, z })
  gate.move(0, 76, -18, forward)
  return gate
}

test('only omit a high, passing field when its last visible texel misses the lens', () => {
  const fast = run()
  assert.equal(fast.stockRadius(54.5), undefined)
  const needs = fast.move(0, 76, 0, forward)
  assert.ok(needs)
  assert.equal(fast.stockRadius(54.5), 0)
  assert.ok(needs(0, 0, 230, 16))
  assert.equal(needs(0, 0, -240, 12), false)
  assert.ok(needs(0, 0, -5, 24), 'a tall, close crown retains its turn reserve')
  assert.equal(fast.move(0, 76, 0, forward), undefined)
  assert.ok(needs(0, 0, -240, 12), 'a paused camera cannot inherit the cap')
  assert.equal(fast.stockRadius(54.5), undefined)
  for (const [speed, up, y] of [[0, 0, 76], [80, 0, 76], [535, -200, 76], [535, 0, 64]]) {
    const slow = run(level(), speed, up)
    slow.move(0, y, 0, forward)
    assert.equal(slow.stockRadius(54.5), undefined)
  }
})

test('contact work follows the actual nursery sphere independently of close tree height', () => {
  const out = (height, offset = 0, rise = 0, reach = 54.5) => {
    const data = level()
    data.seat.heights[32 * 65 + 32 + offset] = rise
    const gate = passingGround(data, .5 * 128)
    gate.course({ x: 0, y: 0, z: 535 })
    gate.move(0, height, -34, forward)
    gate.move(0, height, 0, forward)
    return gate.stockRadius(reach) === 0
  }
  assert.equal(out(56), true)
  assert.equal(out(56, 0, 0, 57), false)
  assert.equal(out(56, 0, 2), false)
  assert.equal(out(56, 6, 4), true, 'a high root too far to enter the sphere')
  assert.equal(out(56, 6, 10), false, 'a ridge can put the shadow receiver in view')
  assert.equal(out(54.5), false)
})

test('a hillside retains stock, and a visible receiver, missing survey, turn, brake or cut retains full detail', () => {
  for (const h of [22, 30, NaN]) {
    const ground = level()
    ground.seat.heights[32 * 65 + 34] = h
    const gate = run(ground)
    gate.move(0, 76, 0, forward)
    const radius = gate.stockRadius(54.5)
    // The low corner ray descends 48 m over the square. A 22 m rise
    // can bring a stem into range, but even the highest receiver misses.
    if (h === 22) assert.ok(radius >= Math.sqrt(54.5 ** 2 - 54 ** 2) && radius < 16)
    else assert.equal(radius, undefined)
  }
  const missing = run({})
  missing.move(0, 76, 0, forward)
  assert.equal(missing.stockRadius(54.5), undefined)
  const reverse = run()
  reverse.course({ x: 0, y: 0, z: -535 })
  assert.equal(reverse.move(0, 76, 0, forward), undefined)
  const stop = run()
  stop.move(0, 76, 0, forward)
  stop.course()
  assert.equal(stop.move(0, 76, 12, forward), undefined)
  for (const [z, edges] of [[512, forward], [0, undefined], [0, forward.map(x => -x)],
    [0, Float64Array.of(.6, 0, .8, -.6, 0, .8, 0, .6, .8, 0, -.6, .8)]]) {
    const gate = run()
    assert.equal(gate.move(0, 76, z, edges), undefined)
    assert.equal(gate.stockRadius(54.5), undefined)
  }
})

test('a fast crossing retains every point along the forecast, including a sideways look', () => {
  const left = Float64Array.of(.6, 0, .8, .6, 0, -.8, .6, .8, 0, .6, -.8, 0)
  for (const speed of [135, 535, 1605, 2140]) for (const hz of [15, 25, 30, 60]) {
    const gate = passingGround(level(), .5 * 128)
    gate.course({ x: 0, y: -20, z: speed })
    gate.move(0, 76 + 20 / hz, -speed / hz, left)
    const needed = gate.move(0, 76, 0, left)
    assert.ok(needed)
    const span = Math.max(.3, 136 / speed, 8 / hz)
    for (let i = 0; i <= 40; i++) {
      const t = span * i / 40
      for (const x of [30, 190, 815]) for (const sign of [-1, 1]) {
        const z = speed * t + sign * .75 * x
        assert.ok(needed(x, 76 - 20 * t - 8, z, 16))
      }
    }
  }
})

test('verify the complete contact receiver against a moving, pitched lens', () => {
  for (let i = 0; i < 90; i++) {
    const edge = forward.slice(), tilt = i * Math.PI / 180
    edge[7] = Math.cos(tilt)
    edge[8] = Math.sin(tilt)
    const gate = passingGround(level(), .5 * 128)
    gate.course({ x: 0, y: 0, z: 535 })
    for (let k = 0; k < 11; k++) {
      const z = 17.83 * k - 90, y = 70 - 8 * Math.sin(k)
      gate.move(0, y, z, edge)
      if (gate.stockRadius(54.5) === undefined) continue
      for (let n = 0; n < 128; n++) {
        const v = Math.round(z / 8) * 8 + .5 * 128 * Math.sin(n * Math.PI / 64)
        assert.ok((v - z) * edge[8] - y * edge[7] < 0)
      }
    }
  }
})

test('a diagonal sees the corners of a square mask and an invisible mask retains nearby stock', () => {
  const roots = passingGround(level(), 64)
  roots.course({ x: 0, y: 0, z: 535 })
  roots.move(0, 53, -24, forward)
  roots.move(0, 53, 0, forward)
  const radius = roots.stockRadius(54.5)
  assert.ok(radius > Math.sqrt(54.5 ** 2 - 53 ** 2) && radius < 30)
  const side = forward.slice()
  side[6] = side[8] = .6 * Math.SQRT1_2
  const diagonal = passingGround(level(), 64)
  diagonal.course({ x: 0, y: 0, z: 535 })
  diagonal.move(0, 64, -24, side)
  diagonal.move(0, 64, 0, side)
  assert.equal(diagonal.stockRadius(54.5), undefined)
})

test('only a distant, clipped contact band may replace the nursery and floor rows', () => {
  const flight = (y, rise = 0) => {
    const data = level()
    data.seat.heights[32 * 65 + 31] = rise
    const eye = passingGround(data, 64)
    eye.course({ x: 0, y: 0, z: 535 })
    eye.move(0, y, -22, forward)
    assert.ok(eye.move(0, y, 0, forward))
    return eye
  }
  const eye = flight(49)
  assert.equal(eye.stockRadius(54.5, 43), undefined, 'the receiver can still show')
  const band = eye.contactBand(54.5, 23, 43)
  assert.ok(band)
  assert.equal(band(0, 0, 11, 24, 12), 0, 'a central reed cannot shade the visible part')
  assert.equal(band(0, 4, 11, 24, 12), 2, 'a shadow near the rim can enter the picture')
  assert.equal(eye.contactBand(54.5, 28, 43), undefined, 'large fronds can still show')
  assert.equal(flight(49, 6).contactBand(54.5, 23, 43), undefined, 'a ridge reaches into the floor layer')
  assert.equal(flight(43).contactBand(54.5, 23, 43), undefined)
  eye.course()
  eye.move(0, 49, 0, forward)
  assert.equal(eye.contactBand(54.5, 23, 43), undefined)
})

test('priority keeps the visible corners, high slopes and swept lens across planting scales', () => {
  const ground = level()
  const eye = passingGround(ground, 64)
  eye.course({ x: 535, y: 0, z: 0 })
  eye.move(-20, 76, 0, forward)
  eye.move(0, 76, 0, forward)
  assert.equal(eye.priority(0, 0, 16, 5, 12), 0, 'below the visible ground')
  assert.equal(eye.priority(10, 7, 16, 5, 12), 1, 'entry through the right edge')
  assert.equal(eye.priority(0, 7, 16, 5, 12), 2, 'already visible')
  assert.equal(eye.priority(0, 7, 16, 5, 12, 175), 2, 'in view before the final fade')
  assert.equal(eye.priority(0, 11, 16, 5, 12, 175), 1, 'a high view puts the next row beyond the fade')
  for (const side of [16, 32, 64]) {
    const cells = 192 / side
    for (let i = -cells; i < cells; i++) for (let j = -cells; j < cells; j++) {
      const rank = eye.priority(i, j, side, 5, 12)
      for (const advance of [0, 20, 60, 120]) for (const u of [-5, side + 5]) for (const v of [-5, side + 5]) {
        const x = i * side + u - advance, z = j * side + v
        if (.8 * Math.abs(x) <= .6 * z && .8 * (76 - 12) <= .6 * z)
          assert.ok(rank >= (advance ? 1 : 2))
      }
    }
  }
  ground.seat.heights[32 * 65 + 32] = 68
  assert.equal(eye.priority(0, 0, 16, 5, 12), 2, 'a ridge lifts the same bed into view')
  assert.equal(eye.priority(-200, 0, 16, 5, 12), 2, 'an unknown survey keeps ordinary detail')
  eye.move(0, 76, 0, forward)
  assert.equal(eye.priority(-10, -10, 16, 5, 12), 2, 'stopping restores the full ring')
})

test('small late plots yield to long visits, while a large feature, zoom or brake restores them', () => {
  const detail = { height: .37, pixel: .001, fadeFrom: 104, fadeEnd: 175 }
  const cross = (step, speed) => {
    const eye = passingGround(level(), 64)
    eye.course({ x: 0, y: 0, z: speed })
    eye.move(0, 76, -step, forward)
    assert.ok(eye.move(0, 76, 0, forward))
    return eye
  }
  const rank = (eye, profile = detail) => eye.priority(0, 7, 16, 5, 12, 175, profile)
  assert.equal(rank(cross(9, 267.5)), 2, 'long visit')
  const steady = cross(18, 535)
  assert.equal(rank(steady), 1, 'about three frames left')
  assert.equal(rank(steady, { ...detail, rampMs: 180 }), 0, 'still fading in at departure')
  assert.equal(rank(steady, { ...detail, height: .12 }), 0, 'below two output pixels')
  const fast = cross(36, 1070)
  assert.equal(rank(fast), 0, 'less than two frames left')
  assert.equal(rank(fast, { ...detail, measured: { low: 0, high: 0 } }), 0)
  assert.equal(rank(fast, { ...detail, measured: { low: 72, high: 76 } }), 2, 'measured raised ground')
  assert.equal(rank(fast, { ...detail, height: 1.27 }), 2, 'large foreground clump')
  assert.equal(rank(fast, { ...detail, pixel: .0002 }), 2, 'telephoto')
  assert.equal(fast.priority(0, 7, 16, 5, 12, 175), 2, 'work without a size profile')
  fast.course()
  fast.move(0, 76, 0, forward)
  assert.equal(rank(fast), 2, 'instant stop')
})

test('lateral flight keeps the entering edge longer than its mirror on the departing side', () => {
  const eye = passingGround(level(), 64)
  const detail = { height: .64, pixel: .001, fadeFrom: 104, fadeEnd: 175 }
  eye.course({ x: 535, y: 0, z: 0 })
  eye.move(-18, 76, 0, forward)
  eye.move(0, 76, 0, forward)
  assert.equal(eye.priority(-6, 7, 16, 5, 12, 175, detail), 0)
  assert.equal(eye.priority(5, 7, 16, 5, 12, 175, detail), 2)
  assert.equal(eye.priority(-6, 7, 16, 5, 12, 175, { ...detail, pixel: .0001 }), 2)
  assert.equal(eye.priority(-300, 7, 16, 5, 12, 175, detail), 2, 'unknown heights preserve work')
  eye.move(18, 76, 0, forward.map(x => -x))
  assert.equal(eye.priority(-6, 7, 16, 5, 12, 175, detail), 2, 'a camera cut restores the reserve')
})
