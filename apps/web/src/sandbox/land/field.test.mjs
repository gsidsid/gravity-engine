import { natives } from '../genesis/natives.ts'
import assert from 'node:assert/strict'
import test from 'node:test'
import { alive, barren, beach, clearance, castShadows, grid, hollow, sown, triangle, portHalfExtents, portSite } from './field.ts'
import { refine } from './detail.ts'
import { nursery, contacts, maskSize } from './groundcover.ts'
import { coverExtent, scatter, understory, understoryWindow } from './scatter.ts'
import { stoneShape } from './stone.ts'

function terrain(coords, height = () => 120) {
  const axis = Float64Array.from(coords)
  const vertices = new Float32Array(axis.length ** 2 * 4),
    biomes = new Float32Array(axis.length ** 2 * 8)
  for (let j = 0; j < axis.length; j++)
    for (let i = 0; i < axis.length; i++) {
      const k = i + j * axis.length
      vertices.set([height(axis[i], axis[j]), 0.65, 0.17, 283], 4 * k)
      biomes.set([0.47, 0.39, 0.12, 0.02, 0, 0, 0, 0], 8 * k)
    }
  return { axis, vertices, biomes, seed: 444, theme: 'meadow' }
}

test('preserves physical vertices, normals, biome channels and cell diagonal', () => {
  const data = terrain([-3, 2, 14], (x, z) => x * 0.25 + z)
  const mesh = grid(data)
  assert.deepEqual(Array.from(mesh.position.slice(0, 6)), [-3, -3.75, -3, 2, -2.5, -3])
  assert.deepEqual(Array.from(mesh.indices.slice(0, 6)), [0, 1, 3, 3, 1, 4])
  assert.ok(Math.abs(mesh.normal[1] - 1 / Math.hypot(1, 0.25, 1)) < 1e-6)
  assert.equal(mesh.grass[1], data.biomes[1])
  const saddle = terrain([0, 1], (x, z) => 4 * x * z)
  assert.equal(triangle(saddle.vertices, 2, 0, 0.25, 0.25, 0), 0)
  assert.equal(triangle(saddle.vertices, 2, 0, 0.75, 0.75, 0), 2)
  assert.equal(triangle(saddle.vertices, 2, 0, 0.25, 0.75, 0), 0)
})

test('rejects malformed coordinates and incomplete grids', () => {
  assert.throws(() => grid(terrain([0, 0])), RangeError)
  assert.throws(() => grid(terrain([0, NaN])), RangeError)
  assert.throws(() => grid(terrain([0, 1], () => Infinity)), RangeError)
  assert.throws(() => grid({ ...terrain([0, 1]), biomes: new Float32Array(8) }), RangeError)
  const data = terrain([-2, 0, 2])
  assert.throws(
    () =>
      refine(data, grid(data), {
        east: data.axis,
        south: data.axis,
        vertices: new Float32Array(4),
      }),
    RangeError,
  )
})

function landingAxis() {
  return Float64Array.from({ length: 257 }, (_, i) => {
    const v = Math.abs(i - 128)
    return (
      Math.sign(i - 128) *
      (v <= 48
        ? v / 4
        : v <= 80
          ? 12 + (v - 48) / 2
          : v <= 100
            ? 28 + v - 80
            : v <= 116
              ? 48 + 2 * (v - 100)
              : 80 + 4 * (v - 116))
    )
  })
}

test('dense surface keeps contact heights and blends only near the shared perimeter', () => {
  const base = terrain([-200, -1, 3, 200], (x, z) => 2 * x - z)
  const axis = landingAxis()
  const input = terrain(axis, () => 11.25)
  const patch = refine(base, grid(base), {
    east: axis,
    south: axis,
    vertices: input.vertices,
    biomes: input.biomes,
  })
  assert.equal(patch.nested, true)
  for (const i of [0, 128, 256]) {
    const edge = 128 * 257 + i
    assert.equal(patch.heights[edge], i === 128 ? 11.25 : 2 * axis[i])
  }
  assert.equal(patch.heights[128 * 257 + 250], 11.25)
  assert.ok(patch.heights[128 * 257 + 254] > 11.25 && patch.heights[128 * 257 + 254] < 240)
  for (let i = 0; i < patch.heights.length; i += 211)
    assert.equal(patch.position[3 * i + 1], patch.heights[i])
})

