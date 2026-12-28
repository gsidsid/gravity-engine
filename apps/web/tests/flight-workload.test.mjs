import test from 'node:test'
import assert from 'node:assert/strict'
import { flightWorkload, workloadSummary, regionSummary } from '../scripts/flight-workload.mjs'

function fixture(countOnly = false, timer, omit) {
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
  return { gl, sent, mesh: new Mesh(), work: measure({ _gl: gl }, Mesh, countOnly, timer, omit) }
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

test('time split draws without reordering or nesting queries and reject partial sums', () => {
  let active = false, polls = 0, closed = false
  const timer = {
    begin(poll) {
      assert.ok(!active)
      if (poll) polls++
      active = true
    },
    end(region) {
      assert.ok(active)
      active = false
      if (region) region.gpuMs = 1.5
    },
    close() { closed = true },
  }
  const { work, gl, mesh, sent } = fixture(false, timer)
  const frames = [{ at: 0 }, { at: 1 }]
  const draw = () => mesh._draw(() => gl.drawArrays(4, 0, 3))
  for (const f of frames) {
    work.begin()
    work.mark('opaque')
    mesh.material.name = 'Mountain ecology'
    draw()
    gl.bindFramebuffer(gl.FRAMEBUFFER, {})
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, 12, {}, 0)
    draw()
    draw()
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    mesh.material.name = 'Contact ecology'
    draw()
    mesh.material.name = 'Canopy'
    draw()
    work.mark('finish')
    draw()
    work.end(f)
  }
  work.close()
  assert.ok(!active && closed)
  assert.equal(polls, 2)
  assert.equal(sent.length, 12)
  assert.deepEqual(frames[0].work.regions.map(r => r.name),
    ['update', 'opaque-other', 'terrain', 'cube', 'terrain', 'canopy', 'finish'])
  delete frames[1].work.regions[4].gpuMs
  const result = regionSummary(frames)
  assert.deepEqual(result.terrain, { samples: 1, missing: 1, p50Ms: 3, p95Ms: 3 })
  assert.equal(result.cube.p50Ms, 1.5)
  assert.equal(result.hull, undefined)
})

test('omission affects only the requested region on the route and counts requested work', () => {
  const { work, gl, mesh, sent } = fixture(false, undefined, 'canopy')
  mesh.material.name = 'Canopy'
  const draw = () => mesh._draw(() => gl.drawArrays(4, 0, 3))
  const f = {}
  draw()
  work.begin()
  work.mark('opaque')
  draw()
  assert.equal(sent.length, 1)
  gl.bindFramebuffer(gl.FRAMEBUFFER, {})
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, 10, {}, 0)
  draw()
  gl.bindFramebuffer(gl.FRAMEBUFFER, null)
  work.mark('finish')
  draw()
  work.end(f)
  draw()
  assert.equal(sent.length, 4)
  assert.equal(f.work.draws, 3)
  assert.equal(f.work.omitted, 1)
})

test('the port isolation keeps transparent draws with the same material', () => {
  const { work, gl, mesh, sent } = fixture(false, undefined, 'terminal')
  mesh.material.name = 'Terminal • shell and glazing'
  const f = {}
  work.begin()
  for (const stage of ['opaque', 'transparent']) {
    work.mark(stage)
    mesh._draw(() => gl.drawElementsInstanced(4, 6, 0, 0, stage === 'opaque' ? 200 : 10))
  }
  work.mark('finish')
  work.end(f)
  assert.equal(f.work.omitted, 1)
  assert.equal(f.work.triangles, 420)
  assert.deepEqual(sent, [['drawElementsInstanced', 4, 6, 0, 0, 10]])
})
