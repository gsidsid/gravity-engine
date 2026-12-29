import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { initSync, landscape } from '../src/pkg/gravity.js'
import { goTo } from '../src/sandbox/simulation/body.ts'
import { unpack } from '../src/sandbox/simulation/survey.ts'
import { grid } from '../src/sandbox/land/field.ts'
import { groundOf } from '../src/sandbox/land/groundwork.ts'
import { contactFaces, faceHeight } from '../src/sandbox/land/contactFaces.ts'
import { refine, locate } from '../src/sandbox/land/detail.ts'
import { patchHeight } from '../src/sandbox/land/morph.ts'

const site = { theme: 'meadow', seed: 2026, port: false, place: [-800000, 1880000], globe: true }
const key = JSON.stringify(site)
initSync({ module: readFileSync(new URL('../src/pkg/gravity_bg.wasm', import.meta.url)) })
goTo(site)
const data = groundOf(site, unpack(landscape(key, false, 0, 0)), [0, 0]), base = grid(data)
function survey(x, z, previous) {
  const input = unpack(landscape(key, true, x, z))
  const h = refine(data, base, input, undefined, previous)
  for (let k = 0; k < h.heights.length; k++) h.position[3 * k + 1] = input.vertices[4 * k]
  return h
}

// Check actual emitted triangles, including the additional entries at
// either side of each row. The reflection probe can submit just one row.
function check(h, before) {
  const { position: p, east, south, indices } = h
  const bounds = [east[12], south[12], east[244], south[244]]
  const vertices = new Set(), edges = new Set()
  function add(a, b) {
    const id = (i, j) => i * 66049 + j
    if (!edges.delete(id(b, a))) {
      assert.ok(!edges.has(id(a, b)))
      edges.add(id(a, b))
    }
  }
  const share = .74, baseAt = (x, z) => 30 + .01 * x - .015 * z
  const height = k => patchHeight(p[3 * k + 1], baseAt, p[3 * k], p[3 * k + 2], bounds, share)
  let area = 0, checked = 0
  for (let k = 0; k < indices.length; k += 3) {
    const a = indices[k], b = indices[k + 1], c = indices[k + 2], row = Math.floor(k / (6 * 256))
    if (a === b && b === c) continue
    const dx = t => p[3 * t] - p[3 * a], dz = t => p[3 * t + 2] - p[3 * a + 2]
    const size = dx(b) * dz(c) - dx(c) * dz(b)
    assert.ok(size > 0)
    area += size / 2
    add(a, b)
    add(b, c)
    add(c, a)
    for (const i of [a, b, c]) {
      vertices.add(i)
      assert.ok(p[3 * i + 2] >= south[row] && p[3 * i + 2] <= south[row + 1])
    }
    // CPU camera height must agree with the rasterized plane at its centroid.
    const x = p[3 * a] + (dx(b) + dx(c)) / 3
    const z = p[3 * a + 2] + (dz(b) + dz(c)) / 3
    const i = locate(east, x), j = locate(south, z)
    const u = (x - east[i]) / (east[i + 1] - east[i]), v = (z - south[j]) / (south[j + 1] - south[j])
    const y = faceHeight(h, i, j, u, v, baseAt, bounds, share)
    if (y !== undefined) {
      assert.ok(Math.abs(y - (height(a) + height(b) + height(c)) / 3) < 1e-7)
      checked++
    }
  }
  assert.ok(checked > 0)
  assert.equal(area, 160 * 160)
  assert.equal(edges.size, 4 * 232, 'only the perimeter is open')
  for (let j = 0; j < 257; j++) assert.equal(p[j * 257 * 3 + 2], south[j])
  for (let j = 12; j <= 244; j++) {
    const first = 257 * j + 12
    assert.deepEqual(p.subarray(3 * first, 3 * (first + 233)), before.position.subarray(3 * first, 3 * (first + 233)))
    for (let i = first; i < first + 233; i++) assert.ok(vertices.has(i))
  }
  assert.deepEqual(h.heights, before.heights)
}

test('a steep island keeps every contact knot through a turn, restore, reuse and retreat', () => {
  const faces = contactFaces()
  const a = survey(-2736, -384), first = structuredClone(a)
  assert.equal(faces.write(a, data.sea), true)
  check(a, first)
  assert.equal(faces.restore(a), true)
  assert.deepEqual(a, first)
  assert.equal(faces.restore(a), false)
  assert.equal(faces.write(a, data.sea), true)
  const b = survey(-3108, -436, a)
  assert.equal(b.indices, a.indices)
  assert.equal(faces.write(b, data.sea), true)
  check(b, survey(-3108, -436))
  const c = survey(-2736, -384, b)
  assert.equal(faces.write(c, undefined), true)
  assert.deepEqual(c, first)
  assert.equal(faces.active, false)
  assert.equal(faces.write(c, undefined), false)
})

test('even a saturated row retains its original triangles where no pair of slots is free', () => {
  const h = survey(-3108, -436)
  const faces = contactFaces()
  for (let i = 0; i < h.heights.length; i++) {
    const x = h.position[3 * i], z = h.position[3 * i + 2]
    h.position[3 * i + 1] = 100 + 4 * Math.cos(x * Math.PI / 2) * Math.cos(z * Math.PI / 2)
  }
  const before = structuredClone(h)
  assert.ok(faces.write(h, data.sea))
  check(h, before)
  assert.ok(faces.restore(h))
  assert.deepEqual(h, before)
})

test('flat, watery, non-nested and irregular windows leave every index and attribute untouched', () => {
  const faces = contactFaces(), h = survey(-3108, -436)
  for (const tweak of [
    () => 10000,
    () => { h.nested = false },
    () => { h.nested = true; h.east[32] += .1 },
    () => {
      h.east[32] = h.east[33] - 1
      for (let k = 1; k < h.position.length; k += 3) h.position[k] = 200
    },
  ]) {
    const level = tweak() ?? data.sea
    const old = structuredClone(h)
    assert.equal(faces.write(h, level), false)
    assert.deepEqual(h, old)
  }
})
