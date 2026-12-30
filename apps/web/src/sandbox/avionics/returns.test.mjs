import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { test } from 'node:test'
import { capitalBoxes, building } from '../urban/chart.ts'
import { structures } from '../simulation/sites.ts'
import { renderSurvey, contourInterval } from './terrain.ts'

function capital() {
  return {
    wards: [[0, 0, 50, 48, 10, 80, 1, 0, 0, 3, 0, 1]],
    houses: [
      [-21, -18, 5, 7, 31, 0, 0, 1],
      [22, 11, 4, 3, 135, 1, 0, 2],
      [11, -32, 4, 3, 98, 9, 0, 3],
    ],
    walks: [], basins: [], quays: [],
  }
}
const boxes = (city, x, radius, exact = false) =>
  Array.from(capitalBoxes(city, false, { x, z: 0, radius, exact }), p => p.box)

test('the scanner keeps the 5 km skyline switch inside a warm city window', () => {
  const city = capital()
  const pad = [0, 0, 50, 48, -70, 80, 1, 0]
  const streets = city.houses.map(h => building(city.wards[0], h))
  const skyline = [pad, streets[1], [0, 0, 50, 48, 10, 98, 1, 0]]
  for (const x of [4999, 5000, 5000.001, 6000, 4999.9, -5000.001, -5000]) {
    assert.deepEqual(boxes(city, x, 6100), Math.abs(x) > 5000 ? skyline : [pad, ...streets])
    assert.deepEqual(boxes(city, x, 6100, true), [pad, ...streets])
  }
})

test('a moving scanner reuses nearby rows and rematches the full survey on every boundary', () => {
  const city = capital()
  const second = [0, 120, 50, 48, 15, 80, 1, 0, 3, 0, 0, 2]
  const remote = [21000, 0, 50, 48, 10, 80, 1, 0, 3, 0, 0, 3]
  let reads = 0
  Object.defineProperty(remote, '0', { get() { reads++; return 21000 } })
  city.wards.push(second, remote)
  city.galleries = [[0, 1]]
  city.walks.push([140, 14, 8, 270, 21, 70, 3, 0], [20800, 12, 4, 20930, 19, 5, 3, 0])
  boxes(city, 0, 200)
  const first = reads
  assert.ok(first > 0)
  for (let x = 0; x < 1400; x += 13) boxes(city, x, 200)
  assert.equal(reads, first)
  for (const x of [298, 298.001, 480, 480.001, 650, 650.001, 1535, 1536, 21000, 0]) {
    for (const r of [200, 80, 2150, 200]) {
      assert.deepEqual(boxes(city, x, r), boxes(city, x, r, true))
    }
  }
})

function survey() {
  const axis = Float64Array.from({ length: 33 }, (_, i) => (i - 16) * 16)
  const vertices = new Float32Array(axis.length ** 2 * 4)
  for (let i = 0; i < vertices.length; i += 4) vertices[i] = ((i * 7) % 73) / 4 - 8
  const site = {
    version: 2, base: 3, roads: [], capital: capital(),
    central: [[10, 2, 9, 8, 24], [117, 16, 0.05, 27, 8]],
    districts: [{ x: -100, z: 75, halfX: 24, halfZ: 31, base: 9, blocks: [[-96, 80, 18, 20, 22]] }],
    halls: [[20, 112, 12, 22, 0.8, 0.6, 1, 8, 0, 121, -1]],
    terraces: [[-21, -88, 28, 21, 7, 15]],
    services: [[11, 18, 1.2, 8, 20, 32, 0.6, 0.8]],
    stationBoxes: [[-20, -24, 14, 21, -2, 48, 0.8, 0.6], [15, 91, 0.5, 0.5, 27, 12, 1, 0]],
  }
  return { base: { east: axis, south: axis, vertices }, sea: 0, port: true, site }
}

function image(view, map) {
  const count = view.width * view.height
  const rgba = new Uint8ClampedArray(count * 4), depth = new Float32Array(count)
  renderSurvey(view, map, rgba, depth)
  return createHash('sha256').update(rgba).update(new Uint8Array(depth.buffer)).digest('hex')
}

const empty = { east: new Float64Array(), south: new Float64Array(), vertices: new Float32Array() }

test('narrow radar prisms match the triangle scan in colour and depth at oblique bearings', () => {
  const plans = Array.from({ length: 753 }, (_, i) => [
    Math.sin(i * .3491) * 3000, Math.cos(i * .7431) * 2200,
    1 + i % 50, .4 + i % 33, i % 75 - 28.1, 2.2 + i % 411,
  ])
  // Half a turn describes the same rectangles via the oriented equipment path.
  // Include overlap, subpixel walls, clipped returns and near-vertical views.
  const map = cos => ({ base: empty, site: { version: 2, base: 0, central: [], districts: [], roads: [],
    services: plans.map(box => [...box, cos, 0]) } })
  for (const az of [-2.85, -.385, .29, 1.79]) for (const el of [.043, .42, 1.01, 1.55]) {
    const view = {
      origin: [122.33, 8, -111.12], observer: [80, 8, -650], az, el, radius: 3210,
      x: 129.17, y: 85.21, width: 260, height: 180, factor: .043, interval: 16,
    }
    assert.equal(image(view, map(1)), image(view, map(-1)), az + '/' + el)
  }
})

