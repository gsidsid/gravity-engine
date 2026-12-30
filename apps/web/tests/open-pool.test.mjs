// node tests/open-pool.test.mjs --gpu traces the actual crown support
// function along the complete projected ray, through both sampled mips.
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { crownGaps } from '../src/sandbox/land/clearPool.ts'
import { coverExtent, shadeSide } from '../src/sandbox/land/scatter.ts'

const hooks = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (name.startsWith('.') && !/\.[a-z]+$/.test(name)) name += '.ts'
    }
    if (name.endsWith('.json')) return { ...next(name, context), importAttributes: { type: 'json' } }
    return next(name, context)
  },
})
const { ground } = await import('../src/sandbox/light/ground.ts')
const { fragmentSource } = ground(await import('../src/sandbox/land/ground.ts'))
hooks.deregister()
const source = fragmentSource.slice(fragmentSource.indexOf('uniform highp sampler2D crownGaps;'),
  fragmentSource.indexOf('float sunshine('))

test('only certified, fully cleared water can bypass the woodland bed after displacement', () => {
  const start = fragmentSource.indexOf('&&clearPool(p.xz,v,n,footing)')
  assert.ok(start > fragmentSource.indexOf('p.xz=meet('))
  const body = fragmentSource.slice(start, fragmentSource.indexOf('  Rift rift=Rift('))
  assert.ok(body.includes('mere.water>.501') && body.includes('mere.water>.921'))
  assert.ok(body.includes('roots.x<=0.') && body.includes('yearly()>=277.'))
  assert.ok(body.includes('gN=normalize(vec3(mere.lean.x,1.,mere.lean.y))'))
  assert.ok(body.includes('if(mere.raft<.5)'))
})

if (process.argv.includes('--gpu')) test('visible trunk and crown samples veto the shortcut on both halves of a ray',
  async t => {
    const { chromium } = await import('playwright')
    const browser = await chromium.launch({ channel: process.env.GRAVITY_BROWSER || 'chrome' })
    t.after(() => browser.close())
    const page = await browser.newPage()
    const size = 256, cover = new Uint8Array(size * size * 4)
    for (const [x, y] of [[5,24],[40,32],[127,168],[167,48],[172,205],[251,113]]) {
      const k = (x + size * y) * 4
      cover[k + 1] = 180
      cover[k + 19] = 85
    }
    const gaps = crownGaps(cover, size)
    const counts = await page.evaluate(draw, {
      source, size, span: size * coverExtent / shadeSide, cover: Array.from(cover), gaps: Array.from(gaps),
    })
    assert.equal(counts[0], 0, 'no field')
    assert.ok(counts[1] > 0, 'the open water ran')
    assert.equal(counts[2], 0, 'old field retired')
    assert.equal(counts[3], counts[1], 'same field restored')
  })

function draw({ source, size, span, cover, gaps }) {
  const gl = new OffscreenCanvas(size, size).getContext('webgl2', { antialias: false })
  gl.disable(gl.DITHER)
  const shader = gl.createProgram()
  function stage(kind, body) {
    const part = gl.createShader(kind)
    gl.shaderSource(part, '#version 300 es\n' + body)
    gl.compileShader(part)
    if (!gl.getShaderParameter(part, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(part))
    gl.attachShader(shader, part)
  }
  stage(gl.VERTEX_SHADER, `void main(){
    gl_Position=vec4(vec2((gl_VertexID<<1)&2,gl_VertexID&2)*2.-1.,0.,1.);
  }`)
  stage(gl.FRAGMENT_SHADER, `precision highp float;
    uniform sampler2D cover;
    uniform vec3 extent,aim;
    uniform float width;
    const vec4 biome=vec4(.6,0.,280.,1.),lasting=vec4(0.);
    vec4 forestKind(vec2 climate,float half_){return vec4(half_);}
    out vec4 output_;
    #if 1
    ${source}
    void main(){
      vec3 v=normalize(aim),n=vec3(0.,1.,0.);
      vec2 p=(gl_FragCoord.xy/vec2(textureSize(cover,0))-.5)*extent.z;
      bool accepted=clearPool(p,v,n,width);
      vec2 ray=56.8*v.xz/max(.24,v.y);
      float evidence=0.;
      for(int i=0;i<=20;i++)evidence=max(evidence,poolCanopy(p,.9,ray*(float(i)/20.),width));
      output_=vec4(float(accepted),float(evidence>0.),0.,1.);
    }`)
  gl.linkProgram(shader)
  if (!gl.getProgramParameter(shader, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(shader))
  gl.useProgram(shader)
  gl.uniform3f(gl.getUniformLocation(shader, 'extent'), 0, 0, span)
  function texture(unit, name, side, data, rgba = false) {
    gl.activeTexture(gl.TEXTURE0 + unit)
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
    gl.uniform1i(gl.getUniformLocation(shader, name), unit)
    gl.texImage2D(gl.TEXTURE_2D, 0, rgba ? gl.RGBA8 : gl.R8, side, side, 0,
      rgba ? gl.RGBA : gl.RED, gl.UNSIGNED_BYTE, new Uint8Array(data))
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, rgba ? gl.LINEAR_MIPMAP_LINEAR : gl.NEAREST)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, rgba ? gl.LINEAR : gl.NEAREST)
    if (rgba) gl.generateMipmap(gl.TEXTURE_2D)
  }
  texture(0, 'cover', size, cover, true)
  texture(1, 'crownGaps', size / 8, gaps)
  texture(2, 'crownGaps', 1, [0])
  const pixels = new Uint8Array(4 * size * size)
  return [2,1,2,1].map(unit => {
    gl.uniform1i(gl.getUniformLocation(shader, 'crownGaps'), unit)
    let accepted = 0
    for (const [x, y, z, width] of [[1,.1,.2,.35],[-1,.2,.21,6],[0,.5,1,18],[1,.8,-1,38]]) {
      gl.uniform3f(gl.getUniformLocation(shader, 'aim'), x, y, z)
      gl.uniform1f(gl.getUniformLocation(shader, 'width'), width)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      gl.readPixels(0, 0, size, size, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
      let live = 0
      for (let i = 0; i < pixels.length; i += 4) {
        if (pixels[i] && pixels[i+1]) throw Error('skipped a real crown at ' + i/4)
        if (pixels[i]) accepted++
        if (pixels[i+1]) live++
      }
      if (!live || gl.getError()) throw Error('no crown control at footprint ' + width)
    }
    return accepted
  })
}
