import assert from 'node:assert/strict'
import test from 'node:test'
import { cloudsAloft } from './clouds.ts'

// node apps/web/src/sandbox/aloft/ceiling.test.mjs --gpu
if (process.argv.includes('--gpu'))
  test('an upper bound on the orbital bank skips only empty samples, including soft rims', async () => {
    const { chromium } = await import('playwright')
    const browser = await chromium.launch()
    try {
      const page = await browser.newPage()
      const measured = await page.evaluate(source => {
        const w = 512, h = 128
        const gl = new OffscreenCanvas(w, h).getContext('webgl2', { antialias: false })
        const program = gl.createProgram()
        function add(type, text) {
          const shader = gl.createShader(type)
          gl.shaderSource(shader, '#version 300 es\n' + text)
          gl.compileShader(shader)
          if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader))
          gl.attachShader(program, shader)
        }
        add(gl.VERTEX_SHADER, 'void main(){gl_Position=vec4(2.*vec2((gl_VertexID<<1)&2,gl_VertexID&2)-1.,0.,1.);}')
        const density = source.slice(0, source.indexOf('vec3 eyeAt;'))
          .replace(/(vec4 grown\([^)]*\)\{)/, '$1visits++;')
        add(gl.FRAGMENT_SHADER, `
          precision highp float;
          uniform highp sampler3D cloudBase;
          uniform highp sampler2D skyMap;
          uniform float spread,footprint;
          const float closeBy=0.,planetKm=1000.;
          float localCloud(float t){return 0.;}
          float visits=0.;
          out vec4 checked;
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
          }`)
        gl.linkProgram(program)
        if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program))
        gl.useProgram(program)
        gl.bindTexture(gl.TEXTURE_3D, gl.createTexture())
        gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
        gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
        const tile = new Uint8Array(8 ** 3 * 4)
        const bytes = new Uint8Array(w * h * 4)
        let water = 0, empty = 0, edges = 0, changed = 0
        for (const fill of [0, 1, 2]) {
          // Black, all maxima, and a strongly varying mix of extrema.
          for (let i = 0; i < tile.length; i++) tile[i] = fill === 2 ? (i * 37 + i * i * 11) & 255 : 255 * fill
          gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA8, 8, 8, 8, 0, gl.RGBA, gl.UNSIGNED_BYTE, tile)
          for (const [spread, footprint] of [[0, .01], [.12, .19], [.53, .4], [2, 16]]) {
            gl.uniform1f(gl.getUniformLocation(program, 'spread'), spread)
            gl.uniform1f(gl.getUniformLocation(program, 'footprint'), footprint)
            gl.drawArrays(gl.TRIANGLES, 0, 3)
            gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, bytes)
            if (gl.getError() !== gl.NO_ERROR) throw Error('Cloud readback failed')
            for (let i = 0; i < bytes.length; i += 4) {
              if (!bytes[i]) changed++
              if (bytes[i + 1]) water++
              if (bytes[i + 2]) empty++
              if (bytes[i + 3]) edges++
            }
          }
        }
        return { changed, water, empty, edges }
      }, cloudsAloft)
      assert.equal(measured.changed, 0)
      assert.ok(measured.water > 10000 && measured.empty > 10000 && measured.edges > 100)
    } finally {
      await browser.close()
    }
  })
