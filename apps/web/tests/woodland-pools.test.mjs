// node tests/woodland-pools.test.mjs --gpu also follows a real relief ray.
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { forestGLSL } from '../src/sandbox/genesis/forest.ts'
import { grid } from '../src/sandbox/land/field.ts'
import { coverExtent, scattering, shadeSide } from '../src/sandbox/land/scatter.ts'
import { finish } from '../src/sandbox/view/slices.ts'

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
const land = await import('../src/sandbox/land/ground.ts')
const { ground } = await import('../src/sandbox/light/ground.ts')
const shader = ground(land).fragmentSource
hooks.deregister()

const cell = coverExtent / shadeSide
// Retain a single reed at the sample and one bank tree five texels east.
// Crop the real chart, keeping the texture scale and registration unchanged.
function bank() {
  const axis = Float64Array.from({ length: 11 }, (_, i) => (i - 5) * 160)
  const vertices = new Float32Array(4 * axis.length ** 2)
  for (let i = 0; i < vertices.length; i += 4) vertices.set([1, .82, 0, 292], i)
  const seat = { step: 16, heights: new Float32Array(65 ** 2).fill(1), cover: new Uint8Array(65 ** 2 * 27) }
  const data = { axis, vertices, seat, sea: 12, at: [0, 0], seed: 2026, theme: 'marsh' }
  const p = cell * .5
  const trees = Float32Array.of(p, 1, p, 2, 0, 0, .5, 7, p + 5 * cell, 1, p, 20, 0, 0, .5, 0)
  const inherited = { window: { east: 0, south: 0, span: 256, x: 0, z: 0 },
    patches: [{ x: 192, z: 192, trees }] }
  const { shade, size } = finish(scattering(data, grid(data).climate, 0, 1, inherited))
  const pixels = new Uint8Array(64 * 64 * 4)
  for (let y = 0; y < 64; y++) {
    const first = 4 * ((size / 2 + y - 32) * size + size / 2 - 32)
    pixels.set(shade.subarray(first, first + 256), 256 * y)
  }
  return pixels
}

test('the reed stamp is below tree support and the bank has a trunk and crown', () => {
  const chart = bank(), reed = 4 * (32 * 64 + 32), tree = reed + 20
  assert.ok(chart[reed + 1] > 0 && chart[reed + 1] / 255 < .049)
  assert.equal(chart[reed + 3], 0)
  assert.ok(chart[tree + 1] / 255 > .27 && chart[tree + 3] / 255 > .024)
})

test('both material paths keep dry and near terrain and limit the roof before masking the water', () => {
  for (const s of [land.fragmentSource, shader]) {
    const pond = s.indexOf('if(pooled>-.45)mere=waterAt(')
    const roof = s.indexOf('wood=forestRoof(')
    const branch = s.indexOf('if(pooled>-.41)', roof)
    const water = s.indexOf('float still=1.-wood.cover', branch)
    const gate = s.indexOf('float woods=biome.w*smoothstep(320.,1150.,range)')
    assert.ok(pond >= 0 && gate > pond && roof > gate && branch > roof && water > branch)
    const code = s.slice(branch, water)
    assert.match(code, /poolCanopy\(p\.xz,pooled,wood\.reach,footing\)/)
    assert.match(code, /wood\.cover\*=live;\s*wood\.shade\*=live;/)
    assert.ok(s.indexOf('mere.water*=still;', water) > water)
  }
})

if (process.argv.includes('--gpu')) test('a pool remains exposed through zoom until a real crown reaches over it', async t => {
  const { chromium } = await import('playwright')
  const browser = await chromium.launch({ channel: process.env.GRAVITY_BROWSER || 'chrome' })
  t.after(() => browser.close())
  const page = await browser.newPage()
  const source = shader.slice(shader.indexOf('float poolCanopy('), shader.indexOf('float sunshine('))
  const end = shader.indexOf('wood.cover*=live;')
  const check = shader.slice(shader.lastIndexOf('float roots=', end), end)
  const actual = await page.evaluate(draw, { source, check, forestGLSL, cell, bank: Array.from(bank()) })
  assert.ok(actual.every(row => row[1] === 255), 'the unmasked procedural crown alone is opaque')
  assert.deepEqual(actual.map(row => row[0]), [0, 255, 255, 0, 51, 255, 0, 255, 0, 0])
})

