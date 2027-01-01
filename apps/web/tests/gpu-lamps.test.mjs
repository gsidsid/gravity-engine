// node tests/gpu-lamps.test.mjs --gpu
import assert from 'node:assert/strict'
import test from 'node:test'
import { withGPU } from './gpu-fixture.mjs'

if (process.argv.includes('--gpu'))
  test('overlapping lamps sum direction and its positive weight in the same pass', async () => {
    const results = await withGPU(
      async () => {
        const { engine, scene, Matrix, Vector3, read } = window.fixture
        const { flatDepth } = await import('/tests/gpu-depth-browser.mjs')
        const { Web } = await import('/src/sandbox/light/web.ts')
        const { Haze } = await import('/src/sandbox/light/haze.ts')
        const site = {
          uniqueId: 17,
          isEnabled: () => true,
          computeWorldMatrix: () => Matrix.Identity(),
        }
        const lamp = [0, 0, -3, 120000, 1, 1, 1, 0.3, 0, 0, -1, 0]
        const sources = { root: site, data: new Float32Array([...lamp, ...lamp]), count: 1 }
        const air = {
          sunHeight: 0.85,
          forward: 0.3,
          cloud: 0,
          sunshine: 1,
          precipitation: 0,
          sight_m: 30000,
        }
        const web = new Web(scene)
        web.fix(
          {
            getVerticesData: () => [-1, -1, -5, 1, -1, -5, 0, 1, -5],
            getIndices: () => [0, 1, 2],
            onDisposeObservable: scene.onDisposeObservable,
          },
          Matrix.Identity().m,
          (_, __, paint) => {
            paint.r = paint.g = paint.b = 0.6
          },
        )
        web.update(Infinity)
        const haze = new Haze(scene, engine, web)
        await Promise.all(Object.values(haze.effects).map((f) => f.effect.whenCompiledAsync()))
        haze.local.add(sources)
        const size = 16
        // The camera sees a flat receiver five metres ahead. Both white
        // lamps have equal intensity and shine in the view direction.
        const depth = flatDepth(window.fixture, size, size, 0.8 / 0.99)
        const target = engine.createMultipleRenderTarget(
          { width: 4, height: 4 },
          {
            textureCount: 2,
            generateMipMaps: false,
            generateDepthBuffer: false,
            types: [2, 2],
            samplingModes: [1, 1],
          },
          false,
        )
        const values = []
        for (const count of [1, 2]) {
          sources.count = count
          for (let i = 0; i === 0 || (i < 20 && !haze.active); i++) haze.prepare(site, Vector3.Zero())
          if (haze.live.count !== count) throw Error('Missing lamp source')
          engine.bindFramebuffer(target)
          engine.bindAttachments(engine.buildTextureLayout([true, true]))
          haze.draw('pool', air, depth.depthStencilTexture, [size, size], 0, (effect) => {
            effect.setFloat4('lens', 0.15, 0.15, 0, 0)
            effect.setFloat2('clip', 1, 100)
            effect.setMatrix('observer', Matrix.Identity())
          })
          engine.unBindFramebuffer(target)
          const colour = await read(target.textures[0])
          const direction = await read(target.textures[1])
          values.push([colour[40], ...direction.slice(40, 44)])
        }
        target.dispose()
        depth.dispose()
        haze.dispose()
        return values
      },
      undefined,
      { width: 16, height: 16 },
    )
    const [single, pair] = results
    for (const [intensity, x, y, z, weight] of results) {
      assert.ok(intensity > 0 && weight > 0, JSON.stringify(results))
      assert.ok(Math.abs(weight / intensity - 1) < 0.004)
      assert.ok(Math.abs(Math.hypot(x, y, z) / weight - 1) < 0.004)
      assert.ok(z / weight > 0.98)
    }
    assert.ok(Math.abs(pair[4] / single[4] - 2) < 0.004)
  })