test('lighting crosses the parent diagonal continuously and keeps the fine relief and contact heights', () => {
  // Triangulated x*z has a slope jump of 0.5 across the diagonal of
  // every parent cell. The extra wave vanishes on its 8 m anchors.
  const parent = (x, z) => {
    const u = x - 8 * Math.floor(x / 8),
      v = z - 8 * Math.floor(z / 8)
    return 60 + (x * z - u * v + 8 * Math.max(0, u + v - 8)) / 16
  }
  const base = terrain([-200, -1, 3, 200], parent)
  const local = terrain(landingAxis(), (x, z) => parent(x, z) + Math.sin(Math.PI * x) / 16)
  for (const around of [parent, () => undefined]) {
    const patch = refine(
      base,
      grid(base),
      { east: local.axis, south: local.axis, vertices: local.vertices },
      around,
    )
    for (const z of [-4, 4])
      for (let x = z - 1; x <= z + 1; x += 0.25) {
        const k = 128 + x * 4 + (128 + z * 4) * 257
        const [nx, ny, nz] = patch.normal.subarray(3 * k, 3 * k + 3)
        assert.equal(patch.position[3 * k + 1], local.vertices[k * 4])
        const fine = (Math.cos(Math.PI * x) * Math.SQRT2) / 8
        assert.ok(Math.abs(nx / ny + z / 16 + fine) < 1e-5)
        assert.ok(Math.abs(nz / ny + x / 16) < 1e-5)
      }
    assert.ok(patch.normal.every(Number.isFinite))
  }
})

test('moving through grass reuses the overlap without changing plant order or positions', () => {
  const data = terrain([-400, -70, -36, 4, 60, 83, 400], (x, z) => 110 + x * 0.17 + z * 0.03)
  const move = understoryWindow(data)
  let last = new Set()
  for (const [x, z] of [[-10, 11], [18, -9], [0, 0], [-10, 11]]) {
    const chunks = move(x, z, 62)
    if (last.size) assert.ok(chunks.some((block) => last.has(block)))
    const joined = chunks.flatMap((a) => Array.from(a))
    assert.deepEqual(joined, understory(data, x, z, 62))
    for (let i = 0; i < joined.length; i += 8) {
      if (joined[i + 7] >= 8) assert.ok(Math.hypot(joined[i] - x, joined[i + 2] - z) <= 62)
    }
    last = new Set(chunks)
  }
})

test('grass and colonies keep their world plots when a survey shifts along the shore', () => {
  const east = 19520, south = -8640
  const sample = (shift) => {
    const data = terrain([-128, -64, 0, 64, 128], (x) => 120 + (x + shift) / 4)
    data.at = [east + shift, south - shift]
    data.sea = 124
    data.south = data.axis.map((v) => v + data.at[1])
    data.axis = data.axis.map((v) => v + data.at[0])
    const roots = []
    for (const block of understoryWindow(data)(east, south, 48))
      for (let k = 0; k < block.length; k += 8) {
        const x = block[k], z = block[k + 2], kind = block[k + 7]
        if (kind < 8) assert.ok(block[k + 1] >= data.sea - 0.4)
        assert.ok(Math.abs(block[k + 5] - ((z - data.south[0]) / 64 + 0.5) / 5) < 1e-12)
        roots.push([x, z, kind])
      }
    assert.ok(roots.some(([, , kind]) => kind < 8) && roots.some(([, , kind]) => kind >= 8))
    return roots
  }
  assert.deepEqual(sample(32), sample(-32))
})

