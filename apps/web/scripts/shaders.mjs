// Compile the weather and terrain shaders in a browser. The type check cannot see
// into them, and a mistake would otherwise show only as a missing picture.
import { createServer } from 'vite'
import { chromium } from 'playwright'
import { fileURLToPath } from 'node:url'

process.chdir(fileURLToPath(new URL('../', import.meta.url)))
const server = await createServer({ configFile: false, root: process.cwd(), server: { middlewareMode: true, hmr: false, watch: null }, appType: 'custom', logLevel: 'error' })
const L = '/src/sandbox/light/'
const drifts = await server.ssrLoadModule(L + 'drifts.ts'), snow = await server.ssrLoadModule(L + 'snow.ts'), rain = await server.ssrLoadModule(L + 'rain.ts')
const ground = await server.ssrLoadModule('/src/sandbox/land/ground.ts')
const lit = (await server.ssrLoadModule(L + 'ground.ts')).ground(ground)
const { chartGLSL } = await server.ssrLoadModule('/src/sandbox/genesis/lawn.ts')
const { across, texels } = await server.ssrLoadModule('/src/sandbox/genesis/pasture.ts')
// What the renderer does to a material before it compiles it.
const modern = (s, defines) =>
  v3(defines.map((d) => `#define ${d}\n`).join('') + 'precision highp float;\nprecision highp int;\nprecision highp sampler3D;\nlayout(location=0) out vec4 glFragColor;\n' + s.replace(/\bvarying\b/g, 'in').replace(/gl_FragColor/g, 'glFragColor').replace(/texture2D/g, 'texture'))
const v3 = (s) => '#version 300 es\n' + s
const jobs = [
  ['drifts vertex', 0, v3(drifts.vertexSource.replace(/attribute/g, 'in').replace(/varying/g, 'out'))],
  ['drifts fragment', 1, v3(drifts.fragmentSource.replace(/varying/g, 'in').replace(/gl_FragColor/g, 'glFragColor').replace('precision highp int;', 'precision highp int;\nlayout(location=0) out vec4 glFragColor;'))],
  ['ground of mountains', 1, modern(lit.fragmentSource, ['TILED', 'WOODLAND', 'CHARTED'])],
  ['ground of ice', 1, modern(lit.fragmentSource, ['TILED', 'GLACIAL', 'GRADED_SITE'])],
  ['forest floor', 1, modern(ground.fragmentSource, ['FORWARD_DAYLIGHT', 'FORWARD_CHART', 'FOREST_FLOOR', 'WOODLAND'])],
  ['frost terminal', 1, modern(ground.fragmentSource, ['FORWARD_DAYLIGHT', 'TILED', 'GLACIAL', 'GRADED_SITE', 'STREETS', 'WEBGL2'])],
  ['cover vertex', 0, v3(`void main(){
    gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);
  }`)],
  ['cover fragment', 1, modern(`float sat(float x){return clamp(x,0.,1.);}
    ${chartGLSL}
    void main(){
      float x=gl_FragCoord.x<4.?gl_FragCoord.x:1.;
      gl_FragColor=vec4(vec3(chartOf(vec2(x,.5)*${texels[0].toFixed(6)}).a),1.);
    }`, [])],
  ...Object.entries({ ...snow, ...rain }).filter(([, s]) => typeof s === 'string' && /void main/.test(s)).map(([k, s]) => [k, 1, v3(s.trimStart())]),
]
await server.close()
const browser = await chromium.launch({ channel: process.env.GRAVITY_BROWSER, args: process.platform === 'darwin' ? ['--use-angle=metal'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const page = await browser.newPage()
const found = await page.evaluate(({ jobs, across, levels }) => {
  const gl = document.createElement('canvas').getContext('webgl2')
  const made = {}
  const r = jobs.map(([name, kind, source]) => {
    const s = gl.createShader(kind ? gl.FRAGMENT_SHADER : gl.VERTEX_SHADER)
    gl.shaderSource(s, source); gl.compileShader(s); made[name] = s
    const ok = gl.getShaderParameter(s, gl.COMPILE_STATUS), log = ok ? '' : gl.getShaderInfoLog(s)
    const lines = source.split('\n')
    return [name, ok, log, [...log.matchAll(/ERROR: 0:(\d+)/g)].slice(0, 5).map((m) => m[1] + ': ' + lines[m[1] - 1])]
  })
  const p = gl.createProgram(); gl.attachShader(p, made['drifts vertex']); gl.attachShader(p, made['drifts fragment']); gl.linkProgram(p)
  r.push(['drifts link', gl.getProgramParameter(p, gl.LINK_STATUS), gl.getProgramInfoLog(p), []])
  // Read back the real decoder. A coarse, grassy square may fill a missing
  // survey, but must never cover known bare soil. Also sample between cells.
  const cover = gl.createProgram()
  gl.attachShader(cover, made['cover vertex'])
  gl.attachShader(cover, made['cover fragment'])
  gl.linkProgram(cover)
  r.push(['cover link', gl.getProgramParameter(cover, gl.LINK_STATUS), gl.getProgramInfoLog(cover), []])
  if (!r.at(-1)[1]) return r
  gl.useProgram(cover)
  gl.uniform4f(gl.getUniformLocation(cover, 'chartAt'), 0, 0, 1, 0)
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
  const data = new Uint8Array(4 * across * across * levels).fill(255)
  // Bare, dense, partial, pending. All surrounding and coarser cells are dense.
  data[3] = 128
  data[11] = 192
  data[15] = 0
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, across, across * levels, 0, gl.RGBA, gl.UNSIGNED_BYTE, data)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
  gl.viewport(0, 0, 5, 1)
  gl.drawArrays(gl.TRIANGLES, 0, 3)
  const pixels = new Uint8Array(20)
  gl.readPixels(0, 0, 5, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
  const actual = pixels.filter((_, i) => i % 4 === 0)
  const ok = [0, 255, 129, 255, 128].every((value, i) => Math.abs(actual[i] - value) <= 1)
  r.push(['plant coverage', ok, 'bare, dense, partial, pending, boundary = ' + actual, []])
  return r
}, { jobs, across, levels: texels.length })
for (const [name, ok, log, lines] of found) console.log(ok ? 'ok   ' + name : 'FAIL ' + name + '\n' + log + '\n' + lines.join('\n'))
await browser.close()
process.exit(found.every((f) => f[1]) ? 0 : 1)
