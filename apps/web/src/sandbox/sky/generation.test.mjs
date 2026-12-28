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
        const baseline = { planes, volumes }
        planes = volumes = 0
        // Exercise the virtual-only branch on the same GPU as the control.
        engine.getRenderingCanvas().dataset.launch = 'preparing'
        engine.getGlInfo = () => ({ renderer: 'ANGLE Metal Renderer: Apple Paravirtual device' })
        const draw = gl.drawElements.bind(gl)
        let issued = 0
        gl.drawElements = (...args) => {
          issued++
          return draw(...args)
        }
        const staged = probe.createCloudscape(scene)
        const groups = []
        for (let i = 0; !staged.ready && i < 3000; i++) {
          if (!scene.getWaitingItemsCount()) throw Error('Incomplete cloud textures released launch')
          await new Promise((resolve) => setTimeout(resolve, 10))
          const before = issued
          engine.endFrame()
          if (issued !== before) groups.push(issued - before)
        }
        if (!staged.ready || scene.getWaitingItemsCount()) throw Error('Cloud bake did not release launch')
        gl.bindFramebuffer(gl.FRAMEBUFFER, gl.createFramebuffer())
        const maps = ['base', 'fine', 'map'].map((name) => {
          const internal = clouds[name].getInternalTexture()
          const texture = internal._hardwareTexture.underlyingResource
          const replacement = staged[name].getInternalTexture()._hardwareTexture.underlyingResource
          const level = Math.log2(internal.width)
          const target = internal.is3D ? gl.TEXTURE_3D : gl.TEXTURE_2D
          gl.bindTexture(target, texture)
          let final
          for (let mip = 0; mip <= level; mip++) {
            const side = internal.width >> mip
            const a = new Uint8Array(side * side * 4), b = new Uint8Array(a.length)
            for (let z = 0; z < (internal.is3D ? side : 1); z++) {
              function read(source, pixels) {
                if (internal.is3D)
                  gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, source, mip, z)
                else gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, target, source, mip)
                gl.readPixels(0, 0, side, side, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
              }
              read(texture, a)
              read(replacement, b)
              for (let j = 0; j < a.length; j++)
                if (a[j] !== b[j]) throw Error([name, mip, z, j, a[j], b[j]].join(' '))
            }
            final = a[0]
          }
          if (gl.getError() !== gl.NO_ERROR) throw Error('Missing final mipmap')
          return (
            internal.useMipMaps &&
            gl.getTexParameter(target, gl.TEXTURE_MIN_FILTER) === gl.LINEAR_MIPMAP_LINEAR &&
            final > 0
          )
        })
        engine.dispose()
        return { maps, planes, volumes, baseline, groups }
      })
      // Babylon also allocates the mip chain when it creates each target.
      assert.ok(result.volumes <= 4 && result.planes <= 2, JSON.stringify(result))
      assert.deepEqual(result.baseline, { planes: result.planes, volumes: result.volumes })
      assert.deepEqual(result.groups, [...Array(12).fill(16), 1])
      assert.deepEqual(result.maps, [true, true, true])
    } finally {
      await browser.close()
    }
  })
