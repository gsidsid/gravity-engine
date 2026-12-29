// GRAVITY_BROWSER=chromium node src/sandbox/sky/column-crossing.test.mjs --gpu
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'

if (process.argv.includes('--gpu')) test('local cloud exposure follows the dense side of a crossing for one frame', async () => {
  const hooks = registerHooks({
    resolve(name, context, next) {
      if (context.parentURL?.endsWith('/sky/cloudscape.ts')) {
        if (name.startsWith('@babylonjs/core/')) name += '.js'
        if (name === './shade') name += '.ts'
      }
      return next(name, context)
    },
  })
  const { keepShader } = await import('./cloudscape.ts').finally(() => hooks.deregister())
  const { chromium } = await import('playwright')
  const browser = await chromium.launch({ channel: process.env.GRAVITY_BROWSER || 'chromium' })
  try {
    const page = await browser.newPage()
    const rows = await page.evaluate(source => {
      const gl = new OffscreenCanvas(1, 1).getContext('webgl2')
      if (!gl.getExtension('EXT_color_buffer_float')) throw Error('Need a float target')
      const program = gl.createProgram()
      function add(type, text) {
        const stage = gl.createShader(type)
        gl.shaderSource(stage, '#version 300 es\n' + text)
        gl.compileShader(stage)
        if (!gl.getShaderParameter(stage, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(stage))
        gl.attachShader(program, stage)
      }
      add(gl.VERTEX_SHADER, 'out vec2 vUV;void main(){vUV=vec2(.5);gl_Position=vec4(2.*vec2((gl_VertexID<<1)&2,gl_VertexID&2)-1.,0.,1.);}')
      add(gl.FRAGMENT_SHADER, source.replace('varying vec2 vUV;', 'in vec2 vUV;'))
      gl.linkProgram(program)
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program))
      gl.useProgram(program)
      const at = name => gl.getUniformLocation(program, name)
      gl.bindFramebuffer(gl.FRAMEBUFFER, gl.createFramebuffer())
      const outputs = [gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]
      for (const attachment of outputs) {
        const texture = gl.createTexture()
        gl.bindTexture(gl.TEXTURE_2D, texture)
        gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, 1, 1)
        gl.framebufferTexture2D(gl.FRAMEBUFFER, attachment, gl.TEXTURE_2D, texture, 0)
      }
      gl.drawBuffers(outputs)
      for (const [unit, name] of ['newLight','oldLight','newBeside','oldBeside'].entries()) {
        gl.uniform1i(at(name), unit)
        gl.activeTexture(gl.TEXTURE0 + unit)
        gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
      }
      gl.uniformMatrix4fv(at('fromScreen'), false, [1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1])
      gl.uniformMatrix3fv(at('turned'), false, [1,0,0,0,1,0,0,0,1])
      gl.uniform1f(at('veiled'), 1)
      function sample(body, km, ice = 0) {
        return [[body, 0, 0, 1-body-ice], [km*body, ice, km*body, body]]
      }
      function draw(current, old, path = .022, known = 1, swing = 0) {
        gl.uniform1f(at('known'), known)
        gl.uniform3f(at('went'), 0, 0, -path)
        gl.uniformMatrix4fv(at('before'), false, [1,0,0,0,0,1,0,0,-2*swing,0,-1,-1,0,0,0,0])
        for (const [unit, values] of [current[0],old[0],current[1],old[1]].entries()) {
          gl.activeTexture(gl.TEXTURE0 + unit)
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, 1, 1, 0, gl.RGBA, gl.FLOAT, new Float32Array(values))
        }
        gl.drawArrays(gl.TRIANGLES, 0, 3)
        return outputs.map(attachment => {
          const pixel = new Float32Array(4)
          gl.readBuffer(attachment)
          gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.FLOAT, pixel)
          if (gl.getError() !== gl.NO_ERROR) throw Error('Failed to read cloud exposure')
          return Array.from(pixel)
        })
      }
      const near = sample(.9, .011), wisp = sample(.06, 3), far = sample(.9, 4), clear = sample(0, 0)
      const exit = draw(clear, near), enter = draw(near, wisp)
      const reverse = draw(wisp, enter)
      return {
        enter, leave: draw(wisp, near), exit, clear: draw(clear, exit),
        reverse, after: draw(wisp, reverse), through: draw(clear, enter),
        slow: draw(near, wisp, .010), idle: draw(near, wisp, 0), cut: draw(near, wisp, .34),
        turn: draw(near, wisp, .022, 1, .05), start: draw(near, wisp, .022, 0),
        far: draw(far, sample(.06,.011)), ice: draw(near, sample(.06, 2, .02)),
      }
    }, keepShader)
    const close = (v, target, name) => assert.ok(Math.abs(v-target)<.002, name+' '+v+' vs '+target)
    for (const [name, [light, distance]] of Object.entries(rows)) {
      const body = ['clear','exit','through'].includes(name) ? 0 : ['leave','reverse','after'].includes(name) ? .06 : .9
      close(distance[3], body, name+' raw opacity')
      if (name === 'slow') assert.ok(light[0] > .5 && light[0] < .85)
      else if (['enter','leave','reverse'].includes(name)) close(light[0], .48, name)
      else close(light[0], ['exit','through'].includes(name) ? .45 : body, name)
      if (name === 'enter' || name === 'reverse') {
        close(distance[2]/light[0], .011, name+' first surface')
        assert.ok(distance[0]>distance[2], 'Separated layers still have distinct mean and first depths')
      }
      close(1-light[3], light[0], name+' transmittance')
    }
  } finally {
    await browser.close()
  }
})
