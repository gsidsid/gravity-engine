// node --test apps/web/scripts/forest-checks.mjs
import assert from 'node:assert/strict'
import { grown, natives } from '../src/sandbox/genesis/natives.ts'
import test from 'node:test'
import { finish } from '../src/sandbox/view/slices.ts'
import { crownSize, crownSpan, crownProjection, opacity } from '../src/sandbox/land/crownLight.ts'
import { bedSide, scatter, undergrowth } from '../src/sandbox/land/scatter.ts'
import { treeShape } from '../src/sandbox/land/tree.ts'
import { thickets, floorContacts } from '../src/sandbox/land/understorey.ts'
import { floorShape } from '../src/sandbox/land/bracken.ts'
import { bedSize, depthMetres, woodlandSoil } from '../src/sandbox/land/duff.ts'
import { clearance } from '../src/sandbox/land/field.ts'
import { maskSize } from '../src/sandbox/land/groundcover.ts'
import { elevation } from '../src/sandbox/simulation/relief.ts'

function slope(x0 = 0, z0 = 0) {
  const axis = Float64Array.from([
    -9000, -3531, -3199, -2900, -109, -47, -22, 3, 17, 45, 97, 3000, 3800, 9000,
  ])
  const n = axis.length,
    vertices = new Float32Array(n * n * 4),
    biomes = new Float32Array(n * n * 8)
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const k = i + j * n
      vertices.set(
        [144 + 0.07 * (axis[i] - x0) + 0.04 * (axis[j] - z0) + ((i * j) % 5) * 0.29, 0.78, 0.09, 282],
        4 * k,
      )
      biomes.set([0.1, 0.85, 0, 0.05, 0, 0, 0, 0], 8 * k)
    }
  return { axis, vertices, biomes, seed: 7, theme: 'alpine' }
}
function records(list) {
  const out = []
  for (let i = 0; i < list.length; i += 8) out.push(list.slice(i, i + 8))
  return out
}
function turf(plot) {
  return records([...plot.near, ...plot.far])
}
test('a clearing has continuous small growth between the larger colonies', () => {
  const data = slope()
  const plot = finish(thickets(data, [])(0, 145, 0, null))
  const sites = turf(plot)
  const filled = new Set()
  for (const [x, , z] of sites)
    if (Math.abs(x) < 10 && Math.abs(z) < 10) filled.add(Math.floor(x / 2) + ',' + Math.floor(z / 2))
  assert.ok(filled.size >= 98, 'at most two empty two-metre cells out of 100')
  assert.ok(sites.length > 3200 && sites.length <= 5400)
  assert.ok(plot.bracken.length > 8 * 32 && plot.debris.length > 8 * 3)
  const map = { east: data.axis, south: data.axis, vertices: data.vertices }
  for (const record of [
    ...sites,
    ...records(plot.bracken),
    ...records(plot.debris),
    ...records(plot.heath),
    ...records(plot.shoots),
  ]) {
    const [x, h, z, r] = record
    assert.ok(record.every(Number.isFinite) && r > 0)
    assert.ok(Math.abs(h - elevation(map, x, z)) < 0.00002)
  }
})
test('approach plants and close shoots share stems across the descent', () => {
  const beds = thickets(slope(), []),
    place = (...at) => finish(beds(...at))
  const a = place(0, 184, 0, null)
  const b = place(0, 146, 0, null)
  assert.equal(a.shoots.length, 0)
  assert.ok(a.heath.length > 8 * 500 && b.shoots.length > 8 * 50)
  const plants = new Map(records(a.heath).map((p) => [p[0] + ' ' + p[2], p]))
  for (const shoot of records(b.shoots)) {
    assert.deepEqual(plants.get(shoot[0] + ' ' + shoot[2]), shoot)
  }
  const anchors = (layer) => {
    const { traits } = floorShape(layer),
      base = new Set()
    for (let i = 0; i < traits.length; i += 4) base.add(traits[i + 2] + ' ' + traits[i + 3])
    return base
  }
  assert.equal(anchors(14).size, 7)
  assert.deepEqual(anchors(14), anchors(15))
})
test('camera travel, time skips and near/far reclassification preserve the shared roots', () => {
  const beds = thickets(slope(), []),
    window = (...at) => finish(beds(...at))
  const a = window(0, 145, 0, null)
  const b = window(9, 147, -3, null)
  const points = new Map(turf(b).map((p) => [p[0] + ' ' + p[2], p]))
  let overlap = 0
  for (const p of turf(a)) {
    const q = points.get(p[0] + ' ' + p[2])
    if (q) {
      assert.deepEqual(q, p)
      overlap++
    }
  }
  assert.ok(overlap > 2100)
  window(-3000, 144, 3000, 0.3)
  assert.deepEqual(a, window(0, 145, 0, null))
  assert.notDeepEqual(a, finish(thickets({ ...slope(), seed: 99 }, [])(0, 145, 0, null)))
})
test('understorey honors mineral and snow regions and keeps surveyed aprons clear', () => {
  const data = slope()
  data.biomes.fill(0)
  for (let k = 0; k < data.biomes.length; k += 8) data.biomes[k + 7] = 1
  assert.equal(turf(finish(thickets(data, [])(0, 145, 0, null))).length, 0)
  const urban = {
    ...slope(-3200, 3100),
    port: true,
    districts: [{ x: -3200, z: 3100, halfX: 6, halfZ: 7 }],
  }
  const shifted = finish(thickets(urban, [])(-3200, 145, 3100, null))
  assert.ok(turf(shifted).length > 0)
  for (const [x, , z] of [
    ...turf(shifted),
    ...records(shifted.debris),
    ...records(shifted.bracken),
    ...records(shifted.heath),
    ...records(shifted.shoots),
  ])
    assert.ok(clearance(urban, x, z) > 0.89)
  assert.equal(turf(finish(thickets({ ...slope(), port: true }, [])(0, 145, 0, null))).length, 0)
})
test('crown roots follow real trunks, with separate terrain contacts and projected shade', () => {
  const list = new Float32Array([0, 144, 0, 13, 0.5, 0.5, 0.741, 3, 2, 144, 1, 1, 0.5, 0.5, 0.145, 4])
  const grove = finish(thickets(slope(), [{ x: 0, z: 0, trees: list }])(0, 145, 0, null))
  assert.deepEqual(grove.roots, Array.from(list.slice(0, 8)))
  const image = () => new Uint8Array(maskSize * maskSize * 2)
  const a = image(),
    b = image()
  finish(floorContacts(a, grove, 0, 0, { x: 1, y: 0.5, z: 0 }))
  finish(floorContacts(b, grove, 0, 0, { x: -1, y: 0.5, z: 0 }))
  let shifted = 0
  for (let i = 0; i < a.length; i += 2) {
    if (a[i] !== b[i]) shifted++
    if (a[i + 1] !== b[i + 1]) assert.fail('contact darkening should not rotate with direct light')
  }
  assert.ok(shifted > 240)
  assert.ok(a[(maskSize + 1) * maskSize + 1] > 100)
})
test('seven growth meshes have finite indexed normals and separate ground anchors', () => {
  for (const id of [9, 10, 11, 12, 13, 14, 15]) {
    const { positions, traits, indices, normals } = floorShape(id)
    const count = positions.length / 3
    assert.equal(traits.length, count * 4)
    assert.equal(normals.length, count * 3)
    assert.ok(positions.every(Number.isFinite) && traits.every(Number.isFinite))
    assert.ok(indices.every((k) => Number.isInteger(k) && k >= 0 && k < count))
    let roots = 0
    for (let i = 0; i < count; i++) {
      assert.ok(Math.abs(Math.hypot(...normals.slice(i * 3, i * 3 + 3)) - 1) < 1e-5)
      if (Math.abs(traits[i * 4 + 2]) + Math.abs(traits[i * 4 + 3]) > 0.002) roots++
    }
    if (id === 11) assert.equal(roots, 0, 'each frond on the fern shares one crown')
    else assert.ok(roots > count * 0.79)
  }
})
test('the litter relief is reproducible with normals derived from its physical thickness', () => {
  const { surface, slope } = woodlandSoil(19)
  assert.deepEqual(surface, woodlandSoil(19).surface)
  assert.notDeepEqual(surface, woodlandSoil(23).surface)
  const n = bedSize
  assert.equal(surface.length, 4 * n * n)
  assert.equal(slope.length, surface.length)
  const sample = (x, z) => (surface[4 * (((x + n) % n) + ((z + n) % n) * n) + 3] * depthMetres) / 255
  let high = 0,
    low = Infinity,
    count = 0
  for (let j = 0; j < n; j += 3)
    for (let i = 0; i < n; i += 3) {
      const h = sample(i, j)
      high = Math.max(h, high)
      low = Math.min(h, low)
      const tilt = slope[4 * (i + j * n)] - 128
      if (Math.abs(tilt) > 4) {
        if (tilt * (sample(i - 1, j) - sample(i + 1, j)) <= 0)
          assert.fail('normal disagrees with surface')
        count++
      }
    }
  assert.ok(high - low > 0.034 && high <= depthMetres && count > 5000)
})

