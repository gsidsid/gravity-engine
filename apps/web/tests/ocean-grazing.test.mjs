import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector.js'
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
    const { vertexSource, fragmentSource, sheet } = await import('../src/sandbox/ocean/surface.ts')
      .finally(() => loader.deregister())
    const { chromium } = await import('playwright')
    const browser = await chromium.launch({
      channel: process.env.GRAVITY_BROWSER || 'chromium',
      args: process.platform === 'darwin' ? ['--use-angle=metal'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
    })
    t.after(() => browser.close())
    const page = await browser.newPage()
    const cases = [...crossings()]
    const { samples, heights } = await page.evaluate(({ vertexSource, fragmentSource, cases }) => {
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
      function draw(p) {
        gl.uniform2fv(u('at'), p)
        gl.vertexAttrib3f(vertex, p[0], 0, p[1])
        gl.drawArrays(gl.POINTS, 0, 1)
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.FLOAT, pixel)
        if (gl.getError()) throw Error('Ocean readback failed')
        return [...pixel]
      }
      const samples = cases.map(({ offset, p, packed }) => {
        gl.uniform4fv(u('swells'), packed)
        gl.uniform2fv(u('shoreOrigin'), offset)
        return draw(p)
      })
      // Worst case for solver clearance. All sixteen crests align, giving
      // two metres of lift. Isolate the long wind sea with a nonzero texel.
      gl.uniform2f(u('shoreOrigin'), 0, 0)
      gl.uniform4fv(u('swells'), Array.from({ length: 16 }, () => [0, .2, .125, Math.PI/2]).flat())
      gl.uniform4f(u('surf'), 8, 1, 9.81, 4.5)
      gl.uniform4f(u('seaState'), 0, 0, 25, 0)
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([128,128,128,0]))
      gl.activeTexture(gl.TEXTURE1)
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, 1, 1)
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([128,128,129,0]))
      gl.uniform1i(u('long_'), 1)
      const heights = [0, 12, 14, 21, 42, 55, 70, 91].map(radius => {
        const height = (clearance, hit = 0) => {
          gl.uniform4f(u('impact'), .3, hit, 2, clearance)
          const [swell, , , mesh] = draw([radius, 0])
          return mesh - swell
        }
        return {
          radius, water: height(0), contact: height(17), margin: height(18),
          quarter: height(28), half: height(38), full: height(58), above: height(80),
          latched: height(0, 1), latchedAbove: height(80, 1),
        }
      })
      return { samples, heights }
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
    await t.test('long crests pass under a flying ship but stay clear of the entire solver contact envelope', () => {
      for (const h of heights) {
        const t = Math.min(1, Math.max(0, (h.radius - 14) / 56))
        assert.ok(h.full > .01)
        assert.ok(Math.abs(h.water - h.full * t * t * (3 - 2 * t)) < .0001)
        assert.equal(h.contact, h.water)
        assert.equal(h.margin, h.water)
        assert.equal(h.latched, h.latchedAbove)
        assert.ok(Math.abs(h.quarter - h.water - .15625 * (h.full - h.water)) < .0001)
        assert.ok(Math.abs(h.half - .5 * (h.water + h.full)) < .0001)
        assert.equal(h.above, h.full)
      }
    })
    await t.test('every skipped corner belongs only to triangles wholly beyond a common clip plane', async () => {
      const views = [
        // Eye height, azimuth, downward tilt, roll, vertical field of view
        [133, 3.28, .21, 0, .8], [0, -1, .01, 1.2, .8], [-4, 1.1, -.38, 0, .8],
        [15, 1.4, .7, -.9, 1.47], [80, 2.4, -.57, .37, .2], [2100, 2, .05, 0, .8],
      ].map(([height, yaw, tilt, roll, fov]) => {
        const world = Matrix.Translation(0, -height, 0)
        const aim = new Vector3(Math.cos(yaw), -Math.tan(tilt), Math.sin(yaw))
        const view = Matrix.LookAtRH(Vector3.Zero(), aim, Vector3.Up()).multiply(Matrix.RotationZ(roll))
        const projection = Matrix.PerspectiveFovRH(fov, 16 / 9, .3, 100000)
        return [Array.from(world.m), Array.from(world.multiply(view).multiply(projection).m)]
      })
      const result = await page.evaluate(({ views, vertexSource, sheet }) => {
        // Capture two positions for each vertex in one draw. Run all waves
        // even for skipped vertices, retaining the inexpensive position too.
        const gl = new OffscreenCanvas(1, 1).getContext('webgl2')
        const program = gl.createProgram()
        const vs = vertexSource.replaceAll('attribute', 'in').replaceAll('varying', 'out').replaceAll('texture2D', 'texture')
          .replace('void main(){', 'out vec4 coarse;out float skipped;void main(){')
          .replace('if(outOfView(plane,r))return;', 'skipped=outOfView(plane,r)?1.:0.;coarse=gl_Position;')
        for (const [type, source] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, 'void main(){}']]) {
          const s = gl.createShader(type)
          gl.shaderSource(s, '#version 300 es\n#define BEND 5.e-7\n' + source)
          gl.compileShader(s)
          if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s))
          gl.attachShader(program, s)
        }
        gl.transformFeedbackVaryings(program, ['gl_Position', 'coarse', 'skipped'], gl.INTERLEAVED_ATTRIBS)
        gl.linkProgram(program)
        if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program))
        gl.useProgram(program)
        const { rings, segments, inner, reach } = sheet, count = rings * segments + 1
        const vertices = new Float32Array(3 * count), triangles = []
        for (let r = 0; r < rings; r++) for (let i = 0; i < segments; i++) {
          const radius = inner * Math.expm1(Math.log1p(reach / inner) * (r + 1) / rings)
          const a = 1 + r * segments + i, b = 1 + r * segments + (i + 1) % segments
          vertices[a*3] = radius * Math.sin(i * 2 * Math.PI / segments)
          vertices[a*3+2] = radius * Math.cos(i * 2 * Math.PI / segments)
          triangles.push(r ? a - segments : 0, a, b)
          if (r) triangles.push(a - segments, b, b - segments)
        }
        const pos = gl.getAttribLocation(program, 'position')
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
        gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW)
        gl.enableVertexAttribArray(pos)
        gl.vertexAttribPointer(pos, 3, gl.FLOAT, false, 0, 0)
        const data = new Float32Array(9 * count), target = gl.TRANSFORM_FEEDBACK_BUFFER
        gl.bindBuffer(target, gl.createBuffer())
        gl.bufferData(target, data.byteLength, gl.STREAM_READ)
        gl.bindBufferBase(target, 0, gl.getParameter(gl.TRANSFORM_FEEDBACK_BUFFER_BINDING))
        gl.enable(gl.RASTERIZER_DISCARD)
        gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
        gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, 1, 1)
        const u = name => gl.getUniformLocation(program, name)
        const waves = Array.from({ length: 16 }, (_, i) => [.18 * Math.cos(i), .18 * Math.sin(i), .2, .3 * i])
        gl.uniform4fv(u('swells'), waves.flat())
        gl.uniform4f(u('surf'), 8, 1.6, 9.81, 4.5)
        gl.uniform4f(u('seaState'), 11, 0, 21, 0)
        const planes = i => (data[i] < -data[i+3] ? 1 : 0) | (data[i] > data[i+3] ? 2 : 0)
          | (data[i+1] < -data[i+3] ? 4 : 0) | (data[i+1] > data[i+3] ? 8 : 0)
        let checks = 0
        for (const [world, clip] of views) {
          gl.uniform4f(u('impact'), 0, 0, 0, Math.max(0, -world[13]))
          gl.uniformMatrix4fv(u('world'), false, world)
          gl.uniformMatrix4fv(u('worldViewProjection'), false, clip)
          gl.beginTransformFeedback(gl.POINTS)
          gl.drawArrays(gl.POINTS, 0, count)
          gl.endTransformFeedback()
          gl.getBufferSubData(target, 0, data)
          if (gl.getError()) throw Error('Clip readback failed')
          const mask = Uint8Array.from({ length: count }, (_, i) =>
            planes(9 * i) & (data[9*i+8] ? planes(9 * i + 4) : 15))
          for (let k = 0; k < triangles.length; k += 3) {
            const a = triangles[k], b = triangles[k+1], c = triangles[k+2]
            if (!(data[9*a+8] || data[9*b+8] || data[9*c+8])) continue
            if (!(mask[a] & mask[b] & mask[c])) throw Error('Partly visible triangle ' + k / 3)
            checks++
          }
        }
        return checks
      }, { views, vertexSource, sheet })
      assert.ok(result > 100000, result + ' triangles checked')
    })
  })
