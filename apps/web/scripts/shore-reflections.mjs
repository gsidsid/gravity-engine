// Exercise the production mirror filter. A smooth patch is one of the four
// subpixels, with pale rock in the neighbouring footprints on the same plane.
// Run with node scripts/shore-reflections.mjs from apps/web.
import { chromium } from 'playwright'
import { createServer } from 'vite'
import { pathGrid } from '../src/sandbox/light/pathGrid.ts'

const server = await createServer({
  configFile: false,
  server: { middlewareMode: true, hmr: false, watch: null },
  appType: 'custom',
})
const { smoothShader } = await server.ssrLoadModule('/src/sandbox/light/passes.ts').finally(() => server.close())
const browser = await chromium.launch({
  channel: process.env.GRAVITY_BROWSER,
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage()
  const count = await page.evaluate(({ source, phases }) => {
    const gl = document.createElement('canvas').getContext('webgl2')
    const { TEXTURE_2D: target, FRAMEBUFFER: fb, COLOR_ATTACHMENT0: a } = gl
    const program = gl.createProgram()
    function attach(type, text) {
      const shader = gl.createShader(type)
      gl.shaderSource(shader, '#version 300 es\n' + text)
      gl.compileShader(shader)
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader))
      gl.attachShader(program, shader)
    }
    attach(gl.VERTEX_SHADER, `out vec2 vUV;
void main(){
  vUV=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
  gl_Position=vec4(vUV*2.-1.,0.,1.);
}`)
    attach(gl.FRAGMENT_SHADER, source)
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program))
    gl.useProgram(program)
    const uniform = (key) => gl.getUniformLocation(program, key)
    gl.uniform4f(uniform('lens'), .4, .4, 0, 0)
    gl.uniformMatrix4fv(uniform('observer'), false, [1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1])
    gl.bindFramebuffer(fb, gl.createFramebuffer())
    const maps = ['surfaceBase', 'bounceMap', 'mirrorMap', 'guideMap', 'countMap']
    const textures = Array.from({ length: maps.length + 2 }, () => gl.createTexture())
    function texture(i, size, samples) {
      gl.activeTexture(gl.TEXTURE0 + i)
      gl.bindTexture(target, textures[i])
      gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
      gl.texParameteri(target, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
      const pixels = new Uint8Array(size * size * 4)
      if (samples) {
        gl.uniform1i(uniform(maps[i]), i)
        for (let y = 0; y < size; y++) for (let x = 0; x < size; x++)
          pixels.set(samples(x, y), 4 * (y * size + x))
      }
      gl.texImage2D(target, 0, gl.RGBA8, size, size, 0, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
    }

    let checks = 0
    for (let level = 0; level < 4; level++) {
      const stride = 1 << level, width = stride * 2 + 1
      const centre = (x, y) => x === stride && y === stride
      gl.viewport(0, 0, width, width)
      gl.uniform1f(uniform('stride'), stride)
      gl.uniform1f(uniform('level'), level)
      for (let i = 0; i < 2; i++) {
        texture(5 + i, width)
        gl.framebufferTexture2D(fb, a + i, target, textures[5 + i], 0)
      }
      gl.drawBuffers([a, a + 1])
      gl.readBuffer(a + 1)
      texture(1, width, () => [34, 45, 52, 255])
      texture(2, width, (x, y) => centre(x, y) ? [54, 54, 54, 255] : [145, 145, 145, 255])
      texture(3, width, () => [0, 0, 128, 255])
      texture(4, width, () => [0, 0, 0, 255])
      for (const full of [width * 2, width * 2 - 1]) {
        gl.uniform2f(uniform('full'), full, full)
        for (const [turn, [dx, dy]] of [[0,0], [1,1], [1,0], [0,1]].entries()) {
          gl.uniform2f(uniform('pathCorner'), phases[turn].x, phases[turn].y)
          function draw(roughness) {
            texture(0, full, (x, y) => [0, 0, 0, roughness(x, y)])
            gl.drawArrays(gl.TRIANGLES, 0, 3)
            const sample = new Uint8Array(4)
            gl.readPixels(stride, stride, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, sample)
            if (gl.getError()) throw Error('Cannot read the mirror')
            return sample[0]
          }
          // Only the sampled full-resolution pixels describe this path.
          const selected = (x, y) => x === Math.min(full - 1, (x & ~1) + dx)
            && y === Math.min(full - 1, (y & ~1) + dy)
          const water = draw(() => 45)
          const same = draw((x, y) => selected(x, y) ? 45 : 216)
          const edge = draw((x, y) => selected(x, y) === centre(x >> 1, y >> 1) ? 45 : 216)
          if (water <= 54 || same !== water || edge !== 54)
            throw Error(JSON.stringify({ level, full, turn, water, same, edge }))
          checks++
        }
      }
    }
    return checks
  }, { source: smoothShader, phases: [0, 1, 2, 3].map(pathGrid) })
  console.log('ok', count, 'shoreline reflection footprints')
} finally {
  await browser.close()
}
