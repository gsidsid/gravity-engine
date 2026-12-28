// Run with node src/sandbox/sky/phase.test.mjs --gpu
import assert from 'node:assert/strict'
import test from 'node:test'
import { cloudBank } from './approach.ts'
import { cloudBlock } from './handoff.ts'

if (process.argv.includes('--gpu'))
  test('cloud samples cover a cycle without a screen-aligned beat over the coast', async () => {
    const { chromium } = await import('playwright')
    const browser = await chromium.launch()
    try {
      const page = await browser.newPage()
      const shift = cloudBank.slice(cloudBank.indexOf('float cloudShift()'))
      assert.ok(shift.includes('float cloudShift()'))
      const rows = await page.evaluate(({ shift, block }) => {
        const width = 192, height = 108
        const gl = new OffscreenCanvas(width, height).getContext('webgl2', {antialias:false})
        const program = gl.createProgram()
        const add = (type, source) => {
          const shader = gl.createShader(type)
          gl.shaderSource(shader, '#version 300 es\n' + source)
          gl.compileShader(shader)
          if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader))
          gl.attachShader(program, shader)
        }
        add(gl.VERTEX_SHADER, 'void main(){gl_Position=vec4((gl_VertexID==1?3.:-1.),(gl_VertexID==2?3.:-1.),0.,1.);}')
        add(gl.FRAGMENT_SHADER, 'precision highp float;uniform float tick,height;out vec4 result;\n' +
          shift + '\nvoid main(){result=vec4(cloudShift(),0.,0.,1.);}')
        gl.linkProgram(program)
        if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program))
        gl.useProgram(program)
        gl.disable(gl.DITHER)
        const data = new Uint8Array(width * height * 4)
        const count = block * block
        return [0, 1700, 4700, 13600, 28000].map(metres => {
          gl.uniform1f(gl.getUniformLocation(program, 'height'), metres)
          let maxBeat = 0, mean = 0, min = 1, max = 0
          const turns = new Set()
          for (let frame = 0; frame < count; frame++) {
            gl.uniform1f(gl.getUniformLocation(program, 'tick'), frame / count / .61803399)
            gl.drawArrays(gl.TRIANGLES, 0, 3)
            gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, data)
            if (gl.getError() !== gl.NO_ERROR) throw Error('Cannot read the sampling phases')
            turns.add(data[0])
            // The prior phase gradient made a diagonal peak at this
            // frequency. Measure its amplitude relative to total variation.
            let x = 0, y = 0, energy = 0
            for (let i = 0; i < data.length; i += 4) {
              const a = data[i] / 255, k = i / 4
              const angle = 2 * Math.PI * 52.9829189 * (.06711056 * (k % width) + .00583715 * Math.floor(k / width))
              x += (a - .5) * Math.cos(angle)
              y += (a - .5) * Math.sin(angle)
              energy += Math.abs(a - .5)
              mean += a
              min = Math.min(min, a)
              max = Math.max(max, a)
            }
            maxBeat = Math.max(maxBeat, Math.hypot(x, y) / energy)
          }
          return {metres, maxBeat, mean:mean / (count * width * height), span:max - min, turns:turns.size}
        })
      }, {shift, block:cloudBlock})
      for (const r of rows) {
        assert(r.maxBeat < .05, JSON.stringify(r))
        assert(Math.abs(r.mean - .5) < .01, JSON.stringify(r))
        assert.equal(r.turns, cloudBlock * cloudBlock)
        assert(r.span > .1 && (r.metres < 3500 || r.span < .25), JSON.stringify(r))
      }
    } finally {
      await browser.close()
    }
  })
