import test from 'node:test'
import assert from 'node:assert/strict'
import { withGPU } from './gpu-fixture.mjs'
import { lightVolumes, lightWells } from '../src/sandbox/urban/daylight/projection.ts'
import { cells, survey, tile, width } from '../src/sandbox/urban/daylight/plan.ts'

test('the remote lighting page preserves exact shelf heights without revisiting addresses', () => {
  const wards = [], houses = [], heights = new Float64Array(500)
  const city = { wards, houses, walks: [], basins: [] }
  for (let i = 0; i < heights.length; i++) {
    const count = i % 11
    wards.push([i * 67 - 3400, -117, 93, 69, 150, 28, 1, 0, houses.length, count, 0, i])
    for (let j = 0; j < count; j++) {
      const h = 100.02 + (i + j) % 7 / 3
      houses.push([j * 8, 13, 2, 2, h, 0, 0, 0])
      heights[i] += h
    }
  }
  const collect = index => {
    const rows = [], field = tile(72, 6100, 0)
    for (const _ of survey(city, [], field, (...values) => rows.push(values), undefined, index)) {}
    return rows
  }
  const reference = collect()
  Object.defineProperty(city, 'houses', { get: () => assert.fail('full chart decoded') })
  assert.deepEqual(collect({ heights, local: () => assert.fail('full chart used a local index') }), reference)
})

test('light-well projections retain the newest field and publish its origin only with its command', () => {
  const jobs = [], image = { schedule(job) { jobs.push(job) } }
  const city = { wards: [[0, 0, 24, 16, 10, 20, 1, 0, 0, 0, 0, 0]], houses: [], walks: [], basins: [] }
  const { update, fields } = lightWells(image, city, [], new Uint16Array())
  const east = { x: 30000, z: 8000 }
  update({ x: 0, z: 0 })
  update(east)
  assert.equal(jobs.length, 2)
  assert.equal(jobs.shift()(), undefined, 'obsolete page must never upload')
  assert.equal(fields.length, 0)
  const [remote] = jobs.shift()()
  assert.equal(remote.length, 0)
  assert.deepEqual(fields[0], tile(3, east.x, east.z))
  update({ x: 0, z: 0 })
  const [local] = jobs.shift()()
  assert.equal(local.length, 8, 'abandoned coverage cannot leak to the returning camera')
  assert.deepEqual(fields[0], tile(3, 0, 0))
  for (const unit of [16, 72]) {
    update({ x: 0, z: 0 })
    jobs.shift()()
    assert.deepEqual(fields.at(-1), tile(unit, 0, 0))
  }
  update({ x: 80, z: 24 })
  assert.equal(jobs.length, 0)
})

test('the packed light-well field scales with coverage and clears every tile after a jump', () => {
  const volumes = lightVolumes(), field = tile(3, 0, 0)
  const put = volumes.begin(field)
  for (let i = 0; i < 600; i++) put(1, 1, 10, 10, 1, 0, i, i + 4)
  put(0, 0, 10, 10, 1, 0, 32, 18)
  put(8000, 100, 10, 10, 1, 0, -5, 5)
  const [records, tiles] = volumes.finish(1)
  assert.equal(records.length, 8 * 600)
  assert(tiles.byteLength + records.byteLength < 4 * cells)
  const at = width / 16 * (width / 8 + 1)
  assert.deepEqual(tiles.subarray(tiles[at], tiles[at + 1]), Uint32Array.from({ length: 600 }, (_, i) => i))
  volumes.begin(field)
  const [empty, index] = volumes.finish(0)
  assert.equal(empty.byteLength, 0)
  assert(index.every(v => v === index.length))
})

