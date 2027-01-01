// node --test apps/web/tests/port-architecture.test.mjs
// Uses the live district compiler and Babylon asset buffers. No generated
// WebAssembly or user data is required for this chart.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { Scene } from '@babylonjs/core/scene.js'
import { instanceUploads } from './instance-uploads.mjs'

const hooks = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (/^\.\.?\//.test(name) && !/\.(ts|json)$/.test(name)) name += '.ts'
    }
    return next(name, context)
  },
})
const { orders, place } = await import('../src/sandbox/districts/survey.ts')
const { shape, radius, catalog } = await import('../src/sandbox/districts/works.ts')
const { createDistricts } = await import('../src/sandbox/districts/index.ts')
const { mechanical } = await import('../src/sandbox/districts/mechanical.ts')
const { adopt, covers, look, reach, seen } = await import('../src/sandbox/view/detail.ts')
const { parts, fittings } = await import('../src/sandbox/districts/hardware.ts')
const { thermalRun, step } = await import('../src/sandbox/districts/rooftops.ts')
const { routes } = await import('../src/sandbox/districts/routes.ts')
const { courtyard, receiving } = await import('../src/sandbox/districts/courtyard.ts')
const { portSite } = await import('../src/sandbox/land/field.ts')
const { reserve } = await import('../src/sandbox/berths/reserve.ts')
const { worldFor } = await import('../src/sandbox/simulation/worlds.ts')
hooks.deregister()

const worlds = ['spaceport', 'snowport', 'dustport'].map((mission) => worldFor({ mission }))
const eps = 1e-5
function check(g, id) {
  assert.ok(g.idx.length > 0 && g.idx.length % 3 === 0, id)
  assert.ok(
    g.idx.every((i) => Number.isInteger(i) && i >= 0 && i * 3 < g.pos.length),
    id,
  )
  assert.ok(g.norm.every(Number.isFinite), id)
  assert.equal(g.norm.length, g.pos.length, id)
  for (const value of g.pos)
    if (!(Math.abs(value) < radius + eps)) assert.fail(id + ' outside the survey ' + value)
}
test('regional drawings have distinct structural sections and stay inside the surveyed roof at every detail level', () => {
  const seen = new Set()
  for (const world of worlds) {
    const profile = []
    for (const [family, recipes] of Object.entries(catalog(world))) {
      assert.ok(recipes.length >= (family === 'habitat' ? 7 : 3))
      for (const [alt, recipe] of recipes.entries()) {
        const key = [world.theme, family, recipe.name].join('/')
        const main = shape(family, alt, 'mass', world)
        const roof = []
        for (let k = 0; k < main.pos.length; k += 3)
          if (main.pos[k + 1] > -radius * 0.6) roof.push(...main.pos.slice(k, k + 3))
        assert.ok(roof.length > 0 && !seen.has(roof.join()), key)
        seen.add(roof.join())
        profile.push(main.pos.join())
        assert.deepEqual(shape(family, alt, 'mass', { ...world }).pos, main.pos, key)
        for (const seed of [world.seed, 0, 0xffffffff, 20261225, 38503]) {
          let top = -Infinity
          for (const stage of ['mass', 'fittings', 'services', ...(recipe.motion ? ['motion'] : [])]) {
            const g = shape(family, stage === 'mass' || stage === 'fittings' ? alt : 0, stage, {
              ...world,
              seed,
            })
            check(g, [key, stage, seed].join('/'))
            for (let i = 0; i < g.pos.length; i += 3) {
              top = Math.max(top, g.pos[i + 1])
              if (stage !== 'motion') continue
              const x = Math.abs(g.pos[i]),
                z = Math.abs(g.pos[i + 2])
              const radial = family === 'array' || family === 'power'
              const reach = radial ? Math.hypot(x, z) : x + radius * (family === 'yards' ? 0.6 : 0.72)
              if (reach > radius + eps) assert.fail(key + ' motion exceeds its envelope')
            }
          }
          assert.ok(Math.abs(top - radius) < eps, key + ' missing surveyed roof')
        }
      }
    }
    const changed = Object.entries(catalog(world)).flatMap(([role, list]) =>
      list.map((_, i) => shape(role, i, 'mass', { ...world, seed: 1846109 }).pos.join()),
    )
    assert.ok(changed.filter((s, i) => s !== profile[i]).length >= 4, 'seed changes geometry')
    check(shape('apron', 1, 'mass', world), world.theme + ' viaduct')
    for (const [i, recipe] of parts.entries())
      check(shape('equipment', i, 'mass', world), world.theme + ' ' + recipe.name)
  }
})

