// node tests/gpu-uniforms.test.mjs --gpu
import assert from 'node:assert/strict'
import test from 'node:test'
import { withGPU } from './gpu-fixture.mjs'

if (process.argv.includes('--gpu')) test('site world pages preserve visibility and two poses across programs', async t => {
  const report = await withGPU(async () => (await import('/tests/gpu-uniforms-browser.mjs')).worlds(window.fixture))
  t.diagnostic(JSON.stringify(report))
  assert.equal(report.checked, 131 * 2 * 2 * 3)
  assert.ok(report.uploads > 0 && report.uploads <= 12)
})

if (process.argv.includes('--gpu')) for (const native of [false, true])
  test((native ? 'WGSL' : 'Procedural') + ' draws retain their uniforms across alignment, reuse and early submissions', async () => {
    const frames = await withGPU(async native => {
      const { engine, fragment, ShaderLanguage } = window.fixture
      const shader = native ? {
        shaderLanguage: ShaderLanguage.WGSL,
        vertexShader: `
          attribute position: vec2f;
          @vertex
          fn main(input: VertexInputs) -> FragmentInputs {
            vertexOutputs.position = vec4f(vertexInputs.position, 0., 1.);
          }`,
      } : {}
      const width = 193
      const small = await fragment({
        ...shader, width, uniforms: ['payload'], outputs: ['rgba32float'],
        source: native ? `
          uniform payload: vec4f;
          @fragment
          fn main(input: FragmentInputs) -> FragmentOutputs {
            if (floor(fragmentInputs.position.x) != uniforms.payload.x) { discard; }
            fragmentOutputs.color = uniforms.payload;
          }` : `
          precision highp float;
          uniform vec4 payload;
          void main() {
            if (floor(gl_FragCoord.x) != payload.x) discard;
            gl_FragColor = payload;
          }`,
      })
      const large = await fragment({
        ...shader, width, uniforms: ['fields'], outputs: ['rgba32float'],
        source: native ? `
          uniform fields: array<vec4f, 40>;
          @fragment
          fn main(input: FragmentInputs) -> FragmentOutputs {
            if (floor(fragmentInputs.position.x) != uniforms.fields[0].x) { discard; }
            fragmentOutputs.color = vec4f(uniforms.fields[0].xy, uniforms.fields[39].zw);
          }` : `
          precision highp float;
          uniform vec4 fields[40];
          void main() {
            if (floor(gl_FragCoord.x) != fields[0].x) discard;
            gl_FragColor = vec4(fields[0].xy, fields[39].zw);
          }`,
      })
      const create = GPUDevice.prototype.createBuffer, write = GPUQueue.prototype.writeBuffer
      const frames = [], fields = new Float32Array(4 * 40)
      let stats
      GPUDevice.prototype.createBuffer = function (desc) {
        if (desc.label === 'Flight draw uniforms') stats.creates++
        return create.call(this, desc)
      }
      GPUQueue.prototype.writeBuffer = function (buffer, ...args) {
        if (buffer.label === 'Flight draw uniforms') {
          stats.writes++
          stats.bytes += args[3] ?? args[1].byteLength
        }
        return write.call(this, buffer, ...args)
      }
      try {
        for (let epoch = 1; epoch <= 3; epoch++) {
          stats = { creates: 0, writes: 0, bytes: 0, checked: 0 }
          // Bypass cached bind groups after both pipelines ended on a
          // nonzero offset. Slot zero must again bind its own full buffer.
          engine.disableCacheBindGroups = epoch === 2
          engine.beginFrame()
          for (let draw = 0; draw < width; draw++) {
            if (epoch === 2 && draw === 97) engine.flushFramebuffer()
            const x = epoch === 2 ? width - draw - 1 : draw
            small.draw(e => {
              // Alternate a persistent raw-effect context and the wrapper's
              // own context. Each owner also needs temporary slots.
              if (draw % 2 === 1) engine.enableEffect(e)
              e.setFloat4('payload', x, epoch, x * .5, -epoch)
            })
            fields[0] = x
            fields[1] = -epoch
            fields[158] = x * .5
            fields[159] = epoch
            large.draw(e => e.setArray4('fields', fields))
          }
          if (epoch === 3) engine.endFrame()
          for (const [fx, sign] of [[small, 1], [large, -1]]) {
            const pixels = await fx.read()
            for (let x = 0; x < width; x++) {
              const values = pixels.subarray(x * 4, x * 4 + 4)
              if (values[0] !== x || values[1] !== sign * epoch || values[2] !== x * .5 || values[3] !== -sign * epoch)
                throw Error(`Incorrect draw at frame ${epoch} column ${x} sign ${sign}: ${values}`)
              stats.checked++
            }
          }
          if (epoch !== 3) engine.endFrame()
          frames.push(stats)
        }
      } finally {
        GPUDevice.prototype.createBuffer = create
        GPUQueue.prototype.writeBuffer = write
        small.dispose()
        large.dispose()
      }
      return frames
    }, native)
    console.log(frames)
    assert.ok(frames[0].creates > 0 && frames[0].creates < 16)
    for (const [i, frame] of frames.entries()) {
      if (i) assert.equal(frame.creates, 0)
      assert.ok(frame.writes > 0 && frame.writes < 20)
      assert.ok(frame.bytes >= 192 * (16 + 640) && frame.bytes <= 192 * (256 + 768))
      assert.equal(frame.checked, 386)
    }
  })
