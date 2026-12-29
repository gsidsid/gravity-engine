// node tests/natural-rain.test.mjs --gpu also links the live plant and
// terrain materials and checks the two weather draw paths in WebGL 2.
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import { GroundRain, rainReceiver } from '../src/sandbox/renderer/rainGround.ts'
import { climate } from '../src/sandbox/light/climate.ts'
import { liquids } from '../src/sandbox/light/matter.ts'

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
const { calmWeather, rainPoints, soakShader, weatherVertex } = await import('../src/sandbox/light/rain.ts')
const { preparedResolveShader } = await import('../src/sandbox/light/passes.ts')
const { Pipeline } = await import('../src/sandbox/light/pipeline.ts')
const { bend } = await import('../src/sandbox/land/curve.ts')
const { ground } = await import('../src/sandbox/light/ground.ts')
const terrain = ground(await import('../src/sandbox/land/ground.ts'))
const { bladeVertex, farVertex, bladeFragment } = await import('../src/sandbox/genesis/lawn.ts')
const { blades, undergrowth, snowy } = await import('../src/sandbox/light/growth.ts')
const { plantVertex, plantFragment } = await import('../src/sandbox/land/botany.ts')
const { floorVertex, floorFragment } = await import('../src/sandbox/land/bracken.ts')
hooks.deregister()

const warm = { temperature_k: 283.15, precipitation: .9, wind_m_s: [1, 0, 0] }
const soaked = { wet: 1, water_mm: 3, snow_m: 0 }
const dry = [0, 0, 0, 0]
function frame() {
  const w = calmWeather(), rain = new GroundRain(), main = {}
  const stage = Object.assign(Object.create(Pipeline.prototype), {
    engine: { _currentRenderTarget: main }, targets: { main, w: 71, h: 33 },
    scene: { metadata: {} }, drawing: true, groundRain: rain,
  })
  function draw(terrain = true) {
    const values = {}
    stage.bindGroundRain({ setFloat4(name, ...v) { values[name] = v } }, terrain)
    return values
  }
  function prepare(ground, air = warm, radius = 1e6) {
    climate(w, 0, 0, air, ground, [], 0, -180)
    rain.prepare(w, air.precipitation, .1, radius, 45, 37, 2330)
    return draw().moisture
  }
  return { stage, draw, prepare, main, w }
}

test('first rain, measured film and drying are separate, including the no-history sample', () => {
  const { prepare } = frame()
  const clear = { ...warm, precipitation: 0 }
  assert.deepEqual(prepare(undefined, clear), dry)
  assert.deepEqual(prepare({ ...soaked, wet: 0, water_mm: 0 }), [1, 0, 0, 0])
  assert.equal(prepare(undefined)[3], 0, 'a rain rate alone cannot fill a depression')
  const onset = wet => prepare({ ...soaked, wet }, clear)[1]
  assert.equal(onset(.01), 0)
  assert.equal(onset(.17), 1)
  for (let i = 10; i < 170; i++) {
    const change = onset((i + 1) / 1000) - onset(i / 1000)
    assert.ok(change >= 0 && change < .01)
  }
  assert.deepEqual(prepare(soaked, clear), [1, 1, 1, 1])
  const draining = [2.5, 2, 1.5, 1, .5].map(water_mm => prepare({ ...soaked, water_mm }, clear))
  assert.ok(draining.every((r, i) => !i || r[3] < draining[i - 1][3]))
  assert.ok(draining.at(-1)[2] > .75 && draining.at(-1)[3] === 0)
  assert.deepEqual(prepare(undefined, clear), dry)
})

