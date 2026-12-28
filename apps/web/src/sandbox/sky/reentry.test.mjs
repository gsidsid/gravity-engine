import assert from 'node:assert/strict'
import test from 'node:test'
import { cloudGround } from './shade.ts'

// node apps/web/src/sandbox/sky/reentry.test.mjs --gpu
// A uniform bank isolates optical depth and illumination from any change
// in the sampled weather. Each column is one height on a vertical flight.
async function strip(fragment) {
  const { chromium } = await import('playwright')
  const browser = await chromium.launch()
  try {
    const page = await browser.newPage()
    return await page.evaluate((fragment) => {
      const width = 256
      const gl = new OffscreenCanvas(width, 1).getContext('webgl2', { antialias: false })
      gl.disable(gl.DITHER)
      const program = gl.createProgram()
      function add(kind, source) {
        const shader = gl.createShader(kind)
        gl.shaderSource(shader, '#version 300 es\n' + source)
        gl.compileShader(shader)
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader))
        gl.attachShader(program, shader)
      }
      add(gl.VERTEX_SHADER, 'void main(){gl_Position=vec4(2.*vec2((gl_VertexID<<1)&2,gl_VertexID&2)-1.,0.,1.);}')
      add(gl.FRAGMENT_SHADER, 'precision highp float;precision highp int;out vec4 pixel;\n' + fragment)
      gl.linkProgram(program)
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program))
      gl.useProgram(program)
      const at = (name) => gl.getUniformLocation(program, name)
      gl.uniform4f(at('cloudBody'), 2, 3, 0.95, 0.9)
      gl.uniform4f(at('cloudStyle'), 1.1, 0.85, 0, 20)
      const texel = new Uint8Array(4).fill(189)
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, texel)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      const values = new Uint8Array(width * 4)
      gl.readPixels(0, 0, width, 1, gl.RGBA, gl.UNSIGNED_BYTE, values)
      if (gl.getError() !== gl.NO_ERROR) throw Error('WebGL readback failed')
      return Array.from(values)
    }, fragment)
  } finally {
    await browser.close()
  }
}

if (process.argv.includes('--gpu'))
  test('the direct beam crosses the base with the craft and recovers through the bank', async () => {
    const rows = await strip(cloudGround + `
      void main(){
        vec3 p=vec3(0.,2.+(floor(gl_FragCoord.x)-16.)*.005,0.);
        pixel=vec4(cloudShade(p,vec3(.6,.8,0.)),cloudShade(p,vec3(0.,1.,0.)),
          cloudShade(p,vec3(1.,0.,0.)),1.);
      }`)
    let prior = 56
    for (let i = 0; i < rows.length; i += 4) {
      const beam = rows[i]
      if (i <= 16 * 4) assert.equal(beam, 56) // 22% below and at the base
      if (i >= 216 * 4) assert.equal(beam, 255)
      assert.ok(beam >= prior && beam <= prior + 3, `light jumped ${prior} to ${beam} at ${i / 4}`)
      assert.equal(rows[i + 1], beam)
      assert.equal(rows[i + 2], 255)
      prior = beam
    }
  })
