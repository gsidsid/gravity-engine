// node tests/grass-shading.test.mjs --gpu exercises the actual colour handoff.
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'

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
const begin = fragmentSource.indexOf('vec4 low=chartOf(p.xz+')
const end = fragmentSource.indexOf('\n  }\n#endif', begin)
const chart = fragmentSource.slice(begin, end)
const blend = chart.slice(chart.lastIndexOf('if(low.a>0.){'))

test('grass availability changes pigment without relighting the land or clearing hollows', () => {
  assert.ok(begin > 0 && end > begin)
  assert.match(chart, /planted=max\(planted,low.a\)/)
  assert.doesNotMatch(chart, /\bg(?:Sun|Crease|Ao)\s*[-+*/]?=/)
  assert.match(blend, /gTone=mix/)
  const sun = fragmentSource.indexOf('gSun=beam;')
  assert.ok(sun >= 0 && sun < begin)
  assert.ok(fragmentSource.indexOf('float soilByte=0.;') > end)
})

if (process.argv.includes('--gpu')) test('the chart keeps local differences through the entire fade', async t => {
  const { chromium } = await import('playwright')
  const browser = await chromium.launch({ channel: process.env.GRAVITY_BROWSER || 'chrome' })
  t.after(() => browser.close())
  const page = await browser.newPage()
  const rows = await page.evaluate(draw, blend)
  const [empty, half, full, wooded, canopy, feet, litter, emptyAgain] = rows
  assert.deepEqual(empty, emptyAgain)
  assert.ok(Math.abs(empty[0] - 51) <= 1 && Math.abs(empty[1] - 153) <= 1)
  // Red and green represent two different substrates under identical cover.
  assert.ok(full[1] - full[0] > 45 && full[0] > empty[0])
  for (let i = 0; i < 2; i++) assert.ok(Math.abs(half[i] * 2 - full[i] - empty[i]) <= 2)
  assert.ok(wooded[1] - wooded[0] > full[1] - full[0])
  assert.deepEqual(wooded, canopy)
  assert.ok(feet[0] > full[0] && feet[0] < 204)
  assert.ok(full[2] > 0.8 * empty[2]) // the slope is still visible
  assert.deepEqual(litter.slice(0, 2), [51, 51])
})

function draw(blend) {
  const gl = new OffscreenCanvas(1, 1).getContext('webgl2', { antialias: false })
  gl.disable(gl.DITHER)
  const program = gl.createProgram()
  function add(type, code) {
    const shader = gl.createShader(type)
    gl.shaderSource(shader, '#version 300 es\n' + code)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader))
    gl.attachShader(program, shader)
  }
  add(gl.VERTEX_SHADER, 'void main(){gl_Position=vec4(0.,0.,0.,1.);gl_PointSize=1.;}')
  add(gl.FRAGMENT_SHADER, `precision highp float;
    uniform vec4 sampleAt;
    uniform float litter;
    out vec4 result;
    float sat(float x){return clamp(x,0.,1.);}
    vec3 natural(vec3 c){return c;}
    void main(){
      vec4 low=vec4(0.,0.,0.,sampleAt.x),biome=vec4(0.,0.,0.,sampleAt.y);
      float shade=sampleAt.z,chartDeep=sampleAt.w;
      vec3 gTone=vec3(.2,.6,.2),gN=vec3(.6,.8,0.),side=vec3(0.,1.,0.);
      vec3 cover_=vec3(.8);
      vec4 brush=vec4(.2,.2,.2,litter);
      ${blend}
      result=vec4(gTone.rg,gN.x,1.);
    }`)
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program))
  gl.useProgram(program)
  return [[0], [.5], [1], [1, 1], [1, 0, 1], [1, 0, 0, .5], [1, 0, 0, 0, 1], [0]].map(
    ([alpha, density = 0, shade = 0, deep = 0, brush = 0]) => {
      gl.uniform4f(gl.getUniformLocation(program, 'sampleAt'), alpha, density, shade, deep)
      gl.uniform1f(gl.getUniformLocation(program, 'litter'), brush)
      gl.drawArrays(gl.POINTS, 0, 1)
      const pixel = new Uint8Array(4)
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel)
      return Array.from(pixel)
    },
  )
}
