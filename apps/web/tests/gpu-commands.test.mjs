import assert from 'node:assert/strict'
import test from 'node:test'
import { afterDraws, compute } from '../src/gpu/commands.ts'
import { DispatchSlots } from '../src/sandbox/light/dispatch.ts'

test('simulation uploads precede every view, graphics computations and copies observe the last draw', () => {
  const events = []
  function encoder(name) {
    return { beginComputePass({ label }) {
      events.push(name, label)
      return { end() { events.push('end') } }
    } }
  }
  const engine = {
    _uploadEncoder: encoder('uploads'), _renderEncoder: encoder('views'),
    _endCurrentRenderPass() { events.push('store draws') },
  }
  compute(engine, { label: 'waves' }, () => events.push('mips'), 'upload')
  compute(engine, { label: 'lighting' }, () => events.push('resolve'))
  // A flush may replace the encoder while the frame id stays constant.
  const next = engine._renderEncoder = encoder('display')
  assert.equal(afterDraws(engine), next)
  assert.throws(() => compute(engine, { label: 'exposure' }, () => { throw Error('bad extent') }), /bad extent/)
  assert.deepEqual(events, ['uploads','waves','mips','end','store draws','views','lighting','resolve','end',
    'store draws','store draws','display','exposure','end'])
})

test('each unsubmitted version owns its constants, even across callbacks or camera cuts', t => {
  const usage = globalThis.GPUBufferUsage
  if (!usage) {
    globalThis.GPUBufferUsage = { UNIFORM: 64, COPY_DST: 8 }
    t.after(() => { delete globalThis.GPUBufferUsage })
  }
  let destroyed = 0
  const engine = {
    _submissionCount: 0, frameId: 0,
    _device: { limits: { minUniformBufferOffsetAlignment: 256 },
      createBuffer: ({ size }) => ({ size, destroy: () => destroyed++ }) },
  }
  const slots = new DispatchSlots(engine, 'view', 4, 2)
  const a = slots.next()
  assert.equal(a.uniforms.size, 272)
  a.data.fill(7)
  const b = slots.next()
  b.data.fill(6)
  engine.frameId++
  const c = slots.next()
  assert.notEqual(c.uniforms, b.uniforms)
  c.data.fill(1)
  assert.equal(a.data[0], 7)
  engine._submissionCount++
  assert.equal(slots.next(), a)
  assert.equal(slots.next(), b)
  slots.dispose()
  assert.equal(destroyed, 3)
})
