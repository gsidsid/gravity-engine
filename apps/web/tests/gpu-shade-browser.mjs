import { shadeStage } from '../src/sandbox/light/shade.wgsl.ts'
import { light } from '../src/sandbox/light/lamps.ts'
import { drawDepth } from './gpu-depth-browser.mjs'

/** Each strip is one material, with a near and distant surface. Both
 * variants see the same scene and use the production texture bindings. */
export async function plates(fixture) {
  const { scene, engine, device, Matrix, RawTexture, RawCubeTexture, Constants: C } = fixture
  const width = 95,
    height = 65
  const codes = [0, 1, 2, 3, 4, 5, 6, 7, 9, 10, 17, 1]
  const code = (x) => codes[x >> 3]
  const metres = (x, y) => (y >= 48 ? 8400 : y < 12 ? 13 : 18)
  const rgba = (w, h, bytes) => {
    const data = new Uint8Array(w * h * 4)
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) data.set(bytes(x, y), 4 * (y * w + x))
    return RawTexture.CreateRGBATexture(data, w, h, scene, false, false, C.TEXTURE_NEAREST_SAMPLINGMODE)
  }
  const values = (w, h, pixel) => {
    const data = new Float32Array(w * h * 4)
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) data.set(pixel(x, y), 4 * (y * w + x))
    return RawTexture.CreateRGBATexture(
      data,
      w,
      h,
      scene,
      false,
      false,
      C.TEXTURE_NEAREST_SAMPLINGMODE,
      C.TEXTURETYPE_FLOAT,
    )
  }
  const z = values(width, height, (x, y) => [
    code(x) === 0 ? 1 : (1 - 0.125 / metres(x, y)) / (1 - 0.125 / 100000),
  ])
  const depth = engine.createMultipleRenderTarget(
    { width, height },
    {
      textureCount: 1,
      generateMipMaps: false,
      generateDepthBuffer: true,
      generateDepthTexture: true,
      depthTextureFormat: C.TEXTUREFORMAT_DEPTH32_FLOAT,
    },
    true,
  )
  const cube = Array.from({ length: 6 }, (_, face) =>
    Uint8Array.from(
      { length: 4 * 4 * 4 },
      (_, i) => [66 + face * 17, 99 + face * 11, 115 + (i >> 2) * 3, 255][i % 4],
    ),
  )
  const sky = new RawCubeTexture(scene, cube, 4, C.TEXTUREFORMAT_RGBA, 0, true, false, 3)
  const images = {
    sky,
    emission: values(width, height, (x, y) =>
      code(x) === 0
        ? [0.32, 0.46, 0.73, 1]
        : x >= 88
          ? [0.8, 0.54, 0.11, 1]
          : [0.05, 0.02, 0.01, y >= 48 ? -metres(x, y) / 16 : 0],
    ),
    surfaceNormal: rgba(width, height, (x, y) => [127 + (x % 5) * 5, 202 + (y % 9), 255, 130]),
    surfaceBase: rgba(width, height, (x, y) => [99, 161, 62 + y * 2, code(x) === 2 ? 19 : 165]),
    surfaceMeta: rgba(width, height, (x) => [code(x) === 5 ? 5 : 30, 175, 191, code(x)]),
    guideMap: values(48, 33, (x, y) => [
      0.31,
      0.76,
      (Math.floor(code(x * 2) / 8) === 1 ? -1 : 1) * metres(2 * x, 2 * y),
      0.86,
    ]),
    bounceMap: values(48, 33, () => [0.13, 0.24, 0.39, 0.86]),
    mirrorMap: values(48, 33, () => [0.32, 0.36, 0.69, 1]),
    pools: values(24, 17, (x, y) => [x % 2 ? 3 : 6, 7, y % 2 ? 2 : 8, 1]),
    poolWays: values(24, 17, () => [0.1, 0.7, 0.3, 0.96]),
    creepMap: values(96, 96, (x, y) => [0.05 * ((x % 3) + (y % 4)), 0.25, 0.75, 1]),
    creepGrain: rgba(32, 32, (x, y) => [241 - (x % 3) * 9, 242 - (y % 3) * 8, 120, 255]),
    cloudMap: rgba(32, 32, (x, y) => [190 + (x % 4) * 10, 200, 180 + (y % 3) * 12, 107]),
  }
  engine.flushFramebuffer()
  await drawDepth(
    device,
    z.getInternalTexture()._hardwareTexture.underlyingResource.createView(),
    depth.depthStencilTexture._hardwareTexture.underlyingResource,
  )
  const draw = async (fx, mode, view = 0, bounded = true) => {
    const dust = mode === 'dust',
      storm = mode === 'storm',
      night = mode === 'night'
    fx.draw((e) => {
      for (const [name, tex] of Object.entries(images))
        if (e.getSamplers().includes(name)) e.setTexture(name, tex)
      e._bindTexture('depthMap', depth.depthStencilTexture)
      e.setFloat2('full', width, height)
        .setFloat2('clip', 0.125, 100000)
        .setFloat4('lens', 0.62, 0.36, 0, 0)
      e.setMatrix('observer', Matrix.Translation(0, 1.2, 1))
      e.setFloat3('sunward', 0.36, 0.8, 0.48).setFloat3(
        'sunLight',
        ...(night ? [0, 0, 0] : [4.8, 4.3, 3.7]),
      )
      e.setFloat3('fogTint', 0.6, 0.65, 0.73).setFloat('fogDensity', mode === 'orbit' ? 0 : 0.0001)
      e.setFloat('skyMips', mode === 'empty' ? 0 : 2)
        .setFloat('shown', night ? 0.08 : 0.89)
        .setFloat('kindled', 0.62)
      e.setFloat4('airMass', mode === 'orbit' ? 0 : 1, storm ? 0.91 : 0.2, storm ? 0.3 : 39, 0)
      e.setFloat('overview', mode === 'high' ? 1 : 0)
      e.setFloat4('dust', dust ? 0.74 : 0, 0.00088, 1, 0).setFloat4('dustTone', 0.74, 0.57, 0.32, 0)
      e.setFloat2('fogBank', storm ? 1.1 : 0, 0.01)
      e.setArray4('whirls', [0, -3, -10, 20, 0, 0, 0, 1, 0, 0, 0, 1])
      e.setArray4('whirlTurn', [0.1, 0.3, dust ? 1 : 0, 0.67, 0, 0, 0, 0, 0, 0, 0, 0])
      e.setFloat4('cloudBody', 0.14, 3.8, storm ? 0.85 : 0, 0.1)
      e.setFloat4('cloudStyle', 0.73, 0.59, 0.32, 0.6)
        .setFloat4('cloudKind', 0.4, 0.3, 0.5, 0.2)
        .setFloat3('cloudLens', 0, 0, 0)
      e.setFloat4('creepAt', -576, -576, 0, dust || mode.startsWith('drift') ? 1 : 0)
        .setFloat4('creepWind', 1, 0, 16, mode === 'driftHigh' ? 1 : mode === 'driftMid' ? .5 : 0)
      e.setFloat2('creepRun', 3, 1).setFloat2('creepLifts', 0.5, 2).setFloat2('creepBlown', 1, 3)
      e.setArray4('creepWay', [1, 0, 0.4, 0, 0.8, 0.6, 0.6, 0]).setArray4(
        'creepShift',
        [0, 1, 2, 3, 2, 4, 6, 8],
      )
      e.setFloat4('creepJet', 0, -18, 4, 8)
      e.setMatrix('toShip', Matrix.Identity()).setFloat4(
        'skinK',
        ...(mode === 'hot' ? [1600, 1550, 1500, 1450] : [310, 300, 295, 290]),
      )
      e.setFloat4('stream', 0.6, 0.8, 0, 0)
      // The 13 m strip can receive both lights, 18 m only the first,
      // and 8.4 km neither. Exercise the renderer's actual ranked uploads.
      light(e, night ? [
        { from: { x: 0, y: 4, z: -12 }, to: { x: 3, y: 6, z: -12 }, radius: 2, reach: 35, color: [60, 32, 15] },
        { from: { x: 0, y: 3, z: -11 }, to: { x: 1, y: 4, z: -11 }, radius: .5, reach: 4, color: [3, 4, 12] },
      ] : [], { x: 0, y: 1.2, z: 1 })
      if (!bounded) e.setFloat2('lampBounds', 0, 0)
      e.setFloat('pooled', night ? 1 : 0).setFloat('view', view)
    })
    const out = await fx.read()
    if (!out.every(Number.isFinite)) throw Error('Invalid ' + mode + ' lighting')
    return out
  }
  return { draw, width, height, dispose: () => depth.dispose() }
}

