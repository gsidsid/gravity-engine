import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import { cloudGround } from './shade.ts'

// node apps/web/src/sandbox/sky/rolls.test.mjs --gpu
if (process.argv.includes('--gpu'))
  test('cloud streets have a wind direction but no single spacing across the chart', async () => {
    const { build } = await import('vite')
    const { chromium } = await import('playwright')
    const entry = fileURLToPath(new URL('./rolls-probe.ts', import.meta.url))
    const [bundle] = await build({
      configFile: false,
      logLevel: 'error',
      plugins: [{
        name: 'rolls-probe',
        resolveId: id => id === entry ? entry : null,
        load: id => id === entry ? `
          export { Engine } from '@babylonjs/core/Engines/engine'
          export { Scene } from '@babylonjs/core/scene'
          export { createCloudscape } from './cloudscape.ts'
        ` : null,
      }],
      build: { lib: { entry, name: 'probe', formats: ['iife'] }, write: false },
    })
    const browser = await chromium.launch()
    try {
      const page = await browser.newPage()
      await page.addScriptTag({ content: bundle.output[0].code })
      const cases = await page.evaluate(async (ground) => {
        const size = 192
        const engine = new probe.Engine(document.createElement('canvas'), false)
        engine.setSize(size, size)
        const clouds = probe.createCloudscape(new probe.Scene(engine))
        for (let i = 0; !clouds.ready && i < 1000; i++) await new Promise(r => setTimeout(r, 10))
        if (!clouds.ready) throw Error('Cloud generation did not finish')
        const gl = engine._gl
        gl.bindFramebuffer(gl.FRAMEBUFFER, null)
        gl.bindVertexArray(gl.createVertexArray())
        gl.viewport(0, 0, size, size)
        for (const state of [gl.DEPTH_TEST, gl.BLEND, gl.CULL_FACE, gl.DITHER]) gl.disable(state)
        gl.activeTexture(gl.TEXTURE0)
        gl.bindTexture(gl.TEXTURE_2D, clouds.map.getInternalTexture()._hardwareTexture.underlyingResource)
        for (const axis of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, axis, gl.REPEAT)
        const program = gl.createProgram()
        function add(type, source) {
          const shader = gl.createShader(type)
          gl.shaderSource(shader, '#version 300 es\n' + source)
          gl.compileShader(shader)
          if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader))
          gl.attachShader(program, shader)
        }
        add(gl.VERTEX_SHADER, 'void main(){gl_Position=vec4(2.*vec2((gl_VertexID<<1)&2,gl_VertexID&2)-1.,0.,1.);}')
        add(gl.FRAGMENT_SHADER, `
          precision highp float;
          uniform vec2 lens;
          out vec4 colour;
          ${ground}
          void main(){
            // 31.4 km with the wind vertical. The old 1.96 km stripes
            // repeated exactly sixteen times horizontally.
            vec2 wind=normalize(vec2(.83,.5578)),p=gl_FragCoord.xy/${size}.-.5;
            vec2 q=lens+31.4159265*(p.x*vec2(-wind.y,wind.x)+p.y*wind);
            float shadow=1.-cloudShade(vec3(q.x,0.,q.y),vec3(0.,1.,0.));
            colour=vec4(ground(q).x,shadow,0.,1.);
          }`)
        gl.linkProgram(program)
        if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program))
        gl.useProgram(program)
        const at = key => gl.getUniformLocation(program, key)
        function field(span, rolls) {
          gl.uniform4f(at('cloudStyle'), 1.1, span, .5, 22)
          gl.uniform4f(at('cloudKind'), rolls, 0, 0, 0)
          gl.drawArrays(gl.TRIANGLES, 0, 3)
          const data = new Uint8Array(size * size * 4)
          gl.readPixels(0, 0, size, size, gl.RGBA, gl.UNSIGNED_BYTE, data)
          if (gl.getError() !== gl.NO_ERROR) throw Error('Cloud field readback failed')
          return data
        }
        function measure(data, channel) {
          let sum = 0, squares = 0, along = 0, across = 0
          const columns = new Float64Array(size)
          for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
            const i = 4 * (y * size + x) + channel, v = data[i]
            columns[x] += v
            sum += v
            squares += v * v
            if (x) across += Math.abs(v - data[i - 4])
            if (y) along += Math.abs(v - data[i - 4 * size])
          }
          // The largest fraction of field variance in any periodic row
          // between 1 and 4 kilometres. A single pure sine gives one.
          let peak = 0
          for (let k = 8; k <= 32; k++) {
            let a = 0, b = 0
            for (let x = 0; x < size; x++) {
              const phase = 2 * Math.PI * k * x / size
              a += columns[x] * Math.cos(phase)
              b += columns[x] * Math.sin(phase)
            }
            peak = Math.max(peak, 2 * (a * a + b * b) / (size * size * squares - sum * sum))
          }
          return { peak, ratio: across / along, mean: sum / (255 * size * size) }
        }
        // Launch weather and approximate advected positions at about 19 km
        // on the F1 and C4 return flights, then a weather scale transition.
        function observe(x, z, span, cover, rolls) {
          gl.uniform2f(at('lens'), x, z)
          gl.uniform4f(at('cloudBody'), 2, 3, cover, .8)
          const pixels = field(span, rolls)
          const a = field(1.698, rolls), b = field(1.702, rolls)
          let jump = 0
          for (let i = 0; i < a.length; i++) jump = Math.max(jump, Math.abs(a[i] - b[i]))
          return { bank: measure(pixels, 0), shadow: measure(pixels, 1), jump }
        }
        const cases = [observe(-380.077, 1879.505, 1.971, .856, .634), observe(709.885, -617.974, .366, .313, .599)]
        engine.dispose()
        return cases
      }, cloudGround)
      for (const { bank, shadow, jump } of cases) {
        for (const field of [bank, shadow]) {
          assert.ok(field.peak < .04, JSON.stringify(field))
          assert.ok(field.ratio > 1.2 && field.ratio < 4, JSON.stringify(field))
        }
        assert.ok(jump <= 1, `weather scale changed the field by ${jump} bytes`)
      }
      assert.ok(cases[0].bank.mean > .25 && cases[0].bank.mean < .37)
      assert.ok(cases[1].bank.mean > .07 && cases[1].bank.mean < .16)
    } finally {
      await browser.close()
    }
  })
