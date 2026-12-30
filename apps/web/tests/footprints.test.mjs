import assert from 'node:assert/strict'
import test from 'node:test'
import { coverPiece, footprints } from '../src/sandbox/light/footprints.ts'

test('tilted snow footprints contain all corners of mirrored, rotated and sheared buildings', () => {
  const position = [-14, 11, 29, 8, 23, 31]
  const matrices = Float32Array.from([
     0, 0, -2, 0,  0, 3, 0, 0,  -1, 0, 0, 0,  412, 67, 190, 1,
    -4, 2,  1, 0, .2, 2, 1, 0,  -2, 1, 3, 0, -650,  3, -20, 1,
  ])
  const boxes = footprints({ position, matrices })
  for (let k = 0; k < matrices.length; k += 16) {
    const m = matrices.subarray(k)
    for (const x of [-14, 8]) for (const y of [11, 23]) for (const z of [29, 31]) {
      const at = j => x * m[j] + y * m[j + 4] + z * m[j + 8] + m[j + 12]
      const a = at(0) - .0002 * (900 - at(1)), b = at(2) - .0003 * (900 - at(1))
      const [west, south, east, north] = boxes.subarray(k / 4)
      assert(west <= a && a <= east && south <= b && b <= north)
    }
  }
})

test('clip snow patches before drawing and keep contiguous placements instanced', () => {
  const calls = []
  const pass = { drawIndexed: (...args) => calls.push(args) }
  const batch = { triangles: 7, vertex: 12, index: 30, pose: 14 }
  const boxes = Float32Array.from([
    3, 0, 4, 4,  4, 4, 6, 6,  4, -4, 6, -1,
    1, 1, 2, 2,  6, 6, 9, 9,  -2, -2, 17, 11,
  ])
  coverPiece(pass, batch, boxes, -20, -30, 6)
  assert.deepEqual(calls, [])
  coverPiece(pass, batch, boxes, 0, 0, 4)
  assert.deepEqual(calls, [[21, 2, 30, 12, 14], [21, 1, 30, 12, 17], [21, 1, 30, 12, 19]])
})
