import assert from 'node:assert/strict'
import test from 'node:test'
import { locate, refine } from '../src/sandbox/land/detail.ts'
import { grid, smooth, triangle } from '../src/sandbox/land/field.ts'

const axis = Float64Array.of(-152, -64, -32, 0, 29, 64, 150)
const south = Float64Array.of(-148, -96, -20, 0, 52, 89, 154)
const round = Math.fround
function land(n, seed) {
  const vertices = new Float32Array(4 * n * n)
  const biomes = new Float32Array(8 * n * n)
  const soils = new Uint8Array(12 * n * n)
  for (let k = 0; k < n * n; k++) {
    vertices.set([seed + Math.cos(k * 1.2) * 13, (k % 13) / 14, (k % 17) / 18, 270 + k % 27], k * 4)
    for (let c = 0; c < 8; c++) {
      const v = k * 8 + c
      biomes[v] = v % 17 === 0 ? 1e-14 : ((v + seed) % 71) / 74
    }
    for (let c = 0; c < 12; c++) soils[k * 12 + c] = k * 13 + seed + c
  }
  return { vertices, biomes, soils }
}

const data = { theme: 'meadow', seed: 710, axis, south, ...land(axis.length, 100) }
const base = grid(data)
const edge = (line, i) => Math.min(line[i] - line[0], line.at(-1) - line[i]) / (line.at(-1) - line[0])

test('every channel follows the same contact triangle through a moving rim and a reused buffer', () => {
  let prior
  for (const flags of [3, 1, 0, 2, 3]) {
    const east = Float64Array.of(-128, -124, -112, -96, 0, 24, 112, 118, 128)
    const down = Float64Array.of(-128, -126, -111, -72, 0, 91, 108, 120, 128)
    const n = east.length, detail = { east, south: down, ...land(n, 11 + flags) }
    if (!(flags & 1)) delete detail.biomes
    if (!(flags & 2)) delete detail.soils
    const { vertices, biomes, soils } = detail
    const sampled = [], expected = []
    const tile = (x, z) => x < 0 ? undefined : x / 10 + z / 17
    const around = flags ? (x, z) => { sampled.push([x, z]); return tile(x, z) } : undefined
    const mesh = refine(data, base, detail, around, prior)
    if (prior) for (const name of ['indices', 'normal', 'heights', 'uv', 'position', 'climate',
      'grass', 'mineral', 'earth', 'state', 'burnt']) assert.equal(mesh[name], prior[name])
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const k = i + n * j, a = locate(axis, east[i]), b = locate(south, down[j])
      const x = round((east[i] - axis[a]) / (axis[a + 1] - axis[a]))
      const z = round((down[j] - south[b]) / (south[b + 1] - south[b]))
      const read = (f, c) => triangle(f, axis.length, b * axis.length + a, x, z, c)
      const amount = smooth(Math.min(edge(east, i), edge(down, j)) / 0.09)
      const mix = (v, w) => round(v + (w - v) * amount)
      assert.equal(mesh.uv[2 * k], round((a + x + .5) / axis.length))
      assert.equal(mesh.uv[2 * k + 1], round((b + z + .5) / axis.length))
      if (around && amount !== 1) expected.push([east[i], down[j]])
      const h = vertices[k * 4], low = around ? (tile(east[i], down[j]) ?? h) : read(data.vertices, 0)
      assert.equal(mesh.heights[k], amount === 1 ? h : mix(low, h))
      assert.equal(mesh.position[3 * k + 1], mesh.heights[k])
      for (let c = 0; c < 4; c++) {
        const coarse = read(base.climate, c)
        assert.equal(mesh.climate[4 * k + c], c === 3 ? round(coarse) : mix(coarse, vertices[4 * k + 1 + c]))
        for (const [name, source, offset, width, divisor] of [
          ['grass', biomes, 0, 8, 1], ['mineral', biomes, 4, 8, 1],
          ['earth', soils, 0, 12, 255], ['state', soils, 4, 12, 255], ['burnt', soils, 8, 12, 255],
        ]) {
          const v = read(base[name], c)
          assert.equal(mesh[name][4 * k + c], source ? mix(v, source[width * k + offset + c] / divisor) : round(v))
        }
      }
      const l = Math.max(i - 1, 0), r = Math.min(i + 1, n - 1)
      const u = Math.max(j - 1, 0), d = Math.min(j + 1, n - 1)
      const dx = (mesh.heights[j * n + l] - mesh.heights[j * n + r]) / (east[r] - east[l])
      const dz = (mesh.heights[u * n + i] - mesh.heights[d * n + i]) / (down[d] - down[u])
      const s = 1 / Math.sqrt(1 + dx * dx + dz * dz)
      assert.deepEqual([...mesh.normal.subarray(3 * k, 3 * k + 3)], [round(dx * s), round(s), round(dz * s)])
    }
    assert.deepEqual(sampled, expected)
    prior = mesh
  }
})

test('non-finite material and contact inputs are rejected in the interior and on the rim', () => {
  for (const k of [0, 4]) for (const name of ['biomes', 'vertices']) {
    const detail = { east: Float64Array.of(-10, 0, 10), south: Float64Array.of(-8, 0, 6), ...land(3, 0) }
    detail[name][k * (name === 'biomes' ? 8 : 4)] = NaN
    assert.throws(() => refine(data, base, detail), RangeError)
  }
})
