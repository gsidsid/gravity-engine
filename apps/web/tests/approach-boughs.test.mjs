import assert from 'node:assert/strict'
import test from 'node:test'
import { branchEnd, branchLead, branchSurvey } from '../src/sandbox/genesis/branchSurvey.ts'
import { passage } from '../src/sandbox/genesis/order.ts'

const edges = Float64Array.from([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1])
const eye = { x: 0, y: 0, z: 0, gaze: { x: 0, y: 0, z: 1 }, cone: 0.8, pixel: 2 * Math.tan(0.73 / 2) / 720, edges }

test('a continuing flight prepares six frames of boughs, never extrapolating through a cut', () => {
  const forward = z => branchLead(eye, passage(eye, { ...eye, z: -z }))
  assert.deepEqual(forward(535 / 30), { x: 0, y: 0, z: 107 })
  assert.deepEqual(forward(-535 / 30), { x: 0, y: 0, z: -107 })
  assert.equal(forward(141).z, 136)
  assert.equal(forward(0), undefined)
  assert.equal(forward(2000), undefined)
  assert.equal(branchLead(eye, passage(eye, { ...eye, z: -20, edges: edges.map(x => -x) })), undefined)
})

test('real boughs within the view lead the approach and the offscreen rim', () => {
  const end = branchEnd(17, eye.pixel)
  assert.ok(end > 700 && end < 800)
  // The future tree is beyond the current range. An equally real, closer
  // tree behind the camera would normally take the other branch slot.
  const roots = Float32Array.of(0, 0, 680, 17, 0, 0, end + 90, 17, 0, 0, -350, 17)
  const select = branchSurvey(roots, {
    stands: [
      { start: 0, end: 2, x: 0, z: 720, yMin: 0, yMax: 17 },
      { start: 2, end: 3, x: 0, z: -350, yMin: 0, yMax: 17 },
    ],
    kind: Uint8Array.of(1, 1, 1), limbs: 2, bodies: 3,
  })
  const walking = select(eye)
  assert.deepEqual([...walking.ids], [0, 65536])
  const flight = select(eye, { x: 0, y: 0, z: 107 })
  assert.deepEqual([...flight.ids], [0, 1, 65536])
  assert.equal(flight.branches, 2)
  assert.deepEqual(select(eye), walking, 'a stationary request must forget earlier motion')
})
