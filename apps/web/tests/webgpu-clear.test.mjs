// node tests/webgpu-clear.test.mjs --gpu [--bench]
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { withGPU } from './gpu-fixture.mjs'

if (process.argv.includes('--gpu'))
  test('one clear preserves sky, foreground, depth and all three byte surfaces', async t => {
    const report = await withGPU(async bench => {
      const { engine, device, Constants, EffectRenderer, EffectWrapper, fragment, read } = window.fixture
      const all = engine.buildTextureLayout([true, true, true, true])
      const one = engine.buildTextureLayout([true, false, false, false])
      const materials = engine.buildTextureLayout([false, true, true, true])
      const quad = new EffectRenderer(engine)
      const paint = new EffectWrapper({ engine, shaderLanguage: window.fixture.ShaderLanguage.WGSL, name: 'Surface probe', fragmentShader: `
        varying vUV: vec2f;
        @fragment
        fn main(input: FragmentInputs) -> FragmentOutputs {
          if (input.vUV.x < .4) { discard; }
          fragmentOutputs.fragData0 = vec4f(input.vUV, 2.75, 0.);
          fragmentOutputs.fragData1 = vec4f(.5, .3, .1, 1.);
          fragmentOutputs.fragData2 = vec4f(.2, 1., .1, .4);
          fragmentOutputs.fragData3 = vec4f(.1, .3, .5, 3./255.);
        }` })
      const sign = new EffectWrapper({ engine, shaderLanguage: window.fixture.ShaderLanguage.WGSL, name: 'Sign probe', fragmentShader: `
        varying vUV: vec2f;
        @fragment
        fn main(input: FragmentInputs) -> FragmentOutputs {
          if (input.vUV.y < .7) { discard; }
          fragmentOutputs.color = vec4f(.25, .625, .125, 1.);
        }` })
      await Promise.all([paint.effect.whenCompiledAsync(), sign.effect.whenCompiledAsync()])
      const reports = []
      async function study(width, height, count = 0) {
        const target = engine.createMultipleRenderTarget({ width, height }, {
          label: 'Surface clear probe', textureCount: 4, types: [Constants.TEXTURETYPE_HALF_FLOAT, 0, 0, 0],
          formats: [5, 5, 5, 5], samplingModes: [1, 1, 1, 1], generateDepthBuffer: true, generateDepthTexture: true,
          depthTextureFormat: Constants.TEXTUREFORMAT_DEPTH32_FLOAT, generateMipMaps: false,
        }, true)
        const gather = single => fragment({
          name: 'Surface clear read', width, height, samplers: ['emission', 'depthMap'], outputs: ['rgba16float'],
          source: `
            var emission: texture_2d<f32>;
            var depthMap: texture_depth_2d;
            @fragment
            fn main(input: FragmentInputs) -> FragmentOutputs {
              let q = vec2i(input.position.xy);
              let drawn = textureLoad(emission, q, 0);
              let color = ${single ? 'select(drawn.rgb, -drawn.rgb, drawn.a < 0.)' : 'drawn.rgb'};
              fragmentOutputs.color = vec4f(color, textureLoad(depthMap, q, 0));
            }`,
        })
        const [ordinary, combined] = await Promise.all([gather(false), gather(true)])
        let c = { r: .002, g: .006, b: .014, a: 1 }
        function render(single) {
          engine.bindFramebuffer(target)
          engine.bindAttachments(all)
          engine.setColorWrite(true)
          engine.setDepthWrite(true)
          if (single) engine.clearAttachments({ r: -c.r, g: -c.g, b: -c.b, a: -1 }, all, true, true)
          else {
            engine.clearAttachments({ r: 0, g: 0, b: 0, a: 0 }, materials, true, false)
            engine.clearAttachments(c, one, true, true)
          }
          engine.wipeCaches(true)
          quad.setViewport()
          for (const wrapper of [paint, sign]) {
            engine.bindAttachments(wrapper === paint ? all : one)
            quad.applyEffectWrapper(wrapper)
            engine.setDepthBuffer(true)
            engine.setDepthWrite(true)
            engine.setDepthFunctionToLessOrEqual()
            quad.draw()
          }
          engine.unBindFramebuffer(target)
          ;(single ? combined : ordinary).draw(effect => {
            effect._bindTexture('emission', target.textures[0])
            effect._bindTexture('depthMap', target.depthStencilTexture)
          })
        }
        const summary = { width, height, pairs: [] }
        if (!count) {
          async function record(single) {
            const proto = GPUCommandEncoder.prototype
            const start = proto.beginRenderPass
            const loads = []
            proto.beginRenderPass = function (pass) {
              if (pass.colorAttachments.length === 4)
                loads.push([...pass.colorAttachments.map(c => c.loadOp), pass.depthStencilAttachment.depthLoadOp])
              return start.call(this, pass)
            }
            try {
              engine.beginFrame()
              render(single)
              engine.endFrame()
            } finally {
              proto.beginRenderPass = start
            }
            const color = await (single ? combined : ordinary).read()
            const maps = []
            for (const tex of target.textures.slice(0, 4)) maps.push(await read(tex))
            return { loads, color, maps }
          }
          summary.pixels = summary.sky = summary.material = summary.sign = summary.errors = 0
          for (c of [c, { r: 0, g: 1, b: 2.5, a: 1 }]) {
            const before = await record(false), after = await record(true)
            summary.before = before.loads
            summary.after = after.loads
            for (let i = 0; i < before.color.length; i++) {
              if (before.color[i] !== after.color[i]) summary.errors++
              for (let k = 1; k < 4; k++) if (before.maps[k][i] !== after.maps[k][i]) summary.errors++
              if ((i & 3) !== 3) continue
              summary.pixels++
              if (after.maps[0][i] === -1) {
                summary.sky++
                if (before.color[i] !== 1 || before.maps[0][i] !== 1 || after.maps[3][i] !== 0) summary.errors++
              } else if (after.maps[0][i] === 1) summary.sign++
              else if (after.maps[0][i] === 0 && after.maps[3][i] === 3) summary.material++
              else summary.errors++
            }
          }
        } else {
          const batch = async single => {
            await device.queue.onSubmittedWorkDone()
            engine.beginFrame()
            const start = performance.now()
            for (let j = 0; j < count; j++) render(single)
            engine.endFrame()
            await device.queue.onSubmittedWorkDone()
            return (performance.now() - start) / count
          }
          await batch(false)
          await batch(true)
          for (let i = 0; i < 10; i++) {
            const first = await batch(i % 2 === 1), second = await batch(i % 2 === 0)
            summary.pairs.push(i % 2 ? [second, first] : [first, second])
          }
          const median = a => { a.sort((x, y) => x - y); return (a[4] + a[5]) / 2 }
          summary.oldMs = median(summary.pairs.map(p => p[0]))
          summary.newMs = median(summary.pairs.map(p => p[1]))
          summary.savingMs = median(summary.pairs.map(([a, b]) => a - b))
          summary.wins = summary.pairs.filter(([a, b]) => a > b).length
        }
        reports.push(summary)
        ordinary.dispose()
        combined.dispose()
        target.dispose()
      }
      await study(137, 81)
      if (bench) {
        await study(1280, 720, 32)
        await study(1920, 1080, 32)
      }
      paint.dispose()
      sign.dispose()
      quad.dispose()
      return reports
    }, process.argv.includes('--bench'))
    t.diagnostic(JSON.stringify(report))
    const [proof] = report
    assert.equal(proof.errors, 0)
    assert.equal(proof.pixels, 137 * 81 * 2)
    assert.ok(Math.min(proof.sky, proof.sign, proof.material) > proof.pixels * .1)
    assert.equal(proof.before.length, 2)
    assert.deepEqual(proof.after, [Array(5).fill('clear')])
  })
