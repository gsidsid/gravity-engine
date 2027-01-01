import assert from 'node:assert/strict'
import { withGPU } from '../../../tests/gpu-fixture.mjs'
import test from 'node:test'

// node apps/web/src/sandbox/aloft/film.test.mjs --gpu
if (process.argv.includes('--gpu'))
  test('a dark planet edge stays dark after subpixel motion in the sky and terrain overlay', async () => {
    const counts = await withGPU(async () => {
      const { planetResponse } = await import('/src/sandbox/light/response.wgsl.ts')
      const { planetHistory, historyVertex, skyLayer } = await import('/src/sandbox/sky/history.wgsl.ts')
      const { scene, fragment, RawTexture, Matrix, Constants, ShaderLanguage } = window.fixture
      const size = 32
      const samplers = ['newLight', 'oldLight', 'newBeside', 'oldBeside']
      // Feed the result of the actual planetary reconstruction straight to the display curve.
      const fx = await fragment({
        width: size, height: size, outputs: ['rgba32float', 'rgba32float'], samplers,
        uniforms: ['known', 'fromScreen', 'before', 'turned', 'went', 'turn', 'layer'],
        source: planetHistory, vertexShader: historyVertex, shaderLanguage: ShaderLanguage.WGSL,
      })
      const curve = await fragment({
        width: size, height: size, outputs: ['rgba32float'], samplers: ['planetMap'],
        shaderLanguage: ShaderLanguage.WGSL,
        source: `
          var planetMap: texture_2d<f32>;
          ${planetResponse}
          @fragment
          fn main(input: FragmentInputs) -> FragmentOutputs {
            let c = textureLoad(planetMap,vec2i(input.position.xy),0).rgb;
            fragmentOutputs.color = vec4f(c.r,film(c));
          }`,
      })
      const half = pixels => new Uint16Array(Float16Array.from(pixels).buffer)
      const textures = []
      for (let i = 0; i < 4; i++) {
        const side = i % 2 ? size : size / 2
        const data = new Float32Array(4 * side * side)
        // A red glint on the edge of a dark ridge in the previous exposure.
        for (let j = 0; j < side * side; j++) {
          const red = i === 1 && j % side === 12 ? .7 : .0005
          data.set(i < 2 ? [red, .02, .43, 2] : [0, 0, 0, 1], j * 4)
        }
        const texture = RawTexture.CreateRGBATexture(half(data), side, side, scene, false,
          false, Constants.TEXTURE_BILINEAR_SAMPLINGMODE, Constants.TEXTURETYPE_HALF_FLOAT)
        texture.wrapU = texture.wrapV = Constants.TEXTURE_CLAMP_ADDRESSMODE
        textures.push(texture)
      }
      // WebGPU unprojects z=0 at the near plane. Keep the original ray (x,y,-1).
      const from = Matrix.Translation(0, 0, -1)
      const before = Matrix.FromArray([1, 0, 0, 0, 0, 1, 0, 0, -.5 / size, 0, -1, -1, 0, 0, 0, 0])
      function draw(x, y, travel) {
        fx.draw(e => {
          for (const [i, name] of samplers.entries()) e.setTexture(name, textures[i])
          e.setInt('layer', skyLayer.planet).setFloat('known', 1).setMatrix('fromScreen', from).setMatrix('before', before)
          e.setMatrix3x3('turned', [1, 0, 0, 0, 1, 0, 0, 0, 1])
          e.setFloat3('went', 0, 0, travel).setInt2('turn', x, y)
        })
      }
      draw(0, 0, 0)
      curve.draw(e => e.setTexture('planetMap', fx.textures[0]))
      const pixels = await curve.read()
      curve.dispose()
      function display(light) {
        const v = (1 - Math.exp(-5.6 * light)) ** (1 / 2.2)
        return .2 * v + .8 * v * v * (3 - 2 * v)
      }
      let undershoot = 0, invalid = 0, error = 0
      for (let i = 0; i < pixels.length; i += 4) {
        if (pixels[i] < 0) {
          undershoot++
          if (!(Math.abs(pixels[i + 1]) < 1e-6)) invalid++
        }
        error = Math.max(error, Math.abs(pixels[i + 2] - display(.02)), Math.abs(pixels[i + 3] - display(.43)))
      }
      // A receding planet leaves empty space next to a bright limb.
      // Both the light and the opacity on those rays must be gone.
      for (let i = 0; i < 4; i++) {
        const side = i % 2 ? size : size / 2
        const image = new Float32Array(4 * side * side)
        for (let j = 0; j < side * side; j++) {
          const ground = i % 2 || j % side >= side / 2
          // Some bilinear samples keep a trace of the next ray's inverse distance.
          const lit = ground ? [i === 1 ? .22 : .2, .2, .2, 2] : [0, 0, 0, Math.floor(j / side) % 2 ? .000002 : 0]
          const rest = ground ? [0, 0, 0, 1] : [1, 1, 1, 0]
          image.set(i < 2 ? lit : rest, j * 4)
        }
        textures[i].update(half(image))
      }
      let ghost = 0, limb = 1
      for (const x of [0, 1]) for (const y of [0, 1]) {
        draw(x, y, -.02)
        for (const attachment of [0, 1]) for (const row of [size / 2, size / 2 + 2]) {
          const edge = await fx.read(attachment, { x: size / 2 - 2 + x, y: row + y, width: 3, height: 1 })
          if (attachment === 0) {
            ghost = Math.max(ghost, Math.abs(edge[0]))
            limb = Math.min(limb, edge[8])
          } else ghost = Math.max(ghost, 1 - edge[0], edge[3])
        }
      }
      fx.dispose()
      return { undershoot, invalid, error, ghost, limb }
    })
    assert.ok(counts.undershoot > 0)
    assert.equal(counts.invalid, 0)
    assert.ok(counts.error < .001)
    assert.equal(counts.ghost, 0)
    // The illuminated ray next to it still mixes with the brighter history.
    assert.ok(counts.limb > .205 && counts.limb < .215)
  })
