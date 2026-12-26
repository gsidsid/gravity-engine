import test from 'node:test'
import assert from 'node:assert/strict'
import { child, root } from './exact.ts'
import { feet } from './feet.ts'
import { natives } from './natives.ts'
import { sheet, stride } from './quads.ts'

const genome = natives.find((n) => n.id === 'oak').genome
const R = 0.3,
  top = 1.6
const trunk = (many) =>
  Array.from({ length: many + 1 }, (_, k) => {
    const a = ((k % many) / many) * 2 * Math.PI,
      n = [Math.cos(a), 0, Math.sin(a)]
    return { p: [n[0] * R, top, n[2] * R], n }
  })
function grown(k, fine) {
  const out = sheet(3000, 1, 0)
  const f = {
    key: child(root(7), k),
    genome,
    at: [0, 0, 0],
    radius: R,
    ring: trunk(fine ? 12 : 6),
    own: 1,
    tone: 1,
    fine,
    around: 9,
    rows: 4,
  }
  feet(out, f)
  const at = new Float32Array(out.data),
    points = []
  for (let v = 0; v < out.quads() * 4; v++)
    points.push([...at.subarray((v * stride) / 4, (v * stride) / 4 + 3)])
  return { points, bytes: new Uint8Array(out.data, 0, out.quads() * 4 * stride) }
}

test('a trunk widens into roots that end in the ground', () => {
  for (const fine of [true, false])
    for (let k = 0; k < 12; k++) {
      const { points, bytes } = grown(k, fine)
      assert.deepEqual(bytes, grown(k, fine).bytes)
      assert.ok(points.flat().every(Number.isFinite))
      // It hangs on the ring that the trunk ends in, and closes below the ground.
      assert.ok(points.some((p) => Math.abs(p[1] - top) < 1e-6))
      assert.ok(points.every((p) => p[1] <= top + 1e-6))
      const wide = (low, high) =>
        Math.max(
          0,
          ...points.filter((p) => p[1] >= low && p[1] < high).map((p) => Math.hypot(p[0], p[2])),
        )
      assert.ok(wide(-1, 0.2) > 2.5 * R, 'roots reach out')
      assert.ok(wide(0.9, top + 1) < 1.6 * R, 'and leave the trunk alone')
      // Whatever ends far out does so under the soil.
      const far = points.reduce((a, b) => (Math.hypot(a[0], a[2]) > Math.hypot(b[0], b[2]) ? a : b))
      assert.ok(far[1] < 0, 'the tip is buried')
    }
  assert.notDeepEqual(grown(1, true).bytes, grown(2, true).bytes)
})
