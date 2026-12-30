// node apps/web/tests/streetscape.test.mjs [--gpu] [--stock]
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { gzipSync, gunzipSync } from 'node:zlib'
import { registerHooks } from 'node:module'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { Scene } from '@babylonjs/core/scene.js'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import { pack } from '../scripts/venue-buffer.mjs'

const install = () => registerHooks({
  resolve(name, ctx, next) {
    if (ctx.parentURL?.includes('/src/sandbox/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (/^\.\.?\//.test(name) && !/\.(ts|json)$/.test(name)) name += '.ts'
    }
    return next(name, ctx)
  },
})
const hooks = install()
const { seen, adopt, sharpen } = await import('../src/sandbox/view/detail.ts')
const { venues, rosterFor, mount, exhausts } = await import('../src/sandbox/streetscape/placement.ts')
const { emitters, column, obstructionLights } = await import('../src/sandbox/streetscape/emissions.ts')
const { model } = await import('../src/sandbox/streetscape/projection.ts')
const { createStreetscape } = await import('../src/sandbox/streetscape/index.ts')
const { survey, busiest, buildingClearance, local } =
  await import('../src/sandbox/streetscape/promenade/survey.ts')
const { lay } = await import('../src/sandbox/streetscape/promenade/paving.ts')
const { lightMap } = await import('../src/sandbox/streetscape/promenade/shadow.ts')
const { rooms } = await import('../src/sandbox/streetscape/promenade/rooms.ts')
const { project } = await import('../src/sandbox/streetscape/promenade/raster.ts')
const { unpack, stockKey } = await import('../src/sandbox/streetscape/promenade/stock.ts')
const { fabricate } = await import('../src/sandbox/streetscape/promenade/workshop.ts')
const { furniture, reduce, selection, tall } = await import('../src/sandbox/streetscape/promenade/forms.ts')
hooks.deregister()

const stage = (tile, x, z, turn = 0) => ({
  block: [x, z, 7.26, 4.18, 5.438],
  base: 113,
  tile,
  tint: 0.811,
  turn,
})
const district = (x = 901, z = 345) => ({
  x,
  z,
  kind: 'habitat',
  seed: 70417,
  base: 116,
  openGround: true,
  halfX: 125,
  halfZ: 158,
  hub: [x + 32, z - 29],
  stop: [x + 32, z + 27],
  pad: 32,
  core: 0,
  uses: ['habitat', 'habitat', 'habitat', 'habitat', 'yards', 'plant'],
  blocks: [
    [x, z + 82, 45, 25, 72],
    [x - 82, z + 76, 21, 25, 46],
    [x - 61, z - 41, 31, 34, 113],
    [x + 84, z - 96, 14, 21, 51],
    [x - 21, z - 123, 28, 15, 26],
    [x + 93, z + 89, 19, 46, 41],
  ],
})
const terminal = (tile) => Array.from({ length: 6 }, (_, i) => stage(tile, 869 + i * 26, 398))
const frontages = () => ({ lobby: [], platform: [], service: [] })

test('only busy interchanges host campaigns, one model serves the busiest site', () => {
  const rows = [
    district(),
    { ...district(), seed: 17 },
    { ...district(), outpost: true },
    { ...district(), pad: 16 },
    { ...district(), openGround: false },
    { ...district(), kind: 'cargo' },
  ]
  const stops = {
    platform: rows.flatMap((_, i) => terminal(i)),
    lobby: [stage(0, 998, 402)],
    service: [stage(5, 1, 2), { ...stage(5, 10, 11), parked: true }],
  }
  const old = structuredClone(stops)
  const schedule = venues(rows, stops)
  assert.deepEqual(stops, old)
  assert.equal(schedule.campaign.length, 2)
  assert.equal(schedule.centre.site, rows[1])
  assert.equal(schedule.freight.length, 1)
  assert.equal(schedule.freight[0].position[0], 10)
  assert.equal(venues([district()], frontages()).centre, undefined)
  const roster = rosterFor(schedule)
  assert.equal(roster.actors.length, roster.queue.length + roster.readers.length + roster.porter.length)
  const p = mount(stage(0, 91, 83, Math.PI / 2), 4.28, 0.171, -1.573)
  assert.deepEqual(p.position, [91 - 1.573, 113.171, 83 - 4.28])
  assert.deepEqual(rosterFor(venues(rows, stops)), roster)
  const g = model(rows[1])
  assert.ok(g.idx.length > 100)
  assert.ok(g.pos.every(Number.isFinite))
})

test('vent dispatch keeps the supplied anchor, radius, kind and replay order', () => {
  const vents = Array.from({ length: 38 }, (_, seed) => ({
    position: [46, 21, 37 + seed * 12],
    radius: seed === 7 ? 5.32 : 1.094,
    district: 1,
    seed,
    kind: seed === 7 ? 'power' : 'cooling',
  }))
  assert.deepEqual(exhausts(vents), [vents[0], vents[7], vents[19]])
  assert.equal(exhausts(vents)[0], vents[0])
  const { power, cooling } = emitters(vents)
  assert.equal(power.length, 1)
  assert.deepEqual(power[0].position, vents[7].position)
  assert.equal(power[0].radius, vents[7].radius)
  assert.ok(
    power[0].phase >= 1 && cooling.every((q) => q.phase >= 0 && q.phase < 1 && q.radius === 1.094),
  )
  assert.deepEqual(emitters(vents), { power, cooling })
  const vent = column()
  assert.equal(vent.idx.length, 36)
  const cap = obstructionLights()
  for (let j = 0; j < cap.pos.length; j += 3) {
    assert.ok(Math.abs(cap.pos[j]) > power[0].radius)
    assert.ok(cap.pos[j + 1] > -0.02 && cap.pos[j + 1] < 0.397)
  }
})

test('survey only reserves an amenity when the grade, span and street permit it', () => {
  const site = district(),
    fronts = frontages()
  fronts.lobby.push(stage(0, site.x, site.z + 57 - 4.18))
  const land = { districts: [site] }
  const grade = { height: () => 113, edge: () => 50 }
  const plan = survey(land, fronts, grade)
  assert.ok(plan.length > 0)
  const court = plan[0].features[0]
  assert.equal(court.use, 'garden')
  assert.equal(court.position[1], 113.171)
  assert.ok(buildingClearance(site, court.x, court.z) > 9)
  assert.equal(busiest(plan), undefined)
  const busy = { ...plan[0], doors: Array(8).fill(plan[0].doors[0]), trails: [{}] }
  assert.equal(busiest([busy]), court)
  const rough = survey(land, fronts, { ...grade, height: (x) => 113 + 0.1 * (x - site.x) })
  assert.deepEqual(rough[0].features, [])
  const street = survey(land, fronts, { ...grade, edge: () => 0.01 })
  assert.deepEqual(street[0].features, [])
  const above = survey(
    { districts: [{ ...site, spans: [[site.x, site.z + 38, 33, 27, 49]] }] },
    fronts,
    grade,
  )
  assert.deepEqual(above[0].features, [])
  const empty = survey({ districts: [{ ...site, outpost: true }] }, fronts, grade)
  assert.deepEqual(empty, [])
})

function pave(block, field) {
  const it = lay(block, field)
  for (;;) {
    const state = it.next()
    if (state.done) return state.value
  }
}

test('a continuous swept surface leaves the street clear and meets the tread', () => {
  const site = { ...district(0, 0), blocks: [[0, 19, 30, 18, 31]] }
  const door = { x: -14.692, z: -3.18, c: 1, s: 0, left: 7.21, right: 10.41, residential: true }
  const block = {
    site,
    tile: 0,
    doors: [door],
    trails: [],
    features: [],
    streets: [
      { a: [0, -57], b: [0, 0.98], half: 3.87 },
      { a: [0, -57], b: [55, -57], half: 3.87 },
    ],
  }
  const field = {
    edge: (x, z) =>
      Math.min(Math.hypot(x, Math.max(0, -57 - z)), Math.hypot(Math.min(x, 0), z + 57)) - 3.87,
    height: (_x, z) => 113 + 0.021 * Math.max(0, -z - 18),
  }
  const { positions: v, indices, attributes, normals } = pave(block, field)
  assert.ok(v.every(Number.isFinite))
  assert.ok(attributes.every(Number.isFinite))
  assert.ok(indices.every((i) => Number.isInteger(i) && i >= 0 && i < v.length / 3))
  let rise = 0
  for (let i = 0; i < v.length; i += 3) {
    assert.ok(field.edge(v[i], v[i + 2]) > -0.004)
    rise = Math.max(rise, v[i + 1])
  }
  assert.ok(rise > 0.934)
  function inside([x, z]) {
    for (let j = 0; j < indices.length; j += 3) {
      const a = 3 * indices[j],
        b = 3 * indices[j + 1],
        c = 3 * indices[j + 2]
      if (normals[a + 1] < 0.5) continue
      const side = (i, k) =>
        (x - v[i]) * (v[k + 2] - v[i + 2]) - (z - v[i + 2]) * (v[k] - v[i]) <= 0.000001
      if (side(a, b) && side(b, c) && side(c, a)) return true
    }
    return false
  }
  for (let r = 4.22; r < 6.24; r += 0.081) assert.ok(inside(local(door, 0, -r)))
  for (let u = 0; u < 10.52; u += 0.083) assert.ok(inside(local(door, u, -6.26)))
  assert.ok(!inside([0, -11]))
  assert.ok(!inside([-18, -33]))
})

function inspect(g) {
  assert.ok(g.pos.length > 0 && g.pos.every(Number.isFinite) && g.norm.every(Number.isFinite))
  assert.ok(
    g.color.every(Number.isFinite) && g.uv.every(Number.isFinite) && g.uv2.every(Number.isFinite),
  )
  assert.equal(g.idx.length % 3, 0)
  assert.equal(g.norm.length, g.pos.length)
  assert.equal(g.color.length, (g.pos.length * 4) / 3)
  assert.equal(g.uv2.length, (g.pos.length * 2) / 3)
  assert.ok(g.idx.every((i) => i < g.pos.length / 3))
}

test('the staffed counter, seated customer and tablet fit their measured clearances', () => {
  const bar = fabricate('bar', 'alpine')
  inspect(bar)
  let readers = 0,
    staff = 0,
    menu = 0
  for (let i = 0; i < bar.pos.length; i += 3) {
    const [x, y, z] = bar.pos.subarray(i, i + 3),
      surface = bar.uv2[(2 * i) / 3 + 1]
    if (surface === 18) menu++
    if (surface >= 30) {
      readers++
      assert.ok(y > 0.1579)
      const r = Math.hypot(x + 6.183, z - 2.208)
      assert.ok(r > 0.569 || y < 0.838 || y > 0.902, 'reader clips the tabletop')
      assert.ok(r > 0.363 || y > 0.198, 'boot clips the pedestal')
    } else if (surface >= 20) {
      staff++
      assert.ok(y > 0.1579 && x > -9.02, 'barista intersects the rail')
      assert.ok(x < -8.13 || y > 1.22, 'barista intersects the pass')
    }
  }
  assert.ok(menu === 4 && readers > 0 && staff > 0)
})

test('one venue order per visible form across sites, reversals and lens changes', () => {
  const before = globalThis.Worker, lens = seen(), jobs = []
  const engine = new NullEngine(), scene = new Scene(engine)
  const street = rooms(new TransformNode('Street', scene), 'badlands', undefined, [])
  try {
    globalThis.Worker = class {
      postMessage(job) { jobs.push([job.piece, job.weather, job.form]) }
      terminate() {}
    }
    const terrace = { position: [0,0,0], s: 0, c: 1, turn: 0, use: 'garden' }
    const far = furniture.span(2, tall.garden)[1]
    street.hit(terrace, [0,0,far * .9])
    street.hit({ ...terrace }, [0,0,far * .9])
    const visit = (distance) => street.update([0,0,distance], new Vector3(0,1,0), [0,0,0], 0)
    visit(far * .9)
    visit(far * .6)
    assert.deepEqual(jobs, [['garden', 'badlands', 2]])
    sharpen(lens.sharpness * 3)
    visit(far * .6)
    adopt(lens)
    visit(4)
    visit(far * .9)
    visit(4)
    assert.deepEqual(jobs, [2, 1, 0].map(form => ['garden', 'badlands', form]))
  } finally {
    adopt(lens)
    if (before) globalThis.Worker = before
    else delete globalThis.Worker
    street.dispose()
    scene.dispose()
    engine.dispose()
  }
})

const widths = { pos: 3, norm: 3, color: 4, uv: 2, uv2: 2 }
function sameCorners(actual, flat) {
  assert.equal(actual.venue, flat.venue)
  assert.equal(actual.idx.length, flat.idx.length)
  for (const [key, width] of Object.entries(widths)) {
    const bits = a => new Uint32Array(a.buffer, a.byteOffset, a.length)
    const src = bits(flat[key]), out = bits(actual[key])
    assert.equal(out.length, actual.pos.length / 3 * width)
    for (let i = 0; i < flat.idx.length; i++)
      for (let k = 0; k < width; k++)
        assert.equal(out[actual.idx[i] * width + k], src[flat.idx[i] * width + k], key + ' at corner ' + i)
  }
}

test('every attribute and signed zero distinguish otherwise identical venue vertices', () => {
  for (const [key, width] of Object.entries(widths)) {
    const parts = { venue: 'bar', idx: new Uint32Array([0, 1, 2, 3, 2, 1]) }
    for (const [name, size] of Object.entries(widths)) parts[name] = new Float32Array(4 * size)
    parts[key][2 * width - 1] = -0
    parts[key][3 * width - 1] = .5
    const restored = unpack(parts.venue, Uint8Array.from(pack(parts)).buffer)
    assert.deepEqual([...restored.idx], [0, 1, 2, 0, 2, 1], key)
    sameCorners(restored, parts)
  }
})

if (process.argv.includes('--stock')) {
  test('each published venue restores every indexed corner of its source bit for bit', () => {
    const stock = JSON.parse(execFileSync(process.execPath, ['scripts/venue-stock.mjs', '--release'], {
      cwd: new URL('../', import.meta.url), maxBuffer: 16 * 1024 * 1024,
    }))
    for (const weather of ['badlands', 'alpine', 'ice']) {
      for (const piece of weather === 'alpine' ? ['garden', 'porch', 'bar'] : ['garden', 'porch']) {
        const body = fabricate(piece, weather)
        for (let form = 1; form < furniture.forms.length; form++) {
          const key = stockKey(piece, weather, form)
          const data = gunzipSync(Buffer.from(stock[key], 'base64'))
          sameCorners(unpack(piece, Uint8Array.from(data).buffer, form === 1 ? body : undefined), reduce(body, form))
          delete stock[key]
        }
      }
    }
    assert.deepEqual(Object.keys(stock), [])
  })
}

test('far forms of a porch are cheap, stand in its place and keep its paint', async (t) => {
  const previous = globalThis.self
  let reply
  globalThis.self = { postMessage(message, options) { reply = structuredClone(message, options) } }
  t.after(() => {
    if (previous) globalThis.self = previous
    else delete globalThis.self
  })
  const loader = install()
  try { await import('../src/sandbox/streetscape/promenade/workshop.worker.ts') }
  finally { loader.deregister() }
  assert.equal(stockKey('bar', 'ice', 1), stockKey('bar', 'alpine', 1))
  assert.notEqual(stockKey('porch', 'ice', 1), stockKey('porch', 'alpine', 1))
  assert.throws(() => unpack('bar', new ArrayBuffer(12)))
  assert.throws(() => unpack('porch', new ArrayBuffer(180)))
  const porch = fabricate('porch', 'alpine')
  const box = ({ pos }) =>
    [0, 1, 2].flatMap((k) => {
      let [low, high] = [Infinity, -Infinity]
      for (let i = k; i < pos.length; i += 3) [low, high] = [Math.min(low, pos[i]), Math.max(high, pos[i])]
      return [low, high]
    })
  const paints = new Set()
  for (let v = 0; v < porch.uv2.length / 2; v++)
    paints.add([porch.uv2[v * 2 + 1], ...porch.color.slice(v * 4, v * 4 + 3)].join())
  let before = porch.idx.length / 3
  assert.ok(Math.abs(box(porch)[3] - tall.porch) < 0.1, 'the chain knows its height')
  for (const [form, share] of [
    [1, 5],
    [2, 8],
  ]) {
    const far = reduce(porch, form),
      count = far.idx.length / 3
    assert.ok(count > 100 && count < before / share, `${count} triangles after ${before}`)
    before = count
    const streams = [...Object.keys(widths), 'idx']
    const raw = pack(far, form === 1 ? selection(porch, form) : undefined)
    const url = 'data:application/octet-stream;base64,' + gzipSync(raw).toString('base64')
    await self.onmessage({ data: { piece: 'porch', weather: 'alpine', form, url } })
    assert.equal(reply.form, form)
    sameCorners(reply.parts, far)
    assert.ok(reply.parts.pos.length < far.pos.length)
    const broken = Uint8Array.from(raw)
    broken.fill(255, broken.length - 5)
    assert.throws(() => unpack("porch", broken.buffer, form === 1 ? porch : undefined), /Invalid venue index/)
    assert.throws(() => unpack("porch", raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length - 4), form === 1 ? porch : undefined), /Incomplete venue/)
    assert.equal(new Set(streams.map(k => reply.parts[k].buffer)).size, 1, 'release decoded by worker')
    if (form === 2) {
      // Even the failure path must return the requested representation.
      await self.onmessage({ data: { piece: 'porch', weather: 'alpine', form, url: 'data:,broken' } })
      assert.deepEqual(reply.parts, far)
      await self.onmessage({ data: { piece: 'porch', weather: 'alpine', form: 0 } })
      assert.deepEqual(reply.parts, porch)
      await self.onmessage({ data: { venue: 'porch', dx: .4, dz: .1, staffed: false } })
      assert.deepEqual(reply.pixels, project([porch], .4, .1, true))
    }
    const cell = (2 * tall.porch) / (3 * furniture.forms[form - 1].until)
    box(far).forEach((edge, i) => assert.ok(Math.abs(edge - box(porch)[i]) < cell))
    for (let v = 0; v < far.uv2.length / 2; v++)
      assert.ok(paints.has([far.uv2[v * 2 + 1], ...far.color.slice(v * 4, v * 4 + 3)].join()))
  }
})