if (process.argv.includes('--gpu'))
  test('marker lights and their atmospheric halo respond together, stay occluded and survive odd grids', async (t) => {
    const reports = await withGPU(async () => {
      const { flatDepth } = await import('/tests/gpu-depth-browser.mjs')
      const { Haze } = await import('/src/sandbox/light/haze.ts')
      const { COARSE, mistShader } = await import('/src/sandbox/light/haze.wgsl.ts')
      const {
        scene,
        engine,
        Constants: C,
        Matrix,
        Vector3,
        ShaderLanguage,
        fragment,
        read,
      } = window.fixture
      const site = { uniqueId: 17, isEnabled: () => true, computeWorldMatrix: () => Matrix.Identity() }
      const medium = {
        sunHeight: 0.85,
        forward: 0.3,
        cloud: 0.6,
        sunshine: 1,
        precipitation: 0.2,
        sight_m: 210,
      }
      const haze = new Haze(scene, engine, { usable: true, staticRevision: 0, glowing: () => [] })
      await Promise.all(Object.values(haze.effects).map((f) => f.effect.whenCompiledAsync()))
      const lamps = {
        root: site,
        data: new Float32Array([0, 0, -15, 250000, 1, 0.5, 0.25, 0.12, 0, 0, 0, 3]),
        count: 1,
      }
      haze.local.add(lamps)
      for (let i = 0; i < 10 && !haze.active; i++) haze.prepare(site, Vector3.Zero())
      if (!haze.active || haze.count.moving !== 1) throw Error('Missing light')
      const width = 93,
        height = 55
      const open = flatDepth(window.fixture, width, height, 1)
      const wall = flatDepth(window.fixture, width, height, 0)
      const make = (scale) =>
        engine.createRenderTargetTexture(
          { width: Math.ceil(width / scale), height: Math.ceil(height / scale) },
          { type: C.TEXTURETYPE_HALF_FLOAT, generateMipMaps: false, generateDepthBuffer: false },
        )
      const core = make(1),
        halo = make(COARSE),
        lit = make(1)
      engine.bindFramebuffer(lit)
      engine.clear({ r: 0.2, g: 0.3, b: 0.4, a: 0.75 }, true, false, false)
      engine.unBindFramebuffer(lit)
      const mist = await fragment({
        source: mistShader,
        width,
        height,
        outputs: ['rgba16float'],
        uniforms: ['lens', 'clip', 'observer', 'full'],
        samplers: ['lit', 'halo', 'core', 'depthMap'],
        shaderLanguage: ShaderLanguage.WGSL,
      })
      const see = (effect) => {
        effect.setFloat2('clip', 1, 100).setFloat4('lens', 0.56, 0.33, 0, 0)
        effect.setMatrix('observer', Matrix.Identity())
      }
      const reports = []
      for (const [depth, clock] of [
        [open, 0],
        [open, 0.35],
        [wall, 0],
      ]) {
        for (const [kind, rt] of [
          ['halo', halo],
          ['core', core],
        ]) {
          engine.bindFramebuffer(rt)
          haze.draw(kind, medium, depth.depthStencilTexture, [width, height], clock, see)
          engine.unBindFramebuffer(rt)
        }
        mist.draw((e) => {
          see(e)
          e.setFloat2('full', width, height)
          e._bindTexture('lit', lit.texture)
          e._bindTexture('halo', halo.texture)
          e._bindTexture('core', core.texture)
          e._bindTexture('depthMap', depth.depthStencilTexture)
        })
        const peak = (values) => values.reduce((m, v, i) => (i % 4 === 0 ? Math.max(m, v) : m), 0)
        const a = await read(halo.texture),
          c = await read(core.texture),
          m = await mist.read()
        if (m.some((v, i) => !Number.isFinite(v) || (i % 4 === 3 && v !== 0.75)))
          throw Error('Invalid mist')
        reports.push({ halo: peak(a), core: peak(c), lit: peak(m) })
      }
      return reports
    })
    t.diagnostic(JSON.stringify(reports))
    const [pulse, steady, wall] = reports
    for (const signal of ['halo', 'core', 'lit'])
      assert.ok(pulse[signal] > steady[signal] && steady[signal] > wall[signal])
    assert.equal(wall.halo, 0)
    assert.equal(wall.core, 0)
    assert.ok(Math.abs(wall.lit - 0.2) < 0.001)
  })
