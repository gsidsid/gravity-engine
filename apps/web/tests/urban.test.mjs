// node --test apps/web/tests/urban.test.mjs
import assert from 'node:assert/strict'
import test from 'node:test'
import { decodeSite, obstacleAt, structures, urbanClearance } from '../src/sandbox/simulation/sites.ts'
import { address, capitalBoxes, dimensions } from '../src/sandbox/urban/chart.ts'
import { cells, tile, width } from '../src/sandbox/urban/daylight/plan.ts'
import { draw, paint } from './daylight-reference.ts'
import { clearance } from '../src/sandbox/land/field.ts'
import { offSite } from '../src/sandbox/land/rubble.ts'
import { woodland } from '../src/sandbox/land/tile.ts'
import contacts from '../src/sandbox/metropolis/intercity/contact.json' with { type: 'json' }
import stands from '../src/sandbox/headhouses/urban/survey.json' with { type: 'json' }

const base = {
  version: 2,
  theme: 'alpine',
  base: 180,
  central: [],
  districts: [],
  roads: [{ a: [-7490, -7620], b: [-7400, -7620], half: 10, endHalf: 10, offset: 0, deck: [190, 190] }],
}
const siteOf = (patch) => decodeSite(JSON.stringify({ ...base, ...patch }))
const land = (site) => ({
  theme: site.theme,
  seed: 7,
  port: true,
  site,
  districts: site.districts,
  roads: site.roads,
})
const lot = [4094, -2046, 24, 10, 245, 23.4, 0.8, 0.6, 2, 0, 3, 20, 244, 0.04]
const local = (x, z) => [lot[0] + x * 0.8 + z * 0.6, lot[1] - x * 0.6 + z * 0.8]
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, a + ' vs ' + b)

test('rotated town parcels use ASL and exact local corners across index boundaries', () => {
  const site = siteOf({
    urban: [lot],
    stationBoxes: [[4094, -2046, 2, 3, 402, 9, 1, 0]],
    services: [[3000, 3000, 5, 9, 10, 3, 1, 0]],
  })
  for (const plan of [site, structuredClone(site)]) {
    close(obstacleAt(plan, ...local(23.95, 9.95)), 268.4)
    close(obstacleAt(plan, ...local(-23.95, -9.95)), 268.4)
    assert.equal(obstacleAt(plan, ...local(0, 11)), -Infinity)
    close(obstacleAt(plan, ...local(0, 0)), 411)
    close(obstacleAt(plan, 3000, 3000), 193)
    const envelope = [...structures(plan)].find((p) => p.base === 245)
    close(envelope.block[2], 25.2)
    close(envelope.block[3], 22.4)
  }
})

test('scatter and rubble respect street entrances and never share stale parcels with an earlier survey', () => {
  const empty = siteOf({})
  const data = land({ ...empty, stationLots: [lot] })
  const at = local(0, 29)
  assert.ok(clearance(land(empty), ...at) > 100)
  assert.ok(clearance(data, ...at) < 0)
  assert.equal(offSite(data)(...at, 0.2), false)
  assert.equal(woodland(data)(...at, 180, 1, 1, 0, 1), 0)
  assert.equal(offSite(data)(...local(0, -32), 0.2), true)
  // A later seed can share the same roads without inheriting the station.
  assert.ok(clearance(land(empty), ...at) > 100)
})

test('theme-specific deck corners, towers, footbridges, overlooks and turning courts follow the worker survey', () => {
  for (const theme of ['alpine', 'badlands', 'ice']) {
    const plan = siteOf({
      theme,
      landings: [[1000, 2000, 82, 0, 1, 84]],
      overlooks: [[1300, 2200, 110, 0, 1, 16, 108]],
      courts: [[1600, 2500, 0, 1, 47, 9, 0]],
    })
    const [x, z, , , , h] = stands[theme].tower
    close(obstacleAt(plan, 1000 + z, 2000 - x), 82 + h)
    close(obstacleAt(plan, 1000, 2000), 82)
    assert.equal(obstacleAt(plan, 950, 2055), -Infinity)
    close(obstacleAt(plan, 1099, 2000), 95)
    close(obstacleAt(plan, 1309, 2200), 115.5)
    close(obstacleAt(plan, 1285, 2200), 111.32)
    close(obstacleAt(plan, 1600, 2522), 49.22)
    close(obstacleAt(plan, 1600, 2478), 51.1)
    close(obstacleAt(plan, 1600, 2500), 47.22)
    assert.equal(obstacleAt(plan, 1622, 2500), -Infinity)
  }
})

