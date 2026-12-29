import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'

// node apps/web/src/sandbox/aloft/film.test.mjs --gpu
if (process.argv.includes('--gpu'))
  test('a dark planet edge stays dark after subpixel motion in the sky and terrain overlay', async () => {
    const loader = registerHooks({
      resolve(name, context, next) {
        if (context.parentURL?.includes('/src/sandbox/')) {
          if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
          if (/^\.\.?\//.test(name) && !/\.(ts|js|json)$/.test(name)) name += '.ts'
        }
        return next(name, context)
      },
    })
    const { planetKept, film } = await import('./shader.ts')
    loader.deregister()
    const { chromium } = await import('playwright')
    const browser = await chromium.launch()
    try {
      const page = await browser.newPage()
      const counts = await page.evaluate(({ source, film }) => {
        const size = 32
        const gl = new OffscreenCanvas(size, size).getContext('webgl2', { antialias: false })
        const program = gl.createProgram()
        function add(type, text) {
          const shader = gl.createShader(type)
          gl.shaderSource(shader, '#version 300 es\n' + text)
          gl.compileShader(shader)
          if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader))
          gl.attachShader(program, shader)
        }
        add(gl.VERTEX_SHADER, 'out vec2 vUV;void main(){vUV=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(2.*vUV-1.,0.,1.);}')
        // Feed the result of the actual planetary reconstruction straight to the display curve.
        add(gl.FRAGMENT_SHADER, source.replace('varying vec2', 'in vec2').replace('void main()', 'void keep()') +
          film + '\nvoid main(){keep();vec3 v=film(light.rgb);light=vec4(light.r,v);}')
        gl.linkProgram(program)
        if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program))
        gl.useProgram(program)
        const at = name => gl.getUniformLocation(program, name)
        for (const [i, name] of ['newLight', 'oldLight', 'newBeside', 'oldBeside'].entries()) {
          gl.activeTexture(gl.TEXTURE0 + i)
          gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
          const side = i % 2 ? size : size / 2
          const data = new Float32Array(4 * side * side)
          // A red glint on the edge of a dark ridge in the previous exposure.
          for (let j = 0; j < side * side; j++) {
            const red = i === 1 && j % side === 12 ? .7 : .0005
            data.set(i < 2 ? [red, .02, .43, 2] : [0, 0, 0, 1], j * 4)
          }
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, side, side, 0, gl.RGBA, gl.FLOAT, data)
          gl.uniform1i(at(name), i)
        }
        gl.uniform1f(at('known'), 1)
        gl.uniformMatrix4fv(at('fromScreen'), false, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1])
        gl.uniformMatrix4fv(at('before'), false, [1, 0, 0, 0, 0, 1, 0, 0, -.5 / size, 0, -1, -1, 0, 0, 0, 0])
        gl.uniformMatrix3fv(at('turned'), false, [1, 0, 0, 0, 1, 0, 0, 0, 1])
        if (!gl.getExtension('EXT_color_buffer_float')) throw Error('Float output unavailable')
        gl.bindFramebuffer(gl.FRAMEBUFFER, gl.createFramebuffer())
        const outputs = [gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]
        gl.activeTexture(gl.TEXTURE4)
        for (const attachment of outputs) {
          const target = gl.createTexture()
          gl.bindTexture(gl.TEXTURE_2D, target)
          gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, size, size)
          gl.framebufferTexture2D(gl.FRAMEBUFFER, attachment, gl.TEXTURE_2D, target, 0)
        }
        gl.drawBuffers(outputs)
        gl.drawArrays(gl.TRIANGLES, 0, 3)
        const pixels = new Float32Array(size * size * 4)
        gl.readPixels(0, 0, size, size, gl.RGBA, gl.FLOAT, pixels)
        if (gl.getError() !== gl.NO_ERROR) throw Error('Readback failed')
        function display(light) {
          const v = (1 - Math.exp(-5.6 * light)) ** (1 / 2.2)
          return .2 * v + .8 * v * v * (3 - 2 * v)
        }
        let undershoot = 0, invalid = 0, error = 0
        for (let i = 0; i < pixels.length; i += 4) {
          if (pixels[i] < 0) {
            undershoot++
            if (!(Math.abs(pixels[i + 1]) < 1e-6)) invalid++
          }
          error = Math.max(error, Math.abs(pixels[i + 2] - display(.02)), Math.abs(pixels[i + 3] - display(.43)))
        }
        // A receding planet leaves empty space next to a bright limb.
        // Both the light and the opacity on those rays must be gone.
        for (let i = 0; i < 4; i++) {
          gl.activeTexture(gl.TEXTURE0 + i)
          const side = i % 2 ? size : size / 2
          const image = new Float32Array(4 * side * side)
          for (let j = 0; j < side * side; j++) {
            const ground = i % 2 || j % side >= side / 2
            // Some bilinear samples keep a trace of the next ray's inverse distance.
            const lit = ground ? [i === 1 ? .22 : .2, .2, .2, 2] : [0, 0, 0, Math.floor(j / side) % 2 ? .000002 : 0]
            const rest = ground ? [0, 0, 0, 1] : [1, 1, 1, 0]
            image.set(i < 2 ? lit : rest, j * 4)
          }
          gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, side, side, gl.RGBA, gl.FLOAT, image)
        }
        gl.uniform3f(at('went'), 0, 0, -.02)
        let ghost = 0, limb = 1
        for (const x of [0, 1]) for (const y of [0, 1]) {
          gl.uniform2i(at('turn'), x, y)
          gl.drawArrays(gl.TRIANGLES, 0, 3)
          const edge = new Float32Array(12)
          for (const attachment of outputs) for (const row of [size / 2, size / 2 + 2]) {
            gl.readBuffer(attachment)
            gl.readPixels(size / 2 - 2 + x, row + y, 3, 1, gl.RGBA, gl.FLOAT, edge)
            if (attachment === gl.COLOR_ATTACHMENT0) {
              ghost = Math.max(ghost, Math.abs(edge[0]))
              limb = Math.min(limb, edge[8])
            } else ghost = Math.max(ghost, 1 - edge[0], edge[3])
          }
        }
        if (gl.getError() !== gl.NO_ERROR) throw Error('Planet limb readback failed')
        return { undershoot, invalid, error, ghost, limb }
      }, { source: planetKept, film })
      assert.ok(counts.undershoot > 0)
      assert.equal(counts.invalid, 0)
      assert.ok(counts.error < .001)
      assert.equal(counts.ghost, 0)
      // The illuminated ray next to it still mixes with the brighter history.
      assert.ok(counts.limb > .205 && counts.limb < .215)
    } finally {
      await browser.close()
    }
  })
