import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { ground_tile, initSync, landscape } from '../src/pkg/gravity.js'
import { contactInset } from '../src/sandbox/land/contactRim.ts'
import { patchHeight } from '../src/sandbox/land/morph.ts'
import { finest, gridTile, quads, spacing } from '../src/sandbox/land/tile.ts'
import { elevation } from '../src/sandbox/simulation/relief.ts'
import { unpack } from '../src/sandbox/simulation/survey.ts'

function axis(center) {
  return Float64Array.from({ length: 257 }, (_, i) => {
    const d = Math.abs(i - 128)
    const offset = d <= 48 ? d / 4 : d <= 80 ? 12 + (d - 48) / 2 :
      d <= 100 ? 28 + d - 80 : d <= 116 ? 48 + (d - 100) * 2 : 80 + (d - 116) * 4
    return center + Math.sign(i - 128) * offset
  })
}

test('a missing, retreating or still coarse corner preserves the complete contact window', () => {
  const field = { east: axis(-68), south: axis(44), nested: true }
  const heights = new Float32Array((quads + 1) ** 2).fill(73)
  const tile = { heights, drawn: { heights: heights.slice() } }
  const keys = []
  assert.equal(contactInset(field, (x, z) => { keys.push([x, z]); return tile }), 12)
  assert.deepEqual(keys, [-1, 0, 1].flatMap(z => [-2, -1, 0].map(x => [x, z])))
  for (const [i, j] of keys)
    assert.equal(contactInset(field, (x, z) => x === i && z === j ? undefined : tile), 0)
  // The last tile covers [0,60] by [128,172]. Changing the shared
  // 4 m knot on its far edge must be seen even on an in-place update.
  const at = 22 * (quads + 1) + 30
  const corner = { heights, drawn: { heights: heights.slice() } }
  const visible = (x, z) => x === 0 && z === 1 ? corner : tile
  corner.drawn.heights[at] = 12
  assert.equal(contactInset(field, visible), 0)
  corner.drawn.heights[at] = 73
  corner.drawn.heights[at + 2] = 12 // Outside the footprint.
  assert.equal(contactInset(field, visible), 12)
  assert.equal(contactInset({ ...field, nested: false }, visible), 0)
  assert.equal(contactInset({ ...field, south: axis(45) }, visible), 0)
  field.east[7]++
  assert.equal(contactInset(field, visible), 0)
})

test('a 535 m/s island crossing leaves the finer ridge visible through a window handoff', () => {
  initSync({ module: readFileSync(new URL('../src/pkg/gravity_bg.wasm', import.meta.url)) })
  const key = JSON.stringify({ theme: 'meadow', seed: 2026, port: false, place: [-800000, 1880000], globe: true })
  const old = unpack(landscape(key, true, -3036, -428))
  const next = unpack(landscape(key, true, -3116, -436))
  // This world point lies in a 4 m strip, then in the close survey.
  const x = -3130.678089, z = -405.653974
  const step = spacing(finest), width = quads * step
  const i = Math.floor(x / width), j = Math.floor(z / width)
  const shown = (x, z) => {
    const drawn = gridTile(ground_tile(key, finest, x, z), { level: finest, x, z }, () => 0)
    return { heights: drawn.heights, drawn }
  }
  const tile = shown(i, j)
  const line = n => Float64Array.from({ length: quads + 1 }, (_, k) => n * width + step * k)
  const vertices = new Float32Array(4 * tile.heights.length)
  tile.heights.forEach((h, k) => { vertices[4 * k] = h })
  const bed = elevation({ east: line(i), south: line(j), vertices }, x, z)
  const full = elevation(old, x, z), close = elevation(next, x, z)
  const inset = contactInset({ ...old, nested: true }, shown)
  const box = [old.east[inset], old.south[inset], old.east[256 - inset], old.south[256 - inset]]
  assert.ok(x < box[0])
  assert.equal(patchHeight(99, () => bed, box[0], z, box, 1), bed)
  assert.equal(patchHeight(99, () => bed, old.east[128], old.south[128], box, 1), 99)
  // Vertical projection at the second 1080p chase pose. Freeze the eye
  // so the measured jump excludes the ship's genuine motion.
  const screen = h => {
    const a = x + 3108.121378, b = h - 244.582223, c = z + 436.817973
    const depth = 49.970459 - .953641 * a - .269421 * b - .134093 * c
    return 540 * 2.616965 * (-.266797 * a + .963022 * b - .037515 * c + 1.718533) / depth
  }
  assert.ok(Math.abs(screen(full) - screen(close)) > 20)
  assert.ok(Math.abs(screen(bed) - screen(close)) < 2)
})