test('all checked-in station and guideway contacts are represented in obstacle and scatter queries', () => {
  for (const [theme, { boxes, lots }] of Object.entries(contacts)) {
    const site = siteOf({ theme, stationBoxes: boxes, stationLots: lots })
    const distance = urbanClearance(site)
    for (const [x, z, u, v, y, h, c, s] of [...boxes, ...lots]) {
      const a = x + 0.99 * (u * c + v * s),
        b = z + 0.99 * (v * c - u * s)
      assert.ok(obstacleAt(site, a, b) >= y + h - 1e-6)
      assert.ok(distance(a, b) < 0)
    }
  }
})

test('malformed directions, missing stock, partial boxes and broken rear-street links fail decoding', () => {
  const chart = { urban: [lot, lot], terraces_out: [[1, 0]] }
  assert.deepEqual(siteOf(chart).terraces_out, [[1, 0]])
  for (const patch of [
    { urban: [lot.with(7, -0.4)] },
    { urban: [lot.with(8, 32)] },
    { stationLots: [lot.slice(0, -1)] },
    { stationBoxes: [lot.slice(0, 7)] },
    { stationBoxes: [lot.slice(0, 8).with(3, 0)] },
    { terraces_out: [[2, 0]] },
    { terraces_out: [[1, 1]] },
    { courts: [[0, 0, 1, 0, null, 0, 0]] },
  ])
    assert.throws(() => siteOf({ ...chart, ...patch }), /Unsupported settlement chart/)
})

const emptyCity = { wards: [], houses: [], quays: [], walks: [], basins: [] }
const street = [4094, -2046, 220, 176, 356, 74, 0.8, 0.6, 0, 1, 6, 10]
const packed = (f, turn, a, b) => (f << 21) | (turn << 19) | ((a + 512) << 9) | (b + 256)

test('commercial fronts, civic campuses and plants match rotated flight clearances at all four corners', () => {
  for (let f = 90; f <= 171; f++) {
    const [u, v, h] = dimensions(f, 0)
    for (let turn = 0; turn < 4; turn++) {
      const capital = { ...emptyCity, wards: [street], frontage: [packed(f, turn, -29, 14)] }
      const site = siteOf({ capital })
      assert.deepEqual(address(site.capital, 0), [-29, 14, u, v, h, f, 0, turn])
      const [w, d] = turn % 2 ? [v, u] : [u, v]
      const top = (a, b) => obstacleAt(site, ...local(a - 29, b + 14))
      close(top(0, 0), 356 + h)
      for (const i of [-1, 1]) {
        for (const j of [-1, 1]) {
          close(top(i * (w - 0.01), j * (d - 0.01)), 356 + h)
          close(top(i * (w + 0.01), j * (d - 0.01)), 356)
          close(top(i * (w - 0.01), j * (d + 0.01)), 356)
        }
      }
    }
  }
  // The new survey encodes nine short residential models after the
  // commercial catalogue. They resolve to the existing home designs.
  const variants = new Set()
  for (let id = 172; id <= 180; id++) {
    const capital = { ...emptyCity, wards: [street], frontage: [packed(id, 1, -29, 14)] }
    const site = siteOf({ capital })
    const [x,z,u,v,h,f,k,turn] = address(site.capital, 0)
    assert.deepEqual([x,z,turn], [-29,14,1])
    assert.ok(f >= 0 && f < 3 && k >= 0 && u>0 && v>0)
    variants.add(f*4+k)
    close(obstacleAt(site, ...local(x,z)),356+h)
  }
  assert.equal(variants.size, 9)
  for (const word of [packed(181, 0, 0, 0), packed(118, 0, 180, 0), -1, 1.5]) {
    assert.throws(() => siteOf({ capital: { ...emptyCity, wards: [street], frontage: [word] } }), /Unsupported settlement chart/)
  }
})

