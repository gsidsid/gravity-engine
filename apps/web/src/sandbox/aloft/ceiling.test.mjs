import { withGPU } from '../../../tests/gpu-fixture.mjs'
import assert from 'node:assert/strict'
import test from 'node:test'
import { bankDensity } from './bank.wgsl.ts'

// node apps/web/src/sandbox/aloft/ceiling.test.mjs --gpu
if (process.argv.includes('--gpu'))
  test('an upper bound on the orbital bank skips only empty samples, including soft rims', async () => {
    const measured = await withGPU(async source => {
      const { scene, fragment, RawTexture3D, Constants } = window.fixture
      const w = 512, h = 128
      const density = source.replace('return textureSampleLevel(', 'visits++; return textureSampleLevel(')
      if (source === density) throw Error('Missing orbital bank density probe')
      const fx = await fragment({
        shaderLanguage: window.fixture.ShaderLanguage.WGSL,
        width: w, height: h, uniforms: ['spread', 'footprint'], samplers: ['cloudBase'],
        outputs: ['rgba8unorm', 'rgba32float'],
        source: `
          var cloudBase: texture_3d<f32>;
          var cloudBaseSampler: sampler;
          uniform spread: f32;
          uniform footprint: f32;
          var<private> visits: u32;
          ${density}
          @fragment
          fn main(input: FragmentInputs) -> FragmentOutputs {
            let p = floor(fragmentInputs.position.xy);
            let footprint = uniforms.footprint;
            let weather = Weather((p.y%8.)/7.,floor(p.y/8.)/15.,0.,vec3f(0.));
            let g = vec3f(p*.24,7.);
            let bank = bankOver(g,weather,footprint);
            let top = bank.y;
            let blunt = uniforms.spread;
            // Include the last occupied sample on each side, even when it
            // falls between the heights of the regular sweep.
            var z = p.x/100.;
            if (p.x==0.) { z=FOOT-.15-.5*blunt+.003; }
            if (p.x==1.) { z=top+.12+.4*blunt-.003; }
            let expected = select(filled(bank.x,weather.heaped,footprint)
              *(1.-smoothstep(top-.25-blunt,top+.12+.4*blunt,z))
              *smoothstep(FOOT-.15-.5*blunt,FOOT+.1+.3*blunt,z),0.,z>CREST);
            visits=0u;
            let found=waterAt(g,z,weather,footprint,blunt);
            fragmentOutputs.fragData0=vec4f(vec4<bool>(found==expected,found>0.,visits==0u&&z<=CREST,found>0.&&p.x==1.));
            fragmentOutputs.fragData1=vec4f(found,expected,abs(found-expected),f32(visits));
          }`,
      })
      const tile = new Uint8Array(8 ** 3 * 4)
      const base = new RawTexture3D(tile, 8, 8, 8, Constants.TEXTUREFORMAT_RGBA, scene,
        false, false, Constants.TEXTURE_BILINEAR_SAMPLINGMODE)
      let water = 0, empty = 0, edges = 0, changed = 0, missed = 0, largest = 0, worst
      for (const fill of [0, 1, 2]) {
        // Black, all maxima, and a strongly varying mix of extrema.
        for (let i = 0; i < tile.length; i++) tile[i] = fill === 2 ? (i * 37 + i * i * 11) & 255 : 255 * fill
        base.update(tile)
        for (const [spread, footprint] of [[0, .01], [.12, .19], [.53, .4], [2, 16]]) {
          fx.draw(e => {
            e.setFloat('spread', spread).setFloat('footprint', footprint)
            e.setTexture('cloudBase', base)
          })
          const bytes = await fx.read(), values = await fx.read(1)
          for (let i = 0; i < bytes.length; i += 4) {
            if (!bytes[i]) changed++
            if (!values[i + 3] && values[i + 1] !== 0) missed++
            if (!Number.isFinite(values[i + 2])) throw Error('Non-finite orbital cloud density')
            if (values[i + 2] > largest) {
              largest = values[i + 2]
              worst = { fill, spread, footprint, x: i / 4 % w, y: Math.floor(i / 4 / w),
                found: values[i], expected: values[i + 1], visits: values[i + 3] }
            }
            if (bytes[i + 1]) water++
            if (bytes[i + 2]) empty++
            if (bytes[i + 3]) edges++
          }
        }
      }
      fx.dispose()
      return { changed, missed, largest, worst, water, empty, edges }
    }, bankDensity)
    // An early exit must skip exactly zero water. On evaluated samples the
    // compiler can fuse the two forms of the density calculation differently.
    assert.equal(measured.missed, 0, JSON.stringify(measured))
    assert.ok(measured.largest <= 16 * 2 ** -23, JSON.stringify(measured))
    assert.ok(measured.water > 10000 && measured.empty > 10000 && measured.edges > 100)
  })
