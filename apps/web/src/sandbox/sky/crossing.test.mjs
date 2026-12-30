import { withGPU } from '../../../tests/gpu-fixture.mjs'
import assert from 'node:assert/strict'
import test from 'node:test'

// node apps/web/src/sandbox/sky/crossing.test.mjs --gpu
if (process.argv.includes('--gpu'))
  test('the cloud at the lens integrates its actual length for every phase of the march', async () => {
    const rows = await withGPU(async () => {
      const { scene, fragment, RawTexture, RawTexture3D, Constants } = window.fixture
      const { cloudSamplers, cloudUniforms } = await import('/src/sandbox/sky/cloudscape.ts')
      const { lowerDeck } = await import('/src/sandbox/sky/lower.wgsl.ts')
      const fx = await fragment({
        shaderLanguage: window.fixture.ShaderLanguage.WGSL,
        width: 32, height: 32, samplers: cloudSamplers, uniforms: cloudUniforms,
        source: `
        ${lowerDeck}
        @fragment
        fn main(input: FragmentInputs) -> FragmentOutputs {
          let p = fragmentInputs.position.xy;
          let air = SkyLight(vec3f(1.),vec3f(1.),vec3f(.5),vec3f(0.,1.,0.),0.,40.,false);
          let bank = cloudLight(vec3f(0.,2.5,0.),vec3f(0.,-1.,0.),(floor(p.y)+1.)*.004,p.x/32.,air);
          fragmentOutputs.color = vec4f(1.-bank.light.a,bank.away*10.,bank.front*10.,1.);
        }`,
      })
      // A uniform slab with saturated density. Only the ray length and
      // jitter change, so the expected transmittance is known analytically.
      const texel = new Uint8Array(4).fill(189)
      const map = RawTexture.CreateRGBATexture(texel, 1, 1, scene, false, false)
      const base = new RawTexture3D(texel, 1, 1, 1, Constants.TEXTUREFORMAT_RGBA, scene, false, false)
      fx.draw(effect => {
        effect.setFloat('cloudSteps', 72)
        effect.setFloat4('cloudBody', 2, 3, 0.66, 0.8)
        effect.setFloat4('cloudStyle', 1, 0.85, 0, 20)
        effect.setFloat4('cloudLook', 1, 0, 1, 0.35)
        effect.setTexture('cloudMap', map)
        effect.setTexture('cloudBase', base)
        effect.setTexture('cloudFine', base)
      })
      const pixels = await fx.read()
      fx.dispose()
      return Array.from(pixels)
    })
    for (let y = 0; y < 32; y++) {
      const km = (y + 1) * 0.004
      for (let x = 0; x < 32; x++) {
        const i = 4 * (32 * y + x)
        const mean = rows[i + 1] / 2550
        const front = rows[i + 2] / 2550
        // Apply the production contrast curve and intervening air to the Beer–Lambert result.
        const expected = ((1 - Math.exp(-20 * km)) / 0.965) * Math.exp(-mean * (0.018 + 0.42 / 40))
        assert.ok(Math.abs(rows[i] / 255 - expected) < 0.003, `opacity at ${km} km, phase ${x}`)
        assert.ok(front > 0 && front <= mean && mean <= km)
      }
    }
  })
