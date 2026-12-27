import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'

// node apps/web/src/sandbox/sky/crossing.test.mjs --gpu
if (process.argv.includes('--gpu'))
  test('the cloud at the lens integrates its actual length for every phase of the march', async () => {
    const loader = registerHooks({
      resolve(name, context, next) {
        if (context.parentURL?.endsWith('/sky/cloudscape.ts')) {
          if (name.startsWith('@babylonjs/core/')) name += '.js'
          if (name === './shade') name += '.ts'
        }
        return next(name, context)
      },
    })
    const { clouds } = await import('./cloudscape.ts')
    loader.deregister()
    const { chromium } = await import('playwright')
    const browser = await chromium.launch()
    try {
      const page = await browser.newPage()
      const rows = await page.evaluate((clouds) => {
        const gl = new OffscreenCanvas(32, 32).getContext('webgl2', { antialias: false })
        gl.disable(gl.DITHER)
        const program = gl.createProgram()
        function add(type, text) {
          const shader = gl.createShader(type)
          gl.shaderSource(shader, '#version 300 es\n' + text)
          gl.compileShader(shader)
          if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
            throw Error(gl.getShaderInfoLog(shader))
          gl.attachShader(program, shader)
        }
        add(
          gl.VERTEX_SHADER,
          'void main(){gl_Position=vec4(2.*vec2((gl_VertexID<<1)&2,gl_VertexID&2)-1.,0.,1.);}',
        )
        add(
          gl.FRAGMENT_SHADER,
          `
          precision highp float;
          precision highp int;
          out vec4 colour;
          ${clouds}
          void main(){
            float away,limit=(floor(gl_FragCoord.y)+1.)*.004;
            vec4 bank=cloudLight(vec3(0.,2.5,0.),vec3(0.,-1.,0.),limit,gl_FragCoord.x/32.,
              vec3(1.),vec3(1.),vec3(.5),vec3(0.,1.,0.),0.,40.,away);
            colour=vec4(1.-bank.a,away*10.,cloudFront*10.,1.);
          }`,
        )
        gl.linkProgram(program)
        if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program))
        gl.useProgram(program)
        const at = (name) => gl.getUniformLocation(program, name)
        gl.uniform1f(at('cloudSteps'), 72)
        gl.uniform4f(at('cloudBody'), 2, 3, 0.66, 0.8)
        gl.uniform4f(at('cloudStyle'), 1, 0.85, 0, 20)
        gl.uniform4f(at('cloudLook'), 1, 0, 1, 0.35)
        // A uniform slab with saturated density. Only the ray length and
        // jitter change, so the expected transmittance is known analytically.
        const texel = new Uint8Array(4).fill(189)
        gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, texel)
        gl.activeTexture(gl.TEXTURE1)
        gl.bindTexture(gl.TEXTURE_3D, gl.createTexture())
        gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA, 1, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, texel)
        gl.uniform1i(at('cloudBase'), 1)
        gl.uniform1i(at('cloudFine'), 1)
        gl.drawArrays(gl.TRIANGLES, 0, 3)
        const pixels = new Uint8Array(32 * 32 * 4)
        gl.readPixels(0, 0, 32, 32, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
        if (gl.getError() !== gl.NO_ERROR) throw Error('WebGL draw failed')
        return Array.from(pixels)
      }, clouds)
      for (let y = 0; y < 32; y++) {
        const km = (y + 1) * 0.004
        for (let x = 0; x < 32; x++) {
          const i = 4 * (32 * y + x)
          const mean = rows[i + 1] / 2550
          const front = rows[i + 2] / 2550
          // Apply the production contrast curve and intervening air to the Beer–Lambert result.
          const expected = ((1 - Math.exp(-20 * km)) / 0.965) * Math.exp(-mean * (0.018 + 0.42 / 40))
          assert.ok(Math.abs(rows[i] / 255 - expected) < 0.003, `opacity at ${km} km, phase ${x}`)
          assert.ok(front > 0 && front <= mean && mean <= km)
        }
      }
    } finally {
      await browser.close()
    }
  })
