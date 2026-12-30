// Run with node tests/planet-relief.test.mjs --gpu
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'

if (process.argv.includes('--gpu')) test('orbital terrain keeps its depth, colour and silhouette through both relief crossings', async () => {
  const imports = registerHooks({
    resolve(name, context, next) {
      if (context.parentURL?.includes('/src/sandbox/')) {
        if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
        if (/^\.\.?\//.test(name) && !/\.(ts|js|json)$/.test(name)) name += '.ts'
      }
      return next(name, context)
    },
  })
  const { planetOnly } = await import('../src/sandbox/aloft/shader.ts').finally(() => imports.deregister())
  const { chromium } = await import('playwright')
  const browser = await chromium.launch({ channel: process.env.GRAVITY_BROWSER })
  try {
    const page = await browser.newPage()
    const result = await page.evaluate(source => {
      const gl = new OffscreenCanvas(1, 1).getContext('webgl2', { antialias: false })
      if (!gl.getExtension('EXT_color_buffer_float')) throw Error('Float readback unavailable')
      const program = gl.createProgram()
      function add(type, code) {
        const shader = gl.createShader(type)
        gl.shaderSource(shader, '#version 300 es\n' + code)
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
      const attachments = [gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]
      gl.bindFramebuffer(gl.FRAMEBUFFER, gl.createFramebuffer())
      for (const target of attachments) {
        const texture = gl.createTexture()
        gl.bindTexture(gl.TEXTURE_2D, texture)
        gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, 1, 1)
        gl.framebufferTexture2D(gl.FRAMEBUFFER, target, gl.TEXTURE_2D, texture, 0)
      }
      gl.drawBuffers(attachments)
      // A constant, dry plateau 2.5 km above the sea. Leave local tiles disabled.
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, 1, 1, 0, gl.RGBA, gl.FLOAT, new Float32Array([2.5, 0, 0, 1]))
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
      gl.activeTexture(gl.TEXTURE3)
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([142, 125, 103, 255]))
      gl.uniform1i(at('baseColour'), 3)
      for (const name of ['tileShare', 'tileRelief', 'tileColour', 'districts', 'closeDistrict']) gl.uniform1i(at(name), 1)
      gl.uniform1i(at('cloudVolume'), 2)
      gl.uniform3fv(at('globeAxes'), [1, 0, 0, 0, 1, 0, 0, 0, 1])
      gl.uniform3f(at('sun'), 0, 1, 0)
      gl.uniform1f(at('planetKm'), 1000)
      gl.uniform1f(at('chartMix'), 1)
      function sample(metres, tangent = 0) {
        const r = 1 + metres / 1e6
        const x = tangent / r
        gl.uniform1f(at('height'), metres)
        gl.uniform3f(at('center'), 0, -r, 0)
        gl.uniformMatrix4fv(at('fromScreen'), false, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, x, -Math.sqrt(1 - x*x), 0, 1])
        gl.drawArrays(gl.TRIANGLES, 0, 3)
        const pixel = new Float32Array(8)
        for (const [i, target] of attachments.entries()) {
          gl.readBuffer(target)
          gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.FLOAT, pixel, i * 4)
        }
        const error = gl.getError()
        if (error !== gl.NO_ERROR || !pixel.every(Number.isFinite)) throw Error('Invalid planet readback ' + [error, ...pixel])
        return { elevation: metres - 1e6 / pixel[3], light: [...pixel.slice(0, 3), ...pixel.slice(4, 7)] }
      }
      // Nadir, a ray grazing the peak past the sea horizon and an unobstructed ray.
      // The last interval spans 1 km so the shader cannot round away a fading peak.
      return [0, 1.001, 1.004].map(ray => [549999, 550001, 665000, 779000, 780001].map(h => sample(h, ray)))
    }, planetOnly)
    // The light buffer stores inverse range in alpha. The two RGB outputs
    // contain the planet's radiance and transmittance of the sky behind it.
    for (const [i, { elevation }] of result[0].entries()) {
      assert.ok(Math.abs(elevation - [2500, 2500, 1250, 0, 0][i]) < 2, String(elevation))
    }
    for (const ray of result) for (const i of [0, 3]) {
      const a = ray[i].light, b = ray[i + 1].light
      assert.ok(a.every((v, j) => Math.abs(v - b[j]) < .001), JSON.stringify({ a, b }))
    }
  } finally {
    await browser.close()
  }
})