function district(x = 4200, z = 640) {
  return {
    kind: 'habitat',
    seed: 5141102,
    x,
    z,
    halfX: 297,
    halfZ: 263,
    base: 183,
    core: 0,
    openGround: true,
    hub: [x, z],
    pad: 32,
    stop: [x, z - 52],
    blocks: [
      [x - 111, z + 124, 68, 49, 173],
      [x + 73, z + 124, 74, 47, 82],
      [x - 144, z - 119, 82, 77, 32],
      [x + 121, z - 133, 61, 44, 49],
      [x + 217, z + 93, 42, 53, 56],
    ],
    uses: ['habitat', 'habitat', 'array', 'plant', 'cargo'],
    bridge: [[0, 1, 37, 9]],
    spans: [[x - 22, z + 124, 21, 9, 37]],
  }
}
const remote = {
  ...district(17500, 540),
  outpost: true,
  kind: 'array',
  hub: [17500, 540],
  pad: undefined,
  stop: undefined,
  blocks: [[17500, 680, 52, 29, 27]],
  uses: ['array'],
  bridge: [],
  spans: [],
}

test('the court is not a slab, bridge meets both halls, standardized equipment keeps its dimensions', () => {
  const plan = [district(), remote],
    original = structuredClone(plan)
  const [d] = plan
  for (const world of worlds) {
    const batches = [...orders(world, plan)]
    assert.deepEqual([...orders(world, structuredClone(plan))], batches)
    assert.equal(batches.filter((b) => b.family === 'apron' && !b.alt).length, 0)
    const spans = batches.find((b) => b.family === 'apron' && b.alt === 1)
    assert.equal(spans.lots.length, 1)
    const [x, z, u, v, h] = spans.lots[0].block
    const [left, right] = d.blocks
    // Bearing ends engage the actual wall but stop inside the hall.
    // A fixed continuation to both centres breaks through side windows.
    assert.ok(x - u >= left[0] - eps && x - u < left[0] + left[2] - 1)
    assert.ok(x + u <= right[0] + eps && x + u > right[0] - right[2] + 1)
    assert.deepEqual([z, v, h], [d.spans[0][1], 9, 37])
    assert.ok(x - u < d.spans[0][0] - d.spans[0][2] && x + u > d.spans[0][0] + d.spans[0][2])
    const equipment = batches.filter((b) => b.family === 'equipment')
    const rack = equipment.find((b) => parts[b.alt] === fittings.rack)
    assert.ok(rack.lots.length > 10)
    const matrix = new Float32Array(16)
    for (const { lots, alt } of equipment) {
      const part = parts[alt]
      for (const lot of lots) {
        const [x, z, u, v, h] = lot.block
        const source = plan[lot.tile]
        if (part === fittings.pad) {
          assert.deepEqual([x, z, u, v], [...d.hub, d.pad, d.pad])
          assert.equal(lot.base, source.base - 3)
          continue
        }
        // Ground service fixtures are fitted to the physical stand,
        // independently of the rooftop and interior workshop envelopes.
        const guide = part === fittings.guideLight || part === fittings.guideDetail
        const cart = part === fittings.powerCart || part === fittings.powerDetail
        if (guide || cart) {
          const [cx, cz] = source.hub
          const angle = Math.atan2(source.stop[0] - cx, source.stop[1] - cz)
          const along = (x - cx) * Math.sin(angle) + (z - cz) * Math.cos(angle)
          const across = (x - cx) * Math.cos(angle) - (z - cz) * Math.sin(angle)
          assert.equal(lot.base, source.base - 3)
          if (guide) {
            assert.ok(Math.abs(Math.max(Math.abs(along), Math.abs(across)) - (source.pad - 1.617)) < eps)
            assert.ok(Math.abs(Math.min(Math.abs(along), Math.abs(across)) - source.pad * .231) < eps)
          } else {
            assert.ok(Math.abs(along - source.pad - 1.648) < eps)
            assert.ok(Math.abs(across - 5.71) < eps)
            assert.ok(along - part.size[2]/2 > source.pad, part.name)
          }
        } else assert.ok(
          source.blocks.some(
            ([a, b, w, r, roof]) =>
              Math.abs(x - a) + u <= w + eps &&
              Math.abs(z - b) + v <= r + eps &&
              lot.base + h <= source.base + roof + eps,
          ),
          part.name,
        )
        place(matrix, 0, lot, undefined, 0)
        const size = [Math.hypot(matrix[0], matrix[2]), matrix[5], Math.hypot(matrix[8], matrix[10])]
        for (const [i, value] of size.entries())
          if (i !== 1 || part !== fittings.mast)
            assert.ok(Math.abs(2 * radius * value - part.size[i]) < eps, part.name + ' resized')
      }
    }
    const hatches = equipment.find((b) => parts[b.alt] === fittings.service)
    for (const [block, turn] of courtyard(d).door) {
      const i = d.blocks.indexOf(block)
      if (d.uses[i] === 'array') continue
      const [x, z, u, v] = block,
        s = Math.sin(turn),
        c = Math.cos(turn)
      const offset = (Math.abs(s) > 0.5 ? u : v) - 6.98
      assert.ok(
        hatches.lots.some(
          (l) => Math.hypot(l.block[0] - x + s * offset, l.block[1] - z + c * offset) < eps,
        ),
      )
    }
  }
  assert.deepEqual(plan, original)
  for (const bad of [
    { uses: ['habitat'] },
    { outpost: false },
    { hub: [1, 2] },
    { core: 90 },
    { openGround: 0 },
    { pad: NaN },
    { pad: 0 },
    { pad: 700 },
    { stop: [1, 2] },
    { stop: d.hub },
    { bridge: [[0, 9, 37, 9]] },
    { bridge: [[0, 1, 39, 9]] },
    { bridge: [] },
    { bridge: [[0, 1, 37, NaN]] },
  ])
    assert.throws(() => [...orders(worlds[0], [{ ...d, ...bad }])], RangeError)
})

