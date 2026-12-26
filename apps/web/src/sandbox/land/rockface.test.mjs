import assert from 'node:assert/strict'
import test from 'node:test'
import { registerHooks } from 'node:module'

// Only the arithmetic is tested. The graphics library is not needed for it.
registerHooks({
  resolve(name, context, next) {
    if (!name.startsWith('@babylonjs/')) return next(name, context)
    return {
      url: 'data:text/javascript,export const Constants={},BaseTexture=class{}',
      shortCircuit: true,
    }
  },
})
const { facingStone } = await import('./rockface.ts')
const { row } = await import('./rubble.ts')

test('the camera turns the other way than the stone', () => {
  const stones = new Float32Array(2 * row),
    half = Math.SQRT1_2
  // The second stone is turned a quarter around the upright axis: its own
  // x axis points to -z.
  stones.set([10, 2, -4, 1, 0, half, 0, half], row)
  const at = facingStone(stones, 1, [10, 2, -9])
  assert.equal(at.far, 5)
  ;[5, 0, 0].forEach((v, a) => assert.ok(Math.abs(at.eye[a] - v) < 1e-6, `${at.eye}`))
})