test('flight clumps crowd in patches with open ground between and persist under camera travel', () => {
  const data = slope()
  const fetch = (x) => {
    const grow = undergrowth(data),
      list = []
    for (let j = Math.floor(-54 / bedSide); j <= 54 / bedSide; j++)
      for (let i = Math.floor((x - 54) / bedSide); i <= (x + 54) / bedSide; i++) list.push(...grow(i, j))
    return records(list).filter((r) => r[7] >= 8 && Math.hypot(r[0] - x, r[2]) < 54)
  }
  const a = fetch(0),
    b = fetch(19)
  const map = { east: data.axis, south: data.axis, vertices: data.vertices }
  assert.ok(a.length > 900 && a.length < 2600)
  // Thrown evenly, squares of 6 m would hold about as many as their variance.
  const squares = new Map()
  for (let i = -5; i < 5; i++) for (let j = -5; j < 5; j++) squares.set(i + ' ' + j, 0)
  for (const [x, , z] of a) {
    const key = Math.floor(x / 6) + ' ' + Math.floor(z / 6)
    if (squares.has(key)) squares.set(key, squares.get(key) + 1)
  }
  const held = [...squares.values()],
    mean = held.reduce((n, k) => n + k) / held.length,
    spread = held.reduce((n, k) => n + (k - mean) ** 2, 0) / held.length
  assert.ok(spread > 1.5 * mean, `${spread} around ${mean}`)
  let near = 0
  const old = new Map(a.map((s) => [s[0] + ' ' + s[2], s]))
  for (const s of b) {
    assert.ok(Math.abs(s[1] - elevation(map, s[0], s[2])) < 1e-7)
    if (Math.hypot(s[0], s[2]) < 53) {
      near++
      assert.deepEqual(s, old.get(s[0] + ' ' + s[2]))
    }
  }
  assert.ok(near > 600)
  data.biomes.fill(0)
  assert.equal(fetch(0).length, 0)
})

