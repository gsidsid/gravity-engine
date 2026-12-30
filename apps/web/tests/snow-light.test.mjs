// Run on WebGPU with node tests/snow-light.test.mjs --gpu. Draw the actual
// weather shader over a flat receiver at production lens resolution.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { withGPU } from './gpu-fixture.mjs'
import { deposits, packDeposit } from '../src/sandbox/light/matter.ts'
import { heatedFloorKind } from '../src/sandbox/light/shelter.wgsl.ts'
import { sheets } from '../src/sandbox/light/ledger.ts'
import foundations from '../src/sandbox/urban/admiralty/foundations.json' with { type: 'json' }

if (process.argv.includes('--gpu'))
  test('snow keeps both heated F1 pads, pavement and shelter visible from approach through touchdown', async t => {
    const cases = []
    const [x0, z0, y, c, s] = foundations.ice.axis
    const pad = (u, v) => ({ x: x0 + c * u + s * v, z: z0 - s * u + c * v, y })
    const open = pad(44, 424)
    for (const d of [9350, 6500, 2500, 700, 260, 148, 110, 36, 15, 2]) {
      for (const u of [196, -196]) for (const kind of [1, heatedFloorKind])
        cases.push({ ...pad(u, 356), d, kind, expected: 'pad' })
      cases.push({ ...open, d, expected: 'snow' })
      cases.push({ ...open, d, roof: y + 8, expected: 'dry' })
      cases.push({ x: 255, z: 290, d, kind: heatedFloorKind, expected: 'dry' })
      cases.push({ x: 0, z: 0, d, expected: 'lane' })
    }
    // A future roof cannot dry a survey, and an inactive sheet cannot hide
    // it either. As the first beds arrive they ease into the existing relief.
    cases.push({ ...open, d: 90, roof: y + 8, share: 0, expected: 'snow' })
    for (let i = 0; i <= 8; i++) cases.push({ ...open, d: 16, sheet: i / 8, expected: 'arrival' })
    for (const d of [150, 750, 1800, 3200, 5100, 6500, 8300, 9100, 12500])
      cases.push({ x: 151, z: 91, d, yard: -1, expected: 'wind' })
    const report = await withGPU(async ({ cases, matter, y, sheets }) => {
      const { scene, fragment, RawTexture, Constants, Matrix } = window.fixture
      const { soakShader, weatherVertex } = await import('/src/sandbox/light/rain.ts')
      const size = 9
      const textures = new Map()
      function tex(name, data, n = size) {
        const red = data.length === 1, pixels = new Float32Array(n * n * data.length)
        if (red) pixels.fill(data[0])
        else for (let i = 0; i < n * n; i++) pixels.set(data, i * 4)
        if (textures.has(name)) textures.get(name).update(pixels)
        else {
          const format = red ? Constants.TEXTUREFORMAT_R : Constants.TEXTUREFORMAT_RGBA
          const t = new RawTexture(pixels, n, n, format, scene, false, false, 1, Constants.TEXTURETYPE_FLOAT)
          t.wrapU = t.wrapV = Constants.TEXTURE_WRAP_ADDRESSMODE
          textures.set(name, t)
        }
      }
      tex('depthMap', [2 / 3])
      tex('surfaceNormal', [127 / 255, 1, 1, 1])
      tex('surfaceBase', [.31, .33, .35, .62])
      tex('snowGrain', [.5, .5, .5, 0])
      tex('frostFern', [0])
      for (const key of ['near', 'wide', 'ship', 'coat']) {
        tex(key + 'Heights', [y], sheets[key]?.size ?? size)
        tex(key + 'Bed', [0, 0, 0, 0])
      }
      const fx = await fragment({
        width: size, height: size,
        source: soakShader, shaderLanguage: window.fixture.ShaderLanguage.WGSL, vertexShader: weatherVertex, attributeNames: [],
        uniforms: ['toSite', 'toShip', 'toCoat', 'observer', 'full', 'lens', 'detailGrain', 'deposit', 'snowWind',
          'sunward', 'pile', 'fall', 'most', 'clip', 'plan', 'portShare', 'yard', 'snowShare', 'nearTiles', 'wideTiles'],
        samplers: [...textures.keys(), 'surfaceMeta', 'roof'],
        outputs: ['rgba8unorm', 'rgba8unorm', 'rgba8unorm'],
      })
      const results = []
      for (const { d, x, y = 0, z, roof = -50, kind = 1, yard = 1, share = 1, sheet = 0 } of cases) {
        tex('surfaceMeta', [.1, .85, .68, kind / 255])
        tex('roof', [roof])
        fx.draw(e => {
          for (const [key, texture] of textures) e.setTexture(key, texture)
          for (const key of ['toSite', 'toShip', 'toCoat']) e.setMatrix(key, Matrix.IdentityReadOnly)
          e.setFloat2('full', size, size)
          e.setFloat4('lens', .0004 * size, .0004 * size, 0, 0)
          e.setFloat('detailGrain', .0024)
          e.setFloatArray4('deposit', matter)
          e.setFloat2('snowWind', .8, .6)
          e.setFloat3('sunward', .8, .6, 0)
          e.setFloat4('pile', 1, 0, 0, 1)
          e.setFloat4('fall', 0, 0, .22, 0)
          e.setFloat('most', .7)
          e.setMatrix('observer', Matrix.FromArray([1, 0, 0, 0, 0, 0, -1, 0, 0, 1, 0, 0, x, d + y, z, 1]))
          e.setFloat2('clip', d / 2, 2 * d)
          e.setFloat4('plan', x - 5, z - 5, 10, 10)
          e.setFloat('portShare', share)
          e.setFloat('yard', yard)
          e.setFloat2('snowShare', sheet, sheet)
          for (const [key, { piece, texel }] of Object.entries(sheets))
            e.setFloat4(key + 'Tiles', Math.floor(x / (piece * texel)) - 3, Math.floor(z / (piece * texel)) - 3, 262143, 262143)
        }, { indexCount: 6 })
        const pixels = []
        for (let i = 0; i < 3; i++) pixels.push([...await fx.read(i, { x: 4, y: 4, width: 1, height: 1 })])
        results.push(pixels)
      }
      const count = fx.effect.getSamplers().length
      fx.dispose()
      for (const texture of textures.values()) texture.dispose()
      return { count, results }
    }, { cases, matter: packDeposit(deposits.snow), y, sheets })
    assert.equal(report.count, 15)
    const arrival = [], wind = []
    report.results.forEach(([normal, [red], meta], i) => {
      const { expected, d } = cases[i]
      const context = JSON.stringify([cases[i], report.results[i]])
      if (expected === 'pad' || expected === 'dry') assert.ok(red < 90 && meta[3] !== 4, context)
      if (expected === 'lane') assert.ok(red < 113, context)
      if (expected === 'snow' || expected === 'wind') assert.ok(red > 183 && meta[3] === 4, context)
      if (expected === 'arrival') arrival.push(red)
      if (expected === 'wind') wind.push([d, normal[0] * 256 + normal[2], red])
    })
    t.diagnostic(JSON.stringify({ samples: cases.length, samplers: report.count, arrival, wind }))
    assert.ok(arrival[0] > 183 && arrival.at(-1) < 115)
    assert.ok(arrival.slice(1).every((x, i) => Math.abs(x - arrival[i]) < 42))
    assert.ok(wind.slice(0, 5).every(([, x]) => Math.abs(x - 32767) > 2))
    assert.ok(wind.slice(-2).every(([, x]) => Math.abs(x - 32767) <= 2))
  })