test('loading branches clear structures and landing circles, beyond-survey installations get no extrapolated roads', () => {
  const axis = Float64Array.from({ length: 257 }, (_, i) => (i - 128) * 80)
  const vertices = new Float32Array(axis.length ** 2 * 4)
  for (let i = 0; i < vertices.length; i += 4) vertices[i] = 180
  const d = district()
  const a = receiving(d)
  assert.deepEqual(a, d.stop)
  // The survey plans the network. One road here leaves the receiving court.
  const roads = [{ a, b: [a[0] + 300, a[1]], half: 7, endHalf: 7, offset: 0, deck: [180, 180] }]
  const land = { ...worlds[0], axis, vertices, districts: [d, remote], roads }
  const map = routes(land)
  assert.ok(map.sections.some((s) => s.a[0] === a[0] && s.a[1] === a[1]))
  assert.equal(courtyard(remote).paths.length, 0)
  assert.ok(map.courts.length >= 3)
  for (const section of [...map.sections, ...map.courts]) {
    for (let step = 0; step <= 20; step++) {
      const [x, z] = section.a.map((p, i) => p + ((section.b[i] - p) * step) / 20)
      assert.ok(Math.hypot(x - d.x, z - d.z) > d.pad + section.half)
      assert.ok(Math.abs(x) < 10000 && Math.abs(z) < 10000)
    }
  }
  // Pads are rendered by the land shader over the true flight grade.
  // The circular record is independent of the drivable network.
  const { pixels } = map.packing()
  const cell = 4 * (Math.floor(128 + d.hub[0] / 80) + 256 * Math.floor(128 + d.hub[1] / 80))
  const head = pixels[cell],
    count = pixels[cell + 1]
  const pad = Array.from({ length: count }, (_, i) =>
    pixels.slice((head + 2 * i) * 4, (head + 2 * i + 2) * 4),
  ).find((record) => record[6] < 0)
  assert.deepEqual([...pad], [...d.hub, ...d.stop, d.pad, 0, -d.pad, 0])
  assert.ok(map.clearance(...d.hub) < -d.pad)
  const buffer = reserve(land.theme, land.districts, true)
  for (const { a, b } of map.sections)
    for (let t = 0; t <= 1; t += 0.125) {
      assert.ok(buffer(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t) >= 0)
    }
})