test('thaw and snow cover are continuous over the snow grid steps, other liquids stay independent', () => {
  const { prepare, w, draw } = frame()
  const thaw = [275, 276, 277, 279].map(temperature_k => prepare(soaked, { ...warm, temperature_k })[0])
  assert.ok(thaw.every((v, i) => !i || v > thaw[i - 1]))
  const before = prepare({ ...soaked, snow_m: .002499 })[0]
  assert.equal(w.snowDepth, 0)
  const after = prepare({ ...soaked, snow_m: .002501 })[0]
  assert.equal(w.snowDepth, .005)
  assert.ok(before > after && before - after < .001)
  assert.deepEqual(prepare({ ...soaked, snow_m: .05 }), dry)
  w.tide = [-180, 2]
  prepare({ ...soaked, pack: { depth_m: .08, from_m: 1200, full_m: 1600 } })
  assert.deepEqual(draw().shelterAt, [45, 37, 2330, 1])
  const [top, onset, bend] = draw().waterLimits
  assert.deepEqual([top, onset, bend], [-177.2, 1020, .5 / 1e6])
  prepare(soaked, warm, 6371000)
  assert.equal(draw().waterLimits[2], .5 / 6371000)
  assert.equal(draw().shelterAt[3], 0)
  w.liquid = liquids.methane
  assert.deepEqual(prepare(soaked), dry)
})

test('primary terrain and leaves see one snapshot, captures and warmups cannot inherit tags', () => {
  const { prepare, draw, main, stage } = frame()
  const valid = prepare(soaked)
  assert.deepEqual(draw(false), { moisture: valid })
  stage.engine._currentRenderTarget = {}
  assert.deepEqual(draw().moisture, dry)
  stage.engine._currentRenderTarget = main
  stage.scene.metadata.portCapture = true
  assert.deepEqual(draw().moisture, dry)
  stage.scene.metadata.portCapture = false
  stage.drawing = false
  assert.deepEqual(draw().moisture, dry)
  stage.drawing = true
  assert.deepEqual(draw().moisture, valid)
  assert.ok(soakShader.includes(rainReceiver) && preparedResolveShader.includes(rainReceiver))
  assert.ok(soakShader.includes('rainReceiver(meta);\n  outMeta=meta;'))
  assert.ok(preparedResolveShader.includes('rainReceiver(material);'))
  assert.ok(terrain.fragmentSource.includes('lumenMeta.ra=vec2(128.+soilByte,3.)/255.'))
  assert.doesNotMatch(bladeFragment(false), /moisture|lumenMeta/)
})

test('an active receiver cannot take a clipped prewarm or fall back to raw metal', () => {
  const { stage, prepare, main, w } = frame()
  const noop = () => {}, calls = []
  main.textures = ['emission', 'normal', 'base', 'raw']
  stage.scene.activeCamera = { globalPosition: Vector3.Zero() }
  Object.assign(stage.engine, {
    createMultipleRenderTarget: () => ({ textures: ['normal', 'base', 'decoded'] }),
    getRenderingCanvas: () => ({ dataset: { launch: 'preparing' } }),
    enableScissor: () => calls.push('clip'), disableScissor: noop,
  })
  Object.assign(stage, {
    web: {}, frame: { weather: w, haze: [1], overWater: true }, toSite: Matrix.Identity(),
    canopy: noop, see: noop, aboard: noop, snow: { textures: noop, bind: noop },
    bind: () => new Proxy({}, { get: () => noop }), draw: () => calls.push('draw'),
    wetSquares: () => { calls.push('failed blit'); return false },
  })
  stage.rain()
  assert.deepEqual(calls.splice(0), ['clip', 'draw'])
  assert.equal(stage.skin(3), 'raw')
  stage.targets.soak = undefined
  prepare(soaked)
  w.wet = w.shipWet = 0 // even if the sample changes between submission and weather
  stage.rain()
  assert.deepEqual(calls.splice(0), ['draw'])
  assert.equal(stage.skin(3), 'decoded')
  w.yard = -1
  w.tide = [-10, 1]
  prepare(soaked)
  stage.rain()
  assert.deepEqual(calls.splice(0), ['failed blit', 'draw'])
  assert.equal(stage.skin(3), 'decoded')
  w.tide = [0, 0]
  prepare(undefined, { ...warm, precipitation: 0 })
  stage.rain()
  assert.deepEqual(calls, [])
  assert.equal(stage.skin(3), 'raw')
})

