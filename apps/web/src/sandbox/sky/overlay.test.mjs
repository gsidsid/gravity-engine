import { test } from 'node:test'
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'

// Exercise the real overlay without a game build. Run with
// node apps/web/src/sandbox/sky/overlay.test.mjs --gpu
if (process.argv.includes('--gpu'))
  test('the last surface frame agrees with the planetary sky, including high ice', async () => {
    const loader = registerHooks({
      resolve(name, context, next) {
        if (context.parentURL?.includes('/src/sandbox/')) {
          if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
          if (/^\.\.?\//.test(name) && !/\.(ts|js|json)$/.test(name)) name += '.ts'
        }
        return next(name, context)
      },
    })
    const { cloudsOverShader } = await import('../light/passes.ts')
    loader.deregister()
    const { chromium } = await import('playwright')
    const browser = await chromium.launch()
    try {
      const page = await browser.newPage()
      const rows = await page.evaluate((source) => {
        const gl = new OffscreenCanvas(1, 1).getContext('webgl2', { antialias: false })
        const program = gl.createProgram()
        function add(type, text) {
          const shader = gl.createShader(type)
          gl.shaderSource(shader, '#version 300 es\n' + text)
          gl.compileShader(shader)
          if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader))
          gl.attachShader(program, shader)
        }
        add(
          gl.VERTEX_SHADER,
          'out vec2 vUV;void main(){vUV=vec2(.5);gl_Position=vec4(2.*vec2((gl_VertexID<<1)&2,gl_VertexID&2)-1.,0.,1.);}',
        )
        add(gl.FRAGMENT_SHADER, source)
        gl.linkProgram(program)
        if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program))
        gl.useProgram(program)
        const at = (name) => gl.getUniformLocation(program, name)
        // Look down through the high ice.
        gl.uniformMatrix4fv(at('observer'), false, [1, 0, 0, 0, 0, 0, -1, 0, 0, 1, 0, 0, 0, 0, 0, 1])
        for (const name of ['cloudView', 'landView'])
          gl.uniformMatrix4fv(at(name), false, [1, 0, 0, 0, 0, 0, 0, -1, 0, -1, 0, 0, 0, 0, 0, 1])
        gl.uniform3f(at('sunward'), 0, 1, 0)
        gl.uniform1f(at('planetKm'), 1000)
        gl.enable(gl.BLEND)
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA)
        gl.clearColor(0.12, 0.22, 0.31, 1)
        function input(name, unit, values) {
          gl.activeTexture(gl.TEXTURE0 + unit)
          gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
          gl.uniform1i(at(name), unit)
          for (const key of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER])
            gl.texParameteri(gl.TEXTURE_2D, key, gl.NEAREST)
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, 1, 1, 0, gl.RGBA, gl.FLOAT, new Float32Array(values))
        }
        input('landLight', 0, [0.01, 0.02, 0.03, 1000 / 9])
        // 30% local cloud and 28% high ice.
        input('cloudLight', 1, [0.03 + 0.28 * 0.724, 0.04 + 0.28 * 0.812, 0.05 + 0.28 * 0.929, 0.42])
        input('cloudAway', 2, [0.135, 0.28, 0.03, 0])
        function draw(share, code = 0, clouds = true, metres = 9000, z = 0, aloft = 9) {
          input('surfaceMeta', 3, [0, 0, 0, code / 255])
          input('depthMap', 4, [z, 0, 0, 1])
          gl.uniform2f(at('clip'), metres, 80000)
          gl.uniform3f(at('landReach'), 1.62, 3.6, share)
          gl.uniform1f(at('cloudy'), Number(clouds))
          gl.uniform1f(at('aloft'), aloft)
          gl.clear(gl.COLOR_BUFFER_BIT)
          gl.drawArrays(gl.TRIANGLES, 0, 3)
          const pixel = new Uint8Array(4)
          gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel)
          if (gl.getError() !== gl.NO_ERROR) throw Error('WebGL draw failed')
          return [...pixel.slice(0, 3)]
        }
        const rows = {
          near: draw(0),
          belowIce: draw(0, 0, true, 7000, 0, 7),
          half: draw(0.5),
          globe: draw(1),
          dry: draw(1, 0, false),
          ship: draw(1, 8),
          close: draw(1, 0, true, 60),
          sky: draw(1, 0, true, 9000, 1),
        }
        // A peak can hide a bank even if the local mesh lies farther away.
        input('cloudAway', 2, [4.5, 0.28, 4.2, 0])
        rows.peak = draw(1, 0, true, 14000, 0, 7)
        // The same nearby cloud across the last row of sea. In heavy
        // precipitation the haze hides the whole background on both sides.
        rows.horizon = [0, 0.25, 0.79, 0.996, 1].map((cover) => {
          input('cloudLight', 1, [0.42 * cover, 0.38 * cover, 0.31 * cover, 1 - cover])
          input('cloudAway', 2, [0.08 * cover, 0, 0.01 * cover, 0])
          gl.uniform4f(at('airMass'), 1, 0.8, 0.44, -4163)
          const sea = draw(0, 5)
          const farSea = draw(0, 5, true, 9000, 1)
          const sky = draw(0, 0, true, 9000, 1)
          const absent = draw(0, 0, false, 9000, 1)
          gl.uniform4f(at('airMass'), 1, 0, 4, -9000)
          const thin = draw(0, 0, true, 9000, 1)
          gl.uniform4f(at('airMass'), 1, 0, 40, -4163)
          const clear = draw(1, 0, true, 9000, 1)
          return { cover, sea, farSea, sky, absent, thin, clear }
        })
        // Isolate the high layer. A foreground surface must get exactly its
        // original colour even when zooming past the 80 m near cutoff.
        input('cloudLight', 1, [0.28 * 0.724, 0.28 * 0.812, 0.28 * 0.929, 0.72])
        input('cloudAway', 2, [0, 0.28, 0, 0])
        rows.ahead = [78, 82, 96, 110, 190, 850, 4300, 12000].map((m) => draw(1, 9, true, m, 0, 34))
        rows.ridge = draw(0, 1, true, 2300, 0, 13)
        rows.through = [1400, 1800, 2100, 2450, 2800, 3300, 4400].map((m) => draw(1, 10, true, m, 0, 12))
        // A shallow view does not descend as far as a vertical one. The
        // second ray turns at 10.25 km on the 1000 km radius globe.
        const down = (y, m, km) => {
          const x = Math.sqrt(1 - y * y)
          gl.uniformMatrix4fv(at('observer'), false, [1, 0, 0, 0, 0, x, -y, 0, 0, y, x, 0, 0, 0, 0, 1])
          return draw(1, 9, true, m, 0, km)
        }
        rows.oblique = down(0.25, 4400, 12)
        rows.tangent = down(0.05, 56000, 11.5)
        rows.beyond = down(0.5, 8200, 12)
        return rows
      }, cloudsOverShader)

      // The sky and ground mix cloud and terrain colours in light buffer units.
      const adopt = (v) => {
        const y = v ** 2.2,
          a = 2.51 - 2.43 * y,
          b = 0.03 - 0.59 * y
        return 255 * ((Math.sqrt(b * b + 0.56 * a * y) - b) / (2 * a)) ** (1 / 2.2)
      }
      const film = [0.01, 0.02, 0.03]
        .map((x) => (1 - Math.exp(-5.6 * x)) ** (1 / 2.2))
        .map((x) => 0.2 * x + 0.8 * x * x * (3 - 2 * x))
      const bank = [0.03 + 0.28 * 0.724, 0.04 + 0.28 * 0.812, 0.05 + 0.28 * 0.929]
      const close = (a, b) =>
        assert.ok(
          a.every((v, i) => Math.abs(v - b[i]) <= 2),
          JSON.stringify({ a, b }),
        )
      close(rows.sky, [31, 56, 79])
      close(rows.close, rows.sky)
      close(rows.ship, rows.near)
      for (const pixel of [...rows.ahead, rows.ridge, rows.oblique, rows.tangent, rows.through[0]]) {
        assert.deepEqual(pixel, rows.sky, 'high ice painted over a nearer surface')
      }
      const fullIce = [0.724, 0.812, 0.929].map((v, i) => 0.72 * rows.sky[i] + 0.28 * Math.min(255, adopt(Math.sqrt(v))))
      close(rows.through.at(-1), fullIce)
      close(rows.beyond, fullIce)
      for (let i = 1; i < rows.through.length; ++i) {
        const previous = rows.through[i - 1][0]
        const now = rows.through[i][0]
        assert.ok(now >= previous && now - previous < (fullIce[0] - rows.sky[0]) * 0.48, 'jump in the ice column')
      }
      close(
        rows.belowIce,
        [0.03, 0.04, 0.05].map((x, i) => 0.7 * rows.sky[i] + 0.3 * adopt(Math.sqrt(x / 0.3))),
      )
      close(rows.near, bank.map((v, i) => 0.42 * rows.sky[i] + 0.58 * adopt(Math.sqrt(v / 0.58))))
      close(rows.dry, film.map(adopt))
      close(rows.peak, rows.dry)
      for (const { cover, sea, farSea, sky, absent, thin, clear } of rows.horizon) {
        close(
          sea,
          [0.42, 0.38, 0.31].map((v, i) => (1 - cover) * rows.sky[i] + cover * adopt(Math.sqrt(v))),
        )
        close(farSea, sea)
        close(sky, sea)
        close(absent, rows.sky)
        close(clear, rows.sky)
        if (cover === 0.79) {
          // The clear sky already contained some of this bank. Applying
          // full coverage again would erase the illuminated gaps.
          assert.ok(thin.every((v, i) => v > rows.sky[i] && v < sky[i]))
        }
      }
      close(
        rows.globe,
        film.map((v, i) => 0.42 * adopt(v) + 0.58 * adopt(Math.sqrt(bank[i] / 0.58))),
      )
      close(
        rows.half,
        rows.globe.map((v, i) => (v + rows.near[i]) / 2),
      )
    } finally {
      await browser.close()
    }
  })