test('the crown, shade and basin respect the plot and climate', () => {
  for (const weather of ['alpine', 'ice', 'badlands']) {
    const g = fabricate('garden', weather)
    inspect(g)
    const kinds = new Set()
    let high = -1
    for (let i = 0; i < g.pos.length; i += 3) {
      const x = g.pos[i],
        y = g.pos[i + 1],
        z = g.pos[i + 2]
      kinds.add(g.uv2[(2 * i) / 3 + 1])
      high = Math.max(high, y)
      if (y < 0.171) {
        assert.ok(11.43 - Math.abs(x) > 0 && 7.17 - Math.abs(z) > 0)
        assert.ok(18.6 - Math.abs(x) - Math.abs(z) > (z > 0 ? 1.963 : 3.384))
      }
    }
    assert.ok(g.idx.length / 3 < 192000)
    assert.equal(kinds.has(8), weather === 'alpine')
    assert.equal(kinds.has(9), weather === 'alpine')
    assert.equal(kinds.has(12), weather === 'ice')
    if (weather === 'alpine') assert.ok(high > 6 && kinds.has(5) && kinds.has(10))
    if (weather === 'badlands') assert.ok(high > 4 && kinds.has(15) && kinds.has(10))
    if (weather === 'ice') assert.ok(kinds.has(14) && !kinds.has(5) && !kinds.has(19))
  }
})