test('crown light uses local geometry, shifts by full texels and recovers after night', () => {
  const data = slope()
  const trees = new Float32Array([2, 145, 0, 13, 0.5, 0.5, 0.456, 2])
  const alpha = new Uint8Array(256 * 256).fill(185)
  const light = crownProjection(data, [{ x: 0, z: 0, trees }], alpha)
  const sun = { x: -1, y: 0.5, z: 0 }
  assert.equal(light.update(0, 0, sun, true), true)
  const first = light.map.slice()
  assert.equal(light.update(5, 0, sun, true), false)
  assert.equal(light.update(32, 0, sun, true), true)
  const delta = ((32 * crownSize) / crownSpan) * crownSize * 2
  assert.deepEqual(first.subarray(delta), light.map.subarray(0, first.length - delta))
  assert.ok(first.some((v) => v > 155))
  assert.equal(light.update(32, 0, { ...sun, y: -1 }, true), false)
  assert.equal(Math.hypot(light.origin.z, light.origin.w), 0)
  assert.equal(light.update(0, 0, sun, true), true)
  assert.deepEqual(light.map, first)
})

test('only newly exposed strips update and the result matches a cold projection', () => {
  const data = slope()
  const trees = []
  for (let row = -8; row <= 8; row++)
    for (let i = -9; i <= 9; i++) {
      let x = i * 27 + row,
        z = row * 30 + i
      trees.push(
        x,
        144 + 0.07 * x + 0.04 * z,
        z,
        i % 3 === 0 ? 0.28 : 4 + (Math.abs(i + row * 113) % 16),
        0.5,
        0.5,
        (Math.abs(i * 113 + row) % 29) / 29,
        (i + row + 32) % 4,
      )
    }
  const patches = [{ x: 0, z: 0, trees: new Float32Array(trees) }]
  const pattern = Uint8Array.from({ length: 512 * 512 * 4 }, (_, i) =>
    i % 4 === 3 && i % 13 > 4 ? 255 : 0,
  )
  const alpha = opacity({ pixels: pattern, size: 512 })
  const cascade = () => crownProjection(data, patches, alpha)
  const sliding = cascade()
  const sun = { x: -0.29, y: 0.34, z: -0.91 }
  for (const [x, z] of [
    [0, 0],
    [45, 5],
    [45, -31],
    [-48, -6],
    [-48, 98],
    [490, 22],
  ]) {
    const full = cascade()
    full.update(x, z, sun, true)
    assert.equal(sliding.update(x, z, sun, true), true)
    const mismatch = Buffer.compare(sliding.map, full.map)
    assert.equal(mismatch, 0, 'incremental shadows must agree with a full refresh')
  }
})

