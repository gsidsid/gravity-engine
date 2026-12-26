// node --test apps/web/scripts/district-checks.mjs
// The same district prototypes, placements and Babylon buffers as the visual
// client, without a browser, WebAssembly build or persisted player data.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { entrances, westBend } from '../src/sandbox/districts/entrances.ts'
import { withRoads } from './roads.mjs'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { Scene } from '@babylonjs/core/scene.js'

const hooks = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (/^\.\.?\//.test(name) && !/\.(ts|json)$/.test(name)) name += '.ts'
    }
    return next(name, context)
  },
})
const { createDistricts } = await import('../src/sandbox/districts/index.ts')
const { orders, place, occlusion, tileSize } = await import('../src/sandbox/districts/survey.ts')
const { radius, shape } = await import('../src/sandbox/districts/works.ts')
const { obstacleAt } = await import('../src/sandbox/simulation/sites.ts')
const { routes, bins } = await import('../src/sandbox/districts/routes.ts')
const { portSite, clearance } = await import('../src/sandbox/land/field.ts')
hooks.deregister()

const world = { theme: 'alpine', seed: 7, port: true }
const kinds = ['cargo', 'habitat', 'plant', 'array', 'power', 'yards']
function survey(n = 6) {
  return Array.from({ length: n }, (_, i) => {
    const x = ((i % 9) - 4) * 690,
      z = (Math.floor(i / 9) - 3) * 580
    const blocks = Array.from({ length: 20 }, (_, j) => [
      x + ((j % 5) - 2) * 115,
      z + (Math.floor(j / 5) - 1.5) * 116,
      48 - (j % 5) * 6,
      48 - (j % 3) * 3,
      i % 6 === 3 ? 28 : 25 + ((j * 157 + 17) % 204),
    ])
    return {
      x,
      z,
      kind: kinds[i % 6],
      halfX: 310,
      halfZ: 250,
      seed: i * 5727,
      base: 212 + 18 * i,
      blocks,
    }
  })
}
const plan = survey()

test('same chart replays exactly, changing a seed never relocates a block', () => {
  const before = structuredClone(plan)
  const batches = [...orders(world, plan)]
  assert.deepEqual([...orders(world, structuredClone(plan))], batches)
  const alt = [...orders({ ...world, seed: 120 }, plan)]
  const frost = [...orders({ ...world, theme: 'ice' }, plan)]
  const copper = [...orders({ ...world, theme: 'badlands' }, plan)]
  assert.notDeepEqual(frost, copper)
  assert.notDeepEqual(alt, batches)
  for (const sites of [batches, alt, frost, copper]) {
    const mass = sites.filter((b) => b.stage === 'mass' && b.family !== 'apron')
    const envelope = mass.flatMap((b) => b.lots.map((l) => l.block))
    assert.equal(envelope.length, 120)
    assert.equal(new Set(envelope).size, 120)
    for (const b of plan.flatMap((p) => p.blocks)) assert.ok(envelope.includes(b))
  }
  assert.deepEqual(before, plan)
})