test('the camera owns visibility and resources return to the scene on teardown', () => {
  const engine = new NullEngine(),
    scene = new Scene(engine),
    parent = new TransformNode('Land', scene)
  const fronts = frontages()
  fronts.platform.push(stage(0, 910, 430))
  const live = createStreetscape(
    scene,
    parent,
    { theme: 'alpine', port: true, seed: 7 },
    [district()],
    { fronts, outlets: [] },
  )
  const old = scene.meshes.length
  const sun = new Vector3(0, 1, 0)
  try {
    live.update(0, [0, 80, 0], sun, [0, 0, 0])
    assert.equal(scene.meshes.length, old)
    live.update(7, [910, 115, 429], sun, [3, 0, 7])
    const traveller = scene.meshes.find((m) => m.name.includes('Waiting traveller') && m.isEnabled())
    assert.ok(traveller)
    // Shader-applied seat offsets must stay in the culling volume.
    const box = traveller.getBoundingInfo().boundingBox
    assert.equal(traveller.alwaysSelectAsActiveMesh, false)
    assert.ok(box.minimum.x < 906 && box.maximum.x > 906)
    assert.ok(box.minimum.y < 113.171 && box.maximum.y > 114.6)
    assert.ok(box.minimum.z < 430.94 && box.maximum.z > 430.94)
    parent.position.copyFromFloats(1800, -777.9, -160)
    traveller.computeWorldMatrix(true)
    assert.ok(box.minimumWorld.x < 2706 && box.maximumWorld.x > 2706)
    assert.ok(box.minimumWorld.z < 270.94 && box.maximumWorld.z > 270.94)
    live.update(8, [0, 80, 0], sun, [0, 0, 0])
    assert.ok(scene.meshes.every((m) => !m.name.startsWith('Street') || !m.isEnabled()))
    live.dispose()
    assert.equal(scene.meshes.length, old)
  } finally {
    scene.dispose()
    engine.dispose()
  }
})

