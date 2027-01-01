import assert from 'node:assert/strict'
import test from 'node:test'
import { withGPU } from '../../../tests/gpu-fixture.mjs'

// node apps/web/src/sandbox/optics/atmosphere.test.mjs --gpu
if (process.argv.includes('--gpu'))
  test('flight haze, exhaust, deck dust and shutter snow retain the lit plate and source alpha', async (t) => {
    const result = await withGPU(async () => {
      const {
        scene,
        engine,
        Matrix,
        FreeCamera,
        Vector3,
        EffectRenderer,
        ShaderLanguage,
        Constants,
        RawTexture3D,
        RawTexture,
        read,
      } = window.fixture
      const { installAtmosphere } = await import('/src/sandbox/optics/atmosphere.ts')
      const { maxExhaust } = await import('/src/sandbox/optics/propulsion.ts')
      const { valleyAir, airFor } = await import('/src/sandbox/view/weather.ts')
      const { registerDeck } = await import('/src/sandbox/optics/deck.ts')
      const { flatDepth, drawDepth } = await import('/tests/gpu-depth-browser.mjs')
      scene.useRightHandedSystem = true
      const camera = (scene.activeCamera = new FreeCamera('eye', new Vector3(0, 0, 1), scene))
      camera.setTarget(Vector3.Zero())
      camera.minZ = 0.2
      camera.maxZ = 6000
      camera.getViewMatrix()
      const width = 48,
        height = 32
      const plate = RawTexture.CreateRGBATexture(
        Uint8Array.from({ length: 4 * width * height }, (_, i) => {
          const x = (i >> 2) % width,
            y = Math.floor(i / 4 / width)
          return [27 + x * 2, 44 + y * 4, 97 + ((x + y) % 2) * 25, 213][i % 4]
        }),
        width,
        height,
        scene,
        false,
        false,
        Constants.TEXTURE_BILINEAR_SAMPLINGMODE,
      )
      const sceneDepth = flatDepth(window.fixture, width, height, 1)
      const nearby = flatDepth(window.fixture, width, height, (1 - 0.2 / 5) / (1 - 0.2 / 6000))
      const volume = new RawTexture3D(
        new Uint8Array([177, 189, 214, 191]),
        1,
        1,
        1,
        Constants.TEXTUREFORMAT_RGBA,
        scene,
        false,
        false,
      )
      volume.name = 'Drifting vapour'
      const sun = new Vector3(0.48, 0.76, 0.44).normalize()
      const material = scene.getMaterialByName
      scene.getMaterialByName = () => ({ getActiveTextures: () => [volume] })
      const { Fields, Field } = await import('/src/gpu/fields.ts')
      const { horizonKernel, horizonSize } = await import('/src/sandbox/view/horizonField.ts')
      const fields = new Fields(engine, [horizonKernel])
      const air = valleyAir(
        scene,
        camera,
        { sea: 12, east: [0], south: [0], vertices: new Float32Array() },
        'badlands',
        sun,
        () => new Field(scene, fields, horizonKernel, horizonSize),
      )
      while (!fields.ready()) await new Promise((resolve) => setTimeout(resolve, 5))
      fields.flush()
      scene.getMaterialByName = material
      const weather = {
        seconds: 21,
        cloud: 0.45,
        precipitation: 0.3,
        wind_m_s: [15, 0, 2],
        visibility_m: 9000,
      }
      const quad = new EffectRenderer(engine),
        light = { frame: { haze: [0, 0, 3], shown: 1 } }
      const rt = engine.createRenderTargetTexture(
        { width: 48, height: 32 },
        {
          type: Constants.TEXTURETYPE_HALF_FLOAT,
          format: Constants.TEXTUREFORMAT_RGBA,
          generateMipMaps: false,
          generateDepthBuffer: false,
        },
      )
      let inside = false,
        pulse = 0,
        door = false,
        large = false,
        ground = false
      const release = registerDeck(scene, {
        active: () => inside,
        apply(e) {
          e.setTexture('turbulence', volume)
          e.setMatrix('cameraToLift', Matrix.Identity()).setMatrix(
            'inverseProjection',
            camera.getProjectionMatrix().clone().invert(),
          )
          e.setFloat3('eye', door ? 4 : 0, door ? 6 : 1.2, 0).setFloat3('extent', 64, 42, 64)
          e.setFloat4('room', 0, 1, 0.4, +large).setFloat4('advection', 0, 0, 0.5, 1)
          e.setFloat4('thrust', 1.2, pulse, 26, large ? 0.36 : 0).setFloat4('jets', 1, 0, 0.45, 0)
          e.setFloat4('ducts', large ? 8 : 0, 5, 4, 18).setFloat3('shutter', 5, 21, 8)
          e.setFloat4('seams', 4, 6, 2, 20).setFloat4('rails', 1, 4, 28, large ? 4.15 : 1)
          e.setFloat4('drift', 0, 0, +door, 5).setFloat4('airflow', 1, 0.8, 0.2, 2)
          e.setArray4('warning', Array(4).fill([1, -3, 1, 0]).flat())
        },
      })
      const update = (active) => air.update(active, weather, Vector3.Zero(), sun, 0, 47, 0, {})
      update(true)
      const field = airFor(scene)
      if (!field.followsJets) throw Error('Lift lost pressure-only handoff')
      async function run(hasDeck) {
        const dispose = installAtmosphere(light, camera, volume, field, hasDeck)
        const { wrapper, apply, active, columns } = light.veil
        const { samplers, shaderLanguage } = wrapper.options
        if (shaderLanguage !== ShaderLanguage.WGSL || samplers.includes('turbulence') !== hasDeck)
          throw Error('Unexpected atmosphere program')
        if (samplers.includes('dustMap')) throw Error('Forward atlas still bound')
        await Promise.all([wrapper.effect.whenCompiledAsync(), columns.wrapper.effect.whenCompiledAsync()])
        async function draw(target = rt, depth = (ground ? nearby : sceneDepth).depthStencilTexture, guide) {
          engine.bindFramebuffer(target)
          scene.setTransformMatrix(camera.getViewMatrix(), camera.getProjectionMatrix())
          quad.setViewport()
          quad.applyEffectWrapper(wrapper)
          const e = wrapper.effect
          e.setTexture('plate', plate)
          e._bindTexture('sceneDepth', depth)
          apply(e, guide)
          if (!hasDeck && pulse >= 2) {
            const array = (v) => [...v, ...Array((maxExhaust - 1) * 4).fill(0)]
            const thin = pulse > 2
            e.setArray4('jetStart', array([0, 0, -2, thin ? .17 : 1.24]))
              .setArray4('jetSpan', array(thin ? [0, -.4, -1, 3] : [0, 0, -7, 3]))
            e.setFloat4('jetInfo', 1, 3, 1, 0).setFloat3('jetWind', thin ? 16 : 1, 0, 0.9)
            if (pulse === 4) e.setFloat3('jetCenter', .04, -.2, -2.5).setFloat3('jetHalf', .5, .65, .95)
          }
          quad.draw()
          engine.unBindFramebuffer(target)
          const pixels = await read(target.texture)
          if (
            pixels.some(
              (v, i) => !Number.isFinite(v) || (i % 4 === 3 && Math.abs(v - 213 / 255) > 0.001),
            )
          )
            throw Error('Invalid atmosphere plate')
          return pixels
        }
        if (hasDeck) {
          inside = true
          update(true)
          if (columns.active()) throw Error('The sealed lift should keep its local ventilation')
        } else {
          // Near, two finite marching ranges, sky and a one-pixel foreground
          // post. A rounded last row and column belong to this frame too.
          const { ViewImages } = await import('/src/sandbox/light/images.ts')
          const images = new ViewImages(engine, 'probe', 3, 'raysynapse')
          const w = 49, h = 33, view = images.resize(w, h, { width: w, height: h })
          const guide = view.columns()
          if (guide.width !== 25 || guide.height !== 17) throw Error('Lost the last haze column')
          const values = Float32Array.from({ length: w * h }, (_, i) => {
            const x = i % w
            const metres = x < 10 || x === 41 ? 5 : x < 20 ? 300 : x < 30 ? 1400 : camera.maxZ
            return (1 - camera.minZ / metres) / (1 - camera.minZ / camera.maxZ)
          })
          const { device } = window.fixture
          const source = device.createTexture({
            size: [w, h], format: 'r32float', usage: GPUTextureUsage.COPY_DST | GPUTextureUsage.TEXTURE_BINDING,
          })
          device.queue.writeTexture({ texture: source }, values, { bytesPerRow: 4 * w }, [w, h])
          await drawDepth(device, source.createView(), view.depth._hardwareTexture.underlyingResource)
          source.destroy()
          const exact = await draw(view.lit, view.depth)
          if (!columns.active()) throw Error('Missing outdoor haze')
          engine.bindFramebuffer(guide)
          quad.setViewport()
          quad.applyEffectWrapper(columns.wrapper)
          const effect = columns.wrapper.effect
          effect._bindTexture('sceneDepth', view.depth)
          columns.apply(effect)
          quad.draw()
          engine.unBindFramebuffer(guide)
          const paths = await read(guide.texture)
          if (paths.some(v => !Number.isFinite(v)) || paths.at(-2) !== -1)
            throw Error('Invalid haze field or missing sky in the final pixel')
          let strongest = 0
          for (let i = 0; i < paths.length; i += 4) {
            const loss = paths[i], direct = paths[i + 1]
            if (loss < 0 || loss > 1 || direct < 0 || direct > loss)
              throw Error('The optical field created more direct light than extinction')
            strongest = Math.max(strongest, loss)
          }
          if (strongest === 0) throw Error('The valley haze was empty')
          const resolved = await draw(view.lit, view.depth, guide.texture)
          // At every boundary the four guide samples include another
          // layer. These pixels must use the original per-pixel integral.
          let shared = 0
          for (let i = 0; i < resolved.length; i++) {
            const x = (i >> 2) % w
            const delta = Math.abs(exact[i] - resolved[i])
            if ((x <= 10 || [19, 20, 29, 30, 40, 41, 42].includes(x)) && delta > 0.0005)
              throw Error('A foreground split blended neighbouring haze at ' + x)
            if (delta > 0.0005) shared++
          }
          if (!shared) throw Error('The interior never used the optical field')
          images.dispose()
        }
        const images = []
        for (const mode of hasDeck
          ? ['chamber', 'dust', 'heavy', 'floor', 'ice', 'snow', 'shutter']
          : ['still', 'haze', 'plume']) {
          inside = hasDeck
          door = mode === 'snow' || mode === 'shutter'
          large = ['heavy', 'shutter', 'ice'].includes(mode)
          ground = ['floor', 'ice'].includes(mode)
          pulse = mode === 'plume' ? 2 : Number(mode === 'dust' || mode === 'heavy')
          update(mode === 'haze')
          if (columns.active() !== (mode === 'haze')) throw Error('Unexpected atmospheric integration')
          if (active() !== (hasDeck || mode === 'haze')) throw Error('Wrong atmosphere activation')
          images.push([mode, await draw()])
        }
        if (!hasDeck) {
          // A thinner column leaves clear rays on every side of the box.
          pulse = 3
          const full = await draw()
          pulse = 4
          const bounded = await draw()
          if (!full.some((v, i) => v !== images[0][1][i])) throw Error('Thin exhaust was invisible')
          if (full.some((v, i) => v !== bounded[i])) throw Error('Exhaust culling changed the plate')
        }
        dispose()
        if (light.veil) throw Error('Retiring atmosphere kept a live effect')
        return images
      }
      const haze = await run(false),
        dust = await run(true)
      release()
      air.dispose()
      fields.dispose()
      for (const item of [volume, sceneDepth, nearby, plate, quad, rt]) item.dispose()
      const result = Object.fromEntries([...haze, ...dust])
      const changed = (a, b) => a.reduce((n, v, i) => n + Number(Math.abs(v - b[i]) > 0.001), 0)
      const visible = {
        haze: changed(result.still, result.haze),
        plume: changed(result.still, result.plume),
        dust: changed(result.chamber, result.dust),
        shutters: changed(result.snow, result.shutter),
      }
      const signals = Object.entries(result).map(([name, values]) => {
        const cells = new Array(7).fill(0)
        for (let p = 0; p < width * height; p++) {
          const zone = (p % width >= width / 2 ? 1 : 0) + (p >= (height * width) / 2 ? 2 : 0)
          for (let c = 0; c < 3; c++) {
            const value = values[p * 4 + c] / (width * height)
            cells[c] += value
            cells[3 + zone] += (4 * value) / 3
          }
        }
        return [name, cells]
      })
      return { visible, signals }
    })
    t.diagnostic(JSON.stringify(result.visible))
    for (const [effect, count] of Object.entries(result.visible)) assert.ok(count > 100, effect)
    // Independent pre-port half-float renders of the same cameras. Compare
    // mean RGB and the four quadrant means to catch channel or axis errors.
    const reference = {
      chamber: [0.294777, 0.419878, 0.433067, 0.307306, 0.367991, 0.400433, 0.454565],
      dust: [0.303694, 0.418261, 0.425783, 0.311728, 0.366112, 0.400072, 0.452404],
      heavy: [0.33956, 0.488453, 0.527421, 0.367561, 0.428234, 0.478663, 0.532785],
      floor: [0.285263, 0.410993, 0.421692, 0.294451, 0.354171, 0.390172, 0.451802],
      ice: [0.319276, 0.462804, 0.492763, 0.343152, 0.402875, 0.446065, 0.507697],
      snow: [0.890445, 0.500351, 0.34407, 0.559592, 0.557955, 0.597793, 0.597815],
      shutter: [0.644249, 0.519588, 0.523298, 0.525663, 0.532493, 0.59576, 0.595599],
      still: [0.290189, 0.415703, 0.429443, 0.305245, 0.367991, 0.388899, 0.451645],
      haze: [0.651012, 0.493147, 0.348672, 0.440577, 0.441367, 0.552383, 0.556114],
      plume: [0.290559, 0.416417, 0.42943, 0.305606, 0.368344, 0.389253, 0.452006],
    }
    for (const [mode, values] of result.signals) {
      const error = Math.max(...values.map((v, i) => Math.abs(v - reference[mode][i])))
      assert.ok(error < 0.003, mode + ' error ' + error)
    }
  })
