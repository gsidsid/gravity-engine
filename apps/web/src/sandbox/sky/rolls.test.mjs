import assert from 'node:assert/strict'
import { withGPU } from '../../../tests/gpu-fixture.mjs'
import test from 'node:test'
import { cloudGround } from './water.wgsl.ts'

// node apps/web/src/sandbox/sky/rolls.test.mjs --gpu
if (process.argv.includes('--gpu'))
  test('cloud streets have a wind direction but no single spacing across the chart', async () => {
    const cases = await withGPU(async ground => {
      const { scene, fragment } = window.fixture
      const { createCloudscape } = await import('/src/sandbox/sky/cloudscape.ts')
      const size = 192
      const clouds = createCloudscape(scene)
      for (let i = 0; !clouds.ready && i < 3000; i++) await new Promise(r => setTimeout(r, 10))
      if (!clouds.ready) throw Error('Cloud generation did not finish')
      const fx = await fragment({
        width: size, height: size, samplers: ['cloudMap'], uniforms: ['lens', 'cloudBody', 'cloudStyle', 'cloudKind'],
        shaderLanguage: window.fixture.ShaderLanguage.WGSL,
        source: `
          uniform lens: vec2f;
          ${ground}
          @fragment
          fn main(input: FragmentInputs) -> FragmentOutputs {
            // 31.4 km with the wind vertical. The old 1.96 km stripes
            // repeated exactly sixteen times horizontally.
            let wind = normalize(vec2f(.83,.5578));
            let p = fragmentInputs.position.xy/${size}.-.5;
            let q = uniforms.lens+31.4159265*(p.x*vec2f(-wind.y,wind.x)+p.y*wind);
            let shadow = 1.-cloudShade(vec3f(q.x,0.,q.y),vec3f(0.,1.,0.));
            let front = frontOf(uniforms.cloudStyle,uniforms.cloudBody.z);
            fragmentOutputs.color=vec4f(ground(q,front).x,shadow,0.,1.);
          }`,
      })
      function measure(data, channel) {
        let sum = 0, squares = 0, along = 0, across = 0
        const columns = new Float64Array(size)
        for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
          const i = 4 * (y * size + x) + channel, v = data[i]
          columns[x] += v
          sum += v
          squares += v * v
          if (x) across += Math.abs(v - data[i - 4])
          if (y) along += Math.abs(v - data[i - 4 * size])
        }
        // The largest fraction of field variance in any periodic row
        // between 1 and 4 kilometres. A single pure sine gives one.
        let peak = 0
        for (let k = 8; k <= 32; k++) {
          let a = 0, b = 0
          for (let x = 0; x < size; x++) {
            const phase = 2 * Math.PI * k * x / size
            a += columns[x] * Math.cos(phase)
            b += columns[x] * Math.sin(phase)
          }
          peak = Math.max(peak, 2 * (a * a + b * b) / (size * size * squares - sum * sum))
        }
        return { peak, ratio: across / along, mean: sum / (255 * size * size) }
      }
      // Launch weather and approximate advected positions at about 19 km
      // on the F1 and C4 return flights, then a weather scale transition.
      async function observe(x, z, span, cover, rolls) {
        function field(scale) {
          fx.draw(e => {
            e.setFloat2('lens', x, z)
            e.setFloat4('cloudBody', 2, 3, cover, .8)
            e.setFloat4('cloudStyle', 1.1, scale, .5, 22)
            e.setFloat4('cloudKind', rolls, 0, 0, 0)
            e.setTexture('cloudMap', clouds.map)
          })
          return fx.read()
        }
        const pixels = await field(span)
        const a = await field(1.698), b = await field(1.702)
        let jump = 0
        for (let i = 0; i < a.length; i++) jump = Math.max(jump, Math.abs(a[i] - b[i]))
        return { bank: measure(pixels, 0), shadow: measure(pixels, 1), jump }
      }
      const cases = [await observe(-380.077, 1879.505, 1.971, .856, .634), await observe(709.885, -617.974, .366, .313, .599)]
      fx.dispose()
      return cases
    }, cloudGround)
    for (const { bank, shadow, jump } of cases) {
      for (const field of [bank, shadow]) {
        assert.ok(field.peak < .04, JSON.stringify(field))
        assert.ok(field.ratio > 1.2 && field.ratio < 4, JSON.stringify(field))
      }
      assert.ok(jump <= 1, `weather scale changed the field by ${jump} bytes`)
    }
    assert.ok(cases[0].bank.mean > .25 && cases[0].bank.mean < .37)
    assert.ok(cases[1].bank.mean > .07 && cases[1].bank.mean < .16)
  })
