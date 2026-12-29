// Run with --gpu to exercise the actual half-float writes and both resolve paths.
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { pathGrid } from '../src/sandbox/light/pathGrid.ts'

const hooks = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (/^\.\.?\//.test(name) && !/[.](ts|json|js)$/.test(name)) name += '.ts'
    }
    return next(name, context)
  },
})
const [{ Pipeline }, { colourShader, resolveShader, preparedResolveShader, shrinkShader, glareSizes }] =
  await Promise.all([import('../src/sandbox/light/pipeline.ts'), import('../src/sandbox/light/passes.ts')])
    .finally(() => hooks.deregister())

test('the same nine taps take their colours before or during reconstruction', () => {
  const tap = 'texelFetch(lit,t,0)'
  assert.equal(resolveShader.split('bounded(' + tap + ')').length - 1, 9)
  assert.equal(preparedResolveShader.split(tap).length - 1, 9)
  assert.equal(resolveShader.replaceAll('bounded(' + tap + ')', tap), preparedResolveShader)
})

test('the last air pass supplies this frame and the glare pyramid follows the display', () => {
  const targets = [], calls = []
  function target(size, { label, textureCount = 1, generateDepthTexture }) {
    const textures = Array.from({ length: textureCount + (generateDepthTexture ? 1 : 0) }, () => ({}))
    const surface = { ...size, label, textures, texture: textures[0], disposed: 0, dispose() { this.disposed++ } }
    targets.push(surface)
    return surface
  }
  const noop = () => {}
  const p = Object.assign(Object.create(Pipeline.prototype), {
    engine: { createMultipleRenderTarget: target, createRenderTargetTexture: target,
      depthCullingState: {}, setDepthWrite: noop, emptyTexture: {} },
    scene: { resetCachedMaterial: noop },
    frame: { haze: [1], sunward: { y: 1 }, weather: { wind: [0,0,0] }, airborne: { amount: 0 } },
    budget: { size: { width: 1504, height: 846 } },
    motion: { used: 0 }, count: 0, reset: true, jitter: [0,0], haze: { active: false },
    see: noop, depthTest: noop, draw: noop,
    airlight(lit) {
      assert.equal(lit, this.targets.lit)
      return this.targets.hazy
    },
    bind(name, dest) {
      const values = {}
      calls.push({ name, dest, values })
      return new Proxy({}, { get: () => (key, ...args) => {
        if (dest) assert.notEqual(args[0], dest.texture, name + ' reads its own attachment')
        values[key] = args.length === 1 ? args[0] : args
      } })
    },
  })
  const original = p.targets = p.allocate(2436, 1370)
  assert.deepEqual(original.glow.map(s => [s.width, s.height]), [[609,343],[304,171],[152,85],[76,42],[38,21]])
  assert.equal(original.wide.length, 4)
  const output = p.free(2436, 1370)
  p.budget.size = { width: 1200, height: 700 }
  const t = p.targets = p.allocate(2436, 1370, output)
  assert.equal(original.lit.disposed, 1)
  assert.equal(original.hazy.disposed, 1)
  assert.equal(t.glow, original.glow)
  assert.equal(t.wide, original.wide)
  assert.equal(t.image, original.image)
  for (const haze of [false, true, false]) {
    p.haze.active = haze
    calls.length = 0
    p.finish()
    const [prepare, resolve, ...post] = calls
    assert.equal(prepare.name, 'colour')
    assert.equal(prepare.dest, haze ? t.lit : t.hazy)
    assert.equal(prepare.values.lit, (haze ? t.hazy : t.lit).texture)
    assert.equal(resolve.name, 'resolve')
    assert.equal(resolve.values.lit, prepare.dest.texture)
    assert.equal(resolve.dest, t.image[p.count++ & 1])
    let source = resolve.dest
    for (const [i, dest] of t.glow.entries()) {
      const pass = post.shift()
      assert.equal(pass.name, 'shrink')
      assert.equal(pass.dest, dest)
      assert.equal(pass.values.source, source.texture)
      assert.deepEqual(pass.values.pitch, [1 / source.width, 1 / source.height])
      assert.equal(pass.values.first, i ? 0 : haze ? 2 : 1)
      assert.equal(pass.values.lamps, !i && haze ? t.core.texture : p.engine.emptyTexture)
      source = dest
    }
    for (let i = 3; i >= 0; --i) {
      const pass = post.shift()
      assert.equal(pass.name, 'grow')
      assert.equal(pass.dest, t.wide[i])
      assert.equal(pass.values.source, t.glow[i].texture)
      assert.equal(pass.values.below, source.texture)
      assert.equal(pass.values.spread, i ? .62 : .62 * .62)
      source = pass.dest
    }
    assert.deepEqual(post.map(x => x.name), ['meter', 'film'])
    const [meter, film] = post
    assert.equal(meter.values.glare, t.glow.at(-1).texture)
    assert.equal(film.values.glow, t.wide[0].texture)
    assert.equal(film.values.meter, meter.dest.texture)
    assert.equal(film.values.source, resolve.dest.texture)
    for (const pass of post) assert.deepEqual(pass.values.glareScale, [1, 1370 / 1372])
  }
  p.free()
  for (const s of targets) assert.equal(s.disposed, 1, s.label)
})