test('moving sun casts the ridge into opposite valleys', () => {
  const data = terrain([-30, -10, 0, 10, 30], (x) => (x === 0 ? 18 : 0))
  const { illumination } = grid(data)
  castShadows(data, illumination, 1, 0.25, 0)
  assert.ok(illumination[4 * 11] < 24 && illumination[4 * 13] > 235)
  castShadows(data, illumination, -1, 0.25, 0)
  assert.ok(illumination[4 * 11] > 235 && illumination[4 * 13] < 24)
  castShadows(data, illumination, 0, -1, 0)
  assert.equal(illumination[4 * 12], 0)
})

test('port footprint excludes flora while wilderness remains usable', () => {
  const wild = terrain([-1800, -1400, -1100, -100, 0, 100, 1300, 1720, 1900])
  const port = { ...wild, port: true }
  assert.ok(clearance(wild, 0, 0) > 0)
  assert.ok(clearance(port, -1435, 1325) < 0 && clearance(port, 1795, -1285) < 0)
  assert.ok(clearance(port, -1800, 160) > 0)
  assert.ok(clearance(port, 0, -1450) < 0 && clearance(port, 194, -1450) > 0)
  const { patches } = scatter(port, grid(port).climate)
  let count = 0
  for (const p of patches)
    for (let i = 0; i < p.trees.length; i += 8) {
      assert.ok(clearance(port, p.trees[i], p.trees[i + 2]) > 0)
      count++
    }
  assert.ok(count > 0)
  const clipped = nursery(port)(0, 0)
  assert.equal(
    Object.values(clipped)
      .flat()
      .some((group) => group.length),
    false,
  )
})

test('revisiting a clearing reproduces the same stems and undergrowth shadows', () => {
  const data = terrain([-110, -32, 0, 44, 110])
  const local = nursery(data)
  const first = local(0, 0, 1, 0)
  local(61, -4, 1, 0)
  const again = local(0, 0, 1, 0)
  assert.deepEqual(first, again)
  assert.ok(first.grasses.some((group) => group.length > 0))
  assert.ok(first.flowers.some((group) => group.length > 0))
  const field = new Uint8Array(maskSize * maskSize * 2)
  contacts(field, first, 0, 0, { x: 1, y: 0.34, z: 0.1 })
  assert.ok(field.some((value) => value > 0))
})

test('all rock detail levels are closed, indexed surfaces', () => {
  let previous = 0
  for (let level = 1; level <= 4; level++) {
    const { positions, indices } = stoneShape(level)
    assert.ok(positions.length > previous && positions.every(Number.isFinite))
    previous = positions.length
    const edges = new Map()
    for (let i = 0; i < indices.length; i += 3)
      for (let j = 0; j < 3; j++) {
        const a = indices[i + j],
          b = indices[i + ((j + 1) % 3)]
        assert.ok(a !== b && a >= 0 && 3 * a < positions.length)
        const edge = Math.min(a, b) + ' ' + Math.max(a, b)
        edges.set(edge, (edges.get(edge) ?? 0) + 1)
      }
    for (const count of edges.values()) assert.equal(count, 2)
  }
})

test('species form different asymmetric crowns that retain their planted root and mature height', async () => {
  const { branchSystem, breadth } = await import('./morphology.ts')
  const trees = new Set()
  for (const kind of [0, 1, 2, 3, 4, 6]) {
    for (let morph = 0; morph < 4; morph++) {
      const { sprays, limbs } = branchSystem(kind, morph)
      assert.ok(limbs.length > 50 && sprays.length > 160)
      const shape = JSON.stringify(sprays.slice(0, 4))
      assert.ok(!trees.has(shape))
      trees.add(shape)
      const lower = Math.min(...limbs.map((limb) => limb.base[1]))
      assert.equal(lower, 0)
      const top = Math.max(...sprays.map((s) => s.tip[1]))
      assert.ok(Math.abs(top - 1) < 1e-6)
      let left = 0,
        right = 0
      for (const s of sprays) {
        assert.ok(s.tip.every(Number.isFinite) && s.base.every(Number.isFinite) && s.width > 0)
        left = Math.min(left, s.tip[0] - s.width)
        right = Math.max(right, s.tip[0] + s.width)
      }
      assert.ok(Math.max(right, -left) < breadth(kind) * 0.5)
      assert.notEqual(Math.abs(left), right)
    }
  }
})

