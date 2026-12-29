import assert from 'node:assert/strict'
import test from 'node:test'
import { withGPU } from '../../../tests/gpu-fixture.mjs'

// node apps/web/src/sandbox/sky/target.test.mjs --gpu
if (process.argv.includes('--gpu'))
  test('cloud history and the orbit height pass restore the camera on an interrupted draw', async () => {
    const result = await withGPU(async () => {
      const { engine, scene, read, FreeCamera, Vector3, Constants } = window.fixture
      const { createCloudPicture } = await import('/src/sandbox/sky/cloudscape.ts')
      const { createWay } = await import('/src/sandbox/aloft/way.ts')
      scene.useRightHandedSystem = true
      const camera = scene.activeCamera = new FreeCamera('orbit', new Vector3(0, 0, 1), scene)
      camera.setTarget(Vector3.Zero())
      const previous = scene.textures.length
      const make = () => createCloudPicture(scene, `
        precision highp float;
        varying vec2 vUV;
        uniform mat4 fromScreen;
        uniform float brightness;
        layout(location=0) out vec4 light;
        layout(location=1) out vec4 beside;
        void main(){light=vec4(brightness,.25,.5,.75);beside=vec4(.3,0.,.1,.25);}
      `, ['brightness'], [], Constants.TEXTUREFORMAT_RGBA)
      const picture = make(), bank = make()
      const histories = () => Object.keys(engine._compiledEffects).filter(k => k.includes('+gravityCloudHistory@'))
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
      await ready(() => bank.draw(camera, place, e => e.setFloat('brightness', .25)))
      if (histories().length !== 1) throw Error('Expected one compiled cloud history effect')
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
      way.dispose()
      picture.dispose()
      main.dispose()
      return { red, other, histories: histories().length, retained: scene.textures.length - previous }
    })
    assert.deepEqual(result, { red: .75, other: .25, histories: 0, retained: 0 })
  })
