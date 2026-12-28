import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'

// node apps/web/src/sandbox/aloft/sea.test.mjs --gpu
if (process.argv.includes('--gpu'))
  test('the exposed ocean skips only samples with zero contribution', async () => {
    const loader = registerHooks({
      resolve(name, context, next) {
        if (context.parentURL?.includes('/src/sandbox/')) {
          if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
          if (/^\.\.?\//.test(name) && !/\.(ts|js|json)$/.test(name)) name += '.ts'
        }
        return next(name, context)
      },
    })
    const { planetOnly } = await import('./shader.ts')
    loader.deregister()
    const { chromium } = await import('playwright')
    const browser = await chromium.launch()
    try {
      const page = await browser.newPage()
      const cases = await page.evaluate(source => {
        const width = 64
        const gl = new OffscreenCanvas(width, 1).getContext('webgl2', { antialias: false })
        const program = gl.createProgram()
        function add(type, text) {
          const shader = gl.createShader(type)
          gl.shaderSource(shader, '#version 300 es\n' + text)
          gl.compileShader(shader)
          if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader))
          gl.attachShader(program, shader)
        }
        add(gl.VERTEX_SHADER, 'void main(){gl_Position=vec4(2.*vec2((gl_VertexID<<1)&2,gl_VertexID&2)-1.,0.,1.);}')
        // Substitute known chart texels and count every visit to the 3D field.
        // Compare to the same program with both shortcuts disabled.
        const until = (a, b) => source.slice(source.indexOf(a), source.indexOf(b, source.indexOf(a)))
        const body = until('vec3 seaLight(', '// Ray from the eye')
          .replace('if(up>0.&&c>.4)', 'if(full||(up>0.&&c>.4))')
          .replace('if(lie.y==0.', 'if(!full&&lie.y==0.')
        add(gl.FRAGMENT_SHADER, `
          precision highp float;
          out vec4 pixel;
          uniform vec3 sun;
          uniform vec4 surface;
          uniform bool full;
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
          }`)
        gl.linkProgram(program)
        if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program))
        gl.useProgram(program)
        gl.disable(gl.DITHER)
        function read(up, surface, full) {
          gl.uniform3f(gl.getUniformLocation(program, 'sun'), Math.sqrt(1 - up * up), up, 0)
          gl.uniform4fv(gl.getUniformLocation(program, 'surface'), surface)
          gl.uniform1i(gl.getUniformLocation(program, 'full'), +full)
          gl.drawArrays(gl.TRIANGLES, 0, 3)
          const bytes = new Uint8Array(width * 4)
          gl.readPixels(0, 0, width, 1, gl.RGBA, gl.UNSIGNED_BYTE, bytes)
          if (gl.getError() !== gl.NO_ERROR) throw Error('Sea readback failed')
          return bytes
        }
        const deep = [-2, 0, 0, 0]
        const rows = [[1, deep], [.39, deep], [-.5, deep], [1, [-.05, 0, 0, 0]],
          [1, [-2, 0, .02, 0]], [1, [-2, 0, 0, .6]], [1, [.03, .5, .02, 0]]]
        return rows.map(([up, surface]) => {
          const a = read(up, surface, true), b = read(up, surface, false)
          const diff = a.map((x, j) => Math.abs(x - b[j]))
          return [Math.max(...diff.filter((_, i) => i % 4 !== 3)), a[3] - b[3]]
        })
      }, planetOnly)
      assert.deepEqual(cases, [[0, 2], [0, 6], [0, 6], [0, 0], [0, 0], [0, 0], [0, 0]])
    } finally {
      await browser.close()
    }
  })