test('the steam proxy survives wind displacement, movement and teardown', () => {
  const engine = new NullEngine(),
    scene = new Scene(engine),
    parent = new TransformNode('Land', scene)
  const vents = [{ position: [5421, 821, 3901], radius: 5.32, kind: 'power', district: 1, seed: 41709 }]
  const live = createStreetscape(scene, parent, { theme: 'ice', port: true, seed: 7 }, [], {
    fronts: frontages(),
    outlets: vents,
  })
  const before = scene.meshes.length,
    textures = scene.textures.length
  const sun = new Vector3(0.279, 0.951, 0.12)
  try {
    live.update(1, [0, 1300, 0], sun, [0, 0, 0])
    assert.equal(scene.meshes.length, before)
    live.update(2, [5439, 834, 3901], sun, [32, 0, -13])
    const volume = scene.meshes.find((m) => m.name.includes('Forced draught'))
    assert.equal(volume.thinInstanceCount, 1)
    assert.equal(volume.alwaysSelectAsActiveMesh, false)
    assert.equal(scene.textures.length, textures + 1)
    const box = volume.getBoundingInfo().boundingBox
    assert.ok(box.minimum.x < 5320 && box.maximum.x > 5522)
    assert.ok(box.minimum.y < 821 && box.maximum.y >= 866)
    live.update(8, [0, 1300, 0], sun, [-11, 0, 22])
    assert.equal(volume.isEnabled(), false)
    live.update(2, [5439, 834, 3901], sun, [32, 0, -13])
    assert.equal(volume.isEnabled(), true)
    assert.equal(scene.textures.length, textures + 1)
    live.dispose()
    assert.equal(scene.meshes.length, before)
    assert.equal(scene.textures.length, textures)
  } finally {
    scene.dispose()
    engine.dispose()
  }
})