test('all manufactured parts stay inside the flight prisms including a complete turn and hoist stroke', () => {
  const batches = [...orders(world, plan)]
  const reached = new Set()
  const chart = { base: 180, districts: plan, central: [] }
  const matrix = new Float32Array(16)
  for (const { family, alt, stage, lots } of batches) {
    const g = shape(family, alt, stage)
    const name = [family, alt, stage].join(' ')
    assert.ok(g.idx.length > 0 && g.idx.every((i) => i >= 0 && i < g.pos.length / 3), name)
    assert.ok(g.norm.every(Number.isFinite) && g.pos.every(Number.isFinite), name)
    const high = Math.max(...g.pos.filter((_, k) => k % 3 === 1))
    for (const lot of lots) {
      const [x, z, u, v, h] = lot.block
      const roof = lot.base + h
      if (Math.abs(high - radius) < 1e-6) reached.add(lot.block)
      if (family !== 'apron') assert.equal(obstacleAt(chart, x, z), roof)
      const n = stage === 'motion' ? 25 : 1
      for (let i = 0; i < n; i++) {
        place(matrix, 0, lot, n === 1 ? undefined : family, i * 2.91)
        if (n > 1 && (family === 'array' || family === 'power')) {
          const width = Math.hypot(matrix[0], matrix[2]),
            depth = Math.hypot(matrix[8], matrix[10])
          assert.ok(Math.abs(width - depth) < 0.00001, 'rotating dish and turbine stay rigid')
        }
        for (let k = 0; k < g.pos.length; k += 3) {
          const a = g.pos[k],
            b = g.pos[k + 1],
            c = g.pos[k + 2]
          const px = matrix[12] + matrix[0] * a + matrix[8] * c
          const py = matrix[13] + matrix[5] * b
          const pz = matrix[14] + matrix[2] * a + matrix[10] * c
          if (!(
            Math.abs(px - x) <= u + 0.001 &&
            Math.abs(pz - z) <= v + 0.001 &&
            py >= lot.base - 0.001 &&
            py <= roof + 0.001
          ))
            assert.fail(name + ' exceeds ' + [x, z, u, v, lot.base, roof] + ' at ' + [px, py, pz])
        }
      }
    }
  }
  assert.equal(
    reached.size,
    plan.length * 21,
    'each block and foundation attains its given roof height',
  )
  assert.equal(
    batches.length,
    51,
    '20 masses and fittings, six local services, four motions, one platform',
  )
})

test('projection follows the sun and never bleeds across the guard between parcels', () => {
  const parcel = { ...plan[0], x: 0, z: 0, halfX: 100, halfZ: 100, blocks: [[0, 0, 12, 22, 182]] }
  for (const sign of [-1, 1]) {
    const image = occlusion([parcel, { ...parcel, x: 250, blocks: [] }], 2, {
      x: sign,
      y: 0.3,
      z: 0,
    })
    const center = tileSize * tileSize + tileSize / 2
    assert.ok(image[center - 32 * sign] < 100)
    assert.equal(image[center + 32 * sign], 255)
    for (let i = 0; i < tileSize * 2; i++)
      for (let j = tileSize - 1; j < tileSize * 2; j++) assert.equal(image[i * tileSize * 2 + j], 255)
  }
})

function headless(run) {
  const engine = new NullEngine()
  const scene = new Scene(engine)
  scene.useRightHandedSystem = true
  try {
    run(scene)
  } finally {
    scene.dispose()
    engine.dispose()
  }
}

test('invalid survey input fails before touching the scene, empty surveys release cleanly', () =>
  headless((scene) => {
    for (const change of [
      { base: NaN },
      { kind: 'other' },
      { seed: -1 },
      { halfX: -2 },
      { blocks: Array(65).fill([0, 0, 8, 11, 13]) },
      { blocks: [[0, 0, 1, 1, 1]] },
      { blocks: [[0, 0, 10, 20, 30]] },
      { blocks: [[0, 0, 0, 0, Infinity]] },
    ]) {
      assert.throws(
        () => createDistricts(scene, world, [...plan, { ...plan[0], ...change }]),
        RangeError,
      )
    }
    assert.throws(() => createDistricts(scene, world, survey(129)), RangeError)
    const empty = createDistricts(scene, world, [])
    empty.update(0, [0, 0, 0])
    empty.dispose()
    assert.equal(
      scene.meshes.length +
        scene.textures.length +
        scene.materials.length +
        scene.transformNodes.length,
      0,
    )
  }))

test('1,300 buildings share a bounded draw list, restore absolute-time motion and release GPU resources', () =>
  headless((scene) => {
    const city = createDistricts(scene, world, survey(65))
    const meshes = city.root.getChildMeshes()
    const counts = () =>
      meshes
        .filter((m) => m.isEnabled())
        .reduce((sum, m) => sum + (m.getTotalIndices() / 3) * m.thinInstanceCount, 0)
    // Capture the data views before Babylon releases the CPU-side buffer
    // accessor as part of its first partial upload.
    const matrices = meshes.map((m) => m.getVertexBuffer('world0').getData())
    const capture = (seconds, position) => {
      city.update(seconds, position)
      return meshes.map((m, i) => matrices[i].slice(0, m.thinInstanceCount * 16))
    }
    const start = [-570, 730, 420]
    const first = capture(17, start)
    const near = counts()
    assert.ok(near < 900000)
    assert.equal(meshes.length, 51)
    assert.equal(new Set(meshes.map((m) => m.material)).size, 1)
    assert.notDeepEqual(capture(29, start), first)
    capture(79, [0, 13000, 0])
    const far = counts()
    assert.ok(far < near && far > 0 && far < 450000)
    assert.equal(meshes.filter((m) => m.isEnabled()).length, 25)
    assert.deepEqual(capture(17, start), first)
    city.dispose()
    assert.equal(
      scene.meshes.length +
        scene.textures.length +
        scene.materials.length +
        scene.transformNodes.length,
      0,
    )
  }))

