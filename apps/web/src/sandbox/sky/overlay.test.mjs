import { test } from 'node:test'
import assert from 'node:assert/strict'
import { withGPU } from '../../../tests/gpu-fixture.mjs'

// Exercise the real overlay without a game build. Run with
// node apps/web/src/sandbox/sky/overlay.test.mjs --gpu
if (process.argv.includes('--gpu'))
  test('the last surface frame agrees with the planetary sky, including high ice', async () => {
    const rows = await withGPU(async () => {
      const { cloudsOverShader } = await import('/src/sandbox/sky/overlay.wgsl.ts')
      const { engine, device, scene, fragment, Matrix, RawTexture, Constants, ShaderLanguage } = window.fixture
      const depth = engine.createMultipleRenderTarget({ width: 1, height: 1 }, {
        textureCount: 1, generateMipMaps: false, generateDepthBuffer: true, generateDepthTexture: true,
        depthTextureFormat: Constants.TEXTUREFORMAT_DEPTH32_FLOAT,
      }, true)
      const viewDepth = depth.depthStencilTexture._hardwareTexture.underlyingResource.createView()
      const fx = await fragment({
        source: cloudsOverShader, shaderLanguage: ShaderLanguage.WGSL,
        uniforms: ['observer', 'cloudView', 'landView', 'sunward', 'planetKm', 'clip',
          'lens', 'landReach', 'cloudy', 'aloft', 'airMass', 'overview'],
        samplers: ['landLight', 'cloudLight', 'cloudAway', 'surfaceMeta', 'depthMap'],
      })
      // Look down through the high ice.
      let observer = Matrix.FromArray([1, 0, 0, 0, 0, 0, -1, 0, 0, 1, 0, 0, 0, 0, 0, 1])
      const view = Matrix.FromArray([1, 0, 0, 0, 0, 0, 0, -1, 0, -1, 0, 0, 0, 0, 0, 1])
      let airMass = [0, 0, 0, 0]
      const textures = {}
      function input(name, values) {
        const data = new Float32Array(values)
        if (textures[name]) textures[name].update(data)
        else textures[name] = RawTexture.CreateRGBATexture(data, 1, 1, scene, false, false,
          Constants.TEXTURE_NEAREST_SAMPLINGMODE, Constants.TEXTURETYPE_FLOAT)
      }
      input('landLight', [0.01, 0.02, 0.03, 1000 / 9])
      // 30% local cloud and 28% high ice.
      input('cloudLight', [0.03 + 0.28 * 0.724, 0.04 + 0.28 * 0.812, 0.05 + 0.28 * 0.929, 0.42])
      input('cloudAway', [0.135, 0.28, 0.03, 0])
      async function draw(share, code = 0, clouds = true, metres = 9000, z = 0, aloft = 9) {
        input('surfaceMeta', [0, 0, 0, code / 255])
        const commands = device.createCommandEncoder()
        commands.beginRenderPass({
          colorAttachments: [], depthStencilAttachment: {
            view: viewDepth, depthLoadOp: 'clear', depthClearValue: z, depthStoreOp: 'store',
          },
        }).end()
        device.queue.submit([commands.finish()])
        fx.draw(e => {
          e._bindTexture('depthMap', depth.depthStencilTexture)
          e.setMatrix('observer', observer).setMatrix('cloudView', view).setMatrix('landView', view)
          e.setFloat3('sunward', 0, 1, 0).setFloat('planetKm', 1000)
          e.setFloat2('clip', metres, 80000).setFloat4('airMass', ...airMass)
          e.setFloat3('landReach', 1.62, 3.6, share)
          e.setFloat('cloudy', Number(clouds)).setFloat('aloft', aloft)
          for (const [name, texture] of Object.entries(textures)) e.setTexture(name, texture)
        }, { clear: [0.12, 0.22, 0.31, 1], alphaMode: Constants.ALPHA_COMBINE })
        return [...(await fx.read()).slice(0, 3)]
      }
      const rows = {
        near: await draw(0),
        belowIce: await draw(0, 0, true, 7000, 0, 7),
        half: await draw(0.5),
        globe: await draw(1),
        dry: await draw(1, 0, false),
        ship: await draw(1, 8),
        close: await draw(1, 0, true, 60),
        sky: await draw(1, 0, true, 9000, 1),
      }
      // A peak can hide a bank even if the local mesh lies farther away.
      input('cloudAway', [4.5, 0.28, 4.2, 0])
      rows.peak = await draw(1, 0, true, 14000, 0, 7)
      // The same nearby cloud across the last row of sea. In heavy
      // precipitation the haze hides the whole background on both sides.
      rows.horizon = []
      for (const cover of [0, 0.25, 0.79, 0.996, 1]) {
        input('cloudLight', [0.42 * cover, 0.38 * cover, 0.31 * cover, 1 - cover])
        input('cloudAway', [0.08 * cover, 0, 0.01 * cover, 0])
        airMass = [1, 0.8, 0.44, -4163]
        const sea = await draw(0, 5)
        const farSea = await draw(0, 5, true, 9000, 1)
        const sky = await draw(0, 0, true, 9000, 1)
        const absent = await draw(0, 0, false, 9000, 1)
        airMass = [1, 0, 4, -9000]
        const thin = await draw(0, 0, true, 9000, 1)
        airMass = [1, 0, 40, -4163]
        const clear = await draw(1, 0, true, 9000, 1)
        rows.horizon.push({ cover, sea, farSea, sky, absent, thin, clear })
      }
      // Isolate the high layer. A foreground surface must get exactly its
      // original colour even when zooming past the 80 m near cutoff.
      input('cloudLight', [0.28 * 0.724, 0.28 * 0.812, 0.28 * 0.929, 0.72])
      input('cloudAway', [0, 0.28, 0, 0])
      rows.ahead = []
      for (const m of [78, 82, 96, 110, 190, 850, 4300, 12000]) rows.ahead.push(await draw(1, 9, true, m, 0, 34))
      rows.ridge = await draw(0, 1, true, 2300, 0, 13)
      rows.through = []
      for (const m of [1400, 1800, 2100, 2450, 2800, 3300, 4400]) rows.through.push(await draw(1, 10, true, m, 0, 12))
      // A shallow view does not descend as far as a vertical one. The
      // second ray turns at 10.25 km on the 1000 km radius globe.
      const down = (y, m, km) => {
        const x = Math.sqrt(1 - y * y)
        observer = Matrix.FromArray([1, 0, 0, 0, 0, x, -y, 0, 0, y, x, 0, 0, 0, 0, 1])
        return draw(1, 9, true, m, 0, km)
      }
      rows.oblique = await down(0.25, 4400, 12)
      rows.tangent = await down(0.05, 56000, 11.5)
      rows.beyond = await down(0.5, 8200, 12)
      fx.dispose()
      depth.dispose()
      return rows
    })

    // The sky and ground mix cloud and terrain colours in light buffer units.
    const adopt = (v) => {
      const y = v ** 2.2,
        a = 2.51 - 2.43 * y,
        b = 0.03 - 0.59 * y
      return 255 * ((Math.sqrt(b * b + 0.56 * a * y) - b) / (2 * a)) ** (1 / 2.2)
    }
    const film = [0.01, 0.02, 0.03]
      .map((x) => (1 - Math.exp(-5.6 * x)) ** (1 / 2.2))
      .map((x) => 0.2 * x + 0.8 * x * x * (3 - 2 * x))
    const bank = [0.03 + 0.28 * 0.724, 0.04 + 0.28 * 0.812, 0.05 + 0.28 * 0.929]
    const close = (a, b) =>
      assert.ok(
        a.every((v, i) => Math.abs(v - b[i]) <= 2),
        JSON.stringify({ a, b }),
      )
    close(rows.sky, [31, 56, 79])
    close(rows.close, rows.sky)
    close(rows.ship, rows.near)
    for (const pixel of [...rows.ahead, rows.ridge, rows.oblique, rows.tangent, rows.through[0]]) {
      assert.deepEqual(pixel, rows.sky, 'high ice painted over a nearer surface')
    }
    const fullIce = [0.724, 0.812, 0.929].map((v, i) => 0.72 * rows.sky[i] + 0.28 * Math.min(255, adopt(Math.sqrt(v))))
    close(rows.through.at(-1), fullIce)
    close(rows.beyond, fullIce)
    for (let i = 1; i < rows.through.length; ++i) {
      const previous = rows.through[i - 1][0]
      const now = rows.through[i][0]
      assert.ok(now >= previous && now - previous < (fullIce[0] - rows.sky[0]) * 0.48, 'jump in the ice column')
    }
    close(
      rows.belowIce,
      [0.03, 0.04, 0.05].map((x, i) => 0.7 * rows.sky[i] + 0.3 * adopt(Math.sqrt(x / 0.3))),
    )
    close(rows.near, bank.map((v, i) => 0.42 * rows.sky[i] + 0.58 * adopt(Math.sqrt(v / 0.58))))
    close(rows.dry, film.map(adopt))
    close(rows.peak, rows.dry)
    for (const { cover, sea, farSea, sky, absent, thin, clear } of rows.horizon) {
      close(
        sea,
        [0.42, 0.38, 0.31].map((v, i) => (1 - cover) * rows.sky[i] + cover * adopt(Math.sqrt(v))),
      )
      close(farSea, sea)
      close(sky, sea)
      close(absent, rows.sky)
      close(clear, rows.sky)
      if (cover === 0.79) {
        // The clear sky already contained some of this bank. Applying
        // full coverage again would erase the illuminated gaps.
        assert.ok(thin.every((v, i) => v > rows.sky[i] && v < sky[i]))
      }
    }
    close(
      rows.globe,
      film.map((v, i) => 0.42 * adopt(v) + 0.58 * adopt(Math.sqrt(bank[i] / 0.58))),
    )
    close(
      rows.half,
      rows.globe.map((v, i) => (v + rows.near[i]) / 2),
    )
  })
