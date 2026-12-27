import assert from 'node:assert/strict'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

// node apps/web/src/sandbox/sky/generation.test.mjs --gpu
if (process.argv.includes('--gpu'))
  test('cloud mipmaps are built from complete volumes, once per target', async () => {
    const { build } = await import('vite')
    const { chromium } = await import('playwright')
    const entry = fileURLToPath(new URL('./generation-probe.ts', import.meta.url))
    const [bundle] = await build({
      configFile: false,
      logLevel: 'error',
      plugins: [
        {
          name: 'cloud-probe',
          resolveId: (id) => (id === entry ? entry : null),
          load: (id) =>
            id === entry
              ? `
          export { Engine } from '@babylonjs/core/Engines/engine'
          export { Scene } from '@babylonjs/core/scene'
          export { createCloudscape } from './cloudscape.ts'
        `
              : null,
        },
      ],
      build: { lib: { entry, name: 'probe', formats: ['iife'] }, write: false },
    })
    const browser = await chromium.launch()
    try {
      const page = await browser.newPage()
      await page.addScriptTag({ content: bundle.output[0].code })
      const result = await page.evaluate(async () => {
        const engine = new probe.Engine(document.createElement('canvas'), false)
        const scene = new probe.Scene(engine)
        const gl = engine._gl
        const generate = gl.generateMipmap.bind(gl)
        let volumes = 0,
          planes = 0
        gl.generateMipmap = (target) => {
          if (target === gl.TEXTURE_3D) volumes++
          if (target === gl.TEXTURE_2D) planes++
          generate(target)
        }
        const clouds = probe.createCloudscape(scene)
        for (let i = 0; !clouds.ready && i < 1000; i++)
          await new Promise((resolve) => setTimeout(resolve, 10))
        if (!clouds.ready) throw Error('Cloud generation did not finish')
        gl.bindFramebuffer(gl.FRAMEBUFFER, gl.createFramebuffer())
        const maps = [clouds.base, clouds.fine, clouds.map].map((map) => {
          const internal = map.getInternalTexture()
          const texture = internal._hardwareTexture.underlyingResource
          const level = Math.log2(internal.width)
          const target = internal.is3D ? gl.TEXTURE_3D : gl.TEXTURE_2D
          gl.bindTexture(target, texture)
          if (internal.is3D)
            gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, texture, level, 0)
          else gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, target, texture, level)
          const pixel = new Uint8Array(4)
          gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel)
          if (gl.getError() !== gl.NO_ERROR) throw Error('Missing final mipmap')
          return (
            internal.useMipMaps &&
            gl.getTexParameter(target, gl.TEXTURE_MIN_FILTER) === gl.LINEAR_MIPMAP_LINEAR &&
            pixel[0] > 0
          )
        })
        engine.dispose()
        return { maps, planes, volumes }
      })
      // Babylon also allocates the mip chain when it creates each target.
      assert.ok(result.volumes <= 4 && result.planes <= 2, JSON.stringify(result))
      assert.deepEqual(result.maps, [true, true, true])
    } finally {
      await browser.close()
    }
  })
