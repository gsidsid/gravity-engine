import assert from 'node:assert/strict'
import { test } from 'node:test'
import { runInNewContext } from 'node:vm'
import { witness } from './gpu-fault-page.mjs'
import { faultSummary } from './gpu-fault.mjs'

function scene(arm) {
  const calls = [], timers = [], tickets = []
  let lost = false, callback, drains = 0
  const gl = {
    LINK_STATUS: 9, TIMEOUT_EXPIRED: 1, ALREADY_SIGNALED: 2, CONDITION_SATISFIED: 3,
    getExtension: () => null, getParameter: () => 'mock', isContextLost: () => lost,
    shaderSource() {}, attachShader() {}, useProgram() {}, linkProgram() {},
    getProgramParameter: p => p.linked, getProgramInfoLog: () => '', getUniformLocation: () => null,
    drawElements: (...args) => calls.push(['draw', ...args]),
    bufferSubData: (...args) => calls.push(['upload', ...args]),
    fenceSync() { const ticket = {}; tickets.push(ticket); return ticket },
    clientWaitSync: t => t.done ? 2 : 1, deleteSync() {}, flush() {},
  }
  class Canvas {
    id = 'space'
    dataset = { state: 'preparing' }
    getContext() { return gl }
    addEventListener(k, fn) { if (k === 'webglcontextlost') callback = fn }
  }
  const window = {}
  const drain = () => () => { drains++ }
  runInNewContext('(' + witness + ')(arm,drain)', { window, arm, drain, HTMLCanvasElement: Canvas,
    performance, setTimeout(fn) { timers.push(fn); return 1 } })
  const canvas = new Canvas()
  canvas.getContext('webgl2')
  const p = {}, shader = {}
  gl.shaderSource(shader, '#define SHADER_NAME fragment:terrain\n#define TILED\n')
  gl.attachShader(p, shader)
  gl.linkProgram(p)
  gl.useProgram(p)
  return { gl, p, calls, timers, tickets, log: window.__fault, drains: () => drains,
    frame() { window.__afterFlightFrame({ canvas }) },
    lose() { lost = true; callback({ statusMessage: 'failure' }) } }
}

test('diagnostic arms preserve draws, including one-triangle rehearsal and later full layout', () => {
  const expected = []
  for (const arm of ['stock', 'trace', 'split', 'drain']) {
    const s = scene(arm)
    for (const count of [3, 30, 30]) s.gl.drawElements(4, count, 2, 0)
    s.frame()
    if (arm === 'stock') expected.push(...s.calls)
    assert.deepEqual(s.calls, expected)
    assert.equal(s.log.groups.filter(g => g.first).length, arm === 'stock' ? 0 : 2)
    assert.equal(s.tickets.length, arm === 'split' ? 4 : 0)
    assert.equal(s.drains(), arm === 'drain' ? 4 : 0)
  }
})

test('native retirement only covers commands up to the fence, including subsequent uploads and unsubmitted groups', () => {
  const s = scene('trace')
  const t = s.gl.fenceSync()
  s.gl.drawElements(4, 12, 2, 0)
  s.gl.bufferSubData(1, 0, new Float32Array(12), 2, 3)
  t.done = true
  s.gl.clientWaitSync(t, 0, 0)
  s.lose()
  const r = faultSummary(s.log)
  assert.equal(r.retired, 1)
  assert.equal(r.operations, 2)
  assert.equal(r.firstPending.shader.name, 'terrain')
  assert.equal(r.outstanding, 2)
  assert.equal(s.log.groups.at(-1).bytes, 12)
})

test('an unobserved or timed-out asynchronous fence is never reported as retired', () => {
  const s = scene('split')
  s.gl.drawElements(4, 12, 2, 0)
  assert.equal(s.log.retired, 0)
  s.tickets[0].done = true
  s.timers.shift()()
  assert.equal(s.log.retired, 1)
  s.lose()
  assert.equal(faultSummary(s.log).operations, 1)
})

test('an optimized-out uniform is distinct from an empty log on a rejected link', () => {
  const s = scene('trace')
  for (const linked of [true, false]) {
    s.p.linked = linked
    s.gl.getProgramParameter(s.p, 9)
    s.gl.getProgramInfoLog(s.p)
    s.gl.getUniformLocation(s.p, 'sun')
    s.gl.getUniformLocation(s.p, 'moon')
  }
  s.lose()
  assert.deepEqual(Array.from(s.log.events, e => e.event), ['context', 'unlinked', 'programLog', 'unlinkedUniform', 'failure'])
  assert.equal(s.log.events[3].detail.lost, false)
  assert.equal(s.log.events[2].detail.length, 0)
})