if (process.argv.includes('--gpu')) test('actual material programs, every raw class and red byte, mixed sea tiles', async t => {
  const { Process } = await import('@babylonjs/core/Engines/Processors/shaderProcessor.js')
  const { WebGL2ShaderProcessor } = await import('@babylonjs/core/Engines/WebGL/webGL2ShaderProcessors.js')
  const { chromium } = await import('playwright')
  const browser = await chromium.launch({ channel: process.env.GRAVITY_BROWSER || 'chrome' })
  t.after(() => browser.close())
  const page = await browser.newPage()
  function link(source, options = []) {
    const defines = [bend(), '#define WEBGL2', '#define GLOBE', ...options.map(o => '#define ' + o)]
    return ['vertexSource', 'fragmentSource'].map(key => {
      let result
      Process(source[key], { defines, isFragment: key === 'fragmentSource', shouldUseHighPrecisionShader: true,
        processor: new WebGL2ShaderProcessor(), version: '300', platformName: 'WEBGL2' }, text => { result = text })
      return defines.join('\n') + '\n' + result
    })
  }
  const materials = [
    link(terrain, ['TILED', 'FOREST_FLOOR']),
    link(terrain, ['CONTACT_GROUND', 'CHARTED', 'SHORE 12.0', 'GRADED_SITE', 'STREETS', 'YARD_EDGE']),
    link(terrain, ['TILED', 'WARM_TILE', 'NO_DESERT_TILE', 'CHARTED', 'SHORE 12.0']),
    ...[bladeVertex, farVertex].map(vertexSource => link({ vertexSource, fragmentSource: bladeFragment(true) })),
    link(snowy(blades({ vertexSource: plantVertex, fragmentSource: plantFragment }))),
    link(snowy(undergrowth({ vertexSource: floorVertex, fragmentSource: floorFragment }))),
  ]
  const w = 21, h = 19, count = rainPoints({ yard: -1, tide: [-10, 1] }, true, w, h)
  await page.evaluate(probe, { materials, rainReceiver, soakShader, weatherVertex, w, h, count })
})

