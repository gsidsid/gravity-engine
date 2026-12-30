// The small WebGL fixture is opt-in: node tests/rain-skip.test.mjs --gpu.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { fileURLToPath } from 'node:url'

const loader = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (/^\.\.?\//.test(name) && !/[.](ts|json|js)$/.test(name)) name += '.ts'
    }
    return next(name, context)
  },
})
const { rainPoints, soakShader, weatherTile } = await import('../src/sandbox/light/rain.ts')
loader.deregister()

test('only an active wilderness sea under the craft can use weather squares', () => {
  const sea = { yard: -1, tide: [-180, .21] }
  assert.equal(rainPoints(sea, true, 322, 182), 41 * 23)
  assert.equal(rainPoints(sea, false, 322, 182), 0)
  for (const yard of [0, 1]) assert.equal(rainPoints({ ...sea, yard }, true, 322, 182), 0)
  assert.equal(rainPoints({ ...sea, tide: [0, 0] }, true, 322, 182), 0)
  assert.equal(rainPoints(sea, true, weatherTile - 1, 182), 0)
  assert.equal(rainPoints(sea, true, 322, weatherTile - 1), 0)
  // Primitive boundaries cannot affect a gradient or implicit LOD.
  assert.doesNotMatch(soakShader, /\b(?:texture|textureOffset|dFdx|dFdy|fwidth)\s*\(/)
})

if (process.argv.includes('--gpu'))
  test('actual weather draw preserves three attachments through sea, edge pixels, clip and restore', async t => {
    const { chromium } = await import('playwright')
    const { build } = await import('vite')
    const root = fileURLToPath(new URL('..', import.meta.url))
    const fixture = fileURLToPath(import.meta.url)
    const [bundle] = await build({
      configFile: false, root, logLevel: 'error',
      plugins: [{
        name: 'rain-probe', enforce: 'pre',
        load: id => id === fixture ? `
          import { Pipeline } from '/src/sandbox/light/pipeline.ts'
          import { rainPoints, soakShader, weatherVertex } from '/src/sandbox/light/rain.ts'
          import { Engine } from '@babylonjs/core/Engines/engine'
          import { Constants } from '@babylonjs/core/Engines/constants'
          import { EffectWrapper, EffectRenderer } from '@babylonjs/core/Materials/effectRenderer'
          window.rain = { Pipeline, rainPoints, soakShader, weatherVertex, Engine, Constants, EffectWrapper, EffectRenderer }
        ` : null,
      }],
      build: { write: false, minify: false, lib: { entry: fixture, name: 'Rain', formats: ['iife'] } },
    })
    const browser = await chromium.launch({ channel: process.env.GRAVITY_BROWSER || 'chrome',
      args: ['--mute-audio', '--disable-background-networking'] })
    t.after(() => browser.close())
    const page = await browser.newPage({ deviceScaleFactor: 2 })
    await page.addScriptTag({ content: bundle.output.find(f => f.type === 'chunk').code })
    const report = await page.evaluate(async () => {
      const { Pipeline, rainPoints, soakShader, weatherVertex, Engine, Constants, EffectWrapper, EffectRenderer } = window.rain
      const canvas = document.createElement('canvas')
      const engine = new Engine(canvas, false)
      const quad = new EffectRenderer(engine)
      const gl = engine._gl
      const w = 79, h = 53, n = w * h, a = gl.COLOR_ATTACHMENT0
      const byte = Constants.TEXTURETYPE_UNSIGNED_BYTE, rgba = Constants.TEXTUREFORMAT_RGBA
      const mrt = types => engine.createMultipleRenderTarget({ width: w, height: h }, {
        textureCount: types.length, types, formats: types.map(() => rgba), samplingModes: types.map(() => 1),
        generateDepthBuffer: false, generateMipMaps: false,
      }, false)
      const main = mrt([Constants.TEXTURETYPE_HALF_FLOAT, byte, byte, byte]), soak = mrt([byte, byte, byte])
      const names = ['depthMap', 'surfaceNormal', 'surfaceBase', 'surfaceMeta', 'roof', 'nearHeights', 'nearBed',
        'wideHeights', 'wideBed', 'shipHeights', 'shipBed', 'coatHeights', 'coatBed', 'snowGrain', 'frostFern']
      function make(tiled) {
        return new EffectWrapper({
          engine, ...(tiled && { vertexShader: weatherVertex, attributeNames: [] }),
          fragmentShader: soakShader.replace('in vec2 vUV', 'varying vec2 vUV'),
          uniformNames: ['weatherTiles', 'full', 'fall', 'yard'], samplerNames: names.slice(),
        })
      }
      const before = make(false), after = make(true)
      await Promise.all([before, after].map(m => m.effect.whenCompiledAsync()))
      const stage = Object.assign(Object.create(Pipeline.prototype), {
        engine, quad, targets: { main, soak, w, h }, extra: { stage: '', times: 0 }, drawn_: { name: 'soak', target: soak },
      })
      const normal = new Uint8Array(n * 4), base = new Uint8Array(n * 4), meta = new Uint8Array(n * 4)
      for (let i = 0; i < n; i++) {
        normal.set([128, 255, 0, 255], i * 4)
        base.set([i & 255, 176, 120, 175], i * 4)
        meta.set([0, 255, i & 255, [5, 6, 0, 4][i % 4]], i * 4)
      }
      // All four corners, both sides of a boundary, a heated strip and a moving vehicle.
      const active = [0, w - 1, n - w, n - 1, w * 8 + 7, w * 8 + 8, w * 29 + 35, w * 29 + 36]
      active.forEach((p, i) => { meta[p * 4 + 3] = [1, 2, 3, 7, 9, 10, 17, 249][i] })
      const raw = [normal, base, meta]
      raw.forEach((v, i) => engine.updateRawTexture(main.textures[i + 1], v, rgba, false, null, byte))
      const spare = engine.createRawTexture(new Uint8Array([128, 50, 101, 255]), 1, 1, rgba, false, false, 1, null, byte)
      const bind = (wrapper, clipped) => {
        engine.bindFramebuffer(soak)
        gl.drawBuffers([a, a + 1, a + 2])
        quad.setViewport()
        quad.applyEffectWrapper(wrapper)
        engine.setDepthWrite(false)
        if (clipped) engine.enableScissor(3, 2, w - 5, h - 8)
        const e = wrapper.effect, p = e.getPipelineContext().program
        names.forEach((s, i) => e._bindTexture(s, i > 0 && i < 4 ? main.textures[i] : spare))
        e.setFloat2('full', w, h)
        e.setFloat('yard', -1)
        e.setFloat4('fall', 1, 19, 0, .4)
        const u = key => gl.getUniformLocation(p, key)
        for (const k of ['observer', 'toSite', 'toShip', 'toCoat'])
          gl.uniformMatrix4fv(u(k), false, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1])
        gl.uniform2f(u('clip'), .12, 52000)
        gl.uniform4f(u('lens'), .68, .4, 0, 0)
        gl.uniform4f(u('plan'), -10, -10, 20, 20)
        gl.uniform4f(u('liquid'), .4, .42, .44, .13)
        gl.uniform4f(u('chill'), 0, 0, 1, 0)
        gl.uniform4f(u('pile'), 0, 0, 0, 1)
        gl.uniform1f(u('detailGrain'), .001)
        return e
      }
      const count = rainPoints({ yard: -1, tide: [0, 1] }, true, w, h)
      function run(mode, clip) {
        const e = bind(mode === 'old' ? before : after, clip)
        const tiled = mode === 'tiles' && stage.wetSquares(e, count)
        if (!tiled) {
          if (mode !== 'old') e.setFloat('weatherTiles', 0)
          stage.draw()
        }
        if (clip) engine.disableScissor()
        if (gl.getParameter(gl.READ_FRAMEBUFFER_BINDING) !== soak._framebuffer) throw Error('read binding')
        const data = new Uint8Array(n * 12)
        for (let i = 0; i < 3; i++) {
          if (gl.getParameter(gl.DRAW_BUFFER0 + i) !== a + i) throw Error('draw mask')
          gl.readBuffer(a + i)
          gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, data, i * 4 * n)
        }
        gl.readBuffer(a)
        if (gl.getError()) throw Error('WebGL error')
        return { tiled, data }
      }
      const ref = run('old', false).data
      const results = []
      for (const clip of [false, true, false]) for (const mode of ['direct', 'tiles']) {
        // Poison old pixels to expose holes in the copy or the point grid.
        for (let i = 0; i < 3; i++) gl.clearBufferfv(gl.COLOR, i, new Float32Array([.23, .76, .61, .43]))
        const reference = run('old', clip).data
        for (let i = 0; i < 3; i++) gl.clearBufferfv(gl.COLOR, i, new Float32Array([.23, .76, .61, .43]))
        const { tiled, data } = run(mode, clip)
        results.push([tiled, data.filter((v, i) => v !== reference[i]).length])
      }
      const changed = active.filter(p => ref[4 * n + p * 4 + 1] !== base[p * 4 + 1]).length
      const leaked = raw.some((input, k) => input.some((v, i) => !active.includes(i >> 2) && ref[k * n * 4 + i] !== v))
      engine.dispose()
      return { results, changed, leaked }
    })
    assert.equal(report.changed, 8)
    assert.equal(report.leaked, false)
    assert.deepEqual(report.results, [[false, 0], [true, 0], [false, 0], [false, 0], [false, 0], [true, 0]])
  })
