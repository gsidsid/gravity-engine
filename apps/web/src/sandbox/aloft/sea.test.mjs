import { withGPU } from '../../../tests/gpu-fixture.mjs'
import assert from 'node:assert/strict'
import test from 'node:test'

// node apps/web/src/sandbox/aloft/sea.test.mjs --gpu
if (process.argv.includes('--gpu'))
  test('the exposed ocean skips only samples with zero contribution', async () => {
    const cases = await withGPU(async () => {
      const { planetOnly: source } = await import('/src/sandbox/aloft/shader.ts')
      const width = 64
      // Substitute known chart texels and count every visit to the 3D field.
      // Compare to the same program with both shortcuts disabled.
      const until = (a, b) => source.slice(source.indexOf(a), source.indexOf(b, source.indexOf(a)))
      const body = until('vec3 seaLight(', '// Ray from the eye')
        .replace('if(up>0.&&c>.4)', 'if(full||(up>0.&&c>.4))')
        .replace('if(lie.y==0.', 'if(!full&&lie.y==0.')
      const fx = await window.fixture.fragment({
        width, uniforms: ['sun', 'surface', 'showFull'],
        source: `
          precision highp float;
          layout(location=0) out vec4 pixel;
          uniform vec3 sun;
          uniform vec4 surface;
          uniform int showFull;
          #define full (showFull != 0)
          const float planetKm=1000.,snowFade=0.,TALL=.0042;
          const vec3 rayleigh=vec3(.005802,.013558,.0331);
          const vec4 bankSeat=vec4(0.,0.,1.,0.);
          float sat(float x){return clamp(x,0.,1.);}
          float snowFrom(vec3 g){return 6.;}
          vec3 onGlobe(vec3 g){return g;}
          float landAt(vec3 n,float w){return 0.;}
          float visits=0.;
          float around(vec3 g,float km,float seen){visits++;return gl_FragCoord.x/${width}.;}
          vec4 landOf(vec3 n,float wide,out vec2 lie,out vec3 lean,out float grain,out vec4 coasts){
            lie=surface.xy;lean=vec3(surface.z,0.,0.);grain=.002;coasts=vec4(0.);
            return vec4(.35,.26,.11,surface.w);
          }
          ${until('float column(', '// Light that the air between')}
          ${body}
          void main(){
            vec3 n;
            vec3 lit=groundLight(-sun,vec3(0.,1.,0.),.02,.0004,n);
            pixel=vec4(sqrt(lit),visits/255.);
          }`,
      })
      function read(up, surface, full) {
        fx.draw(e => e.setFloat3('sun', Math.sqrt(1 - up * up), up, 0)
          .setFloat4('surface', ...surface).setInt('showFull', +full))
        return fx.read()
      }
      const deep = [-2, 0, 0, 0]
      const rows = [[1, deep], [.39, deep], [-.5, deep], [1, [-.05, 0, 0, 0]],
        [1, [-2, 0, .02, 0]], [1, [-2, 0, 0, .6]], [1, [.03, .5, .02, 0]]]
      const cases = []
      for (const [up, surface] of rows) {
        const a = await read(up, surface, true), b = await read(up, surface, false)
        const diff = a.map((x, j) => Math.abs(x - b[j]))
        cases.push([Math.max(...diff.filter((_, i) => i % 4 !== 3)), a[3] - b[3]])
      }
      fx.dispose()
      return cases
    })
    assert.deepEqual(cases, [[0, 2], [0, 6], [0, 6], [0, 0], [0, 0], [0, 0], [0, 0]])
  })