function probe({ materials, rainReceiver, soakShader, weatherVertex, w, h, count }) {
  const gl = document.createElement('canvas').getContext('webgl2')
  const tex = gl.TEXTURE_2D, first = gl.COLOR_ATTACHMENT0
  function link(vertex, fragment) {
    const program = gl.createProgram()
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
      const shader = gl.createShader(type)
      gl.shaderSource(shader, '#version 300 es\n' + source)
      gl.compileShader(shader)
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader))
      gl.attachShader(program, shader)
    }
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program))
    gl.useProgram(program)
    return name => gl.getUniformLocation(program, name)
  }
  for (const [v, f] of materials) link(v, f)
  gl.disable(gl.DITHER)
  gl.bindFramebuffer(gl.FRAMEBUFFER, gl.createFramebuffer())
  function image(width, height, bytes, unit, attachment) {
    const t = gl.createTexture()
    gl.activeTexture(gl.TEXTURE0 + unit)
    gl.bindTexture(tex, t)
    for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(tex, p, gl.NEAREST)
    gl.texImage2D(tex, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, bytes)
    if (attachment !== undefined) gl.framebufferTexture2D(gl.FRAMEBUFFER, first + attachment, tex, t, 0)
  }
  function read(i, width, height) {
    const result = new Uint8Array(4 * width * height)
    gl.readBuffer(first + i)
    gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, result)
    if (gl.getError() !== gl.NO_ERROR) throw Error('Invalid weather draw')
    return result
  }
  const decode = link('void main(){gl_Position=vec4(vec2((gl_VertexID<<1)&2,gl_VertexID&2)*2.-1.,0.,1.);}',
    `precision highp float;precision highp int;uniform sampler2D raw;out vec4 decoded;
    ${rainReceiver}
    void main(){
      decoded=texelFetch(raw,ivec2(gl_FragCoord.xy),0);
      int tag=rainReceiver(decoded);
      decoded.g=float(tag+127)/255.;
    }`)
  const grid = new Uint8Array(256 * 256 * 4)
  for (let i = 0; i < grid.length / 4; i++) grid.set([i & 255, 33, 196, i >> 8], 4 * i)
  image(256, 256, grid, 0)
  image(256, 256, null, 1, 0)
  gl.viewport(0, 0, 256, 256)
  gl.uniform1i(decode('raw'), 0)
  gl.drawArrays(gl.TRIANGLES, 0, 3)
  const decoded = read(0, 256, 256)
  for (let code = 0; code < 256; code++) for (let r = 0; r < 256; r++) {
    const i = 4 * (code * 256 + r)
    const tag = code !== 3 || !r || r === 255 ? 0 : r < 128 ? -r : r - 128
    if (decoded[i] !== (tag ? 0 : r) || decoded[i+1] !== 127+tag ||
        decoded[i+2] !== 196 || decoded[i+3] !== (tag > 0 ? 1 : code)) throw Error('Lost byte ' + [code, r])
  }

  // Isolated tags surrounded by water in the four last-edge tiles and on
  // either side of a tile boundary. A moving body also has low bits 3.
  const u = link(weatherVertex.replace('varying vec2 vUV', 'out vec2 vUV'), soakShader)
  const n = w * h, raw = [0, 1, 2].map(() => new Uint8Array(n * 4))
  for (let i = 0; i < n; ++i) {
    raw[0].set([127, 255, 255, 0], 4*i)
    raw[1].set([200, 190, 175, 165], 4*i)
    raw[2].set([5, 203, 173, 5], 4*i)
  }
  for (const [i, metal, code] of [[0,191,3], [w-1,127,3], [n-w,254,3], [n-1,224,11],
    [8*w+7,162,3], [8*w+8,191,1]]) raw[2].set([metal, 203, 173, code], 4*i)
  for (const name of ['observer', 'toSite', 'toShip', 'toCoat'])
    gl.uniformMatrix4fv(u(name), false, [1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1])
  gl.uniform2f(u('full'), w, h)
  gl.uniform2f(u('clip'), .12, 52000)
  gl.uniform4f(u('lens'), .68, .4, 0, 0)
  gl.uniform4f(u('plan'), -10, -10, 20, 20)
  gl.uniform4f(u('liquid'), .4, .42, .44, .13)
  gl.uniform4f(u('pile'), 0, 0, 0, 1)
  gl.uniform4f(u('fall'), 1, 19, 0, .4)
  gl.uniform1f(u('detailGrain'), .001)
  gl.uniform1f(u('yard'), -1)
  gl.uniform3f(u('tide'), -10, 1, 5e-7)
  gl.viewport(0, 0, w, h)
  image(w, h, new Uint8Array(4*n).fill(128), 0)
  image(w, h, new Uint8Array(4*n).fill(255), 4)
  gl.uniform1i(u('roof'), 4)
  for (const [i, name] of ['surfaceNormal', 'surfaceBase', 'surfaceMeta'].entries()) {
    image(w, h, raw[i], i+1)
    gl.uniform1i(u(name), i+1)
  }
  function draw(tiled) {
    // As in wetSquares, begin with all three attachments copied verbatim.
    raw.forEach((v, i) => image(w, h, v, i+5, i))
    gl.drawBuffers([first, first+1, first+2])
    gl.uniform1f(u('weatherTiles'), tiled ? 1 : 0)
    gl.drawArrays(tiled ? gl.POINTS : gl.TRIANGLE_FAN, 0, tiled ? count : 4)
    return raw.map((_, i) => read(i, w, h))
  }
  const full = draw(false), tiled = draw(true)
  for (const [i, pixels] of full.entries()) {
    if (pixels.some((v, j) => v !== tiled[i][j])) throw Error('Missed edge receiver')
    if (pixels.some((v, j) => raw[2][(j & ~3)+3] === 5 && v !== raw[i][j])) throw Error('Changed water')
  }
  const [normal, base, meta] = full
  if (normal.slice(0,4).some((v, i) => v !== raw[0][i]) || base[0] !== 200 || base[3] !== 165 ||
      meta[0] !== 0 || meta[3] !== 1) throw Error('Second coat on soil')
  const leaf = (w-1)*4, film = (n-w)*4
  if (meta[leaf] || meta[leaf+3] !== 3 || base[leaf] >= 180 || base[leaf+3] < 137 ||
      base[leaf+3] > 160) throw Error('Leaf response')
  if (meta[film] || meta[film+3] !== 1 || base[film+3] >= 20) throw Error('Standing water')
  if (meta[4*(n-1)] !== 224 || meta.at(-1) !== 11 || meta[4*(8*w+8)] !== 191) throw Error('Body or metal')
  gl.uniform1f(u('portShare'), 1)
  gl.uniform1f(u('yard'), 0)
  const sheltered = draw(false)
  if (sheltered[1][leaf] !== 200 || sheltered[2][leaf] !== 0) throw Error('Roof leak')
}