test('near construction follows actual walls and releases its shared meshes after the pass', () => {
  const engine = new NullEngine()
  const sent = new WeakMap()
  const live = instanceUploads(engine, (buffer, _start, bytes) => sent.set(buffer, bytes))
  const scene = new Scene(engine)
  try {
    for (const world of worlds) {
      const d = district(0, 0),
        city = createDistricts(scene, world, [d])
      const meshes = city.root.getChildMeshes()
      const find = (name) => meshes.find((m) => m.name.endsWith(name))
      const glass = find('Pressure glazing'),
        panels = find('Rain screen')
      const near = [d.blocks[0][0], d.base + 76, d.blocks[0][1] - 62]
      city.update(0, near)
      const count = glass.thinInstanceCount + panels.thinInstanceCount
      assert.ok(count > 0 && count <= 2170)
      assert.ok(meshes.length <= 64)
      assert.equal(new Set(meshes.map((m) => m.material)).size, 1)
      city.root.position.set(-1024, 144, 783)
      city.root.rotation.y = .47
      city.root.computeWorldMatrix(true)
      for (const mesh of [glass, panels]) {
        if (!mesh.thinInstanceCount) continue
        for (const name of ['world0', 'stamp']) {
          const stream = mesh.getVertexBuffer(name)
          const data = stream.getData(), bytes = mesh.thinInstanceCount * stream.byteStride
          assert.equal(sent.get(stream.getBuffer()), bytes)
          assert.deepEqual(live.get(stream.getBuffer()).subarray(0, bytes), new Uint8Array(data.buffer, data.byteOffset, bytes))
        }
        // Compare the transformed local box with Babylon's full walk.
        mesh.computeWorldMatrix(true)
        assert.ok(mesh.doNotSyncBoundingInfo)
        const read = () => {
          const { boundingBox: b, boundingSphere: s } = mesh.getBoundingInfo()
          return [b.minimumWorld.asArray(), b.maximumWorld.asArray(), s.centerWorld.asArray(), s.radiusWorld]
        }
        const bounds = read()
        mesh.thinInstanceRefreshBoundingInfo(false)
        assert.deepEqual(read(), bounds)
      }
      city.update(1, [0, 13000, 0])
      assert.ok(!glass.isEnabled() && !panels.isEnabled())
      city.update(30, near)
      assert.equal(glass.thinInstanceCount + panels.thinInstanceCount, count)
      city.dispose()
      assert.equal(scene.meshes.length + scene.materials.length + scene.textures.length, 0)
    }
  } finally {
    scene.dispose()
    engine.dispose()
  }
})

test('glazing and fasteners match the full pane survey through saturation, turns and re-entry', t => {
  const engine = new NullEngine(), scene = new Scene(engine), prior = seen()
  const root = new TransformNode('walls', scene), fittings = mechanical(root, null, 'alpine')
  t.after(() => { adopt(prior); scene.dispose(); engine.dispose() })
  // Four walls each have 50 bays and 39 complete storeys. Enumerate them
  // all, including later candidates that displace an earlier equal-ring tie.
  const attributes = {
    position: [-80, 0, 0, 80, 0, 0, 80, 144, 0, -80, 144, 0],
    normal: [0, 0, -1],
    uv2: [0, 1],
  }
  const face = { getVerticesData: k => attributes[k], getIndices: () => [0, 1, 2, 0, 2, 3] }
  const panes = []
  for (const [x, z] of [[35, 36], [-48, 20], [90, 0], [0, -10]]) {
    const lot = { embedded: true, base: 0, block: [x, z + 3, 88, 9, 144], tint: .43 }
    const matrix = Float32Array.of(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, 0, z, 1)
    fittings.collect({ stage: 'mass', family: 'habitat', lots: [lot] }, face, matrix)
    for (let j = 1; j < 40; j++)
      for (let i = -25; i < 25; i++) panes.push([x + (i + .5) * 3.2, (j + .5) * 3.6 - 3, z])
  }
  const find = name => root.getChildMeshes().find(m => m.name.endsWith(name))
  const glass = find('Pressure glazing'), clips = find('Glazing fasteners')
  for (const [x, z, fov] of [[0, -52, .73], [108, -30, .73], [0, 5000, .73], [108, -30, .15], [0, -52, .73]]) {
    look(fov, 1440)
    const eye = [x, 68, z]
    fittings.update(eye)
    if (z === 5000) {
      assert.equal(glass.thinInstanceCount + clips.thinInstanceCount, 0)
      continue
    }
    const sorted = panes.map(([a, b, c], i) => ({
      i, ring: Math.floor(130 * Math.hypot(x - a, 68 - b, z - c) / reach(.76)),
    })).sort((a, b) => a.ring - b.ring || b.i - a.i)
    for (const [mesh, expected] of [[glass, 1480], [clips, 180]]) {
      const matrices = mesh.getVertexBuffer('world0').getData()
      assert.equal(mesh.thinInstanceCount, expected)
      const actual = Array.from({ length: expected }, (_, i) => matrices.slice(16 * i + 12, 16 * i + 15))
      assert.deepEqual(actual, sorted.slice(0, expected).map(({ i }) => Float32Array.from(panes[i])))
    }
  }
})