export async function exercise(fixture) {
  const { fragment, ShaderLanguage } = fixture
  const { draw, width, height, dispose } = await plates(fixture)
  const rows = []
  for (const traced of [false, true]) {
    const { fragmentShader, uniformNames, samplerNames } = shadeStage(traced)
    const fx = await fragment({
      width,
      height,
      source: fragmentShader,
      uniforms: uniformNames,
      samplers: samplerNames,
      shaderLanguage: ShaderLanguage.WGSL,
      outputs: ['rgba16float'],
    })
    const picture = await draw(fx, 'day')
    const difference = (other, from = 0, end = width, firstRow = 0) => {
      let total = 0
      for (let i = 4 * width * firstRow; i < other.length; i += 4)
        if ((i >> 2) % width >= from && (i >> 2) % width < end)
          total +=
            Math.abs(picture[i] - other[i]) +
            Math.abs(picture[i + 1] - other[i + 1]) +
            Math.abs(picture[i + 2] - other[i + 2])
      return total / (3 * (end - from) * (height - firstRow))
    }
    const material = await draw(fx, 'day', 6)
    const hot = await draw(fx, 'hot'),
      dust = await draw(fx, 'dust')
    const night = await draw(fx, 'night')
    const full = await draw(fx, 'night', 0, false)
    if (night.some((value, i) => value !== full[i])) throw Error('Lamp culling changed the lit plate')
    rows.push({
      traced,
      material: Array.from(material.slice(4 * 10, 4 * 10 + 4)),
      glazing: material[4 * 20],
      ship: difference(hot, 64, 80),
      land: difference(hot, 8, 64),
      drift: Math.min(...dust.filter((_, i) => i % 4 === 3)),
      low: difference(await draw(fx, 'driftLow')),
      mid: difference(await draw(fx, 'driftMid')),
      high: difference(await draw(fx, 'driftHigh')),
      dust: difference(dust),
      storm: difference(await draw(fx, 'storm')),
      night: difference(night),
      // Haze matters at 8.4 km. Exclude the 13 m and 18 m strips.
      orbit: difference(await draw(fx, 'orbit'), 8, 88, 48),
      probe: difference(await draw(fx, 'empty')),
      stable: difference(await draw(fx, 'day')),
    })
    fx.dispose()
  }
  dispose()
  return rows
}