test('terrain following service corridors connect each lot to a terminal, share bends and clear trees', () => {
  const axis = Float64Array.from({ length: 257 }, (_, i) => (i - 128) * 80)
  const vertices = new Float32Array(axis.length ** 2 * 4)
  for (let j = 0; j < axis.length; j++)
    for (let i = 0; i < axis.length; i++) {
      const x = axis[i],
        z = axis[j]
      const ridge = Math.exp(-(((x - 3500) / 438) ** 2 + (z / 1098) ** 4))
      vertices[4 * (j * axis.length + i)] = 180 + 1200 * ridge
    }
  const districts = plan.map((p, i) => ({ ...p, x: 5830 + i * 331, z: i * 541 - 1300, blocks: [] }))
  const land = withRoads({ ...world, axis, vertices, districts })
  const site = portSite(land.theme)
  const map = routes(land)
  assert.equal(routes(land), map)
  assert.deepEqual(withRoads(structuredClone(land)).roads, map.sections)
  const incoming = new Map(map.sections.map((s) => [s.a.join(), s]))
  const { pixels, rows } = map.packing()
  assert.ok(rows > bins && pixels.length === bins * rows * 4)
  const [cx, cz, hx, hz] = site.apron
  let foundTrunk = false,
    steep = false
  for (const d of districts) {
    let point = [d.x, d.z],
      lastOffset = -Infinity
    const visited = new Set()
    while (incoming.has(point.join())) {
      const section = incoming.get(point.join())
      assert.ok(!visited.has(section), 'directed branches are acyclic')
      visited.add(section)
      assert.ok(section.offset > lastOffset)
      lastOffset = section.offset
      if (section.half > 8.1) foundTrunk = true
      for (const q of [0, 0.25, 0.5, 0.75, 1]) {
        const [x, z] = point.map((x, i) => x + (section.b[i] - x) * q)
        if (Math.abs(x - 3500) < 132 && Math.abs(z) < 598) steep = true
        assert.ok(clearance(land, x, z) < -section.half)
        const bx = Math.floor(x / 80 + 128),
          bz = Math.floor(z / 80 + 128)
        const h = (bx + bz * bins) * 4
        const start = pixels[h],
          count = pixels[h + 1]
        let match = false
        for (let i = 0; i < count; i++) {
          const at = (start + 2 * i) * 4
          assert.ok(at + 7 < pixels.length)
          if (
            pixels[at] === Math.fround(section.a[0]) &&
            pixels[at + 1] === Math.fround(section.a[1]) &&
            pixels[at + 2] === Math.fround(section.b[0]) &&
            pixels[at + 3] === Math.fround(section.b[1])
          )
            match = true
        }
        assert.ok(match, 'no gaps between adjacent road lookups')
      }
      point = section.b
    }
    assert.ok(Math.abs(point[0] - cx) <= hx && Math.abs(point[1] - cz) <= hz)
  }
  assert.ok(foundTrunk)
  assert.equal(steep, false)
  assert.equal(map.clearance(15000, 2000), Infinity)
})

test('the same industrial roles admit at least three distinct structural profiles', () => {
  for (const kind of kinds) {
    const batches = [...orders(world, plan)].filter((b) => b.family === kind && b.stage === 'mass')
    assert.equal(batches.length, kind === 'habitat' ? 5 : 3)
    const seen = new Set()
    for (const b of batches) {
      const g = shape(kind, b.alt, 'mass')
      // A different tint alone is not an architectural variant.
      const roof = []
      for (let k = 0; k < g.pos.length; k += 3)
        if (g.pos[k + 1] > -0.6 * radius) roof.push(...g.pos.slice(k, k + 3))
      assert.ok(roof.length, kind)
      seen.add(roof.join())
    }
    assert.equal(seen.size, batches.length, kind)
  }
})