function draw({ source, check, forestGLSL, cell, bank }) {
  const gl = new OffscreenCanvas(1, 1).getContext('webgl2', { antialias: false })
  gl.disable(gl.DITHER)
  const p = gl.createProgram()
  function add(kind, text) {
    const stage = gl.createShader(kind)
    gl.shaderSource(stage, '#version 300 es\n' + text)
    gl.compileShader(stage)
    if (!gl.getShaderParameter(stage, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(stage))
    gl.attachShader(p, stage)
  }
  add(gl.VERTEX_SHADER, 'void main(){gl_Position=vec4(0.,0.,0.,1.);gl_PointSize=1.;}')
  add(gl.FRAGMENT_SHADER, `precision highp float;
    uniform sampler2D cover;
    uniform vec3 extent;
    uniform vec4 trial;
    uniform vec2 distanceAndWater;
    struct Pond { float water; };
    out vec4 color;
    float sat(float t){return clamp(t,0.,1.);}
    ${forestGLSL}
    ${source}
    void main(){
      vec2 q=extent.z/64.*vec2(.5+trial.x,.5);
      vec3 n=vec3(0.,1.,0.),v=normalize(vec3(trial.y,1.,0.));
      Roof wood=forestRoof(q,vec2(.1,0.),vec2(0.,.1),n,v,n,1.,vec3(.5),vec2(.55,287.),0.);
      float pooled=trial.z,footing=trial.w,range=distanceAndWater.x;
      Pond mere=Pond(distanceAndWater.y);
      vec3 p=vec3(q.x,0.,q.y);
      ${check}
      color=vec4(live,wood.cover,0.,1.);
    }`)
  gl.linkProgram(p)
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p))
  gl.useProgram(p)
  for (const [i, name] of ['forest', 'forestKinds', 'cover'].entries()) {
    const size = i === 2 ? 64 : 1
    gl.activeTexture(gl.TEXTURE0 + i)
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, size, size, 0, gl.RGBA, gl.UNSIGNED_BYTE,
      new Uint8Array(i === 2 ? bank : [128, 128, 128, 128]))
    gl.generateMipmap(gl.TEXTURE_2D)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
    gl.uniform1i(gl.getUniformLocation(p, name), i)
  }
  gl.uniform3f(gl.getUniformLocation(p, 'extent'), 0, 0, cell * 64)
  // Sightlines pointing away, towards a high crown, at its root, then away
  // again. At high zoom, coarse wet soil should keep its forest if there
  // is no visible standing water. A full pool stays clear even at 6.5 km.
  return [[0, -2.14, .4, .1], [0, 2.14, .4, .1], [5, -2.14, .4, .1],
    [0, -2.14, .4, 1.4], [0, -2.14, 0, .1], [0, -2.14, -1, .1], [0, -2.14, .4, .1],
    [0, -2.14, -.23, 4, 6500, 0], [0, -2.14, .4, 4, 6500, 1], [0, -2.14, .4, .1],
  ].map(v => {
    gl.uniform2f(gl.getUniformLocation(p, 'distanceAndWater'), v[4] ?? 540, v[5] ?? 1)
    gl.uniform4fv(gl.getUniformLocation(p, 'trial'), v.slice(0, 4))
    gl.drawArrays(gl.POINTS, 0, 1)
    const pixel = new Uint8Array(4)
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel)
    if (gl.getError()) throw Error('woodland-pool readback')
    return Array.from(pixel)
  })
}
