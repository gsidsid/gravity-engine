// node tests/gpu-flakes.test.mjs --gpu
import assert from 'node:assert/strict'
import test from 'node:test'
import { withGPU } from './gpu-fixture.mjs'

if (process.argv.includes('--gpu'))
  test('native wind-driven flakes retain rain, snow, blown grains, coverage and deterministic replay', async (t) => {
    const records = await withGPU(async () => {
      const { engine, scene, Constants: C, Matrix, RawTexture, read } = window.fixture
      const { Flakes, stillSky } = await import('/src/sandbox/light/flakes.ts')
      const { places, period, share } = await import('/src/sandbox/light/swarm.ts')
      const { flatDepth } = await import('/tests/gpu-depth-browser.mjs')
      const { airflowOf } = await import('/src/sandbox/particles/airflow.ts')
      const width = 203,
        height = 119
      const halfWidth = 96,
        halfHeight = 61
      const open = flatDepth(window.fixture, halfWidth, halfHeight, 1)
      const wall = flatDepth(window.fixture, halfWidth, halfHeight, 0)
      const table = (n) =>
        new RawTexture(
          new Float32Array([n]),
          1,
          1,
          C.TEXTUREFORMAT_R,
          scene,
          false,
          false,
          1,
          C.TEXTURETYPE_FLOAT,
        )
      const meter = table(1),
        roof = table(100),
        floor = table(-1.5)
      const rt = engine.createRenderTargetTexture(
        { width, height },
        { type: C.TEXTURETYPE_HALF_FLOAT, generateDepthBuffer: false, generateMipMaps: false },
      )
      const lens = Matrix.PerspectiveFovRH(0.89, width / height, 0.1, 1000, true)
      const flakes = new Flakes(engine)
      await flakes.wrapper.effect.whenCompiledAsync()
      const air = airflowOf(scene)
      const reports = []
      const names = [
        'snow',
        'rain',
        'drift',
        'wind',
        'fast',
        'covered',
        'hidden',
        'lamp',
        'partial',
        'repeat',
      ]
      let first
      for (const name of names) {
        const sky = stillSky()
        sky.seconds = 172.625
        sky.amount = 1
        sky.snow = 1
        if (name === 'rain') {
          sky.rain = 1
          sky.snow = 0
        }
        if (name === 'partial') sky.snow = 0.006
        if (name === 'drift') {
          sky.drift = 1
          sky.snow = 0
        }
        if (name === 'wind') sky.past = [6, 0.5, -3]
        if (name === 'fast') sky.past = [135, 2, -412]
        engine.bindFramebuffer(rt)
        engine.clear({ r: 0, g: 0, b: 0, a: 0 }, true, false, false)
        flakes.draw(sky, (e) => {
          e.setMatrix('view', Matrix.Identity())
          e.setMatrix('observer', Matrix.Identity())
          e.setMatrix('projection', lens)
          e.setMatrix('toSite', Matrix.Identity())
          e.setFloat2('clip', 0.1, 1000).setFloat2('screen', width, height)
          e.setFloat('pixel', 2 / (lens.m[5] * height))
          e.setFloatArray3('at', new Float32Array(places(sky.at, sky.run, [])))
          e.setFloat('seconds', sky.seconds)
            .setFloat('period', period)
            .setFloat('shutter', 1 / 110)
          e.setFloat('cabin', 0).setFloat('exposure', 1)
          e.setFloat('mapped', Number(name === 'drift' || name === 'covered')).setFloat4(
            'plan',
            -100,
            -100,
            200,
            200,
          )
          e.setFloat3('sunward', 0.12, 0.47, -0.87)
            .setFloat3('sunLight', 1, 0.9, 0.85)
            .setFloat3('skyLight', 0.3, 0.31, 0.32)
          air.bind(e)
          e.setFloat4('airPlace', 0, 0, 0, name === 'wind' ? 1 : 0)
          e.setFloat('lamps', Number(name === 'lamp'))
          if (name === 'lamp') {
            e.setFloatArray4('lampFrom', new Float32Array([0, 0, -4, 12, ...Array(28).fill(0)]))
            e.setFloatArray4('lampTo', new Float32Array([0, 0, -7, 0.5, ...Array(28).fill(0)]))
            e.setFloatArray3('lampColor', new Float32Array([80, 20, 30, ...Array(21).fill(0)]))
          }
          e.setTexture('roof', name === 'drift' ? floor : roof)
          e.setTexture('meter', meter)
          e._bindTexture('depthMap', (name === 'hidden' ? wall : open).depthStencilTexture)
        })
        engine.unBindFramebuffer(rt)
        const pixels = await read(rt.texture)
        if (!pixels.every(Number.isFinite)) throw Error('Nonfinite particle')
        if (name === 'snow') first = pixels
        const total = pixels.reduce((s, v, i) => s + (i % 4 < 3 ? v : 0), 0)
        const active = pixels.reduce((s, v, i) => s + (i % 4 === 0 && v > 0.001), 0)
        const changed = pixels.reduce((s, v, i) => s + (first[i] !== v), 0)
        reports.push({ name, total, active, changed, count: share(sky) })
      }
      flakes.dispose()
      for (const target of [rt, open, wall, roof, floor, meter]) target.dispose()
      return reports
    })
    t.diagnostic(JSON.stringify(records))
    for (const row of records) {
      if (row.name === 'partial') assert.ok(row.count > 0 && row.count < 4096)
      else assert.equal(row.count, 54000)
      if (row.name === 'covered' || row.name === 'hidden') assert.equal(row.total, 0)
      else assert.ok(row.total > 0 && row.active > 0, row.name)
      if (row.name === 'repeat' || row.name === 'snow') assert.equal(row.changed, 0)
      else assert.ok(row.changed > 40, row.name)
    }
    assert.ok(records.find((row) => row.name === 'lamp').total > records[0].total)
  })