test('an inaccessible plateau can serve its own yards without climbing a cliff', () => {
  const axis = Float64Array.from({ length: 257 }, (_, i) => (i - 128) * 80)
  const vertices = new Float32Array(axis.length ** 2 * 4)
  for (let j = 0; j < axis.length; j++)
    for (let i = 0; i < axis.length; i++)
      vertices[(j * axis.length + i) * 4] = axis[i] > 3421 ? 1024 : 180
  const districts = plan.slice(0, 3).map((p, i) => ({
    ...p,
    x: [2380, 4538, 5691][i],
    z: [104, 371, 216][i],
    base: i === 0 ? 180 : 1024,
    blocks: [],
  }))
  const data = withRoads({ ...world, axis, vertices, districts })
  const map = routes(data)
  const hasStreet = (x) => map.sections.some((line) => Math.abs(line.a[0] - x) < 50)
  assert.ok(hasStreet(2380) && hasStreet(4538) && hasStreet(5691))
  for (const { a, b } of map.sections) {
    assert.equal(a[0] > 3421, b[0] > 3421)
    assert.ok(Math.abs(a[0] - 3421) > 130 || Math.abs(b[0] - 3421) > 130)
  }
  assert.equal(map.clearance(3421, 200), Infinity)
})

test('all three transfer networks terminate squarely at surveyed facilities', (ctx) => {
  const axis = Float64Array.from({ length: 257 }, (_, i) => (i - 128) * 80)
  const vertices = new Float32Array(axis.length ** 2 * 4)
  for (let i = 0; i < vertices.length; i += 4) vertices[i] = 180
  for (const [theme, file] of [
    ['ice', 'port/layout-ice'],
    ['alpine', 'port/layout'],
    ['badlands', 'copper/layout'],
  ]) {
    const surveyed = JSON.parse(
      readFileSync(new URL('../src/sandbox/' + file + '.json', import.meta.url), 'utf8'),
    )
    const gates = entrances(theme)
    for (const [x, z, n, m] of gates) {
      assert.ok(Math.abs(Math.hypot(n, m) - 1) < 0.00001)
      assert.ok(
        surveyed.some(([u, v, w, d, h]) => Math.abs(x - u) <= w && Math.abs(z - v) <= d && h > 12),
        theme + ' floating entry ' + [x, z],
      )
    }
    const districts = gates.map(([x, z, u, v], i) => ({
      ...plan[i % plan.length],
      x: x + 910 * u,
      z: z + 910 * v,
      base: 180,
      blocks: [],
    }))
    const data = withRoads({ ...world, theme, axis, vertices, districts })
    const table = routes(data)
    const onward = new Map(table.sections.map((s) => [s.a.join(), s]))
    for (const segment of table.sections) {
      const next = onward.get(segment.b.join())
      if (next) assert.equal(segment.endHalf, next.half)
      const span = Math.hypot(segment.a[0] - segment.b[0], segment.a[1] - segment.b[1])
      assert.ok(Math.abs(segment.endHalf - segment.half) * 19 <= span + 1e-5)
    }
    const arrivals = new Set()
    for (const d of districts) {
      let point = [d.x, d.z],
        last
      const seen = new Set()
      while (onward.has(point.join())) {
        last = onward.get(point.join())
        assert.ok(!seen.has(last), 'cycle in ' + theme + ' approach')
        seen.add(last)
        point = last.b
      }
      const gate = gates.find(([x, z]) => x === point[0] && z === point[1])
      assert.ok(gate, theme + ' road ends in undeveloped verge ' + point)
      const [x, z, u, v] = gate
      const du = last.a[0] - x,
        dv = last.a[1] - z
      assert.ok(Math.abs(du * v - dv * u) < 1e-5 && du * u + dv * v > 31)
      assert.ok(table.clearance(x, z) < -14)
      arrivals.add(gate)
    }
    if (theme === 'ice') assert.ok(arrivals.has(westBend))
    assert.equal(arrivals.size, gates.length)
    ctx.diagnostic(theme + ' ' + arrivals.size + ' distinct entrances')
  }
})
