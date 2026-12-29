import assert from 'node:assert/strict'
import test from 'node:test'
import { withGPU } from '../../../tests/gpu-fixture.mjs'

// node apps/web/src/sandbox/optics/atmosphere.test.mjs --gpu
if (process.argv.includes('--gpu'))
  test('flight haze and ventilated lift dust preserve the lit plate without the unused forward atlas', async t => {
    const result = await withGPU(async () => {
      const { scene, engine, Matrix, FreeCamera, Vector3, EffectRenderer, EffectWrapper,
        Constants, RawTexture3D, RawTexture, read } = window.fixture
      const { installAtmosphere } = await import('/src/sandbox/optics/atmosphere.ts')
      const { valleyAir, airFor } = await import('/src/sandbox/view/weather.ts')
      const { registerDeck } = await import('/src/sandbox/optics/deck.ts')
      const { dustShader, dustUniforms, dustSamplers } = await import('/src/sandbox/entrainment/index.ts')
      scene.useRightHandedSystem = true
      const camera = scene.activeCamera = new FreeCamera('eye', new Vector3(0, 0, 1), scene)
      camera.setTarget(Vector3.Zero())
      camera.minZ = .2
      camera.maxZ = 6000
      camera.getViewMatrix()
      const image = rgba => RawTexture.CreateRGBATexture(new Uint8Array(rgba), 1, 1, scene, false, false)
      const sceneDepth = image([255, 0, 0, 255]), plate = image([32, 50, 90, 213])
      const volume = new RawTexture3D(new Uint8Array([177, 189, 214, 191]), 1, 1, 1,
        Constants.TEXTUREFORMAT_RGBA, scene, false, false)
      volume.name = 'Drifting vapour'
      const sun = new Vector3(.48, .76, .44).normalize()
      const material = scene.getMaterialByName
      scene.getMaterialByName = () => ({ getActiveTextures: () => [volume] })
      const { Fields, Field } = await import('/src/gpu/fields.ts')
      const { horizonKernel, horizonSize } = await import('/src/sandbox/view/horizonField.ts')
      const fields = new Fields(engine, [horizonKernel])
      const air = valleyAir(scene, camera, { sea: 12, east: [0], south: [0], vertices: new Float32Array() },
        'badlands', sun, () => new Field(scene, fields, horizonKernel, horizonSize))
      while (!fields.ready()) await new Promise(resolve => setTimeout(resolve, 5))
      fields.flush()
      scene.getMaterialByName = material
      const weather = { seconds: 21, cloud: .45, precipitation: .3, wind_m_s: [15, 0, 2], visibility_m: 9000 }
      const quad = new EffectRenderer(engine), light = { frame: { haze: [0, 0, 3], shown: 1 } }
      const rt = engine.createRenderTargetTexture({ width: 48, height: 32 }, {
        type: Constants.TEXTURETYPE_HALF_FLOAT, format: Constants.TEXTUREFORMAT_RGBA,
        generateMipMaps: false, generateDepthBuffer: false,
      })
      let inside = false, pulse = 0
      const release = registerDeck(scene, {
        active: () => inside,
        apply(e) {
          e.setTexture('turbulence', volume)
          e.setMatrix('cameraToLift', Matrix.Identity()).setMatrix('inverseProjection', camera.getProjectionMatrix().clone().invert())
          e.setFloat3('eye', 0, 1.2, 0).setFloat3('extent', 64, 42, 64)
          e.setFloat4('room', 0, 1, 0, 0).setFloat4('advection', 0, 0, .5, 1)
          e.setFloat4('thrust', 1.2, pulse, 26, 0).setFloat3('jets', 1, 0, .45)
        },
      })
      const update = active => air.update(active, weather, Vector3.Zero(), sun, 0, 47, 0, {})
      update(true)
      const field = airFor(scene)
      if (!field.followsJets) throw Error('Lift lost pressure-only handoff')
      const changes = (a, b) => a.reduce((n, v, i) => n + (v !== b[i]), 0)
      async function run(hasDeck) {
        const dispose = installAtmosphere(light, camera, volume, field, hasDeck)
        const { wrapper, apply, active } = light.veil
        const { fragmentShader, uniforms, samplers } = wrapper.options
        if (samplers.includes('dustMap')) throw Error('Forward atlas still bound')
        // In the previous flight route light and the atlas were mutually
        // exclusive. The old integration therefore always saw dustSite.w=0.
        const old = fragmentShader.replace('vec2 exhaustBend(', 'uniform vec4 grid;\n' + dustShader + '\nvec2 exhaustBend(')
          .replace('max(seaLevel,', 'max(grid.w,')
          .replace('if(altitudeMix<.001)', 'if(altitudeMix<.001 && dustSite.w<=0.)')
          .replace('gl_FragColor=vec4(pack(lit),plate.a);',
            'vec4 cloud=liftDust(ray,range,jitter);gl_FragColor=vec4(pack(lit*cloud.a+cloud.rgb*shown),plate.a);')
        if (!old.includes('vec4 cloud=liftDust') || !old.includes('max(grid.w,')) throw Error('Lost the atlas control')
        const reference = new EffectWrapper({
          engine, name: 'Prior atmosphere', fragmentShader: old,
          uniforms: [...uniforms.filter(n => n !== 'scale'), ...dustUniforms, 'grid'],
          samplers: [...samplers, ...dustSamplers],
        })
        await Promise.all([wrapper, reference].map(w => w.effect.whenCompiledAsync()))
        async function draw(w) {
          engine.bindFramebuffer(rt)
          quad.setViewport()
          quad.applyEffectWrapper(w)
          const e = w.effect
          e.setTexture('textureSampler', plate)
          e.setTexture('sceneDepth', sceneDepth)
          apply(e)
          if (w === reference) {
            e.setTexture('dustMap', plate)
            e.setFloat4('dustSite', 0, 0, 0, 0).setFloat4('grid', 35, -175, 0, 12)
          }
          quad.draw()
          engine.unBindFramebuffer(rt)
          const pixels = await read(rt.texture)
          if (!pixels.every(Number.isFinite) || pixels[3] < .8) throw Error('Invalid atmosphere plate')
          return pixels
        }
        let baseline, visible = 0, changed = 0
        for (const on of [false, true]) {
          inside = hasDeck
          pulse = Number(on)
          update(!hasDeck && on)
          if (active() !== (hasDeck || on)) throw Error('Wrong atmosphere activation')
          const control = await draw(reference), actual = await draw(wrapper)
          changed += changes(control, actual)
          if (on) visible = changes(baseline, actual)
          else baseline = actual
        }
        reference.dispose()
        dispose()
        if (light.veil) throw Error('Retiring atmosphere kept a live effect')
        return { changed, visible }
      }
      const haze = await run(false), dust = await run(true)
      release()
      air.dispose(); fields.dispose()
      for (const item of [volume, sceneDepth, plate, quad, rt]) item.dispose()
      return { haze, dust }
    })
    t.diagnostic(JSON.stringify(result))
    for (const [effect, counts] of Object.entries(result)) {
      assert.equal(counts.changed, 0, effect)
      assert.ok(counts.visible > 100, effect + ' did not affect the image')
    }
  })
