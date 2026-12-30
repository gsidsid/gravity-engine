import assert from 'node:assert/strict'
import test from 'node:test'
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import { deposits, packDeposit } from '../light/matter.ts'
import { climate } from '../light/climate.ts'
import { registerHooks } from 'node:module'
const hook = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (/^\.\.?\//.test(name) && !/\.(ts|js|json)$/.test(name)) name += '.ts'
    }
    return next(name, context)
  },
})

const { Pipeline } = await import('../light/pipeline.ts')
const { calmWeather, soakShader, weatherVertex } = await import('../light/rain.ts')
const { SnowSheets } = await import('../light/snow.ts')
hook.deregister()

test('seasonal cover starts before traced geometry without drawing port sheets in open country', () => {
  const weather = calmWeather()
  // Actual winter profile of the Badlands mission. Less than one depth
  // step at launch, but 9 cm at altitude.
  climate(
    weather,
    0,
    0,
    undefined,
    {
      snow_m: 0.00172,
      pack: { depth_m: 0.09184, from_m: 166.35, full_m: 960 },
      wet: 0,
      water_mm: 0,
    },
    [],
    450,
    -681.34,
  )
  weather.yard = -1
  const stages = []
  const calls = []
  const soak = {}
  const effect = new Proxy(
    {},
    {
      get:
        (_, key) =>
        (...args) => {
          if (args[0] === 'pile') calls.push(args.slice(1))
        },
    },
  )
  const engine = {
    emptyTexture: { uniqueId: 0 },
    unBindFramebuffer() {},
    createRenderTargetTexture() {
      return { texture: {}, dispose() {} }
    },
    updateTextureWrappingMode() {},
    onContextRestoredObservable: { add() {}, remove() {} },
  }
  const web = {
    ready: false,
    get usable() { return this.ready },
    root: 11,
    hasStatic: false,
    texture: {
      getInternalTexture() {
        return { uniqueId: 1 }
      },
    },
  }
  const state = {
    engine,
    web,
    frame: { weather, ice: 0 },
    toSite: Matrix.Identity(),
    scene: { activeCamera: { globalPosition: Vector3.Zero(), getWorldMatrix: () => Matrix.IdentityReadOnly } },
    targets: { hasWeather: () => true, weather: () => soak, w: 8, h: 8, main: { textures: [0, 1, 2, 3] } },
    snow: new SnowSheets(engine, { write: assert.fail, publish: assert.fail }, {}),
    canopy() {},
    weather: Pipeline.prototype.weather,
    scour() {},
    see() {},
    aboard() {},
    draw() {},
    shipCoat() {
      assert.ok(web.ready)
    },
    bind(name, target) {
      if (name === 'soak') assert.equal(target, soak)
      stages.push(name)
      return effect
    },
  }
  const render = () => {
    stages.length = 0
    Pipeline.prototype.rain.call(state)
    return stages.slice()
  }
  assert.deepEqual(render(), ['grain', 'fern', 'soak'])
  assert.equal(state.soaked, true)
  assert.deepEqual(render(), ['soak'])
  web.ready = true
  assert.deepEqual(render(), ['soak'])
  assert.equal(calls.length, 3)
  assert.deepEqual(calls[0].slice(0, 2), [0, 1])
  assert.deepEqual(calls[0], calls[2])
  // Weather continues on the exposed survey while the closed berth
  // and its shelter map are loading. It must not invent a roof here.
  state.frame.site = { isEnabled: () => false }
  web.ready = false
  assert.deepEqual(render(), ['soak'])
  assert.equal(state.soaked, true)
  assert.equal(state.roof, undefined)
  state.snow.dispose()
})

