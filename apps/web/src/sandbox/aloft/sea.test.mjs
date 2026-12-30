import { withGPU } from '../../../tests/gpu-fixture.mjs'
import assert from 'node:assert/strict'
import test from 'node:test'

// node apps/web/src/sandbox/aloft/sea.test.mjs --gpu
if (process.argv.includes('--gpu'))
  test('the exposed ocean skips only samples with zero contribution', async () => {
    const cases = await withGPU(async () => {
      const { surfaceLight } = await import('/src/sandbox/aloft/surface.wgsl.ts')
      const { sunlight } = await import('/src/sandbox/aloft/atmosphere.wgsl.ts')
      const width = 64
      // Substitute known chart texels and count every visit to the 3D field.
      // Compare to the same program with both shortcuts disabled.
      const body = surfaceLight
        .replace('if (up>0. && c>.4)', 'if (uniforms.showFull!=0 || (up>0. && c>.4))')
        .replace('if (lie.y==0.', 'if (uniforms.showFull==0 && lie.y==0.')
      const fx = await window.fixture.fragment({
        shaderLanguage: window.fixture.ShaderLanguage.WGSL,
        width, uniforms: ['sun', 'surface', 'showFull', 'planetKm'],
        source: `
          uniform sun: vec3f;
          uniform surface: vec4f;
          uniform showFull: i32;
          uniform planetKm: f32;
          const tallest = 4.2;
          const rayleigh = vec3f(.005802,.013558,.0331);
          struct Surface { colour: vec4f, lie: vec2f, lean: vec3f, grain: f32, coasts: vec4f }
          fn onGlobe(g: vec3f) -> vec3f { return g; }
          fn landAt(n: vec3f, w: f32) -> f32 { return 0.; }
          var<private> visits: f32;
          var<private> sampleX: f32;
          fn around(g: vec3f, km: f32, seen: f32) -> f32 { visits+=1.; return sampleX; }
          fn landOf(n: vec3f, wide: f32) -> Surface {
            let s = uniforms.surface;
            return Surface(vec4f(.35,.26,.11,s.w),s.xy,vec3f(s.z,0.,0.),.002,vec4f(0.));
          }
          ${sunlight}
          ${body}
          @fragment
          fn main(input: FragmentInputs) -> FragmentOutputs {
            sampleX=fragmentInputs.position.x/${width}.;
            let lit=groundLight(-uniforms.sun,vec3f(0.,1.,0.),.02,.0004,.085,1.,vec3f(1.),0.);
            fragmentOutputs.color=vec4f(sqrt(lit),visits/255.);
          }`,
      })
      function read(up, surface, full) {
        fx.draw(e => e.setFloat('planetKm', 1000).setFloat3('sun', Math.sqrt(1 - up * up), up, 0)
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
