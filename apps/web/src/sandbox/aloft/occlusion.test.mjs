import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'

// node apps/web/src/sandbox/aloft/occlusion.test.mjs --gpu
if (process.argv.includes('--gpu'))
  test('orbital banks yield only the covered rays and keep local sunlight during chart arrival', async () => {
    const loader = registerHooks({
      resolve(name, context, next) {
        if (context.parentURL?.includes('/src/sandbox/')) {
          if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
          if (/^\.\.?\//.test(name) && !/\.(ts|js|json)$/.test(name)) name += '.ts'
        }
        return next(name, context)
      },
    })
    const { banksOnly } = await import('./shader.ts')
    loader.deregister()
    const { chromium } = await import('playwright')
    const browser = await chromium.launch()
    try {
      const page = await browser.newPage()
      const samples = await page.evaluate(source => {
        const gl = new OffscreenCanvas(1, 1).getContext('webgl2', { antialias: false })
        const program = gl.createProgram()
        function add(type, text) {
          const shader = gl.createShader(type)
          gl.shaderSource(shader, '#version 300 es\n' + text)
          gl.compileShader(shader)
          if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader))
          gl.attachShader(program, shader)
        }
        add(gl.VERTEX_SHADER, 'out vec2 vUV;void main(){vUV=vec2(.5);gl_Position=vec4(2.*vec2((gl_VertexID<<1)&2,gl_VertexID&2)-1.,0.,1.);}')
        add(gl.FRAGMENT_SHADER, source.replace('varying vec2', 'in vec2'))
        gl.linkProgram(program)
        if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program))
        gl.useProgram(program)
        const at = name => gl.getUniformLocation(program, name)
        // Hold all fields dense so any accidental hole at the boundary is measurable.
        const attachments = [gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]
        gl.bindFramebuffer(gl.FRAMEBUFFER, gl.createFramebuffer())
        for (const target of attachments) {
          const image = gl.createTexture()
          gl.bindTexture(gl.TEXTURE_2D, image)
          gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, 1, 1)
          gl.framebufferTexture2D(gl.FRAMEBUFFER, target, gl.TEXTURE_2D, image, 0)
        }
        gl.drawBuffers(attachments)
        const texel = new Uint8Array(4).fill(220)
        gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, texel)
        gl.activeTexture(gl.TEXTURE1)
        gl.bindTexture(gl.TEXTURE_3D, gl.createTexture())
        gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA, 1, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, texel)
        gl.uniform1i(at('cloudBase'), 1)
        gl.uniform1i(at('cloudFine'), 1)
        gl.uniform3fv(at('globeAxes'), [1, 0, 0, 0, 1, 0, 0, 0, 1])
        gl.uniform3f(at('sun'), 0, 1, 0)
        gl.uniform1f(at('finest'), .0007)
        gl.uniform4f(at('cloudBody'), .88, 4.81, .95, .53)
        gl.uniform4f(at('cloudStyle'), 1.12, 1.04, .36, 9.5)
        function sample(km, tilt, local, chart, radius, east = 0) {
          gl.uniform1f(at('planetKm'), radius)
          gl.uniform1f(at('height'), 1000 * (Math.hypot(radius + km, east) - radius))
          gl.uniform3f(at('center'), -east / radius, -1 - km / radius, 0)
          gl.uniform2f(at('cloudOrigin'), east + 1.55, 0)
          gl.uniform1f(at('closeBy'), local)
          gl.uniform1f(at('bankFade'), chart)
          gl.uniformMatrix4fv(at('fromScreen'), false, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, tilt, -1, 0, 1])
          gl.drawArrays(gl.TRIANGLES, 0, 3)
          const pixel = new Uint8Array(8)
          for (const [i, target] of attachments.entries()) {
            gl.readBuffer(target)
            gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel, 4 * i)
          }
          if (gl.getError() !== gl.NO_ERROR) throw Error('Readback failed')
          return { cloud: 255 - pixel[3], ice: pixel[5], shadow: 255 - pixel[6] }
        }
        // At 26 km the two slanted rays reach the low cloud beyond the 40 km
        // handoff. Only the second also meets ice beyond that distance.
        const dense = [1000, 6371].map(r => [
          sample(26, 0, 1, 1, r), sample(26, 1.55, 1, 1, r), sample(26, 2.3, 1, 1, r),
          sample(26, 0, .5, 1, r), sample(26, 0, .5, 0, r),
        ])
        // Keep the same clear column as the lens climbs out of the local
        // sky, then move the lens 81 km east and look back at it. The
        // global chart must still own the weather 210 km away.
        gl.uniform4f(at('cloudBody'), .88, 4.81, 0, .53)
        gl.uniform3fv(at('globeAxes'), [0, 1, 0, -1, 0, 0, 0, 0, 1])
        const reports = [1000, 6371].map(r => {
          const out = () => sample(90, 0, 0, 1, r, 210)
          const here = () => sample(90, -.9, 0, 1, r, 81)
          const distant = out(), natural = here()
          gl.uniform4f(at('cloudReport'), 0, .8, 0, 1)
          const cleared = [here(), ...[28, 32, 36, 40, 44].map(h => sample(h, 0, (44 - h) / 16, 1, r))]
          const outer = out()
          gl.uniform4f(at('cloudReport'), 0, .8, 0, 0)
          return { distant, natural, cleared, outer, restored: here() }
        })
        gl.uniform3fv(at('globeAxes'), [1, 0, 0, 0, 1, 0, 0, 0, 1])
        // A narrow cloud stripe. From sea level the beam crosses the deck
        // at x = 1.55 - 1.25 + (2.7 + .12) * 4/3 = 4.06 km. Zooming east
        // and looking back at that same patch of sea must keep it in shade.
        gl.activeTexture(gl.TEXTURE0)
        const stripe = new Uint8Array(128 * 4)
        for (let i = 0; i < 128; i++) stripe.set([i === 8 ? 255 : 0, 128, 255, 0], 4 * i)
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 128, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, stripe)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
        gl.uniform3f(at('sun'), .8, .6, 0)
        gl.uniform3f(at('advection'), 1.25, 0, 0)
        gl.uniform4f(at('cloudStyle'), 1.1, .85, 0, 20)
        gl.uniform4f(at('cloudBody'), 2.7, 3.7, .95, .53)
        const shade = sample(6, 0, 1, 1, 1000)
        const zoom = sample(11, -5 / 11, 1, 1, 1000, 5)
        const beside = sample(6, .15, 1, 1, 1000)
        gl.uniform4f(at('cloudBody'), 1, 2, .95, .53)
        const lower = sample(6, 0, 1, 1, 1000)

        // A single patch of local cloud on an otherwise clear planet.
        // Looking down the same column must keep it after the low pass
        // retires. Moving the air shifts both its head and its shadow.
        const chart = new Uint8Array(4)
        gl.activeTexture(gl.TEXTURE2)
        gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, chart)
        gl.uniform1i(at('skyMap'), 2)
        gl.activeTexture(gl.TEXTURE0)
        const patch = new Uint8Array(32 * 4)
        patch.fill(255, 0, 4)
        patch.fill(255, 31 * 4)
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 32, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, patch)
        gl.uniform1f(at('cloudSteps'), 72)
        gl.uniform1f(at('cloudReady'), 1)
        gl.uniform1f(at('cloudBend'), .0005)
        gl.uniform4f(at('cloudBody'), 1, 5, .9, .6)
        gl.uniform4f(at('cloudLook'), 1, 0, 1.9, .35)
        gl.uniform4f(at('cloudDeck'), 1, 4, .1, .035)
        gl.uniform3f(at('climate'), .9, .74, 1.7)
        gl.uniform3f(at('sun'), 0, 1, 0)
        gl.uniform3f(at('advection'), 1.55, 0, 0)
        const heights = [45, 48, 57, 70, 79].map(h => sample(h, 0, 0, 1, 1000))
        const viewed = sample(60, -10 / 57, 0, 1, 1000, 10)
        const gap = sample(60, 0, 0, 1, 1000, 10)
        const distant = sample(215, 0, 0, 1, 1000)
        gl.uniform3f(at('advection'), 11.55, 0, 0)
        const moved = sample(60, 0, 0, 1, 1000, 10)
        const left = sample(60, 0, 0, 1, 1000)
        return { dense, reports, shade, zoom, beside, lower, heights, viewed, gap, distant, moved, left }
      }, banksOnly)
      for (const [local, rim, grazing, partial, loading] of samples.dense) {
        assert.equal(local.cloud + local.ice, 0)
        assert.ok(Math.abs(local.shadow - 255 * .78) < 1)
        assert.ok(rim.cloud > 0 && rim.ice === 0)
        assert.ok(grazing.cloud > 0 && grazing.ice > 0)
        assert.ok(partial.cloud > 0 && partial.ice > 0)
        assert.equal(loading.cloud + loading.ice, 0)
        assert.ok(Math.abs(2 * loading.shadow - local.shadow) <= 1)
      }
      for (const { distant, natural, cleared, outer, restored } of samples.reports) {
        for (const v of [natural, distant]) assert.ok(v.cloud > 0 && v.ice > 0 && v.shadow > 0)
        for (const v of cleared) assert.deepEqual(v, { cloud: 0, ice: 0, shadow: 0 })
        assert.deepEqual(outer, distant)
        assert.deepEqual(restored, natural)
      }
      assert.equal(samples.shade.shadow, samples.dense[0][0].shadow)
      assert.equal(samples.zoom.shadow, samples.shade.shadow)
      assert.equal(samples.beside.shadow, 0)
      assert.equal(samples.lower.shadow, 0)
      for (const bank of [...samples.heights, samples.viewed, samples.moved]) {
        assert.ok(bank.cloud > 240, `lost local cloud ${JSON.stringify(bank)}`)
        assert.ok(bank.shadow > 180, `lost local shadow ${JSON.stringify(bank)}`)
      }
      for (const sky of [samples.gap, samples.distant, samples.left]) {
        assert.equal(sky.cloud, 0)
        assert.equal(sky.shadow, 0)
      }
    } finally {
      await browser.close()
    }
  })
