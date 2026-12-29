import { withGPU } from '../../../tests/gpu-fixture.mjs'
import assert from 'node:assert/strict'
import test from 'node:test'
import { cloudsAloft } from './clouds.ts'

// node apps/web/src/sandbox/aloft/ceiling.test.mjs --gpu
if (process.argv.includes('--gpu'))
  test('an upper bound on the orbital bank skips only empty samples, including soft rims', async () => {
    const measured = await withGPU(async source => {
      const { scene, fragment, RawTexture, RawTexture3D, Constants } = window.fixture
      const w = 512, h = 128
      const density = source.slice(0, source.indexOf('vec3 eyeAt;'))
        .replace(/(vec4 grown\([^)]*\)\{)/, '$1visits++;')
      const fx = await fragment({
        width: w, height: h, uniforms: ['spread', 'footprint'], samplers: ['cloudBase', 'skyMap'],
        outputs: ['rgba8unorm', 'rgba32float'],
        source: `
          precision highp float;
          uniform highp sampler3D cloudBase;
          uniform highp sampler2D skyMap;
          uniform float spread,footprint;
          const float closeBy=0.,planetKm=1000.;
          float localCloud(float t){return 0.;}
          float visits=0.;
          layout(location=0) out vec4 checked;
          layout(location=1) out vec4 details;
          ${density}
          void main(){
            vec2 p=floor(gl_FragCoord.xy);
            Weather weather;
            weather.cover=mod(p.y,8.)/7.;
            weather.heaped=floor(p.y/8.)/15.;
            weather.ice=0.;weather.bend=vec3(0.);
            vec3 g=vec3(p*.24,7.);
            float top,inside=bankOver(g,weather,footprint,top);
            blunt=spread;
            // Include the last occupied sample on each side, even when it
            // falls between the heights of the regular sweep.
            float z=p.x/100.;
            if(p.x==0.)z=FOOT-.15-.5*blunt+.003;
            if(p.x==1.)z=top+.12+.4*blunt-.003;
            float expected=z>CREST?0.:filled(inside,weather.heaped,footprint)
              *(1.-smoothstep(top-.25-blunt,top+.12+.4*blunt,z))
              *smoothstep(FOOT-.15-.5*blunt,FOOT+.1+.3*blunt,z);
            visits=0.;
            float found=waterAt(g,z,weather,footprint);
            checked=vec4(found==expected,found>0.,visits==0.&&z<=CREST,found>0.&&p.x==1.);
            details=vec4(found,expected,abs(found-expected),visits);
          }`,
      })
      const tile = new Uint8Array(8 ** 3 * 4)
      const map = RawTexture.CreateRGBATexture(new Uint8Array(4), 1, 1, scene, false, false)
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
            e.setTexture('skyMap', map)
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
    }, cloudsAloft)
    // An early exit must skip exactly zero water. On evaluated samples the
    // compiler can fuse the two forms of the density calculation differently.
    assert.equal(measured.missed, 0, JSON.stringify(measured))
    assert.ok(measured.largest <= 16 * 2 ** -23, JSON.stringify(measured))
    assert.ok(measured.water > 10000 && measured.empty > 10000 && measured.edges > 100)
  })