if (process.argv.includes('--gpu'))
  test('WebGPU city fields retain stacked pages, suspended undersides and stable roof ties', async t => {
    const out = await withGPU(async () => {
      const { scene, engine, read } = window.fixture
      const { Fields, Field } = await import('/src/gpu/fields.ts')
      const { lightWellKernel } = await import('/src/sandbox/urban/daylight/wells.ts')
      const { lightVolumes } = await import('/src/sandbox/urban/daylight/projection.ts')
      const { width, cells, tile, steps } = await import('/src/sandbox/urban/daylight/plan.ts')
      const { draw } = await import('/tests/daylight-reference.ts')
      const fields = new Fields(engine, [lightWellKernel])
      const map = new Field(scene, fields, lightWellKernel, width)
      while (!fields.ready()) await new Promise(resolve => setTimeout(resolve, 4))
      const volumes = lightVolumes(), expected = new Uint8Array(4 * cells * steps.length)
      const reports = []
      for (const clear of [false, true]) {
        for (const index of clear ? [1] : [0, 2, 1]) {
          const step = steps[index]
          const field = tile(step, 4021560, -971837)
          const bytes = expected.subarray(index * 4 * cells, (index + 1) * 4 * cells)
          bytes.fill(0)
          const place = volumes.begin(field)
          function add(...box) {
            draw(bytes, field, ...box)
            place(...box)
          }
          if (!clear) {
            for (let i = 0; i < 450; i++) {
              const angle = i * .215
              const x = field.x + (i * 163 % 821 - 402.25) * step
              const z = field.z + (i * 277 % 841 - 438.5) * step
              add(x, z, 27.1, 18.9, Math.cos(angle), Math.sin(angle), -17 + i, 20 + i)
            }
            add(field.x, field.z, 194, 72, 0, 1, -210, 887.3 + index)
            add(field.x, field.z, 194, 72, 0, 1, 10, 887.3 + index)
            add(field.x + step * 374, field.z, 121, 227, -1, 0, -740, 8000)
          }
          map.schedule(() => volumes.finish(index))
          fields.flush()
        }
        const actual = await read(map.texture)
        let changed = 0, occupied = 0
        for (let i = 0; i < expected.length; i += 4) {
          if (expected[i] || expected[i + 1]) occupied++
          for (let k = i; k < i + 4; k++) if (actual[k] !== expected[k]) { changed++; break }
        }
        const center = 4 * (width + 1) * width / 2
        reports.push({ clear, occupied, changed, bytes: actual.length,
          center: Array.from(actual.slice(center, center + 4)) })
      }
      // Compare the fourth page byte for byte with the independent CPU
      // sweeps, including rotated faces, dark blockers and a clipped edge.
      const { wall, shut, sightlines } = await import('/src/sandbox/citykit/nightfall/windows.ts')
      const near = tile(3, 0, 0)
      const place = volumes.begin(near, true)
      const sheet = new Uint8Array(4 * cells)
      const lights = Uint32Array.from({ length: 16 }, (_, i) => 0x010203 * i)
      function stamp(x, z, turned, lit) {
        const c = +!turned, s = +turned, flags = lit ? wall(0, 60) : shut
        place(x, z, 18, 12, c, s, 0, 60, flags,
          lit ? { x: 0, z: 0, u: 2/18, v: 2/12, lights } : undefined)
        for (let j = 0; j < width; j++) for (let i = 0; i < width; i++) {
          const dx = (i + .5 - width / 2) * 3 - x, dz = (j + .5 - width / 2) * 3 - z
          const a = dx*c - dz*s, b = dx*s + dz*c
          if (Math.abs(a) > 18 || Math.abs(b) > 12) continue
          const k = Math.floor(2 + a/9) + 4 * Math.floor(2 + b/6)
          const rgba = flags | (lit ? lights[k] : 0)
          sheet.set([rgba >>> 24, rgba >>> 16, rgba >>> 8, rgba], (j * width + i) * 4)
        }
      }
      stamp(0, 0, false, true)
      stamp(57, 0, true, false)
      stamp(0, 72, true, true)
      stamp(1152, 0, false, true)
      for (const _ of sightlines(sheet, width)) {}
      const offset = steps.length * 4 * cells
      for (const clear of [false, true]) {
        if (clear) volumes.begin(near)
        map.schedule(() => volumes.finish(0))
        fields.flush()
        const actual = (await read(map.texture)).subarray(offset)
        const mismatch = actual.findIndex((value,i) => value !== (clear ? 0 : sheet[i]))
        if (mismatch !== -1) throw Error('Window mismatch ' + JSON.stringify({ clear, mismatch,
          expected: sheet[mismatch], actual: actual[mismatch] }))
      }
      map.dispose()
      fields.dispose()
      return reports
    })
    t.diagnostic(JSON.stringify(out))
    for (const row of out) {
      assert.equal(row.bytes, 4 * 4 * cells)
      assert.deepEqual(row.center, [54, 169, 11, 204])
      assert(row.occupied > 10000)
      assert(row.changed <= 2, 'more than two boundary samples changed across three pages')
    }
  })
