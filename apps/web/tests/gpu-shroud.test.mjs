// node tests/gpu-shroud.test.mjs --gpu
import assert from 'node:assert/strict'
import test from 'node:test'
import { withGPU } from './gpu-fixture.mjs'

if (process.argv.includes('--gpu'))
  test('only hot or humid air ahead of opaque surfaces alters the frame around the hull', async (t) => {
    const stats = await withGPU(async () => {
      const { flatDepth } = await import('/tests/gpu-depth-browser.mjs')
      const { shroudShader, minglesShader } = await import('/src/sandbox/light/shroud.wgsl.ts')
      const {
        fragment,
        scene,
        Constants: C,
        Matrix,
        RawTexture,
        RawTexture3D,
        ShaderLanguage,
      } = window.fixture
      const width = 63,
        height = 45
      const screen = { width, height, outputs: ['rgba16float'], shaderLanguage: ShaderLanguage.WGSL }
      const air = await fragment({
        ...screen,
        source: shroudShader,
        uniforms: [
          'lens',
          'clip',
          'observer',
          'low',
          'extent',
          'ahead',
          'sunLight',
          'skyLight',
          'toShip',
          'air',
          'heat',
          'frame',
        ],
        samplers: ['depthMap', 'hull'],
      })
      const final = await fragment({ ...screen, source: minglesShader, samplers: ['lit', 'air'] })
      const lit = RawTexture.CreateRGBATexture(
        new Uint8Array(width * height * 4).fill(97),
        width,
        height,
        scene,
        false,
        false,
        1,
      )
      const open = flatDepth(window.fixture, width, height, 1)
      const wall = flatDepth(window.fixture, width, height, 0)
      const field = new Uint8Array(32 ** 3)
      for (let i = 0; i < field.length; i++) {
        const x = ((i % 32) - 15.5) * 0.25,
          y = (((i >> 5) % 32) - 15.5) * 0.25,
          z = ((i >> 10) - 15.5) * 0.25
        field[i] = Math.min(255, Math.max(0, Math.hypot(x * 0.6, y, z) - 1) * 32)
      }
      const hull = new RawTexture3D(
        field,
        32,
        32,
        32,
        C.TEXTUREFORMAT_R,
        scene,
        false,
        false,
        C.TEXTURE_BILINEAR_SAMPLINGMODE,
      )
      hull.wrapU = hull.wrapV = hull.wrapR = C.TEXTURE_CLAMP_ADDRESSMODE
      const report = []
      for (const [shock, vapour, depth] of [
        [0, 0, open],
        [0.9, 0, open],
        [0, 1, open],
        [0.9, 1, wall],
      ]) {
        air.draw(
          (e) => {
            e._bindTexture('depthMap', depth.depthStencilTexture)
            e.setTexture('hull', hull)
            e.setFloat4('lens', 0.7, 0.5, 0, 0).setFloat2('clip', 0.1, 200)
            e.setMatrix('observer', Matrix.Translation(0, 0, 13))
            e.setMatrix('toShip', Matrix.Identity())
            e.setFloat3('low', -4, -4, -4).setFloat3('extent', 8, 8, 8).setFloat3('ahead', 1, 0, 0)
            e.setFloat3('sunLight', 3, 3, 2).setFloat3('skyLight', 0.3, 0.33, 0.37)
            e.setFloat4('air', 3, shock, vapour, 0.3).setFloat('heat', 0.9).setFloat('frame', 3)
          },
          { clear: [0, 0, 0, 1] },
        )
        final.draw((e) => {
          e.setTexture('air', air.textures[0])
          e.setTexture('lit', lit)
        })
        const radiance = await air.read(),
          result = await final.read()
        let changed = 0,
          transmitted = 1,
          peak = 0,
          error = 0
        for (let i = 0; i < result.length; i += 4) {
          const trans = radiance[i + 3]
          transmitted = Math.min(transmitted, trans)
          peak = Math.max(peak, radiance[i])
          if (Math.abs(result[i] - 97 / 255) > 0.001) changed++
          error = Math.max(error, Math.abs(result[i + 3] - 97 / 255))
          for (let j = i; j < i + 3; j++) {
            const expected = ((97 / 255) ** 2.2 * trans + radiance[j]) ** (1 / 2.2)
            error = Math.max(error, Math.abs(result[j] - expected))
          }
        }
        report.push({ changed, transmitted, peak, error })
      }
      return report
    })
    t.diagnostic(JSON.stringify(stats))
    const [cold, hot, damp, hidden] = stats
    for (const test of stats) assert.ok(test.error !== null && test.error < 0.003)
    assert.equal(cold.changed, 0)
    assert.deepEqual(hidden, cold)
    assert.ok(hot.changed > 80 && hot.peak > 0.1)
    assert.equal(hot.transmitted, 1)
    assert.ok(damp.changed > 80 && damp.transmitted < 0.95)
  })
