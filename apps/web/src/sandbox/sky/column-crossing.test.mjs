// GRAVITY_BROWSER=chromium node src/sandbox/sky/column-crossing.test.mjs --gpu
import assert from 'node:assert/strict'
import test from 'node:test'
import { withGPU } from '../../../tests/gpu-fixture.mjs'

if (process.argv.includes('--gpu'))
  test('local cloud exposure follows the dense side of a crossing for one frame', async () => {
    const rows = await withGPU(async () => {
      const { cloudHistory, historyVertex, skyLayer } = await import('/src/sandbox/sky/history.wgsl.ts')
      const { scene, fragment, Matrix, RawTexture, Constants, ShaderLanguage } = window.fixture
      const samplers = ['newLight', 'oldLight', 'newBeside', 'oldBeside']
      const history = {
        source: cloudHistory, shaderLanguage: ShaderLanguage.WGSL, outputs: ['rgba32float', 'rgba32float'], samplers,
        vertexShader: historyVertex,
        uniforms: ['fromScreen', 'before', 'turned', 'known', 'went', 'layer', 'turn', 'continuity'],
      }
      const fx = await fragment(history)
      const textures = samplers.map(() => RawTexture.CreateRGBATexture(new Float32Array(4), 1, 1,
        scene, false, false, Constants.TEXTURE_NEAREST_SAMPLINGMODE, Constants.TEXTURETYPE_FLOAT))
      // WebGPU's near plane is z = 0. The central ray points down -Z.
      const from = Matrix.Translation(0, 0, -1)
      function sample(body, km, ice = 0) {
        return [[body, 0, 0, 1-body-ice], [km*body, ice, km*body, body]]
      }
      async function draw(current, old, path = .022, known = 1, swing = 0, continuity = 0, lateral = 0) {
        const before = Matrix.FromArray([1,0,0,0,0,1,0,0,-2*swing,0,-1,-1,0,0,0,0])
        const inputs = [current[0], old[0], current[1], old[1]]
        for (const [i, values] of inputs.entries()) textures[i].update(new Float32Array(values))
        fx.draw(effect => {
          for (const [i, name] of samplers.entries()) effect.setTexture(name, textures[i])
          effect.setMatrix('fromScreen', from).setMatrix('before', before)
          effect.setMatrix3x3('turned', [1,0,0,0,1,0,0,0,1])
          effect.setInt('layer', skyLayer.local).setFloat('known', known).setFloat('continuity', continuity)
          effect.setFloat3('went', lateral, 0, -path).setInt2('turn', 0, 0)
        })
        return [Array.from(await fx.read(0)), Array.from(await fx.read(1))]
      }
      const near = sample(.9, .011), wisp = sample(.06, 3), far = sample(.9, 4), clear = sample(0, 0)
      const exit = await draw(clear, near), enter = await draw(near, wisp)
      const reverse = await draw(wisp, enter)
      const zoom = await draw(near, wisp, .47, 1, 0, 1)
      const pull = await draw(wisp, zoom, .43, 1, 0, 1)
      const front = sample(.9, .11)
      const rows = {
        enter, leave: await draw(wisp, near), exit, clear: await draw(clear, exit),
        reverse, after: await draw(wisp, reverse), through: await draw(clear, enter),
        slow: await draw(near, wisp, .010), idle: await draw(near, wisp, 0), cut: await draw(near, wisp, .34),
        turn: await draw(near, wisp, .022, 1, .05), start: await draw(near, wisp, .022, 0),
        far: await draw(far, sample(.06,.011)), ice: await draw(near, sample(.06, 2, .02)),
        zoom, pull, settled: await draw(wisp, pull, .38, 1, 0, 1),
        zoomTurn: await draw(near, wisp, .47, 1, .05, 1),
        zoomFar: await draw(far, wisp, .47, 1, 0, 1),
        swept: await draw(front, wisp, .47, 1, 0, 1),
        lateral: await draw(front, wisp, 0, 1, 0, 1, .47),
        capped: await draw(sample(.9, .51), wisp, 1.2, 1, 0, 1),
      }
      fx.dispose()
      for (const texture of textures) texture.dispose()
      // Old cloud on the left half only. A clear new view may keep a
      // diffuse exposure for a frame, never the old silhouette.
      const width = 32
      const edge = await fragment({ ...history, width })
      const fields = samplers.map((_, i) => {
        const values = new Float32Array(width * 4)
        for (let x = 0; x < width; x++) values.set((i % 2 && x < width / 2 ? near : clear)[i >> 1], x * 4)
        return RawTexture.CreateRGBATexture(values, width, 1, scene, false, false,
          Constants.TEXTURE_NEAREST_SAMPLINGMODE, Constants.TEXTURETYPE_FLOAT)
      })
      edge.draw(e => {
        for (const [i, name] of samplers.entries()) e.setTexture(name, fields[i])
        e.setMatrix('fromScreen', from).setMatrix('before', Matrix.FromArray([1,0,0,0,0,1,0,0,0,0,-1,-1,0,0,0,0]))
        e.setMatrix3x3('turned', [1,0,0,0,1,0,0,0,1])
        e.setInt('layer', skyLayer.local).setFloat('known', 1).setFloat('continuity', 1)
        e.setFloat3('went', 0, 0, -.47).setInt2('turn', 0, 0)
      })
      const result = await edge.read()
      for (let i = 0; i < result.length; i += 4) {
        if (!(Math.abs(result[i] - .225) < .002 && Math.abs(result[i + 3] - .775) < .002))
          throw Error('Stale cloud outline at ' + i / 4 + ' with light ' + result[i])
      }
      edge.dispose()
      for (const texture of fields) texture.dispose()
      return rows
    })
    const close = (v, target, name) => assert.ok(Math.abs(v-target)<.002, name+' '+v+' vs '+target)
    for (const [name, [light, distance]] of Object.entries(rows)) {
      const body = ['clear','exit','through'].includes(name) ? 0 : ['leave','reverse','after','pull','settled'].includes(name) ? .06 : .9
      close(distance[3], body, name+' raw opacity')
      if (name === 'slow') assert.ok(light[0] > .5 && light[0] < .85)
      else if (['enter','leave','reverse','zoom','pull','swept'].includes(name)) close(light[0], .48, name)
      else close(light[0], ['exit','through'].includes(name) ? .45 : body, name)
      if (name === 'enter' || name === 'reverse') {
        close(distance[2]/light[0], .011, name+' first surface')
        assert.ok(distance[0]>distance[2], 'Separated layers still have distinct mean and first depths')
      }
      close(1-light[3], light[0], name+' transmittance')
    }
  })