test('tuft detail preserves every rooted blade and attaches seed heads to the same stem', async () => {
  const { plantShape } = await import('./botany.ts')
  let previousRoots
  for (const level of [3, 7, 8, 4, 5]) {
    const { positions, traits, indices } = plantShape(level)
    assert.equal(traits.length / 4, positions.length / 3)
    assert.ok(positions.every(Number.isFinite) && traits.every(Number.isFinite))
    const root = (k) => traits.slice(k * 4 + 2, k * 4 + 4).join(',')
    const roots = new Set()
    for (let k = 0; k < indices.length; k += 3) {
      const anchor = root(indices[k])
      roots.add(anchor)
      assert.equal(root(indices[k + 1]), anchor)
      assert.equal(root(indices[k + 2]), anchor)
    }
    if (level === 5) assert.equal(roots.size, 19)
    else if (level === 4) assert.deepEqual([...roots], ['0,0'])
    else {
      assert.equal(roots.size, 29)
      if (previousRoots) assert.deepEqual(roots, previousRoots)
      previousRoots = roots
    }
  }
})

test('steep ground holds no trees', () => {
  const count = (slope, only = () => true) => {
    const data = terrain(Array.from({ length: 26 }, (_, i) => (i - 13) * 18), (x) => 700 + x * slope)
    const climate = grid(data).climate
    for (let k = 3; k < climate.length; k += 4) climate[k] = 1
    return scatter(data, climate).patches.reduce((n, p) => n + p.trees.filter((x, i, all) => i % 8 === 0 && Math.abs(x) < 200 && only(all[i + 7])).length, 0)
  }
  const level = count(0.1)
  assert.ok(level > 100)
  // Where the ground is drawn as rock, from about 35 degrees on.
  const some = count(0.68)
  assert.ok(some > 0 && some < 0.95 * level)
  // At 45 degrees low wood still holds on to ledges, and trees do not.
  assert.equal(count(1, (species) => species < 4 || natives[species].tree), 0)
  assert.ok(count(1) < 0.4 * level)
  assert.equal(count(1.4), 0)
})

const wading = new Set(['reed', 'cattail', 'lotus'])
test('shoreline reeds span the waterline while woody stems occupy the dry bank', () => {
  const data = terrain(
    Array.from({ length: 26 }, (_, i) => (i - 13) * 18),
    (x) => 120 + x * 0.19,
  )
  data.theme = 'marsh'
  data.sea = 120
  const climate = grid(data).climate
  for (let k = 3; k < climate.length; k += 4) climate[k] = 1
  const { patches } = scatter(data, climate)
  let emergent = false,
    dry = false
  for (const { trees } of patches)
    for (let i = 0; i < trees.length; i += 8) {
      const y = trees[i + 1],
        kind = trees[i + 7]
      assert.ok(Math.abs(y - (120 + trees[i] * 0.19)) < 0.0001)
      if (kind === 7 || wading.has(natives[kind].id)) {
        assert.ok(119.4 < y && y <= 122.1)
        if (y < 120) emergent = true
      } else {
        const thirsty = kind >= 8 && natives[kind].genome.wet > 0.4
        assert.ok(y >= (thirsty ? 120.1 : kind === 3 || kind === 4 ? 120.25 : 120.84))
        if (y < 124) dry = true
      }
    }
  assert.ok(emergent && dry)
})