function probe({ kernels, phases, grids }) {
  const gl = document.createElement('canvas').getContext('webgl2')
  if (!gl?.getExtension('EXT_color_buffer_float')) throw Error('Requires float colour attachments')
  function compile(fragment) {
    const program = gl.createProgram()
    function add(kind, source) {
      const shader = gl.createShader(kind)
      gl.shaderSource(shader, '#version 300 es\n' + source)
      gl.compileShader(shader)
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader))
      gl.attachShader(program, shader)
    }
    add(gl.VERTEX_SHADER, `
      out vec2 vUV;
      void main(){
        vUV=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
        gl_Position=vec4(vUV*2.-1.,0.,1.);
      }`)
    add(gl.FRAGMENT_SHADER, fragment)
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program))
    return program
  }
  const [colour, direct, prepared, shrink] = kernels.map(compile)
  const T = gl.TEXTURE_2D
  gl.bindFramebuffer(gl.FRAMEBUFFER, gl.createFramebuffer())
  function texture(width, height, at) {
    const tex = gl.createTexture()
    gl.bindTexture(T, tex)
    for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(T, p, gl.LINEAR)
    for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(T, p, gl.CLAMP_TO_EDGE)
    const pixels = at ? new Float32Array(width * height * 4) : null
    if (at) for (let i = 0; i < width * height; ++i) pixels.set(at(i % width, Math.floor(i / width)), i * 4)
    gl.texImage2D(T, 0, gl.RGBA16F, width, height, 0, gl.RGBA, gl.FLOAT, pixels)
    return { tex, width, height }
  }
  function draw(program, output, inputs, uniforms = {}) {
    const { width, height } = output
    const loc = name => gl.getUniformLocation(program, name)
    gl.useProgram(program)
    gl.viewport(0, 0, width, height)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, T, output.tex, 0)
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw Error('Incomplete framebuffer')
    Object.entries(inputs).forEach(([name, { tex }], i) => {
      gl.activeTexture(gl.TEXTURE0 + i)
      gl.bindTexture(T, tex)
      gl.uniform1i(loc(name), i)
    })
    for (const [key, value] of Object.entries(uniforms)) {
      if (value.length === 16) gl.uniformMatrix4fv(loc(key), false, value)
      else if (value.length === 4) gl.uniform4fv(loc(key), value)
      else if (value.length === 2) gl.uniform2fv(loc(key), value)
      else gl.uniform1f(loc(key), value)
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    const out = new Float32Array(width * height * 4)
    gl.readPixels(0, 0, width, height, gl.RGBA, gl.FLOAT, out)
    if (gl.getError() || !out.every(Number.isFinite)) throw Error('Invalid readback')
    return out
  }
  const lit = texture(8, 6, (x,y) => x === 2 && y === 2 ? [NaN,0,0,1]
    : x === 4 && y === 3 ? [1,1,1,Infinity] : [x/5, y/6, (x+y)%2, .75])
  const mapped = texture(8, 6), frame = texture(13, 11)
  const taps = draw(colour, mapped, { lit })
  if (taps[3] !== .75 || taps[(2*8+2)*4] !== -1 || taps[(3*8+4)*4] !== -1) throw Error('Invalid colour or alpha')
  const depthMap = texture(8, 6, (x,y) => [(x === 2 && y === 2) || (x === 4 && y === 3) ? .125 : .75,0,0,1])
  const surfaceMeta = texture(8, 6), checker = texture(8, 6, (x,y) => {
    const c = (x + y) % 2 ? .625 : .25
    return [c,c,c,1]
  })
  const past = texture(13, 11, () => [.375,.375,.375,1 / (.25 + .75 / 256)])
  const lens = { full: [8,6], target: [13,11], clip: [1,256] }
  let error = 0, response = 0
  for (const { jx, jy } of phases) {
    const u = { ...lens, jitter: [jx,jy], age: 0 }
    const a = draw(direct, frame, { lit, depthMap, surfaceMeta }, u)
    const b = draw(prepared, frame, { lit: mapped, depthMap, surfaceMeta }, u)
    for (let i = 0; i < a.length; i++) {
      if (i % 4 === 3) {
        if (a[i] !== b[i] || b[i] < 3.9 || b[i] > 4) throw Error('An invalid tap supplied depth')
      } else error = Math.max(error, Math.abs(a[i] - b[i]))
    }
  }
  const invalid = texture(8, 6, () => [0,Infinity,0,1])
  draw(colour, mapped, { lit: invalid })
  if (draw(prepared, frame, { lit: mapped, depthMap, surfaceMeta }, { jitter: [0,0] }).some(Boolean)) throw Error('Uncovered colour')
  // Keep a real matched depth and history on the next draw. It should
  // sharpen the checker identically, within the extra half-float rounding.
  draw(colour, mapped, { lit: checker })
  const buffers = { depthMap: texture(8, 6, () => [.75,0,0,1]), surfaceMeta, past }
  for (const { jx, jy } of phases) {
    const u = { ...lens, lens: [1,1,-2*jx/8,-2*jy/6], jitter: [jx,jy], age: 12,
      observer: [1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1],
      siteBefore: [1,0,0,0, 0,1,0,0, 0,0,-1,-1, 0,0,-.2,0] }
    const a = draw(direct, frame, { lit: checker, ...buffers }, u)
    const b = draw(prepared, frame, { lit: mapped, ...buffers }, u)
    const cold = draw(prepared, frame, { lit: mapped, ...buffers }, { age: 0 })
    for (let i = 0; i < a.length; ++i) {
      error = Math.max(error, Math.abs(a[i]-b[i]))
      response = Math.max(response, Math.abs(b[i]-cold[i]))
    }
  }
  if (response < .05) throw Error('Matched history had no effect')

  let stripes = 0, point = 0
  for (const { w, h, width, height } of grids) {
    const dest = texture(width, height), black = texture(w,h), params = { pitch: [1/w,1/h], first: 1 }
    const source = texture(w,h, x => [x%2,x%2,x%2,1])
    const out = draw(shrink, dest, { source, lamps: black }, params)
    const light = .5 ** 2.2
    for (let x = 1; 4*x+5 < w; ++x) {
      stripes = Math.max(stripes, Math.abs(out[4*x] - light/(1+.12*light)))
    }
    // Each interior point appears in four bilinear footprints, each with
    // a quarter of the input. The two coefficients per dimension sum to 4/8.
    for (let x = 0; x < w; ++x) {
      const lamps = texture(w,h, (i,j) => i === x && j === 8 ? [4,4,4,1] : [0,0,0,0])
      const response = draw(shrink, dest, { source: black, lamps }, { ...params, first: 2 })
      let sum = 0
      for (let i = 0; i < response.length; i += 4) sum += response[i]
      if (!(sum > 0)) throw Error('Missed lamp ' + x + ' of ' + w)
      if (x >= 4 && x < w-4) point = Math.max(point, Math.abs(sum - .25*.12/1.12))
      gl.deleteTexture(lamps.tex)
    }
  }
  return { error, stripes, point }
}

if (process.argv.includes('--gpu')) test('half-float temporal reuse, Nyquist stripes and a moving one-pixel light', async () => {
  const { chromium } = await import('playwright')
  const browser = await chromium.launch({ channel: process.env.GRAVITY_BROWSER })
  try {
    const page = await browser.newPage()
    const { error, stripes, point } = await page.evaluate(probe, {
      kernels: [colourShader, resolveShader, preparedResolveShader, shrinkShader],
      phases: Array.from({ length: 32 }, (_, i) => pathGrid(i)),
      grids: [37,38,39,40].map(w => ({ w, h: 19, ...glareSizes(w, 19)[0] })),
    })
    assert.ok(error < .005, 'resolve error ' + error)
    assert.ok(stripes < .001, 'stripe variation ' + stripes)
    assert.ok(point < .0004, 'lamp energy error ' + point)
  } finally {
    await browser.close()
  }
})
