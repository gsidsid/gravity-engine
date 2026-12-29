// node tests/gpu-lamps.test.mjs --gpu
import assert from 'node:assert/strict'
import test from 'node:test'
import { withGPU } from './gpu-fixture.mjs'

if (process.argv.includes('--gpu')) test('overlapping lamps sum direction and its positive weight in the same pass', async () => {
  const results = await withGPU(async () => {
    const { engine, scene, Matrix, Vector3, RawTexture, Constants, read } = window.fixture
    const { Web } = await import('/src/sandbox/light/web.ts')
    const { Haze } = await import('/src/sandbox/light/haze.ts')
    const site = { uniqueId: 17, isEnabled: () => true, computeWorldMatrix: () => Matrix.Identity() }
    const lamp = [0,0,-3, 120000, 1,1,1,.3, 0,0,-1,0]
    const sources = { root: site, data: new Float32Array([...lamp, ...lamp]), count: 1 }
    const air = { sunHeight:.85, forward:.3, cloud:0, sunshine:1, precipitation:0, sight_m:30000 }
    const web = new Web(scene)
    web.fix({
      getVerticesData: () => [-1,-1,-5, 1,-1,-5, 0,1,-5],
      getIndices: () => [0,1,2],
      onDisposeObservable: scene.onDisposeObservable,
    }, Matrix.Identity().m, (_, __, paint) => { paint.r = paint.g = paint.b = .6 })
    web.update(Infinity)
    const haze = new Haze(scene, engine, web)
    await Promise.all(Object.values(haze.effects).map(f => f.effect.whenCompiledAsync()))
    haze.local.add(sources)
    const size = 16
    // The camera sees a flat receiver five metres ahead. Both white
    // lamps have equal intensity and shine in the view direction.
    const depth = new RawTexture(new Float32Array(size * size).fill(.8 / .99),
      size, size, Constants.TEXTUREFORMAT_R, scene, false, false, 1, Constants.TEXTURETYPE_FLOAT)
    const target = engine.createMultipleRenderTarget({ width:4, height:4 }, {
      textureCount:2, generateMipMaps:false, generateDepthBuffer:false,
      types:[2,2], samplingModes:[1,1],
    }, false)
    const values = []
    for (const count of [1,2]) {
      sources.count = count
      for (let i = 0; i === 0 || (i < 20 && !haze.active); i++) haze.prepare(site, Vector3.Zero())
      if (haze.live.count !== count) throw Error('Missing lamp source')
      engine.bindFramebuffer(target)
      engine.bindAttachments(engine.buildTextureLayout([true, true]))
      haze.draw('pool', air, depth.getInternalTexture(), [size,size], 0, effect => {
        effect.setFloat4('lens',.15,.15,0,0)
        effect.setFloat2('clip',1,100)
        effect.setMatrix('observer',Matrix.Identity())
      })
      engine.unBindFramebuffer(target)
      const colour = await read(target.textures[0])
      const direction = await read(target.textures[1])
      values.push([colour[40], ...direction.slice(40,44)])
    }
    target.dispose()
    depth.dispose()
    haze.dispose()
    return values
  }, undefined, {width:16,height:16})
  const [single, pair] = results
  for (const [intensity,x,y,z,weight] of results) {
    assert.ok(intensity > 0 && weight > 0, JSON.stringify(results))
    assert.ok(Math.abs(weight/intensity - 1) < .004)
    assert.ok(Math.abs(Math.hypot(x,y,z)/weight - 1) < .004)
    assert.ok(z/weight > .98)
  }
  assert.ok(Math.abs(pair[4]/single[4] - 2) < .004)
})