test('a late worker page cannot stamp the wrong lights on the next courtyard', () => {
  const engine = new NullEngine(),
    scene = new Scene(engine)
  const cast = lightMap(scene)
  const jobs = []
  const worker = { postMessage: (m) => jobs.push(m) }
  const sun = new Vector3(0.51, 0.819, 0.261)
  const garden = { position: [300, 113, 700], s: 0, c: 1, use: 'garden' }
  const porch = { position: [405, 104, 803], s: 1, c: 0, use: 'porch' }
  const layer = { pos: new Float32Array([0, 1, 0, 1, 1, 0, 0, 1, 1]), idx: new Uint32Array([0, 1, 2]) }
  const pixels = project([layer], 0, 0, false)
  const before = scene.textures.length
  assert.ok(pixels.some((v, i) => v !== 0 && i % 4 === 0))
  const values = {}
  const material = {
    setInternalTexture(name, texture) { values[name] = texture },
    setVector3(k, v) {
      values[k] = v.asArray()
      return this
    },
  }
  try {
    const street = rooms(new TransformNode('Street', scene), 'alpine', undefined, [])
    street.update([0, 0, 0], sun, [], 0, material)
    assert.equal(values.castPage, engine.emptyTexture, 'footways with no seating still have a complete material')
    assert.deepEqual(values.axes, [0, 0, 0])
    street.dispose()
    cast.set(garden, [layer, layer], sun, worker)
    cast.tune(material)
    assert.equal(values.castPage, engine.emptyTexture, 'the worker has no page yet')
    cast.set(porch, [layer], sun, worker)
    assert.equal(jobs.length, 1)
    assert.ok(jobs[0].staffed)
    cast.receive({ request: jobs[0], pixels })
    cast.set(porch, [layer], sun, worker)
    assert.equal(scene.textures.length, before)
    assert.equal(jobs[1].venue, 'porch')
    cast.receive({ request: jobs[1], pixels })
    cast.set(porch, [layer], sun, worker)
    cast.tune(material)
    assert.equal(scene.textures.length, before + 1)
    assert.equal(values.castPage, scene.textures.at(-1).getInternalTexture())
    assert.deepEqual(values.centre, porch.position)
    assert.deepEqual(values.axes, [0, 1, 1])
    cast.set({ ...porch, position: [-3, 171, 866] }, [layer], sun, worker)
    cast.tune(material)
    assert.deepEqual(values.centre, [-3, 171, 866])
    assert.equal(jobs.length, 2, 'identically oriented shelters share the projection')
    cast.set(garden, [layer], sun, worker)
    cast.tune(material)
    assert.deepEqual(values.axes, [0, 0, 0])
    assert.equal(jobs.length, 3)
    cast.dispose()
    assert.equal(scene.textures.length, before)
  } finally {
    scene.dispose()
    engine.dispose()
  }
})

if (process.argv.includes('--gpu')) {
  test('summit pavement and pavilion draw before and after the cast page arrives', async t => {
    const { withGPU } = await import('./gpu-fixture.mjs')
    const report = await withGPU(async () => {
      const { exercise } = await import('/tests/gpu-streets-browser.mjs')
      return exercise(window.fixture)
    }, undefined, { width: 32, height: 32 })
    t.diagnostic(JSON.stringify(report))
    const { before, pending, shaded, bindings } = report
    for (const name of ['guideways', 'castPage', 'timber', 'mineral', 'board', 'probe', 'instruments'])
      assert.ok(bindings.includes(name), 'Expected pavilion sampler ' + name)
    assert.deepEqual(before, pending[0], 'an empty venue has no shadow on the pavement')
    for (let i = 0; i < 2; i++) {
      assert.ok(shaded[i].every(v => v > 0), 'a shaded receiver remains visible')
      assert.ok(pending[i].every((v, k) => v > shaded[i][k] + 5), 'both receivers must sample the worker page')
    }
  })
}
