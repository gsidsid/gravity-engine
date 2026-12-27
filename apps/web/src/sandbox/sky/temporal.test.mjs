import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { cloudBlock } from './handoff.ts'

// node apps/web/src/sandbox/sky/temporal.test.mjs --gpu
if (process.argv.includes('--gpu'))
  test('a descending camera keeps the bank in front of the ground on every phase', async () => {
    const loader = registerHooks({
      resolve(name, context, next) {
        if (context.parentURL?.endsWith('/sky/cloudscape.ts')) {
          if (name.startsWith('@babylonjs/core/')) name += '.js'
          if (name === './shade') name += '.ts'
        }
        return next(name, context)
      },
    })
    const { keepShader } = await import('./cloudscape.ts')
    loader.deregister()
    const { chromium } = await import('playwright')
    const browser = await chromium.launch()
    try {
      const page = await browser.newPage()
      const rows = await page.evaluate(
        ({ shader, side }) => {
          const gl = new OffscreenCanvas(side, side).getContext('webgl2')
          const program = gl.createProgram()
          function add(type, text) {
            const stage = gl.createShader(type)
            gl.shaderSource(stage, '#version 300 es\n' + text)
            gl.compileShader(stage)
            if (!gl.getShaderParameter(stage, gl.COMPILE_STATUS))
              throw Error(gl.getShaderInfoLog(stage))
            gl.attachShader(program, stage)
          }
          // Every phase sees the same descending ray. No change in colour or opacity
          // gives away the error if the distance from the previous eye survives.
          add(
            gl.VERTEX_SHADER,
            'out vec2 vUV;void main(){vUV=vec2(.5);gl_Position=vec4(2.*vec2((gl_VertexID<<1)&2,gl_VertexID&2)-1.,0.,1.);}',
          )
          add(gl.FRAGMENT_SHADER, shader.replace('varying vec2 vUV;', 'in vec2 vUV;'))
          gl.linkProgram(program)
          if (!gl.getProgramParameter(program, gl.LINK_STATUS))
            throw Error(gl.getProgramInfoLog(program))
          gl.useProgram(program)
          const at = (name) => gl.getUniformLocation(program, name)
          gl.disable(gl.DITHER)
          gl.bindFramebuffer(gl.FRAMEBUFFER, gl.createFramebuffer())
          for (const dest of [gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]) {
            const texture = gl.createTexture()
            gl.bindTexture(gl.TEXTURE_2D, texture)
            gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, side, side)
            gl.framebufferTexture2D(gl.FRAMEBUFFER, dest, gl.TEXTURE_2D, texture, 0)
          }
          gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1])
          for (const [unit, name] of ['newLight', 'oldLight', 'newBeside', 'oldBeside'].entries()) {
            gl.activeTexture(gl.TEXTURE0 + unit)
            gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
            gl.uniform1i(at(name), unit)
            // Scale the old and new distances together to fit the byte target.
            const pixel = new Uint8Array(
              unit < 2 ? [76, 76, 76, 0] : unit === 2 ? [18, 0, 12, 0] : [216, 0, 210, 0],
            )
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, pixel)
          }
          gl.uniformMatrix4fv(at('fromScreen'), false, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1])
          gl.uniformMatrix4fv(at('before'), false, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, -1, -1, 0, 0, 0, 0])
          gl.uniformMatrix3fv(at('turned'), false, [1, 0, 0, 0, 1, 0, 0, 0, 1])
          gl.uniform1f(at('known'), 1)
          function draw(travel, local = true) {
            gl.uniform3f(at('went'), 0, 0, travel)
            gl.uniform1f(at('veiled'), +local)
            gl.drawArrays(gl.TRIANGLES, 0, 3)
            gl.readBuffer(gl.COLOR_ATTACHMENT1)
            const pixels = new Uint8Array(4 * side * side)
            gl.readPixels(0, 0, side, side, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
            if (gl.getError() !== gl.NO_ERROR) throw Error('WebGL draw failed')
            return Array.from(pixels).filter((_, i) => i % 4 === 0 || i % 4 === 2)
          }
          return [draw(0), draw(-0.006), draw(-0.094), draw(-0.094, false)]
        },
        { shader: keepShader, side: cloudBlock },
      )
      const [still, slow, fast, globe] = rows
      for (const [i, v] of fast.entries()) {
        assert.equal(v, i % 2 ? 12 : 18)
        assert.ok(v < slow[i] && slow[i] < still[i])
        if (!(i % 2)) assert.equal(globe[i], still[i])
      }
    } finally {
      await browser.close()
    }
  })
