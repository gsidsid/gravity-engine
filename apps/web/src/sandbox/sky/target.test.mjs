import assert from 'node:assert/strict'
import test from 'node:test'
import { withGPU } from '../../../tests/gpu-fixture.mjs'

// node apps/web/src/sandbox/sky/target.test.mjs --gpu
if (process.argv.includes('--gpu'))
  test('cloud history and the orbit height pass restore the camera on an interrupted draw', async () => {
    const result = await withGPU(async () => {
      const { engine, scene, read, FreeCamera, Vector3 } = window.fixture
      const { createCloudPicture, setCloudCover } = await import('/src/sandbox/sky/cloudscape.ts')
      const { createWay } = await import('/src/sandbox/aloft/way.ts')
      scene.useRightHandedSystem = true
      const camera = scene.activeCamera = new FreeCamera('orbit', new Vector3(0, 0, 1), scene)
      camera.setTarget(Vector3.Zero())
      const previous = scene.textures.length
      const make = layer => createCloudPicture(scene, `
        varying vUV: vec2f;
        uniform fromScreen: mat4x4f;
        uniform brightness: f32;
        @fragment
        fn main(input: FragmentInputs) -> FragmentOutputs {
          let brightness = uniforms.brightness;
          fragmentOutputs.fragData0 = vec4f(brightness,0.,0.,1.-brightness);
          fragmentOutputs.fragData1 = vec4f(.011,0.,.011,1.)*brightness;
        }
      `, ['brightness'], [], layer)
      const picture = make('local'), bank = make('banks'), planet = make('planet')
      const histories = () => Object.keys(engine._compiledEffects).filter(k => k.includes('+gravityCloudHistory@'))
      const planets = () => Object.keys(engine._compiledEffects).filter(k => k.includes('+gravityPlanetHistory@'))
      const way = createWay(scene, ['tileRelief', 'tileShare', 'baseRelief'])
      const main = engine.createMultipleRenderTarget({ width: 32, height: 24 }, {
        textureCount: 4, generateDepthBuffer: false, generateMipMaps: false,
      }, false)
      const layout = engine.buildTextureLayout([true, false, true, false])
      const viewport = { x: .125, y: .25, width: .5, height: .5 }
      engine.bindFramebuffer(main)
      engine.bindAttachments(layout)
      engine.setViewport(viewport)
      engine.setDepthBuffer(true)
      function check() {
        if (engine._currentRenderTarget !== main || engine._mrtAttachments.join() !== layout.join())
          throw Error('Lost the camera attachment layout')
        if (!engine.getDepthBuffer() || Object.keys(viewport).some(k => engine.currentViewport[k] !== viewport[k]))
          throw Error('Lost the camera depth test or viewport')
      }
      async function ready(draw) {
        const until = performance.now() + 15000
        while (!draw()) {
          if (performance.now() > until) throw Error('Sky pass never became ready')
          await new Promise(resolve => setTimeout(resolve, 16))
        }
        check()
      }
      async function interrupt(draw) {
        const interrupted = Error('interrupted sky binding')
        try {
          await ready(() => draw(() => { throw interrupted }))
          throw Error('Sky pass ignored the interrupted binding')
        } catch (e) {
          if (e !== interrupted) throw e
        }
        check()
      }
      const place = { lens: [0, 0, 0] }
      await ready(() => picture.draw(camera, place, e => e.setFloat('brightness', .5)))
      await interrupt(set => bank.prepare(camera, set))
      await ready(() => bank.prepare(camera, e => e.setFloat('brightness', .95)))
      await ready(() => bank.prepare(camera, () => { throw Error('Repeated orbital trial') }))
      if (bank.texture.getInternalTexture() || bank.away.getInternalTexture()) throw Error('Trial published a history')
      await ready(() => bank.draw(camera, place, e => e.setFloat('brightness', .25)))
      await ready(() => planet.draw(camera, place, e => e.setFloat('brightness', .625)))
      if (histories().length !== 1) throw Error('Expected one compiled cloud history effect')
      if (planets().length !== 1) throw Error('Expected a separate planetary history')
      planet.dispose()
      if (planets().length !== 0 || histories().length !== 1) throw Error('Retained or shared planetary history')
      const first = picture.texture.getInternalTexture()
      await interrupt(set => picture.draw(camera, place, set))
      if (picture.texture.getInternalTexture() !== first) throw Error('Interrupted history was published')
      await interrupt(set => way.draw(camera, set))
      await ready(() => picture.draw(camera, place, e => e.setFloat('brightness', .75)))
      if (picture.texture.getInternalTexture() === first) throw Error('Incomplete frame consumed a history slot')
      engine.unBindFramebuffer(main)
      const [other] = await read(bank.texture, { x: 2, y: 2, width: 1, height: 1 })
      bank.dispose()
      if (histories().length !== 1) throw Error('Prematurely retired a shared cloud history effect')
      const [red] = await read(picture.texture, { x: 2, y: 2, width: 1, height: 1 })
      // Consecutive 470 m displacements occur during smooth zoom. The
      // crossing should last one exposure. A reversal is a fresh picture.
      const zoom = []
      for (const [km, opacity] of [[1,0],[1.47,0],[1.94,.5],[2.41,0],[2.88,0],[2.41,.5]]) {
        const ready = picture.draw(camera, { lens: [0, 0, -km] }, e => e.setFloat('brightness', opacity))
        if (!ready) throw Error('A complete history was unavailable during zoom')
        const [value] = await read(picture.texture, { x: 2, y: 2, width: 1, height: 1 })
        zoom.push(value)
      }
      // Resize only the local history as the primary switches to a
      // smaller native surface. No old samples may bleed into a cut.
      const grid = () => [picture.texture, picture.away].map(t => {
        const { width, height } = t.getInternalTexture()
        return width+'x'+height
      }).join()
      const initial = grid()
      const cover = { raster: { width: 133, height: 87 } }
      setCloudCover(scene,cover)
      const resize = async value => {
        if (!picture.draw(camera, place, e => e.setFloat('brightness', value))) throw Error('Missing resized cloud history')
        const [next] = await read(picture.texture, { x: 1, y: 1, width: 1, height: 1 })
        if (Math.abs(next - value) > .005) throw Error('Stale resized cloud history ' + next)
      }
      await resize(.125)
      if (grid() !== '135x87,135x87') throw Error('Incorrect partial cloud tile ' + grid())
      cover.raster = undefined
      await resize(.875)
      if (grid() !== initial) throw Error('Native history size was not restored')
      way.dispose()
      picture.dispose()
      main.dispose()
      return { red, other, zoom, histories: histories().length, retained: scene.textures.length - previous }
    })
    assert.deepEqual(result, { red: .75, other: .25, zoom: [0, 0, .25, .25, 0, .5], histories: 0, retained: 0 })
  })
