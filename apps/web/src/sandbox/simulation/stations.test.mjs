import assert from 'node:assert/strict'
import test from 'node:test'
import { body, initialPose, local, mag, scale, sub } from './frames.ts'
import { RADIUS } from './schema.ts'
import { scatter } from '../land/scatter.ts'
import { attitudeOn, directionOn, felledOn, nearestStation, offsetOn, reseat, seatOf, shares, vectorOn } from './stations.ts'

const near = (a, b, e = 1e-6) => assert.ok(mag(sub(a, b)) < e, `${a} is not ${b}`)
const places = [[0, 0], [-73_090_000, -91_280_000], [33_500_000, 179_990_000], [89_999_000, 12_000_000]]

test('every place on the planet is close to a station of the grid', () => {
  for (let i = 0; i < 4000; i++) {
    const z = 1 - (2 * (i + 0.5)) / 4000,
      a = i * 2.399963
    const d = [Math.sqrt(1 - z * z) * Math.cos(a), Math.sqrt(1 - z * z) * Math.sin(a), z]
    const place = nearestStation(d)
    assert.ok(Math.abs(place[0]) <= 90e6 && Math.abs(place[1]) <= 180e6 && place.every(Number.isInteger))
    const away = Math.hypot(...offsetOn(place, { position_m: scale(d, RADIUS), time_s: 0 }))
    assert.ok(away < 7200, `${place} is ${away} m away`)
    assert.deepEqual(nearestStation(seatOf(place).up), place)
  }
})

test('a chart gives back the place that it was asked for, on a planet that turns', () => {
  for (const place of places) {
    const d = directionOn(place, 5200, -7100)
    assert.ok(Math.hypot(...sub([...offsetOn(place, { position_m: scale(d, 6.4e6), time_s: 0 }), 0], [5200, -7100, 0])) < 1e-5)
  }
  const still = offsetOn([33_500_000, 0], { position_m: [6e6, 1000, 3.9e6], time_s: 0 })
  const c = Math.cos(7.292115e-5 * 900),
    s = Math.sin(7.292115e-5 * 900)
  const later = offsetOn([33_500_000, 0], { position_m: [6e6 * c - 1000 * s, 6e6 * s + 1000 * c, 3.9e6], time_s: 900 })
  assert.ok(Math.hypot(still[0] - later[0], still[1] - later[1]) < 1e-5)
})

test('an attitude keeps its heading and tilt at another station', () => {
  const state = { position_m: [6.4e6, 0, 0], velocity_m_s: [-6, 500, 30], time_s: 0, fuel_kg: 1 }
  const pose = initialPose(state, false, true)
  for (const place of places) {
    const there = { ...pose, attitude_xyzw: attitudeOn(place, pose.attitude_xyzw) }
    const h = local([1, 0, 0]),
      flat = h.project(body(pose).nose)
    near(body(there).nose, vectorOn(place, flat))
    near(body(there).roof, vectorOn(place, h.project(body(pose).roof)))
  }
})

test('a flight changes its chart once it is far, and comes back to its port', () => {
  const setup = { mission: 'spaceport', pod: 'survey', fuel: 1 }
  const at = (east) => ({ position_m: scale(directionOn(undefined, east, 0), RADIUS + 500), velocity_m_s: [0, 0, 0], time_s: 0 })
  assert.equal(reseat(setup, at(13000), 500), setup)
  const away = reseat(setup, at(18500), 500)
  assert.ok(away.place)
  assert.equal(reseat(away, at(18800), 500), away)
  assert.equal(reseat(away, at(9000), 500).place, undefined)
  assert.equal(reseat(away, at(9000), 500, 20).place, undefined)
  assert.equal(reseat(away, at(9000), 500, 2), away)
  assert.equal(reseat(setup, at(18500), 500, 20), setup)
  assert.equal(reseat(setup, at(90000), 60000), setup)
  assert.equal(reseat({ mission: 'station' }, at(90000), 500).place, undefined)
})

test('woodland weights survive a trip between the poles and back across the date line', () => {
  const edge = () => shares([0, 180_000_000], 5010, -4980)
  const first = edge()
  assert.equal(first.length, 4)
  for (let i = -100; i <= 100; i++) {
    const at = nearestStation(directionOn([i * 900_000, i % 2 ? 179_990_000 : -179_990_000], 0, 0))
    assert.deepEqual(shares(at, 0, 0), [[1, 0, 0]])
  }
  assert.deepEqual(edge(), first)
})

test('a flight that changes its chart finds every tree where it stood', () => {
  const axis = Float64Array.from([-20000, -9000, -3000, 0, 3000, 9000, 20000]),
    n = axis.length
  const even = (...v) => Float32Array.from({ length: n * n * v.length }, (_, k) => v[k % v.length])
  const seat = { step: 16, heights: new Float32Array(151 ** 2).fill(150) }
  const trees = (place, at) => {
    const south = axis.map((v) => v)
    const data = { theme: 'meadow', seed: 7, axis, south, place, at, vertices: even(150, 0.7, 0.03, 285), seat }
    return scatter(data, even(0, 0, 0, 0.93)).patches.flatMap((p) =>
      Array.from({ length: p.trees.length / 8 }, (_, k) => p.trees.slice(8 * k, 8 * k + 8)),
    )
  }
  // A place on the border of three stations, and one at the edge of the first site.
  for (const [a, b, east, south] of [
    [[90000, 90000], [90000, 180000], 5010, -4980],
    [undefined, [90000, 0], 900, -8990],
  ]) {
    const at = directionOn(a, east, south)
    const [e, s] = offsetOn(b, { position_m: at, time_s: 0 })
    const first = trees(a, [east, south])
    const second = trees(b, [e, s])
    const near = new Map()
    for (const t of second) {
      const key = Math.floor(t[0]) + ':' + Math.floor(t[2])
      near.set(key, [...(near.get(key) ?? []), t])
    }
    let missed = 0,
      count = 0
    for (const t of first) {
      if (Math.hypot(t[0] - east, t[2] - south) > 800) continue
      count++
      const [x, z] = offsetOn(b, { position_m: directionOn(a, t[0], t[2]), time_s: 0 })
      const found = [-1, 0, 1].some((i) =>
        [-1, 0, 1].some((j) =>
          near
            .get(Math.floor(x) + i + ':' + (Math.floor(z) + j))
            ?.some((o) => Math.hypot(o[0] - x, o[2] - z) < 0.01 && o[7] === t[7] && Math.abs(o[3] - t[3]) < 0.05),
        ),
      )
      if (!found) missed++
    }
    assert.ok(count > 3000, `${count}`)
    // Trees thin out with distance, and the two middles differ by a hair.
    assert.ok(missed < count * 0.002, `${missed} of ${count}`)
  }
})

test('a broken tree keeps its place and lies the same way on another chart', () => {
  const [a, b] = [[80_000_000, 90000], [80_000_000, 600_000]]
  const list = [{ at: [5200, -310], way: [0.6, 0.8], height_m: 20, speed_m_s: 9, time_s: 4 }]
  const there = felledOn(a, b, list)
  near(directionOn(b, ...there[0].at), directionOn(a, ...list[0].at), 1e-12)
  // So far north, east on one chart is not east on the other.
  assert.ok(Math.abs(there[0].way[0] - 0.6) > 0.005 && Math.abs(Math.hypot(...there[0].way) - 1) < 1e-9)
  const [back] = felledOn(b, a, there)
  near([...back.at, 0], [...list[0].at, 0], 1e-5)
  near([...back.way, 0], [...list[0].way, 0], 1e-5)
})
