import test from 'node:test'
import assert from 'node:assert/strict'
import { flightWorkload, workloadSummary } from '../scripts/flight-workload.mjs'

function fixture(countOnly = false) {
  const sent = []
  const gl = {
    READ_FRAMEBUFFER: 1, FRAMEBUFFER: 2, COLOR_ATTACHMENT0: 3,
    TRIANGLES: 4, TRIANGLE_STRIP: 5, TRIANGLE_FAN: 6,
    TEXTURE_CUBE_MAP_POSITIVE_X: 10, TEXTURE_CUBE_MAP_NEGATIVE_Z: 15,
    bindFramebuffer() {}, framebufferTexture2D() {},
  }
  for (const name of ['drawArrays','drawElements','drawRangeElements','drawElementsInstanced','drawArraysInstanced']) {
    gl[name] = function (...args) {
      assert.equal(this, gl)
      sent.push([name, ...args])
    }
  }
  class Mesh {
    material = { name: 'grass' }
    _draw(callback) { return callback() }
  }
  // Run without any imports in scope, as in renderer-motion.
  const measure = Function('return (' + flightWorkload.toString() + ')')()
  return { gl, sent, mesh: new Mesh(), work: measure({ _gl: gl }, Mesh, countOnly) }
}

test('account for indexed, direct, instanced and non-triangle draws, forwarding WebGL arguments', () => {
  const { gl, work, mesh, sent } = fixture()
  gl.drawArrays(4, 0, 3) // before recording
  const frame = {}
  work.begin()
  work.mark('opaque')
  mesh._draw(() => {
    gl.drawElementsInstanced(4, 6, 0, 8, 1111)
    gl.drawRangeElements(4, 2, 8, 12, 0, 0)
  })
  assert.throws(() => mesh._draw(() => { throw Error('failed draw') }))
  gl.drawArraysInstanced(5, 0, 4, 11)
  gl.drawElements(6, 5, 0, 0)
  gl.drawArrays(0, 0, 33)
  work.mark('finish')
  gl.drawArrays(4, 0, 3)
  work.end(frame)
  gl.drawArrays(4, 0, 3) // after recording
  assert.equal(sent.length, 8)
  assert.deepEqual(sent[1], ['drawElementsInstanced', 4, 6, 0, 8, 1111])
  assert.deepEqual(frame.work, {
    draws: 6, triangles: 2252, faceMask: 0,
    groups: [
      { stage: 'opaque', cube: false, name: 'grass', draws: 2, instances: 1112, triangles: 2226 },
      { stage: 'opaque', cube: false, name: '(no mesh)', draws: 3, instances: 13, triangles: 25 },
      { stage: 'finish', cube: false, name: '(no mesh)', draws: 1, instances: 1, triangles: 1 },
    ],
  })
})

test('count-only suppresses drawing during launch and isolates drawn cube directions from read and 2D bindings', () => {
  const { gl, work, sent } = fixture(true)
  const target = {}, a = { at: 1 }, b = { at: 2 }
  gl.drawArrays(4, 0, 6)
  work.begin()
  gl.bindFramebuffer(gl.FRAMEBUFFER, target)
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, {})
  for (const face of [10, 11, 12, 15]) {
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, face, {}, 0)
    if (face === 10 || face === 15) gl.drawElements(4, 9, 0, 0)
  }
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, 20, {}, 0)
  gl.drawElements(4, 3, 0, 0)
  work.mark('finish')
  work.end(a)
  work.begin()
  work.mark('finish')
  work.end(b)
  assert.equal(sent.length, 0)
  assert.equal(a.work.faceMask, 33)
  const summary = workloadSummary([{ at: -1 }, a, b, { at: 3 }], true)
  assert.deepEqual(summary.byFaces, {
    0: { frames: 1, draws: 0, triangles: 0, cubeDraws: 0, cubeTriangles: 0 },
    2: { frames: 1, draws: 3, triangles: 7, cubeDraws: 2, cubeTriangles: 6 },
  })
  assert.equal(summary.samples, 2)
  assert.equal(summary.missing, 1)
  assert.deepEqual(summary.triangles, { p50: 0, p95: 7, max: 7 })
  assert.deepEqual(summary.perFrame['update/cube/(no mesh)'], { draws: 1, instances: 1, triangles: 3 })
  assert.deepEqual(summary.perFrame['update/view/(no mesh)'], { draws: .5, instances: .5, triangles: .5 })
})

test('a draw without the fixture hooks cannot be reported as a full frame', () => {
  const { work } = fixture()
  work.begin()
  assert.throws(() => work.end({}), /--timings/)
  work.begin()
  work.end()
  assert.equal(workloadSummary([], false).draws.p50, null)
})