test('all equipment faces have a physical area, finite normals and a consistent front', () => {
  for (const [i, { name }] of parts.entries()) {
    const { idx, pos, norm } = shape('equipment', i, 'mass', worlds[2])
    for (let j = 0; j < idx.length; j += 3) {
      const a = idx[j] * 3,
        b = idx[j + 1] * 3,
        c = idx[j + 2] * 3
      const x = pos[b] - pos[a],
        y = pos[b + 1] - pos[a + 1],
        z = pos[b + 2] - pos[a + 2]
      const u = pos[c] - pos[a],
        v = pos[c + 1] - pos[a + 1],
        w = pos[c + 2] - pos[a + 2]
      const nx = y * w - z * v,
        ny = z * u - x * w,
        nz = x * v - y * u
      assert.ok(Math.hypot(nx, ny, nz) > 1e-12, name)
      assert.ok(nx * norm[a] + ny * norm[a + 1] + nz * norm[a + 2] < 1e-10, name)
    }
  }
})

test('courtyard branches can wrap a corner without crossing the landing area', () => {
  // Survey with an offset pickup stop. The north spur was unreachable
  // from the stop using a single right angle.
  const d = {
    x: 0,
    z: 0,
    base: 153,
    halfX: 136,
    halfZ: 349,
    hub: [32, -29],
    stop: [76, -29],
    pad: 24,
    openGround: true,
    kind: 'yards',
    seed: 32,
    blocks: [
      [-51, -68, 52, 122, 52],
      [-55, -264, 31, 47, 33],
      [-38, 127, 56, 55, 32],
      [-42, 254, 50, 44, 22],
      [70, -281, 34, 34, 18],
      [70, -163, 35, 43, 30],
      [70, 145, 30, 69, 35],
    ],
  }
  const { door, paths } = courtyard(d)
  assert.equal(door.size, d.blocks.length)
  for (const { a, b, half } of paths) {
    for (let k = 0; k <= 80; k++) {
      const x = a[0] + (k * (b[0] - a[0])) / 80,
        z = a[1] + (k * (b[1] - a[1])) / 80
      assert.ok(Math.hypot(x - d.hub[0], z - d.hub[1]) > d.pad + half)
      for (const [cx, cz, hx, hz] of d.blocks)
        assert.ok(Math.abs(x - cx) > hx - 0.25 || Math.abs(z - cz) > hz - 0.25)
    }
  }
})

