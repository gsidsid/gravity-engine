// node tests/dust-filter.test.mjs --gpu
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { withGPU } from './gpu-fixture.mjs'

if (process.argv.includes('--gpu')) test('dust and swept ground interpolate the same wrapped RGBA32F plots without optional features', async t => {
  const reports = await withGPU(async () => {
    const { open } = await import('/tests/gpu-fixture-browser.mjs')
    const { plotDefines, plotSampling } = await import('/src/sandbox/particles/plots.ts')

    async function run(portable) {
      // Request a real unfilterable device even when the host offers filtering.
      // Leave the engine's caps, sampler setup and validation untouched.
      const request = GPUAdapter.prototype.requestDevice
      if (portable) GPUAdapter.prototype.requestDevice = function (options) {
        return request.call(this, { ...options,
          requiredFeatures: [...options.requiredFeatures].filter(f => f !== 'float32-filterable') })
      }
      let fixture
      try {
        fixture = await open({ flight: true, width: 161, height: 161 })
      } finally { GPUAdapter.prototype.requestDevice = request }
      const { scene, engine, fragment, RawTexture, Constants, device } = fixture
      const native = device.features.has('float32-filterable')
      const n = 80
      const field = new Float32Array(n * n * 4), tint = new Float32Array(field.length)
      for (let k = 0; k < n * n; k++) {
        const x = k % n, y = Math.floor(k / n)
        field.set([x % 5 - 2 + (y % 3 - 1) / 2, (x + y) % 2, 1, (y % 4) / 4], 4 * k)
        tint.set([(x % 8) / 8, y / 128, (x + 3 * y) % 2, x / 64], 4 * k)
      }
      function sheet(data) {
        const map = new RawTexture(data, n, n, Constants.TEXTUREFORMAT_RGBA,
          scene, false, false, Constants.TEXTURE_BILINEAR_SAMPLINGMODE, Constants.TEXTURETYPE_FLOAT)
        map.wrapU = map.wrapV = Constants.TEXTURE_WRAP_ADDRESSMODE
        return map
      }
      const land = sheet(field), tone = sheet(tint)
      const fx = await fragment({
        width: 161, height: 161, outputs: ['rgba32float', 'rgba32float'],
        defines: plotDefines(engine), samplers: ['landMap', 'toneMap', 'land'],
        shaderLanguage: fixture.ShaderLanguage.WGSL,
        source: `
          var landMapSampler: sampler;
          var landMap: texture_2d<f32>;
          var toneMapSampler: sampler;
          var toneMap: texture_2d<f32>;
          var landSampler: sampler;
          var land: texture_2d<f32>;
          ${plotSampling}
          @fragment
          fn main(input: FragmentInputs) -> FragmentOutputs {
            let uv = (floor(input.position.xy)-80.)/64.;
            let ground = plotAt(land,landSampler,uv);
            fragmentOutputs.fragData0 = vec4f(plotAt(landMap,landMapSampler,uv).x,ground.x,ground.w,
              textureSampleLevel(landMap,landMapSampler,uv,0.).x);
            fragmentOutputs.fragData1 = plotAt(toneMap,toneMapSampler,uv);
          }`,
      })
      fx.draw(effect => {
        effect.setTexture('landMap', land)
        effect.setTexture('land', land)
        effect.setTexture('toneMap', tone)
      })
      const heights = await fx.read(), colours = await fx.read(1)
      // Independent site coordinates span -1.25 to +1.25 turns, including
      // both seams, texel centres and each quarter of the four-metre plots.
      const wrap = i => ((i % n) + n) % n
      let worst = 0, oldWorst = 0, oldMisses = 0
      for (let k = 0; k < heights.length; k += 4) {
        const x = ((k / 4) % 161 - 80) * n / 64 - .5
        const y = (Math.floor(k / 4 / 161) - 80) * n / 64 - .5
        const i = Math.floor(x), j = Math.floor(y)
        function at(data, lane) {
          let sum = 0
          for (const a of [i, i + 1]) for (const b of [j, j + 1])
            sum += (1 - Math.abs(a - x)) * (1 - Math.abs(b - y)) * data[(wrap(a) + n * wrap(b)) * 4 + lane]
          return sum
        }
        const h = at(field, 0), old = Math.abs(heights[k + 3] - h)
        oldWorst = Math.max(oldWorst, old)
        if (old > .9) oldMisses++
        worst = Math.max(worst, Math.abs(heights[k] - h), Math.abs(heights[k + 1] - h),
          Math.abs(heights[k + 2] - at(field, 3)))
        for (let l = 0; l < 4; l++) worst = Math.max(worst, Math.abs(colours[k + l] - at(tint, l)))
      }
      fx.dispose()
      land.dispose()
      tone.dispose()
      await fixture.finish()
      return { native, samples: heights.length / 4, oldMisses, oldWorst, worst }
    }

    const initial = await run(false)
    return initial.native ? [initial, await run(true)] : [initial]
  }, undefined, { autoOpen: false })
  t.diagnostic(JSON.stringify(reports))
  assert.equal(reports.at(-1).native, false)
  for (const report of reports) {
    assert.equal(report.samples, 161 * 161)
    assert.ok(report.worst < 1e-5)
    if (report.native) assert.ok(report.oldWorst < 1e-5)
    else assert.ok(report.oldMisses > 0, 'The old sampler should miss the .9 m swept-ground threshold')
  }
})