test('middle-distance crowns retain the planted base with a bounded triangle count', () => {
  for (let species = 0; species < 4; species++) {
    const full = treeShape(species),
      mid = treeShape(species, true)
    assert.deepEqual(mid.positions.slice(0, 6), full.positions.slice(0, 6))
    assert.ok(mid.indices.length / 3 < 400 && mid.indices.length < 0.062 * full.indices.length)
    assert.ok(mid.positions.every(Number.isFinite) && mid.normals.every(Number.isFinite))
    assert.ok(mid.indices.every((i) => i >= 0 && i < mid.positions.length / 3))
  }
})

test('young trees follow established groves without leaving their own surveyed face', () => {
  const size = 24
  const axis = Float64Array.from({ length: size }, (_, i) => i * 12 - 137)
  const vertices = new Float32Array(size * size * 4)
  const climate = new Float32Array(vertices.length)
  for (let j = 0; j < size; j++)
    for (let i = 0; i < size; i++) {
      const start = (i + j * size) * 4
      vertices.set([187 + axis[i] * 0.081 - axis[j] * 0.061, 0.72, 0.03, 285], start)
      climate[start + 3] = 0.93
    }
  const data = { axis, vertices, seed: 7, theme: 'alpine' }
  const grow = () => scatter(data, climate).patches.flatMap((p) => records(p.trees))
  const grove = grow()
  assert.deepEqual(grove, grow())
  // Species 3 seeds itself among the others, so it says nothing about them.
  const tree = (t) => t[7] < 3 || (t[7] >= grown && natives[t[7]].tree)
  const adults = grove.filter((t) => (tree(t) || t[7] === 3) && t[3] > 9)
  const young = grove.filter((t) => tree(t) && t[3] < 4)
  assert.ok(adults.length > 170 && young.length > 7)
  const map = { east: axis, south: axis, vertices }
  for (const [x, h, z] of young) {
    assert.ok(Math.abs(elevation(map, x, z) - h) < 0.00002)
    assert.ok(adults.some((p) => Math.hypot(p[0] - x, p[2] - z) < 14.5))
  }
})
