import assert from 'node:assert/strict'
import { withGPU } from '../../../tests/gpu-fixture.mjs'
import test from 'node:test'

// node apps/web/src/sandbox/aloft/occlusion.test.mjs --gpu
if (process.argv.includes('--gpu'))
  test('orbital banks yield only the covered rays and keep local sunlight during chart arrival', async () => {
    const samples = await withGPU(async () => {
      const { banksOnly, bankOnlyUniforms } = await import('/src/sandbox/aloft/banks.wgsl.ts')
      const { cloudUniforms, cloudSamplers } = await import('/src/sandbox/sky/cloudscape.ts')
      const { scene, fragment, RawTexture, RawTexture3D, Matrix, Constants } = window.fixture
      const fx = await fragment({
        shaderLanguage: window.fixture.ShaderLanguage.WGSL,
        source: banksOnly, outputs: ['rgba8unorm', 'rgba8unorm'],
        uniforms: [...new Set(['fromScreen', ...bankOnlyUniforms, ...cloudUniforms])],
        samplers: [...cloudSamplers, 'skyMap'],
      })
      // Hold all fields dense so any accidental hole at the boundary is measurable.
      const texel = new Uint8Array(4).fill(220)
      const field = data => {
        const texture = RawTexture.CreateRGBATexture(data, data.length / 4, 1, scene,
          false, false, Constants.TEXTURE_NEAREST_SAMPLINGMODE)
        texture.wrapU = texture.wrapV = Constants.TEXTURE_WRAP_ADDRESSMODE
        return texture
      }
      const base = new RawTexture3D(texel, 1, 1, 1, Constants.TEXTUREFORMAT_RGBA, scene, false, false)
      let map = field(texel), sky
      const identity = [1, 0, 0, 0, 1, 0, 0, 0, 1]
      let axes = identity, sun = [0, 1, 0], advection = [0, 0, 0]
      let body = [.88, 4.81, .95, .53], style = [1.12, 1.04, .36, 9.5]
      let report = [0, 0, 0, 0]
      async function sample(km, tilt, local, chart, radius, east = 0) {
        fx.draw(e => {
          e.setTexture('cloudBase', base)
          e.setTexture('cloudFine', base)
          e.setTexture('cloudMap', map)
          e.setTexture('skyMap', sky ?? map)
          e.setArray3('globeAxes', axes).setFloat3('sun', ...sun).setFloat('finest', .0007)
          e.setFloat3('advection', ...advection).setFloat4('cloudReport', ...report)
          e.setFloat4('cloudBody', ...body).setFloat4('cloudStyle', ...style)
          if (sky) {
            e.setFloat('cloudSteps', 72).setFloat('cloudReady', 1).setFloat('cloudBend', .0005)
            e.setFloat4('cloudLook', 1, 0, 1.9, .35).setFloat4('cloudDeck', 1, 4, .1, .035)
            e.setFloat3('climate', .9, .74, 1.7)
          }
          e.setFloat('planetKm', radius)
          e.setFloat('height', 1000 * (Math.hypot(radius + km, east) - radius))
          e.setFloat3('center', -east / radius, -1 - km / radius, 0)
          e.setFloat2('cloudOrigin', east + 1.55, 0)
          e.setFloat('closeBy', local).setFloat('bankFade', chart)
          e.setMatrix('fromScreen', Matrix.FromArray([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, tilt, -1, 0, 1]))
        })
        const light = await fx.read(0), seat = await fx.read(1)
        return { cloud: 255 - light[3], ice: seat[1], shadow: 255 - seat[2] }
      }
      // At 26 km the two slanted rays reach the low cloud beyond the 40 km
      // handoff. Only the second also meets ice beyond that distance.
      const dense = []
      for (const r of [1000, 6371]) dense.push([
        await sample(26, 0, 1, 1, r), await sample(26, 1.55, 1, 1, r), await sample(26, 2.3, 1, 1, r),
        await sample(26, 0, .5, 1, r), await sample(26, 0, .5, 0, r),
      ])
      // Keep the same clear column as the lens climbs out of the local
      // sky, then move the lens 81 km east and look back at it. The
      // global chart must still own the weather 210 km away.
      body = [.88, 4.81, 0, .53]
      axes = [0, 1, 0, -1, 0, 0, 0, 0, 1]
      const reports = []
      for (const r of [1000, 6371]) {
        const out = () => sample(90, 0, 0, 1, r, 210)
        const here = () => sample(90, -.9, 0, 1, r, 81)
        const distant = await out(), natural = await here()
        report = [0, .8, 0, 1]
        const cleared = [await here()]
        for (const h of [28, 32, 36, 40, 44]) cleared.push(await sample(h, 0, (44 - h) / 16, 1, r))
        const outer = await out()
        report = [0, .8, 0, 0]
        reports.push({ distant, natural, cleared, outer, restored: await here() })
      }
      axes = identity
      // A narrow cloud stripe. From sea level the beam crosses the deck
      // at x = 1.55 - 1.25 + (2.7 + .12) * 4/3 = 4.06 km. Zooming east
      // and looking back at that same patch of sea must keep it in shade.
      const stripe = new Uint8Array(128 * 4)
      for (let i = 0; i < 128; i++) stripe.set([i === 8 ? 255 : 0, 128, 255, 0], 4 * i)
      map = field(stripe)
      sun = [.8, .6, 0]
      advection = [1.25, 0, 0]
      style = [1.1, .85, 0, 20]
      body = [2.7, 3.7, .95, .53]
      const shade = await sample(6, 0, 1, 1, 1000)
      const zoom = await sample(11, -5 / 11, 1, 1, 1000, 5)
      const beside = await sample(6, .15, 1, 1, 1000)
      body = [1, 2, .95, .53]
      const lower = await sample(6, 0, 1, 1, 1000)

      // A single patch of local cloud on an otherwise clear planet.
      // Looking down the same column must keep it after the low pass
      // retires. Moving the air shifts both its head and its shadow.
      sky = field(new Uint8Array(4))
      const patch = new Uint8Array(32 * 4)
      patch.fill(255, 0, 4)
      patch.fill(255, 31 * 4)
      map = field(patch)
      body = [1, 5, .9, .6]
      sun = [0, 1, 0]
      advection = [1.55, 0, 0]
      const heights = []
      for (const h of [45, 48, 57, 70, 79]) heights.push(await sample(h, 0, 0, 1, 1000))
      const viewed = await sample(60, -10 / 57, 0, 1, 1000, 10)
      const gap = await sample(60, 0, 0, 1, 1000, 10)
      const distant = await sample(215, 0, 0, 1, 1000)
      advection = [11.55, 0, 0]
      const moved = await sample(60, 0, 0, 1, 1000, 10)
      const left = await sample(60, 0, 0, 1, 1000)
      fx.dispose()
      return { dense, reports, shade, zoom, beside, lower, heights, viewed, gap, distant, moved, left }
    })
    for (const [local, rim, grazing, partial, loading] of samples.dense) {
      assert.equal(local.cloud + local.ice, 0)
      assert.ok(Math.abs(local.shadow - 255 * .78) < 1)
      assert.ok(rim.cloud > 0 && rim.ice === 0)
      assert.ok(grazing.cloud > 0 && grazing.ice > 0)
      assert.ok(partial.cloud > 0 && partial.ice > 0)
      assert.equal(loading.cloud + loading.ice, 0)
      assert.ok(Math.abs(2 * loading.shadow - local.shadow) <= 1)
    }
    for (const { distant, natural, cleared, outer, restored } of samples.reports) {
      for (const v of [natural, distant]) assert.ok(v.cloud > 0 && v.ice > 0 && v.shadow > 0)
      for (const v of cleared) assert.deepEqual(v, { cloud: 0, ice: 0, shadow: 0 })
      assert.deepEqual(outer, distant)
      assert.deepEqual(restored, natural)
    }
    assert.equal(samples.shade.shadow, samples.dense[0][0].shadow)
    assert.equal(samples.zoom.shadow, samples.shade.shadow)
    assert.equal(samples.beside.shadow, 0)
    assert.equal(samples.lower.shadow, 0)
    for (const bank of [...samples.heights, samples.viewed, samples.moved]) {
      assert.ok(bank.cloud > 240, `lost local cloud ${JSON.stringify(bank)}`)
      assert.ok(bank.shadow > 180, `lost local shadow ${JSON.stringify(bank)}`)
    }
    for (const name of ['gap', 'distant', 'left']) {
      const sky = samples[name]
      assert.equal(sky.cloud, 0, name + ' ' + JSON.stringify(samples))
      assert.equal(sky.shadow, 0, name + ' ' + JSON.stringify(samples))
    }
  })
