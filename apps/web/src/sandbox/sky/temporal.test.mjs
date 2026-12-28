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
          const distances = [draw(0), draw(-0.006), draw(-0.094)]
          // Over the 1,000 km globe, a byte step of weighted distance
          // spans 3.92 km. Zoom 94 km toward clouds seen from above.
          function row(unit, ...pixels) {
            gl.activeTexture(gl.TEXTURE0 + unit)
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
            const values = new Uint8Array(pixels.flatMap(([r, a, b = 0, g = 0]) => [r, g, b, a]))
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, pixels.length, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, values)
          }
          const depths = (step) => draw(step, false).filter((_, i) => !(i % 2))
          row(2, [8, 0])
          row(3, [32, 255])
          const descending = [0, -0.00005, -0.0001, -0.094].map(depths)
          row(2, [32, 0])
          row(3, [8, 255])
          const ascending = depths(0.094)
          // A rim from the previous exposure survives between the new
          // rays. Its depth must follow the adjacent visible bank.
          function first(step) {
            draw(step, false)
            const pixel = new Uint8Array(4)
            gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel)
            return [pixel[0], pixel[3]]
          }
          row(0, [0, 255], [0, 0])
          row(1, [0, 0])
          row(2, [0, 0], [8, 0])
          row(3, [32, 255])
          const rim = first(-0.094)
          // After a zoom, a clear ray sees the same ice veil and light
          // at sea level whether its neighbour contains cloud or not.
          function shade(step, neighbour) {
            row(0, [0, 255], [0, neighbour])
            row(1, [0, 255])
            row(2, [0, 0, 164, 8], [8, 0, 164, 8])
            row(3, [0, 0, 72, 40])
            draw(step, false)
            const pixel = new Uint8Array(4)
            gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel)
            return [pixel[1], pixel[2]]
          }
          const shadeAtRim = [0, 0.00005, 0.0001, 0.008, -0.008].map((step) => shade(step, 0))
          const openSky = shade(0.008, 255)
          // Across a fractional texel, the bilinear depth weight differs
          // from the sharp colour weight. The bank itself is flat.
          row(0, [0, 127])
          row(1, [0, 255], [0, 255], [0, 0], [0, 255])
          row(2, [64, 0])
          row(3, [0, 0], [0, 0], [128, 255], [0, 0])
          const flat = first(0)
          row(1, [0, 255])
          row(3, [0, 0])
          // Look straight down through the last 44% of an overcast deck.
          gl.uniformMatrix4fv(
            at('fromScreen'),
            false,
            [1, 0, 0, 0, 0, 0, -1, 0, 0, 1, 0, 0, 0, 0, 0, 1],
          )
          gl.uniformMatrix4fv(at('before'), false, [1, 0, 0, 0, 0, 0, 0, -1, 0, -1, 0, 0, 0, 0, 0, 1])
          gl.uniform1f(at('veiled'), 1)
          const clear = [
            [0, 0, 0, 255],
            [0, 0, 0, 0],
          ]
          const bank = [
            [48, 42, 36, 143],
            [9, 0, 1, 112],
          ]
          function cross(previous, current, metres, lateral = 0) {
            gl.uniform3f(at('went'), lateral / 1000, metres / 1000, 0)
            const inputs = [current[0], previous[0], current[1], previous[1]]
            inputs.forEach((data, i) => {
              gl.activeTexture(gl.TEXTURE0 + i)
              gl.texSubImage2D(
                gl.TEXTURE_2D,
                0,
                0,
                0,
                1,
                1,
                gl.RGBA,
                gl.UNSIGNED_BYTE,
                new Uint8Array(data),
              )
            })
            gl.drawArrays(gl.TRIANGLES, 0, 3)
            return [0, 1].map((i) => {
              const rgba = new Uint8Array(4)
              gl.readBuffer(gl.COLOR_ATTACHMENT0 + i)
              gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, rgba)
              if (gl.getError() !== gl.NO_ERROR) throw Error('Cloud crossing failed')
              return Array.from(rgba)
            })
          }
          const falling = cross(bank, clear, -81)
          const sideways = cross(clear, bank, -12, 221)
          const exit = cross(sideways, clear, -20, 92)
          // Two neighbouring rays straddle a distant cloud. Either old
          // sample still fits their range, even after a rapid climb.
          function between(metres, opening = false) {
            const air = [0, 255], thick = [128, 0]
            const near = [0, 0], deep = [224, 255, 224]
            row(0, ...(opening ? [thick, air] : [air, thick]))
            row(1, opening ? thick : air)
            row(2, ...(opening ? [deep, near] : [near, deep]))
            row(3, opening ? deep : near)
            gl.uniform3f(at('went'), 0, metres / 1000, 0)
            gl.drawArrays(gl.TRIANGLES, 0, 3)
            const pixel = new Uint8Array(4)
            gl.readBuffer(gl.COLOR_ATTACHMENT0)
            gl.readPixels(1, 1, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel)
            if (gl.getError() !== gl.NO_ERROR) throw Error('Cloud edge read failed')
            return 255 - pixel[3]
          }
          return {
            shadeAtRim,
            openSky,
            sideways,
            exit,
            sideClear: cross(exit, clear, -20, 92),
            distances,
            descending,
            ascending,
            rim,
            flat,
            falling,
            after: cross(falling, clear, -81),
            rising: cross(clear, bank, 81),
            slow: cross(bank, clear, -6),
            jump: cross(bank, clear, -350),
            far: cross([bank[0], [48, 0, 28, 112]], clear, -81),
            closing: [0, 12, 25, 48].map((metres) => between(metres)),
            opening: between(-48, true),
          }
        },
        { shader: keepShader, side: cloudBlock },
      )
      assert.deepEqual(rows.sideClear, rows.after)
      const [stationary, cruise, brisk, rush] = rows.closing
      assert.equal(stationary, 0)
      assert.equal(cruise, stationary)
      assert.ok(cruise < brisk && brisk < rush)
      assert.ok(rush >= 50 && rush <= 90)
      assert.ok(Math.abs(rows.opening + rush - 255) <= 2)
      const [still, slow, fast] = rows.distances
      for (const [i, v] of fast.entries()) {
        assert.equal(v, i % 2 ? 12 : 18)
        assert.ok(v < slow[i] && slow[i] < still[i])
      }
      const [held, moving, close, zoom] = rows.descending
      assert.deepEqual([...new Set(held)].sort((a, b) => a - b), [20, 32])
      for (const [i, v] of zoom.entries()) {
        assert.equal(v, 8)
        assert.equal(close[i], v)
        assert.ok(v < moving[i] && moving[i] < held[i])
        assert.equal(rows.ascending[i], 32)
      }
      assert.equal(rows.rim[0], 4)
      assert.deepEqual(rows.openSky, [8, 164])
      const [fixed, halfway, ...moved] = rows.shadeAtRim
      assert.deepEqual(fixed, [24, 118])
      assert.deepEqual(halfway, [16, 141])
      for (const shade of moved) assert.deepEqual(shade, rows.openSky)
      assert.ok(Math.abs(rows.rim[1] - 128) <= 1)
      assert.ok(rows.flat[1] > 96)
      assert.ok(Math.abs(2 * rows.flat[0] - rows.flat[1]) <= 1)
      for (const [light] of [rows.falling, rows.rising, rows.sideways, rows.exit]) {
        assert.ok(Math.abs(light[3] - 199) <= 1, JSON.stringify(light))
        assert.ok(Math.abs(light[0] - 24) <= 1)
      }
      assert.equal(rows.falling[1][3], 0)
      assert.equal(rows.rising[1][3], 112)
      for (const [light] of [rows.after, rows.slow, rows.jump, rows.far])
        assert.deepEqual(light, [0, 0, 0, 255])
    } finally {
      await browser.close()
    }
  })