test('stretched cells filter cross-slope combs, retain planes and leave physical triangles intact', () => {
  const axis = [-140, -80, -20, ...Array.from({ length: 31 }, (_, i) => i - 15), 20, 80, 140]
  const n = axis.length,
    j = n >> 1,
    k = j * n + 1
  const flat = terrain(axis, (x, z) => 0.25 * x - 0.5 * z)
  const plane = grid(flat)
  const inv = 1 / Math.hypot(1, 0.25, 0.5)
  assert.ok(Math.abs(plane.normal[k * 3] + 0.25 * inv) < 1e-6)
  assert.ok(Math.abs(plane.normal[k * 3 + 2] - 0.5 * inv) < 1e-6)
  const ridge = terrain(axis, (_x, z) => (Math.abs(z) === 1 ? -z : 0))
  const mesh = grid(ridge)
  // The two-metre cut is still resolved by square cells. Its high frequency
  // shading should not carry across an adjacent 60 m long triangle.
  assert.ok(Math.abs(mesh.normal[(j * n + j) * 3 + 2]) > 0.7)
  assert.ok(Math.abs(mesh.normal[k * 3 + 2]) < 0.22)
  for (let i = 0; i < n * n; i++) assert.equal(mesh.position[i * 3 + 1], ridge.vertices[i * 4])
  assert.deepEqual(mesh.indices, plane.indices)
})

test('each terminal reserves its actual grade, crown setback and unobstructed runway', () => {
  const w = terrain([-2500, 0, 2500])
  for (const [theme, x, z, width, depth] of [
    ['alpine', 180, 20, 1615, 1305],
    ['ice', 0, 0, 2190, 1860],
    ['badlands', 0, 0, 1710, 1610],
  ]) {
    const data = { ...w, theme, port: true }
    assert.deepEqual(portHalfExtents(theme), [width, depth])
    assert.deepEqual(portSite(theme).center, [x, z])
    for (const sign of [-1, 1]) {
      assert.equal(clearance(data, x + sign * width, z + sign * depth), -17)
      assert.equal(clearance(data, x + sign * (width + 17), z), 0)
      assert.equal(clearance(data, x + sign * (width + 18), z), 1)
      assert.ok(clearance(data, sign * 80, sign * (theme === 'alpine' ? 810 : 1550)) <= 0)
    }
    const [a, b, m, n] = portSite(theme).apron
    assert.ok(Math.abs(a - x) + m <= width && Math.abs(b - z) + n <= depth)
    assert.equal(clearance({ ...data, port: false }, x, z), Infinity)
  }
  assert.deepEqual(portHalfExtents('ocean'), [0, 0])
})

test('surveyed parcels clear vegetation and crowns across bin boundaries', () => {
  const axis = Array.from({ length: 32 }, (_, i) => 2400 + 32 * i)
  const data = terrain(axis)
  const d = { x: 3072, z: 2870, halfX: 168, halfZ: 190 }
  const city = { ...data, port: true, districts: [d] }
  assert.equal(clearance(city, d.x + d.halfX + 17, d.z), 0)
  assert.equal(clearance(city, d.x - d.halfX - 18, d.z), 1)
  assert.equal(clearance(city, d.x, d.z - d.halfZ + 1), -18)
  assert.ok(clearance({ ...city, districts: [] }, d.x, d.z) > 0)
  let count = 0
  for (const p of scatter(city, grid(city).climate).patches)
    for (let i = 0; i < p.trees.length; i += 8) {
      const x = p.trees[i],
        z = p.trees[i + 2]
      assert.ok(Math.abs(x - d.x) > d.halfX + 17 || Math.abs(z - d.z) > d.halfZ + 17)
      count++
    }
  assert.ok(count > 0)
})

