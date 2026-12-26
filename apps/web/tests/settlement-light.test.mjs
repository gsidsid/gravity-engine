// node --test apps/web/tests/settlement-light.test.mjs
import assert from 'node:assert/strict'
import test from 'node:test'
import { bins, cell, quads, settlementAtlas, takeSheet } from '../src/sandbox/settlementLight/atlas.ts'
import { castBuildings } from '../src/sandbox/settlementLight/casters.ts'
import { lightSurvey } from '../src/sandbox/settlementLight/raster.ts'

const header = bins * bins
const plan = [
  { x: -5321, z: 1395, base: 300, halfX: 60, halfZ: 45, blocks: [[-5321, 1395, 42, 5, 34]] },
]
const d = plan[0]
const matrix = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, d.x, d.base, d.z, 1])
const bridge = {
  pos: [-42, 21, -4, 42, 21, -4, 42, 21, 4, -42, 21, 4],
  idx: [0, 1, 2, 0, 2, 3],
  matrix,
}
const south = { x: 0, y: 1, z: 1 },
  north = { x: 0, y: 1, z: -1 }
function chart(sites = plan) {
  const road = 15472,
    light = settlementAtlas(sites, road)
  const at = header + road,
    height = Math.ceil((at + light.texels) / bins)
  const pixels = new Float32Array(height * bins * 4)
  pixels.fill(17, header * 4, at * 4)
  pixels[0] = 19
  pixels[1] = 27
  light.write(pixels, at)
  return { pixels, height, at }
}
function read(pixels, at, size, x, y) {
  const record = at + (Math.floor(y / 2) * size) / 4 + Math.floor(x / 4)
  const data = pixels[4 * record + (y % 2) * 2 + (x % 2)]
  return x & 2 ? Math.floor(data / 4096) : data % 4096
}
function blocked(pixels, x, y, z) {
  const i = Math.floor((d.x + x) / cell + 128)
  const j = Math.floor((d.z + z) / cell + 128)
  const bin = (i + j * bins) * 4
  const offset = pixels[bin + 2]
  if (!pixels[bin + 3]) return false
  const frame = pixels[offset * 4 + 3] * 4
  function project(k) {
    const a = frame + k * 4
    return pixels[a] * x + pixels[a + 1] * y + pixels[a + 2] * z + pixels[a + 3]
  }
  const u = Math.round(project(1)),
    v = Math.round(project(2)),
    s = pixels[frame + 17]
  if (u < 0 || v < 0 || u >= s || v >= s) return false
  const depth = read(pixels, pixels[frame + 16], s, u, v)
  return depth > 0 && depth > project(3) + 2
}

test('each 12-bit depth survives float transport and sampling at all quad offsets', () => {
  const values = Float32Array.from({ length: 64 ** 2 }, (_, i) => i)
  const pixels = new Float32Array(values.length / 2)
  quads(pixels, 0, 64, values)
  for (let i = 0; i < values.length; i++)
    assert.equal(read(pixels, 0, 64, i % 64, Math.floor(i / 64)), i)
})

test('a raised span casts across a slope, leaves the passage open and follows the sun on replay', () => {
  const { pixels, at } = chart()
  const sheet = takeSheet(plan)
  assert.equal(takeSheet(plan), undefined)
  lightSurvey(sheet, [[bridge]], south)
  assert.equal(blocked(pixels, 0, 0, -21), true)
  assert.equal(blocked(pixels, 0, 0, 0), false)
  assert.equal(blocked(pixels, 0, -140, -161), true)
  assert.equal(blocked(pixels, 0, 30, 9), false)
  assert.equal(blocked(pixels, 48, 0, -21), false)
  const original = pixels.slice()
  lightSurvey(sheet, [[bridge]], north, false)
  assert.equal(blocked(pixels, 0, 0, -21), false)
  assert.equal(blocked(pixels, 0, 0, 21), true)
  lightSurvey(sheet, [[bridge]], south, false)
  assert.deepEqual(pixels, original)
  assert.deepEqual(Array.from(pixels.slice(0, 2)), [19, 27])
  assert.ok(pixels.subarray(header * 4, at * 4).every((v) => v === 17))
  assert.ok(pixels.every(Number.isFinite))
  assert.throws(() => lightSurvey(sheet, [[bridge]], { x: 0, y: 0, z: 0 }), RangeError)
})

test('a close pass resolves the rooftop fitting and never leaves a moving part baked into the survey', () => {
  const { pixels, height } = chart()
  let uploads = 0
  const light = castBuildings(
    {
      metadata: { districts: plan },
      getSize() {
        return { height }
      },
      update(data) {
        uploads++
        assert.equal(data, pixels)
      },
    },
    plan,
  )
  const mesh = { getVerticesData: () => bridge.pos, getIndices: () => bridge.idx }
  const lots = [{ tile: 0, block: d.blocks[0] }]
  const post = matrix.slice()
  post[13] += 12
  light.collect({ stage: 'mass', lots }, mesh, matrix)
  light.collect({ stage: 'fittings', lots }, mesh, post)
  post[13] -= 6
  light.collect({ stage: 'motion', lots }, mesh, post)
  light(south)
  assert.equal(blocked(pixels, 0, 0, -33), false)
  const original = pixels.slice()
  light.focus([d.x, d.base + 60, d.z])
  assert.equal(blocked(pixels, 0, 0, -33), true)
  assert.equal(blocked(pixels, 0, 0, -27), false)
  for (let i = 0; i < 200; i++) light.focus([d.x, d.base + i, d.z])
  assert.equal(uploads, 2)
  light.focus([0, 18000, 0])
  assert.deepEqual(pixels, original)
  assert.equal(uploads, 3)
})

test('bounded guide storage and graceful fallback for missing and incompatible charts', () => {
  const many = Array.from({ length: 128 }, () => ({ ...d, halfX: 1024, halfZ: 1024 }))
  const { pixels, height } = chart(many)
  assert.ok(height <= 2048)
  assert.ok(pixels.byteLength <= 8 * 1024 * 1024)
  assert.equal(settlementAtlas([], 0).texels, 0)
  assert.equal(settlementAtlas([{ ...d, halfX: Infinity }], 0).texels, 0)
  assert.equal(settlementAtlas(plan, 2048 * bins).texels, 0)
  assert.throws(() => settlementAtlas(plan).write(new Float32Array(4), header), RangeError)
  const missing = castBuildings(undefined, plan)
  missing(south)
  missing.focus([0, 0, 0])
})
