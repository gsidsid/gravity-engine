import assert from 'node:assert/strict'
import test from 'node:test'
import { withGPU } from '../../../tests/gpu-fixture.mjs'

// node apps/web/src/sandbox/ocean/surface-gpu.test.mjs --gpu
if (process.argv.includes('--gpu'))
  test('open water submits both wave stages and writes the liquid material channels', async () => {
    const result = await withGPU(async () => {
      const { engine, scene, Matrix, fragment, VertexBuffer, RawTexture, Constants } = window.fixture
      const { vertexSource, fragmentSource, shaderLanguage } = await import('/src/sandbox/ocean/surface.ts')
      const { fall } = await import('/src/sandbox/land/curve.ts')
      const samplers = ['long_', 'middle_', 'fine_', 'pattern', 'coast', 'washMap', 'terrain', 'shelf', 'shallows']
      const fx = await fragment({
        name: 'Open water', vertexShader: vertexSource, source: fragmentSource,
        width: 16, height: 16, shaderLanguage, samplers,
        uniforms: ['curvature', 'world', 'worldViewProjection', 'cameraPosition', 'sun', 'seaState', 'surf',
          'airflow', 'body', 'absorbs', 'scatters', 'bed', 'detailGrain', 'impact', 'interiorDepth'],
        outputs: ['rgba16float', 'rgba8unorm', 'rgba8unorm', 'rgba8unorm'],
      })
      // A flat bathymetric survey out of chart, neutral spectral slopes and
      // a square through the origin. Supply true XYZ data to the flight shader.
      const texel = RawTexture.CreateRGBATexture(new Uint8Array([128, 128, 128, 0]), 1, 1, scene,
        false, false, Constants.TEXTURE_BILINEAR_SAMPLINGMODE)
      const position = new VertexBuffer(engine, [16, 0, 16, -16, 0, 16, -16, 0, -16, 16, 0, -16],
        'position', false, false, 3)
      const indices = engine.createIndexBuffer([0, 1, 2, 0, 2, 3])
      const projection = Matrix.FromArray([1/16, 0, 0, 0, 0, 0, 0, 0, 0, 1/16, 0, 0, 0, 0, .5, 1])
      fx.draw(effect => {
        engine.bindBuffers({ position }, indices, effect)
        for (const name of samplers) effect.setTexture(name, texel)
        effect.setFloat('curvature', fall(1)).setMatrix('world', Matrix.Identity()).setMatrix('worldViewProjection', projection)
        effect.setFloat3('cameraPosition', 0, 100, 0).setFloat3('sun', 0, 1, 0)
        effect.setFloat4('seaState', 1, 2, 8, 0).setFloat4('surf', 6, .25, 9.81, 5)
        effect.setFloat2('airflow', 7, 2).setFloat4('body', .004, .002, .001, 1.333)
        effect.setFloat3('absorbs', .3, .08, .04).setFloat3('scatters', .01, .035, .05)
        effect.setFloat3('bed', .21, .34, .44).setFloat('detailGrain', .001)
        effect.setFloat4('impact', 0, 0, 0, 100).setFloat('interiorDepth', 0)
      })
      const colour = await fx.read(0), normals = await fx.read(1), base = await fx.read(2), meta = await fx.read(3)
      const kinds = [...new Set(meta.filter((_, i) => i % 4 === 3))]
      position.dispose()
      engine._releaseBuffer(indices)
      fx.dispose()
      return { kinds, finite: colour.every(Number.isFinite), normal: normals.some(Boolean), base: base.some(Boolean) }
    })
    assert.ok(result.finite && result.normal && result.base, JSON.stringify(result))
    assert.ok(result.kinds.includes(5) && result.kinds.every(k => k === 5 || k === 6), JSON.stringify(result))
  })

if (process.argv.includes('--gpu'))
  test('exhaust foam keeps resolved flecks and converges to the moving broad streaks', async () => {
    const result = await withGPU(async () => {
      const { fragment } = window.fixture
      const { wakeStreak } = await import('/src/sandbox/ocean/foam.wgsl.ts')
      const fx = await fragment({
        name: 'Wake footprint', width: 256, outputs: ['rgba32float'],
        // Sweep a known signal through the actual filter. The reference
        // uses the five original samples at the same phase and direction.
        source: `
          fn value(p: vec2f) -> f32 { return .5+.48*sin(dot(p,vec2f(.89,-1.1))); }
          ${wakeStreak}
          @fragment
          fn main(input: FragmentInputs) -> FragmentOutputs {
            let q = vec2f(input.position.x*.037,2.1);
            let a = vec2f(.6,.8);
            let broad = .24*(value(q*2.1)+value((q+a*.3)*2.1)+value((q+a*.6)*2.1));
            let fine = .14*(value(q*9.)+value((q+a*.09)*9.));
            let near = wakeStreak(q,a,.01);
            let mid = wakeStreak(q,a,.6/9.);
            let far = wakeStreak(q,a,.17);
            fragmentOutputs.color = vec4f(near-(broad+fine),mid-.5*(near+far),far-(broad+.14),far);
          }`,
      })
      try {
        fx.draw(() => {})
        const values = await fx.read()
        let error = 0, low = 1, high = 0
        for (let i = 0; i < values.length; i += 4) {
          error = Math.max(error, Math.abs(values[i]), Math.abs(values[i + 1]), Math.abs(values[i + 2]))
          low = Math.min(low, values[i + 3])
          high = Math.max(high, values[i + 3])
        }
        return { error, range: high - low }
      } finally {
        fx.dispose()
      }
    })
    assert.ok(result.error < 1e-5 && result.range > .5, JSON.stringify(result))
  })