// Opt in on the same browser runner as renderer-motion.mjs. Drive the real
// weather shader with a tiny synthetic depth buffer and a controllable roof.
test(
  'roofed decks stay dry under snow and high terrain stays covered across the 9 km handoff',
  { skip: !process.env.GRAVITY_BROWSER && 'Set GRAVITY_BROWSER to run the WebGPU probe' },
  async (t) => {
    const { withGPU } = await import('../../../tests/gpu-fixture.mjs')
    const pixels = await withGPU(
      async ({ source, vertexShader, deposit }) => {
        const { engine, scene, fragment, Matrix, RawTexture, Texture, Constants } = window.fixture
        const size = 9
        const uniforms = [
          'lens', 'clip', 'observer', 'full', 'toSite', 'plan', 'fall', 'pile',
          'tide', 'toShip', 'toCoat', 'stream', 'ice', 'chill', 'yard', 'portShare',
          'liquid', 'sunward', 'most', 'shipSheet', 'coatSheet', 'nearTiles',
          'wideTiles', 'deposit', 'snowWind', 'snowShare', 'detailGrain',
        ]
        const samplers = [
          'depthMap', 'surfaceNormal', 'surfaceBase', 'surfaceMeta', 'roof',
          'nearHeights', 'nearBed', 'wideHeights', 'wideBed', 'shipHeights', 'shipBed',
          'coatHeights', 'coatBed', 'snowGrain', 'frostFern',
        ]
        const fx = await fragment({
          source, shaderLanguage: window.fixture.ShaderLanguage.WGSL, vertexShader, attributeNames: [],
          width: size, height: size, uniforms, samplers, outputs: Array(3).fill('rgba8unorm'),
        })
        function texture(values, floating = false) {
          const data = (floating ? Float32Array : Uint8Array)
            .from({ length: size * size * 4 }, (_, i) => values[i % 4])
          return new RawTexture(data, size, size, Constants.TEXTUREFORMAT_RGBA, scene,
            false, false, Texture.NEAREST_SAMPLINGMODE,
            floating ? Constants.TEXTURETYPE_FLOAT : Constants.TEXTURETYPE_UNSIGNED_BYTE)
        }
        const maps = {
          depthMap: texture([0, 0, 0, 255]),
          surfaceBase: texture([64, 50, 44, 128]),
          surfaceNormal: texture([127, 255, 255, 255]),
          surfaceMeta: texture([0, 154, 185, 1]),
        }
        const site = Matrix.Translation(0, 4, 0)
        async function pixel(depth, yard, roof, snow, portShare = 1) {
          const shelter = texture([roof, 0, 0, 1], true)
          await fx.draw(effect => {
            for (const name of samplers) {
              const map = name === 'roof' ? shelter : maps[name]
              effect._bindTexture(name, map?.getInternalTexture() ?? engine.emptyTexture)
            }
            effect.setMatrix('toSite', site)
            effect.setArray4('deposit', deposit)
            effect.setFloat4('lens', 0.02, 0.02, 0, 0)
            effect.setFloat4('plan', -10, -10, 20, 20)
            effect.setFloat2('full', size, size)
            effect.setFloat4('pile', 1, 1, -5, 5)
            effect.setFloat('portShare', portShare)
            effect.setMatrix('observer', Matrix.Translation(0, 0, depth))
            effect.setFloat2('clip', depth, depth + 1)
            effect.setFloat('yard', yard)
            effect.setFloat4('fall', 0, 0, snow, 0)
          }, { indexCount: 6 })
          const bytes = await fx.read(1)
          shelter.dispose()
          const offset = (size * 4 + 4) * 4
          return [...bytes.slice(offset, offset + 4)]
        }
        const samples = {
          open: await pixel(50, 0, -50, 0.2),
          deck: await pixel(50, 0, 20, 0.2),
          preview: await pixel(50, 0, 20, 0.2, 0),
          bare: await pixel(50, -1, -50, 0),
          ridge: await pixel(8999, -1, -50, 0.2),
          high: await pixel(9001, -1, -50, 0.2),
          distant: await pixel(16000, -1, -50, 0.2),
        }
        for (const map of Object.values(maps)) map.dispose()
        fx.dispose()
        return samples
      },
      { source: soakShader, vertexShader: weatherVertex, deposit: packDeposit(deposits.snow) },
    )
    t.diagnostic(JSON.stringify(pixels))
    assert.deepEqual(pixels.deck, pixels.bare)
    assert.deepEqual(pixels.preview, pixels.open)
    assert.ok(pixels.open[0] > pixels.deck[0] + 100)
    assert.ok(pixels.distant[0] > 180)
    assert.ok(Math.abs(pixels.ridge[0] - pixels.high[0]) < 10)
  },
)