test('lift and cable transfers respect terminal, span and grade limits', () => {
  const transfer = (mode, run, rise, width = 4.55) => siteOf({
    capital: { ...emptyCity, walks: [[4000, 150, 1200, 4000 + run, 150 + rise, 1200, width, mode]] },
  })
  close(obstacleAt(transfer(3, 148, 280), 4100, 1200), 436.4)
  close(obstacleAt(transfer(3, 52, 480), 4010, 1200), 636.4)
  close(obstacleAt(transfer(3, 35, -350), 4013, 1200), 156.4)
  const sky = transfer(4, 1600, 120)
  close(obstacleAt(sky, 4000, 1200), 154.4)
  close(obstacleAt(sky, 5600, 1200), 274.4)
  assert.ok(obstacleAt(sky, 4800, 1200) > 258)
  assert.equal(obstacleAt(sky, 4800, 1204.56), -Infinity)
  for (const params of [[3, 8, 10], [3, 10, -7], [3, 149, 280], [3, 96, 281], [3, 55, 72, 5],
    [3, 52.01, 281], [3, 51, 480.01], [3, 31, -481], [3, 9.99, 350],
    [4, 195, 2], [4, 1601, 2], [4, 500, -270], [4, 1200, -281], [4, 400, 4, 7]]) {
    assert.throws(() => transfer(...params), /Unsupported settlement chart/)
  }
})

test('daylight pages preserve rotated edges, suspended undersides and the tallest overlapping roof', () => {
  const field = tile(3, 0, 0)
  const page = new Uint8Array(cells * 4)
  const read = (i, j) => {
    const k = 4 * ((width / 2 + j) * width + (width / 2 + i))
    return [page[k] * 256 + page[k + 1], page[k + 2] * 256 + page[k + 3]]
  }
  for (const [c, s] of [[0.8, 0.6], [-0.6, 0.8], [0, 1], [-1, 0]]) {
    page.fill(0)
    draw(page, field, 0, 0, 28.1, 13.8, c, s, -26.8, 15.2)
    for (let i = -12; i <= 12; i++) for (let j = -12; j <= 12; j++) {
      const x = 3 * (i + 0.5), z = 3 * (j + 0.5)
      const inside = Math.abs(x * c - z * s) < 28.1 && Math.abs(z * c + x * s) < 13.8
      assert.deepEqual(read(i, j), inside ? [5272, 4852] : [0, 0])
    }
  }
  const f = 102
  const capital = { ...emptyCity, wards: [[0, 0, ...street.slice(2, 11), 11]], frontage: [packed(f, 0, 0, 0)] }
  for (const _ of paint(capital, [], page, field)) { /* drain the incremental survey */ }
  draw(page, field, 0, 0, 4, 4, 1, 0, 0, 285)
  assert.deepEqual(read(0, 0), [(356 + dimensions(f, 0)[2] + 512) * 10, 8360])
  assert.deepEqual(read(42, 0), [8680, 8360])
  assert.deepEqual(read(157, 0), [0, 0])
})

test('the lower concourse fits both retaining walls, leaving room for overhead links', () => {
  const streetAt = (x, z, h) => [...local(x, z), 110, 82, h, 91, 0.8, 0.6, 0, 0, 6, 10]
  const streets = (a, b, h) => siteOf({ capital: {
    ...emptyCity, galleries: [[0,1]], wards: [streetAt(0,0,275), streetAt(a,b,h)],
  } })
  for (const [x, z] of [[30, 184], [-30, -184], [240, 30], [-240, -30]]) {
    const plan = streets(x, z, 295)
    const [a, b] = local(0.5 * x, 0.5 * z)
    close(obstacleAt(plan, a, b), 257)
    close(obstacleAt(plan, ...local(x * 0.25, z * 0.25)), 275)
    close(obstacleAt(plan, ...local(x * 0.75, z * 0.75)), 295)
    const floor = [...capitalBoxes(plan.capital)].find(({box}) => box[4] + box[5] === 257)?.box
    assert.ok(floor)
    close(floor[0], a)
    close(floor[1], b)
    close(floor[2], Math.abs(x) > 200 ? 65.5 : 93.5)
    close(floor[3], 10)
    close(floor[4], 184)
  }
  for (const data of [[20, 184, 245], [20, 184, 376], [188, 184, 275], [0, 250, 275]]) {
    assert.throws(() => streets(...data), /Unsupported settlement chart/)
  }
})
