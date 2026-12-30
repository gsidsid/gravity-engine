// Run with node tests/planet-relief.test.mjs --gpu
import assert from 'node:assert/strict'
import { withGPU } from './gpu-fixture.mjs'
import test from 'node:test'

if (process.argv.includes('--gpu')) test('orbital terrain keeps its depth, colour and silhouette through both relief crossings', async () => {
  const result = await withGPU(async () => {
    const { planetOnly, planetOnlyUniforms } = await import('/src/sandbox/aloft/planet.wgsl.ts')
    const { scene, fragment, Matrix, RawTexture, RawTexture3D, RawTexture2DArray, Constants } = window.fixture
    const { below, axisColumn, axisWidth } = await import('/src/sandbox/land/footing.ts')
    const tiles = ['tileShare', 'tileRelief', 'tileColour', 'districts', 'closeDistrict']
    const fx = await fragment({
      shaderLanguage: window.fixture.ShaderLanguage.WGSL,
      name: 'Orbital relief', source: planetOnly, outputs: ['rgba32float', 'rgba32float'],
      uniforms: ['fromScreen', ...planetOnlyUniforms],
      samplers: [...tiles, 'baseColour', 'priorColour', 'baseRelief', 'priorRelief', 'bankLight', 'bankPlace',
        'wayMap', 'skyMap', 'cloudVolume', 'basinLight', 'terrain'],
      // The UV is constant over the full triangle so dFdy(ray) is zero.
      attributeNames: [], vertexShader: `
        varying vUV: vec2f;
        @vertex
        fn main(input: VertexInputs) -> FragmentInputs {
          let id = vertexInputs.vertexIndex;
          vertexOutputs.vUV = vec2f(.5);
          vertexOutputs.position = vec4f(2.*vec2f(vec2u((id<<1u)&2u,id&2u))-1.,0.,1.);
        }`,
    })
    // A constant, dry plateau 2.5 km above the sea. Leave local tiles disabled.
    const nearest = Constants.TEXTURE_NEAREST_SAMPLINGMODE
    const relief = RawTexture.CreateRGBATexture(new Float32Array([2.5, 0, 0, 1]), 1, 1,
      scene, false, false, nearest, Constants.TEXTURETYPE_FLOAT)
    const colour = RawTexture.CreateRGBATexture(new Uint8Array([142, 125, 103, 255]), 1, 1, scene, false, false, nearest)
    const blank = new Uint8Array([0, 0, 0, 255])
    const tile = new RawTexture2DArray(blank, 1, 1, 1, Constants.TEXTUREFORMAT_RGBA, scene, false, false, nearest)
    const volume = new RawTexture3D(blank, 1, 1, 1, Constants.TEXTUREFORMAT_RGBA, scene, false, false, nearest)
    // A 1.2 km local plateau with 12 m survey datum, centred at +Y.
    const width = axisColumn + axisWidth
    const data = new Float32Array(width * (below + 2))
    data.fill(1212, 0, 65 * width)
    data[(below + 1) * width + 1] = 1
    const terrain = RawTexture.CreateRTexture(data, width, below + 2, scene, false, false, nearest, Constants.TEXTURETYPE_FLOAT)
    const { layers, stepOf } = await import('/src/sandbox/aloft/tiles.ts')
    const presence = new RawTexture2DArray(new Uint8Array([255, 0]), 1, 1, 2,
      Constants.TEXTUREFORMAT_R, scene, false, false, nearest)
    async function sample(metres, tangent, local = 0, pole = 1, top = 0, tint = [0, .4, 0, 1]) {
      const r = 1 + metres / 1e6, x = tangent / r
      const rays = Matrix.FromArray([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, x, -Math.sqrt(1 - x*x), 0, 1])
      fx.draw(effect => {
        effect.setArray3('globeAxes', [1, 0, 0, 0, 1, 0, 0, 0, 1])
        effect.setFloat3('sun', 0, 1, 0).setFloat('planetKm', 1000).setFloat('chartMix', 1)
        effect.setFloat('height', metres).setFloat3('center', 0, -r, 0).setMatrix('fromScreen', rays)
        for (const name of tiles) effect.setTexture(name, tile)
        if (top) {
          const charts = Array(4 * layers).fill(0)
          if (top === 7) charts.splice(0, 4, stepOf(7), 0, 0, 1)
          charts[4 * (top - 6)] = stepOf(6)
          effect.setArray4('charts', charts)
          effect.setArray3('faceAxes', [0, 1, 0, 1, 0, 0, 0, 0, 1])
          effect.setTexture('tileShare', presence)
        }
        for (const name of ['baseRelief', 'priorRelief', 'bankLight', 'bankPlace', 'wayMap', 'skyMap']) effect.setTexture(name, relief)
        effect.setTexture('baseColour', colour)
        effect.setTexture('priorColour', colour)
        effect.setTexture('cloudVolume', volume)
        effect.setTexture('terrain', terrain)
        effect.setTexture('basinLight', colour)
        effect.setFloat4('basinTint', ...tint)
        effect.setFloat2('basinLevel', 12, local).setFloat3('surveyGrid', -512, -512, 128)
        effect.setArray3('basinAxes', [1, 0, 0, 0, pole, 0, 0, 0, pole])
      })
      const light = await fx.read(0), rest = await fx.read(1)
      if (!light.every(Number.isFinite) || !rest.every(Number.isFinite)) throw Error('Invalid planet readback ' + [...light, ...rest])
      return { elevation: metres - 1e6 / light[3], light: [...light.slice(0, 3), ...rest.slice(0, 3)] }
    }
    // Nadir, a ray grazing the peak past the sea horizon and an unobstructed ray.
    // The last interval spans 1 km so the shader cannot round away a fading peak.
    const result = []
    for (const ray of [0, 1.001, 1.004]) {
      const samples = []
      for (const h of [549999, 550001, 665000, 779000, 780001]) samples.push(await sample(h, ray))
      result.push(samples)
    }
    const local = []
    for (const w of [0, .5, 1]) local.push((await sample(14000, 0, w)).elevation)
    local.push((await sample(14000, 0, 1, -1)).elevation)
    const green = await sample(14000, 0, 1)
    const gold = await sample(14000, 0, 1, 1, 0, [.4, .2, 0, 1])
    // Level six is resident. Level seven is newly requested, still empty.
    const six = await sample(14000, 0, 1, 1, 6)
    const seven = await sample(14000, 0, 1, 1, 7)
    for (const resource of [fx, relief, colour, tile, volume, terrain, presence]) resource.dispose()
    return { rays: result, local, six, seven, green, gold }
  })
  assert.equal(result.green.elevation, result.gold.elevation)
  assert.ok(result.gold.light[0] > result.green.light[0] && result.gold.light[1] < result.green.light[1])
  assert.ok(result.six.elevation > 0 && result.six.elevation < 200, JSON.stringify(result.six))
  assert.ok(Math.abs(result.six.elevation - result.seven.elevation) < 2, JSON.stringify(result.seven))
  assert.ok(result.six.light.every((v, j) => Math.abs(v - result.seven.light[j]) < .001))
  for (const [i, height] of result.local.entries()) {
    assert.ok(Math.abs(height - [2500, 1850, 1200, 2500][i]) < 2, String(height))
  }
  // The light buffer stores inverse range in alpha. The two RGB outputs
  // contain the planet's radiance and transmittance of the sky behind it.
  for (const [i, { elevation }] of result.rays[0].entries()) {
    assert.ok(Math.abs(elevation - [2500, 2500, 1250, 0, 0][i]) < 2, String(elevation))
  }
  for (const ray of result.rays) for (const i of [0, 3]) {
    const a = ray[i].light, b = ray[i + 1].light
    assert.ok(a.every((v, j) => Math.abs(v - b[j]) < .001), JSON.stringify({ a, b }))
  }
})
