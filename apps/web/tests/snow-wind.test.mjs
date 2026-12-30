// Run the packed-tree comparison with node tests/snow-wind.test.mjs --gpu.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'

test('the wind box encloses all three families of rays that can affect snow', () => {
  // Bound the entire tail, using the largest possible supply and the
  // greatest lateral shift. Shorter bank and side rays start in the middle.
  const tail = 1.1 / .13
  assert.ok(tail + .2 * Math.sqrt(1.1) < 9)
  assert.ok(6 < tail && 3 < tail)
  const climb = .015 / Math.sqrt(.9 + .015 ** 2)
  assert.ok(.28 >= .35 - .15 && .28 + tail * climb < .35 + .15)
})

if (process.argv.includes('--gpu'))
  test('settling treats an open passage differently from nearby and transformed walls', async t => {
    const { NullEngine } = await import('@babylonjs/core/Engines/nullEngine.js')
    const { Scene } = await import('@babylonjs/core/scene.js')
    const { Matrix } = await import('@babylonjs/core/Maths/math.vector.js')
    const { Mesh } = await import('@babylonjs/core/Meshes/mesh.js')
    const loader = registerHooks({
      resolve(name, context, next) {
        if (context.parentURL?.includes('/src/sandbox/')) {
          if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
          if (/^\.\.?\//.test(name) && !/[.](ts|json|js)$/.test(name)) name += '.ts'
        }
        if (name.endsWith('.json')) return { ...next(name, context), importAttributes: { type: 'json' } }
        return next(name, context)
      },
    })
    const { openWeb } = await import('../src/sandbox/light/web.ts')
    const { settleShader } = await import('../src/sandbox/light/snow.ts').finally(() => loader.deregister())
    const engine = new NullEngine(), scene = new Scene(engine), web = openWeb(scene)
    t.after(() => { web.dispose(); scene.dispose(); engine.dispose() })
    // The two walls are one assembly. Its instance box spans open sky between
    // them. Reuse it at an angle with half the gap and twice the length.
    const mesh = new Mesh('passage', scene)
    const positions = [], indices = []
    for (const x of [-14, 14]) for (const z of [-16, 0]) {
      const i = positions.length / 3
      positions.push(x,-1,z, x,4,z, x,4,z+16, x,-1,z+16)
      indices.push(i,i+1,i+2, i,i+2,i+3)
    }
    mesh.setVerticesData('position', positions)
    mesh.setIndices(indices)
    const matrices = new Float32Array(48)
    Matrix.Identity().copyToArray(matrices)
    Matrix.Scaling(.5, 1, 2).multiply(Matrix.RotationY(.4)).multiply(Matrix.Translation(60, 0, 40)).copyToArray(matrices, 16)
    Matrix.Scaling(1 / 7, 1, 1).multiply(Matrix.Translation(0, 0, 28)).copyToArray(matrices, 32)
    web.fix(mesh, matrices, () => {})
    assert.ok(web.update(Infinity))
    const { chromium } = await import('playwright')
    const browser = await chromium.launch({ channel: process.env.GRAVITY_BROWSER || 'chromium' })
    t.after(() => browser.close())
    const page = await browser.newPage()
    const rows = await page.evaluate(({ source, root, data }) => {
      const gl = document.createElement('canvas').getContext('webgl2')
      gl.disable(gl.DITHER)
      const p = gl.createProgram()
      function add(type, text) {
        const shader = gl.createShader(type)
        gl.shaderSource(shader, '#version 300 es\n' + text)
        gl.compileShader(shader)
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader))
        gl.attachShader(p, shader)
      }
      add(gl.VERTEX_SHADER, `
        void main(){
          vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
          gl_Position=vec4(2.*p-1.,0.,1.);
        }`)
      // Exercise the production functions together. A constant 4 m top
      // isolates contributions from actual ray hits at the test walls.
      add(gl.FRAGMENT_SHADER, source.slice(0, source.indexOf('void main(){')) + `
        uniform vec3 at;
        void main(){
          mask=ivec2(0);
          bool vacant=openToWind(at.xz,at.y);
          float s=drifted(ivec2(0),at.xz,at.y,.375);
          outColor=vec4(float(vacant),float(abs(s-.375)>.0001),0.,1.);
        }`)
      gl.linkProgram(p)
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p))
      gl.useProgram(p)
      gl.viewport(0, 0, 1, 1)
      const loc = name => gl.getUniformLocation(p, name)
      function texture(slot, name, size, values) {
        gl.activeTexture(gl.TEXTURE0 + slot)
        gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, size, values.length / (4 * size), 0, gl.RGBA, gl.FLOAT, values)
        gl.uniform1i(loc(name), slot)
      }
      const tree = new Float32Array(data.length + 2048 * 8 * 4)
      tree.set(data, 2048 * 8 * 4)
      texture(0, 'web', 2048, tree)
      texture(1, 'heights', 1, new Float32Array([4, 0, 0, 0]))
      gl.uniform4f(loc('roots'), root, 0, 0, 1)
      gl.uniform4f(loc('bed'), .435, 1, 0, 0)
      gl.uniform1f(loc('texel'), 1 / 16)
      function sample(x, z, dx, dz, h = 0) {
        gl.uniform3f(loc('at'), x, h, z)
        gl.uniform2f(loc('WIND'), dx, dz)
        gl.drawArrays(gl.TRIANGLES, 0, 3)
        const out = new Uint8Array(4)
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, out)
        if (gl.getError() || out[3] !== 255) throw Error('missing snow sample')
        return [out[0] === 255, out[1] === 255]
      }
      const c = Math.cos(.4), s = Math.sin(.4)
      return [
        // Near the bank and in its lee. The gap centre is still clear
        // even though the top-level box contains it.
        sample(0, 0, 1, 0), sample(12, 0, 1, 0), sample(-12, 0, 1, 0),
        // Just inside the last positive tail, outside the effective
        // range but still in the box, then outside the box.
        sample(-5.6, 0, 1, 0), sample(-5.4, 0, 1, 0), sample(-4, 0, 1, 0),
        // The first passage is clear here, but the shorter gap in
        // the overlapping instance still shelters this sample.
        sample(0, 15, 1, 0),
        sample(60+5*c, 40-5*s, c, -s), sample(12, 0, 1, 0, 6),
        // A possible wall with a wind that misses it, and a non-unit
        // wind. Both must conservatively run the full integral.
        sample(60, 40, 0, 1), sample(0, 0, .5, 0),
      ]
    }, { source: settleShader, root: web.root, data: Array.from(web.data.subarray(2048 * 8 * 4)) })
    assert.deepEqual(rows, [
      [true, false], [false, true], [false, true],
      [false, true], [false, false], [true, false],
      [false, true],
      [false, true], [true, false],
      [false, false], [false, false],
    ])
  })