test('ordinary streets replay their compact returns, expire outside the scan and never pin a skyline', () => {
  const city = capital(), original = capital()
  let reads = 0
  city.houses = new Proxy(city.houses, {
    get(rows, key) {
      if (/^\d+$/.test(String(key))) reads++
      return rows[key]
    },
  })
  const site = { version: 2, base: 0, central: [], districts: [], roads: [] }
  for (const [x, count] of [[0,3], [4000,3], [5000,3], [5000.01,6], [4999,9], [0,9], [8000,9], [0,12]]) {
    const view = {
      origin: [0, 0, 0], observer: [x, 0, 0], az: .37 + x * .0001, el: .52,
      radius: 6100, x: 60, y: 90, width: 120, height: 180, factor: .89, interval: 8,
    }
    const services = boxes(original, x, 6100).map(([a, b, u, v, base, height, c, s]) =>
      [a, b, Math.abs(c)*u + Math.abs(s)*v, Math.abs(s)*u + Math.abs(c)*v, base, height, 1, 0])
    assert.equal(image(view, { base: empty, site: { ...site, capital: city } }),
      image(view, { base: empty, site: { ...site, services } }))
    assert.equal(reads, count, 'address reads at ' + x)
  }
})

test('fully enclosed returns match all four walls at every bearing and inclination', () => {
  const site = { version: 2, base: 0, central: [], districts: [], roads: [] }
  for (const rotation of [0, 0.29]) {
    const c = Math.cos(rotation), s = Math.sin(rotation)
    const map = { base: empty, site: { ...site, services: [[0, 0, 12, 8, -3, 13, c, s]] } }
    for (const az of [-2.08, -0.385, 0.21, 0.78, 2.17]) for (const el of [0.015, 0.5, 1.42]) {
      const view = {
        origin: [0, 0, 0], az, el, radius: 100, x: 63.72, y: 47.39,
        width: 128, height: 96, factor: 2.89, interval: contourInterval(2.89),
      }
      // Move only the scanner. The far corner goes beyond the 88%
      // inside guard, while still inside the untapered 8/9 region.
      const distance = Math.sqrt(.884 * view.radius ** 2 - 8 ** 2) - 12
      const observer = [distance * c, 0, -distance * s]
      assert.equal(image(view, map), image({ ...view, observer }, map), [az, el, rotation].join('/'))
    }
  }
})

test('a compact radar scan reads the projected contact knots without surveying the whole packet', () => {
  const east = Float64Array.from({ length: 257 }, (_, i) => i - 128)
  const vertices = Float32Array.from({ length: 4 * 257 ** 2 }, (_, i) => Math.sin(i / 27) * 26)
  const patch = { east, south: east, vertices }
  let reads = 0
  const detail = { ...patch, vertices: new Proxy(vertices, { get(data, k) { reads++; return data[k] } }) }
  const view = {
    origin: [0, 0, 0], x: 103.47, y: 91.1, az: -.385, el: .5,
    width: 210, height: 180, radius: 3210, factor: .023, interval: contourInterval(.023),
  }
  assert.equal(image(view, { base: empty, detail }), image(view, { base: patch }))
  assert.ok(reads > 0 && reads <= 16 * 16 * 4, reads)
})

test('cached city returns keep every colour and depth sample in the original structure order', () => {
  const map = survey(), site = map.site
  const origin = [0.3, 8, -12.6]
  for (const [az, el, radius] of [[0, 1.31, 134], [0.68, 0.5, 121], [-1.8, 0.3, 350], [0, 1.31, 134]]) {
    const view = {
      origin, az, el, radius, x: 101.3, y: 77.8, width: 201, height: 157,
      factor: 0.82, interval: contourInterval(0.82),
    }
    // Pass the original, unbatched envelopes through the equipment path.
    // Both paths should choose the same face even on a depth tie.
    const ordered = { ...site, services: undefined }
    const range = { x: origin[0], z: origin[2], radius, exact: true }
    const services = site.services.slice()
    for (const { base, block: [x, z, u, v, h] } of structures(ordered, range)) {
      services.push([x, z, u, v, base - site.base, h, 1, 0])
    }
    const flat = { version: 2, base: site.base, central: [], districts: [], roads: [], terraces: site.terraces, services }
    const actual = image(view, map)
    assert.equal(actual, image(view, { ...map, site: flat }))
    // Frozen RGBA and Float32 depth output from the unoptimized rasterizer.
    if (!az) assert.equal(actual, '61cd452dd34bf05428d8670cd05763490ed6b92f3608ef79a0d6aba111f2a6c9')
  }
})