test('a survey around another place finds the same plants', () => {
  const land = (x, z) => 40 + 6 * Math.sin(x / 90) + 5 * Math.cos(z / 70)
  const around = (at) => {
    const line = (middle) => Float64Array.from({ length: 81 }, (_, i) => middle + (i - 40) * 16)
    const [axis, south] = at.map(line)
    const n = axis.length
    const vertices = new Float32Array(4 * n * n)
    const climate = new Float32Array(4 * n * n).fill(0.9)
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) vertices.set([land(axis[i], south[j]), 0.6, 0.05, 284], 4 * (j * n + i))
    const found = new Map()
    for (const p of scatter({ axis, south, vertices, seed: 7, theme: 'alpine', at }, climate).patches)
      for (let k = 0; k < p.trees.length; k += 8) {
        const [x, , z, height, , , shape, kind] = p.trees.subarray(k, k + 8)
        found.set(x + ' ' + z, [height, shape, kind])
      }
    return found
  }
  const a = around([0, 0]),
    b = around([384, -256])
  let shared = 0
  for (const [place, plant] of a) {
    const [x, z] = place.split(' ').map(Number)
    // Well inside both, where neither has thinned out yet.
    if (x < -200 || x > 600 || z < -600 || z > 340) continue
    assert.deepEqual(b.get(place), plant, place)
    shared++
  }
  assert.ok(shared > 500)
})

const line = Array.from({ length: 26 }, (_, i) => (i - 13) * 18)
test('hollows hold more water than crests, and steep crests are bare', () => {
  const waves = terrain(line, (x) => 120 + 6 * Math.cos(x / 23))
  assert.ok(hollow(waves, 72, 0) > 0.5 && hollow(waves, 0, 0) < 0.1)
  assert.equal(barren(terrain(line, (x) => x * 0.2), 5, 5), 0)
  assert.equal(barren(terrain(line, (x) => x * 1.2), 5, 5), 1)
})
test('nothing grows under lasting ice, and shrubs stand in groups', () => {
  const data = terrain(line)
  assert.ok(alive(data))
  for (let k = 0; k < data.biomes.length; k += 8) data.biomes.set([0, 0.2, 0.8, 0, 0, 0, 0, 0], k)
  const climate = grid(data).climate
  for (let k = 3; k < climate.length; k += 4) climate[k] = 0
  const at = scatter(data, climate).patches.flatMap(({ trees }) =>
    Array.from({ length: trees.length / 8 }, (_, i) => [trees[8 * i], trees[8 * i + 2]]),
  )
  assert.ok(at.length > 60)
  // Of points thrown at random, the nearest is half of 1/sqrt(density) away.
  const near = at.map(([x, z], i) => Math.min(...at.map(([a, b], j) => (i === j ? Infinity : Math.hypot(a - x, b - z)))))
  const mean = near.reduce((a, b) => a + b) / near.length
  assert.ok(mean < 0.75 * 0.5 * Math.sqrt(450 ** 2 / at.length), `${mean} m for ${at.length}`)
  for (let k = 0; k < data.biomes.length; k += 8) data.biomes.set([0, 0, 0, 0, 0, 0, 1, 0], k)
  assert.ok(!alive(data))
  assert.equal(scatter(data, climate).patches.length, 0)
})

test('a desert is bare but for the beds where its rain gathers', () => {
  const bed = terrain(line, (x) => 120 + 9 * Math.min(1, Math.abs(x) / 70))
  assert.equal(sown(bed, 0, 0, 0, 0.5), 1)
  assert.ok(sown(bed, 180, 0, 1, 0.15) < 0.02)
  assert.ok(sown(bed, 0, 0, 1, 0.15) > 0.1)
  assert.ok(sown(bed, 0, 0, 1, 0.04) < 0.02, 'where it never rains no bed helps')
})
test('nothing takes root on the sand of a beach, and dunes and marshes are none', () => {
  const land = { theme: 'alpine', sea: 12 }
  assert.equal(beach(land, 12.5, 1), 1)
  assert.equal(beach(land, 12.5, 0), 1, 'waves reach it')
  assert.equal(beach(land, 14.5, 0), 0)
  assert.equal(beach(land, 14.5, 1), 1)
  assert.equal(beach(land, 30, 1), 0)
  assert.equal(beach({ theme: 'dune' }, 12.5, 1), 0)
  assert.equal(beach({ theme: 'marsh', sea: 120 }, 120.5, 1), 0)
})
