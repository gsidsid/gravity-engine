import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { packWaves, swellCount } from '../src/sandbox/ocean/waves.ts'

// Hold one place in the water while the ship flies across it. One positive
// train at a time lets us recover its phase from height and slope even where
// the amplitude changes in a group of far-off crests.
function* crossings() {
  const point = [372, -247]
  for (let i = 0; i < swellCount; i++) {
    const east = Math.cos(i), south = Math.sin(i), wavelength = 126.2 * .79 ** i
    const k = 2 * Math.PI / wavelength, initial = .42 + .72 * i
    const waves = Array.from({ length: swellCount }, (_, j) =>
      [east, south, j === i ? .1 : 0, wavelength, initial])
    for (const distance of [482, 417, 281, 200, 142, 69, 61, 57, 34, 11, 0, -95, -232, -427]) {
      const p = [.8 * distance, .6 * distance]
      const offset = [point[0] - p[0], point[1] - p[1]]
      const time = 50 + (482 - distance) / 535
      const phase = k * (east * point[0] + south * point[1]) - Math.sqrt(9.81 * k) * time + initial
      const packed = []
      packWaves(packed, { offset, time, waves })
      yield { i, distance, k, p, offset, packed, phase }
    }
  }
}

test('each swell carries the clock of a fixed chart point through the approach', () => {
  for (const { i, p, packed, phase } of crossings()) {
    const [x, z, , origin] = new Float32Array(packed.slice(i * 4, i * 4 + 4))
    const shown = x * p[0] + z * p[1] + origin
    assert.ok(Math.hypot(Math.cos(shown) - Math.cos(phase), Math.sin(shown) - Math.sin(phase)) < 1e-4)
  }
})

// GRAVITY_BROWSER=chromium node tests/ocean-grazing.test.mjs --gpu
if (process.argv.includes('--gpu'))
  test('the actual ocean mesh and reflected slope follow the solver through near and distant water', async t => {
    const loader = registerHooks({
      resolve(name, context, next) {
        if (context.parentURL?.includes('/src/sandbox/')) {
          if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
          if (name.startsWith('.') && !/\.[a-z]+$/.test(name)) name += '.ts'
        }
        return next(name, context)
      },
    })
    const { vertexSource, fragmentSource } = await import('../src/sandbox/ocean/surface.ts')
      .finally(() => loader.deregister())
    const { chromium } = await import('playwright')
    const browser = await chromium.launch({
      channel: process.env.GRAVITY_BROWSER || 'chromium',
      args: process.platform === 'darwin' ? ['--use-angle=metal'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
    })
    t.after(() => browser.close())
    const page = await browser.newPage()
    const cases = [...crossings()]
    const samples = await page.evaluate(({ vertexSource, fragmentSource, cases }) => {
      const gl = new OffscreenCanvas(1, 1).getContext('webgl2', { antialias: false })
      if (!gl.getExtension('EXT_color_buffer_float')) throw Error('Floating point receiver missing')
      const program = gl.createProgram()
      function add(type, source) {
        const s = gl.createShader(type)
        gl.shaderSource(s, '#version 300 es\n#define BEND 5.0e-7\n' + source.replaceAll('texture2D', 'texture'))
        gl.compileShader(s)
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s))
        gl.attachShader(program, s)
      }
      add(gl.VERTEX_SHADER, vertexSource.replaceAll('attribute', 'in').replaceAll('varying', 'out')
        .replace('void main(){', 'void main(){gl_PointSize=1.;'))
      // Draw the unlit height and slope before the other patches, the rain
      // and the foam. A wind of zero gives both wind heights zero weight.
      add(gl.FRAGMENT_SHADER, fragmentSource.slice(0, fragmentSource.indexOf('void main()')).replaceAll('varying', 'in') + `
        uniform vec2 at;
        layout(location=0) out vec4 result;
        void main(){
          vec2 slope;float crowd,before;
          float h=swell(at,slope,crowd,before);
          result=vec4(h,slope,location.y);
        }`)
      gl.linkProgram(program)
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program))
      gl.useProgram(program)
      gl.bindFramebuffer(gl.FRAMEBUFFER, gl.createFramebuffer())
      const out = gl.createTexture()
      gl.bindTexture(gl.TEXTURE_2D, out)
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, 1, 1)
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, out, 0)
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, 1, 1)
      const u = name => gl.getUniformLocation(program, name)
      gl.uniform4f(u('surf'), 8, .2, 9.81, 4.5)
      gl.uniformMatrix4fv(u('world'), false, [1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1])
      // Send every vertex to the centre of the single-pixel receiver.
      gl.uniformMatrix4fv(u('worldViewProjection'), false, [...Array(15).fill(0), 1])
      const vertex = gl.getAttribLocation(program, 'position')
      const pixel = new Float32Array(4)
      return cases.map(({ offset, p, packed }) => {
        gl.uniform4fv(u('swells'), packed)
        gl.uniform2fv(u('shoreOrigin'), offset)
        gl.uniform2fv(u('at'), p)
        gl.vertexAttrib3f(vertex, p[0], 0, p[1])
        gl.drawArrays(gl.POINTS, 0, 1)
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.FLOAT, pixel)
        if (gl.getError()) throw Error('Ocean readback failed')
        return [...pixel]
      })
    }, { vertexSource, fragmentSource, cases })
    for (const [n, [h, dx, dz, mesh]] of samples.entries()) {
      const { i, distance, k, phase } = cases[n]
      const gradient = (dx * Math.cos(i) + dz * Math.sin(i)) / k
      const amplitude = Math.hypot(h, gradient)
      const label = `wave ${i} at ${distance} m`
      assert.ok(amplitude > .003, label)
      assert.ok(Math.hypot(h / amplitude - Math.sin(phase), gradient / amplitude - Math.cos(phase)) < .001, label)
      const t = Math.min(1, Math.max(0, (k * (.031 * Math.abs(distance) + .22) - 1.7) / (3.14 - 1.7)))
      assert.ok(Math.abs(mesh - h * (1 - t * t * (3 - 2 * t))) < .0001, label)
    }
  })