test('cooling runs occupy an exposed strip only once, even on two coincident roof faces', () => {
  const plane = {
    x: 0,
    z: 0,
    top: 0.79,
    hx: 1,
    hz: 1,
    above: [],
    edges: [
      [1, 0, -1],
      [-1, 0, -1],
      [0, 1, -1],
      [0, -1, -1],
    ],
  }
  const run = thermalRun(plane, 32, 5, 6)
  assert.equal(run.length, 6)
  for (let i = 1; i < run.length; i++) assert.ok(Math.abs(run[i][0] - run[i - 1][0] - step) < eps)
  const taken = run.map(([x, z]) => [x, 31.5, z])
  assert.deepEqual(thermalRun(plane, 32, 5, 6, taken, 31.5), [])
  const divided = { ...plane, above: [{ ...plane, hx: 0.071 }] }
  const clear = thermalRun(divided, 32, 5, 6)
  assert.ok(clear.length > 0 && clear.length < run.length)
  assert.ok(clear.every(([x]) => Math.abs(x) > 32 * 0.071 + step * 0.5))
})

test('equipment LOD swaps exactly once, fan outlets remain attached in chart coordinates', () => {
  const engine = new NullEngine(),
    scene = new Scene(engine)
  const writes = new Set()
  const live = instanceUploads(engine, buffer => writes.add(buffer))
  const hall = {
    kind: 'habitat',
    seed: 19,
    x: 0,
    z: 0,
    base: 172,
    halfX: 240,
    halfZ: 191,
    openGround: true,
    core: 0,
    uses: ['habitat', 'power'],
    blocks: [
      [0, 0, 62, 91, 142],
      [157, 0, 61, 48, 87],
    ],
  }
  try {
    const world = worlds[0]
    let list, tender
    for (; hall.seed < 70; hall.seed++) {
      list = [...orders(world, [hall])].filter((b) => b.family === 'equipment')
      const at = (part) => list.find((b) => parts[b.alt] === part)?.lots ?? []
      if (at(fittings.roof).length && at(fittings.fan).length && at(fittings.van).length === 1) {
        tender = at(fittings.van)[0]
        break
      }
    }
    assert.ok(tender)
    const at = (part) => list.find((b) => parts[b.alt] === part)?.lots ?? []
    assert.ok(at(fittings.lobby).length && at(fittings.platform).length)
    const city = createDistricts(scene, world, [hall]),
      before = structuredClone(city.outlets)
    for (const id of ['lobby', 'platform', 'service'])
      assert.deepEqual(city.fronts[id], at(fittings[id]))
    assert.equal(before.length, at(fittings.roof).length * 2 + at(fittings.fan).length)
    assert.equal(new Set(before.map((o) => o.seed)).size, before.length)
    for (const {
      position: [x, y, z],
      radius: r,
      district,
      kind,
    } of before) {
      assert.equal(district, 0)
      assert.ok(r > 1)
      const power = kind === 'power'
      assert.ok(
        at(power ? fittings.fan : fittings.roof).some(
          ({ block: [a, b, u, v], base }) =>
            Math.abs(x - a) + r <= u &&
            Math.abs(z - b) + r <= v &&
            Math.abs(y - base - (power ? 1.205 : 2.136)) < eps,
        ),
      )
    }
    const meshes = city.root.getChildMeshes()
    const rotor = meshes.find((m) => m.name.endsWith(fittings.fan.name))
    const matrices = rotor.getVertexBuffer('world0').getData()
    const active = (part) => meshes.find((m) => m.name.endsWith(part.name))?.thinInstanceCount ?? 0
    // The tender's height decides where each form takes over. At the end it is
    // a rough cast, which retains its real dimensions while its coverage falls.
    const [detailed, plain, boxes] = [16, 6, 2].map((pixels) => reach(2.5, pixels))
    const last = meshes.find((m) => m.name.endsWith(fittings.distantVan.name + ' • far'))
    assert.ok(last.getTotalIndices() / 3 < 900)
    const tall = last.getVertexBuffer('world0').getData()
    const mask = last.getVertexBuffer('stamp').getData()
    const amount = () => (256 - Math.floor(mask[1]) - Math.floor(mask[0])) / 256
    let height, visible = 1
    for (const distance of [plain + 1, reach(2.5, 4) + 1, reach(2.5, 3), reach(2.5, 2.2), reach(2.5, 2.1)]) {
      const [x, z, , , h] = tender.block
      writes.clear()
      city.update(17, [x + distance, tender.base + h * 0.5, z])
      assert.equal(last.thinInstanceCount, 1)
      if (height !== undefined) {
        assert.ok(!writes.has(last.getVertexBuffer('world0').getBuffer()), 'fading a tender keeps its pose')
        if (amount() !== visible) assert.ok(writes.has(last.getVertexBuffer('stamp').getBuffer()))
      }
      height ??= tall[5]
      assert.ok(tall[5] > 0 && Math.abs(tall[5] - height) < eps)
      assert.ok(amount() > 0 && amount() <= visible)
      visible = amount()
      const foot = tall[13] - tall[5] * radius
      assert.ok(Math.abs(foot - tender.base) < 0.02, 'it stands on the ground throughout the dissolve')
      height = tall[5]
      const { minimumWorld: low, maximumWorld: high } = last.getBoundingInfo().boundingBox
      assert.ok(low.x < x && x < high.x && low.z < z && z < high.z, 'the camera looks for it where it stands')
    }
    assert.ok(visible < .01 && covers(height * 2 * radius, boxes) > 0)
    for (const distance of [6000, 25, detailed * .8, detailed + 0.01, plain * .8, plain, boxes + 1, 6000, 3]) {
      const [x, z, , , h] = tender.block
      city.update(17, [x + distance, tender.base + h * 0.5, z])
      assert.equal(active(fittings.van), Number(distance < detailed))
      assert.equal(active(fittings.distantVan), Number(distance > detailed / 1.5 && distance < plain))
      assert.equal(last.thinInstanceCount, Number(distance > plain / 1.5 && distance < boxes))
      if (distance === detailed * .8 || distance === plain * .8) {
        const instances = [fittings.van, fittings.distantVan].map(part =>
          meshes.find(m => m.name.endsWith(part.name))).concat(last)
        const span = instances.filter(m => m.thinInstanceCount).map(m => {
          const stamp = m._userThinInstanceBuffersStorage.data.stamp
          return [Math.floor(stamp[0]), 256 - Math.floor(stamp[1])]
        })
        assert.equal(span.length, 2)
        assert.equal(span[0][0], 0)
        assert.equal(span[0][1], span[1][0])
        assert.equal(span[1][1], 256)
      }
      if (distance >= 6000) {
        for (const part of [
          fittings.filters,
          fittings.roof,
          fittings.service,
          fittings.lobby,
          fittings.platform,
          fittings.dispatch,
          fittings.concierge,
        ])
          assert.equal(active(part), 0)
      }
      assert.deepEqual(city.outlets, before)
    }
    const power = city.outlets.find((v) => v.kind === 'power').position
    const pose = rotor.getVertexBuffer('world0')
    const state = () => new Float32Array(live.get(pose.getBuffer()).buffer).slice(0, 16)
    city.update(12, power)
    assert.equal(rotor.thinInstanceCount, 1)
    const phase = state()
    assert.deepEqual(phase, matrices.slice(0, 16))
    pose._rebuild()
    assert.ok(pose.getData() === matrices)
    assert.deepEqual(state(), phase)
    city.update(13, power)
    assert.notDeepEqual(state(), phase)
    city.update(999, [0, 14000, 0])
    assert.equal(rotor.thinInstanceCount, 0)
    assert.equal(active(fittings.grating), 0)
    city.update(12, power)
    assert.deepEqual(state(), phase)
    city.dispose()
    assert.equal(scene.meshes.length + scene.materials.length + scene.textures.length, 0)
  } finally {
    scene.dispose()
    engine.dispose()
  }
})

test('an oversized PV chart is rejected before creating any scene objects', () => {
  const engine = new NullEngine(),
    scene = new Scene(engine)
  try {
    const count = () =>
      scene.meshes.length + scene.transformNodes.length + scene.textures.length + scene.materials.length
    const d = {
      ...remote,
      x: 0,
      z: 0,
      halfX: 10000,
      halfZ: 10000,
      hub: [0, 0],
      blocks: [[0, 0, 9800, 9800, 91]],
    }
    const before = count()
    assert.throws(() => createDistricts(scene, worlds[0], [d]), RangeError)
    assert.equal(count(), before)
    const none = createDistricts(scene, worlds[0], [])
    assert.deepEqual(none.fronts, { lobby: [], platform: [], service: [] })
    assert.deepEqual(none.outlets, [])
    none.dispose()
    assert.equal(count(), before)
  } finally {
    scene.dispose()
    engine.dispose()
  }
})
