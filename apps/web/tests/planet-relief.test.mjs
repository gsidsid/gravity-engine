// Run with node tests/planet-relief.test.mjs --gpu
import assert from 'node:assert/strict'
import { withGPU } from './gpu-fixture.mjs'
import test from 'node:test'

if (process.argv.includes('--gpu')) test('orbital terrain keeps its depth, colour and silhouette through both relief crossings', async () => {
  const result = await withGPU(async () => {
    const { planetOnly, planetOnlyUniforms } = await import('/src/sandbox/aloft/planet.wgsl.ts')
    const { scene, fragment, Matrix, RawTexture, RawTexture3D, RawTexture2DArray, Constants } = window.fixture
    const tiles = ['tileShare', 'tileRelief', 'tileColour', 'districts', 'closeDistrict']
    const fx = await fragment({
      shaderLanguage: window.fixture.ShaderLanguage.WGSL,
      name: 'Orbital relief', source: planetOnly, outputs: ['rgba32float', 'rgba32float'],
      uniforms: ['fromScreen', ...planetOnlyUniforms],
      samplers: [...tiles, 'baseColour', 'priorColour', 'baseRelief', 'priorRelief', 'bankLight', 'bankPlace',
        'wayMap', 'skyMap', 'cloudVolume'],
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
    async function sample(metres, tangent) {
      const r = 1 + metres / 1e6, x = tangent / r
      const rays = Matrix.FromArray([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, x, -Math.sqrt(1 - x*x), 0, 1])
      fx.draw(effect => {
        effect.setArray3('globeAxes', [1, 0, 0, 0, 1, 0, 0, 0, 1])
        effect.setFloat3('sun', 0, 1, 0).setFloat('planetKm', 1000).setFloat('chartMix', 1)
        effect.setFloat('height', metres).setFloat3('center', 0, -r, 0).setMatrix('fromScreen', rays)
        for (const name of tiles) effect.setTexture(name, tile)
        for (const name of ['baseRelief', 'priorRelief', 'bankLight', 'bankPlace', 'wayMap', 'skyMap']) effect.setTexture(name, relief)
        effect.setTexture('baseColour', colour)
        effect.setTexture('priorColour', colour)
        effect.setTexture('cloudVolume', volume)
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
    for (const resource of [fx, relief, colour, tile, volume]) resource.dispose()
    return result
  })
  // The light buffer stores inverse range in alpha. The two RGB outputs
  // contain the planet's radiance and transmittance of the sky behind it.
  for (const [i, { elevation }] of result[0].entries()) {
    assert.ok(Math.abs(elevation - [2500, 2500, 1250, 0, 0][i]) < 2, String(elevation))
  }
  for (const ray of result) for (const i of [0, 3]) {
    const a = ray[i].light, b = ray[i + 1].light
    assert.ok(a.every((v, j) => Math.abs(v - b[j]) < .001), JSON.stringify({ a, b }))
  }
})
