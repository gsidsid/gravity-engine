// Run from apps/web with node scripts/ocean-lens.mjs. Measure the material
// before lighting and history. The unchanging part of each 2x2 pixel quad
// stays at the same point of the same wave while the footprint grows.
import { registerHooks } from 'node:module'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright'
import { createCascade, packPatches } from '../src/sandbox/ocean/cascades.ts'
import { createPattern, patternSize } from '../src/sandbox/ocean/pattern.ts'
import { seas } from '../src/sandbox/ocean/liquids.ts'
import { below, span } from '../src/sandbox/land/footing.ts'
import { top } from '../src/sandbox/land/tile.ts'
import { tileSize } from '../src/sandbox/ocean/waves.ts'

async function waterSource() {
  const loader = registerHooks({
    resolve(name, context, next) {
      if (context.parentURL?.includes('/src/sandbox/')) {
        if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
        if (name.startsWith('.') && !/\.[a-z]+$/.test(name)) name += '.ts'
      }
      return next(name, context)
    },
  })
  try {
    return (await import('../src/sandbox/ocean/surface.ts')).fragmentSource
  } finally {
    loader.deregister()
  }
}

export async function probeOcean({ chart = false, kelp = false } = {}) {
  const fragment = await waterSource()
  const browser = await chromium.launch({
    channel: process.env.GRAVITY_BROWSER || 'chromium',
    args: process.platform === 'darwin' ? ['--use-angle=metal'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  })
  try {
    const page = await browser.newPage()
    const sea = seas.ocean
    const patchAt = []
    packPatches(patchAt, [0, 0])
    const water = [[22, 8], [3, 1]].map(wind => {
      const layers = [0, 1, 2].map(i => createCascade(sea, i))
      for (const layer of layers) layer.step(0, ...wind)
      return { wind, maps: layers.map(layer => [...layer.pixels]), variance: layers.map(layer => layer.variance) }
    })
    return await page.evaluate(renderSea, {
      fragment, water, sea, patchAt, tileSize, patternSize, pattern: [...createPattern()],
      chart, kelp, below, span, top,
    })
  } finally {
    await browser.close()
  }
}

function renderSea({ fragment, water, sea, patchAt, tileSize, patternSize, pattern, chart, kelp, below, span, top }) {
  const width = 256, height = 144
  const gl = new OffscreenCanvas(width, height).getContext('webgl2', { antialias: false })
  if (!gl) throw Error('WebGL2 unavailable')
  const program = gl.createProgram()
  function attach(type, source) {
    const shader = gl.createShader(type)
    gl.shaderSource(shader, '#version 300 es\n#define BEND 5.0e-7\n' + source)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader))
    gl.attachShader(program, shader)
  }

  // In an ordinary draw the bed and wave heights change at the same
  // time as the projected size. Use a constant flat shelf here. For
  // boundary probes, anchor even pixels and vary only their neighbours.
  attach(gl.VERTEX_SHADER, `
    out vec3 location,worldPoint;
    out vec4 blow;
    uniform float metres;
    void main(){
      vec2 q=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);
      gl_Position=vec4(q,0.,1.);
      location=vec3(q.x*128.,0.,q.y*72.)*metres;
      worldPoint=location;
      blow=vec4(0.);
    }`)
  attach(gl.FRAGMENT_SHADER, 'layout(location=0) out highp vec4 outputLight;\n' +
    fragment.replaceAll('varying ', 'in ').replaceAll('texture2D', 'texture').replaceAll('gl_FragColor', 'outputLight')
      .replace('void main(){', 'uniform float delta;\nvoid main(){')
      .replace('vec2 p=location.xz,', 'vec2 p=location.xz+delta*mod(floor(gl_FragCoord.xy),2.),'))
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program))
  gl.useProgram(program)
  const at = name => gl.getUniformLocation(program, name)
  if (!at('delta')) throw Error('Water probe could not vary the sample footprint')
  const fb = gl.createFramebuffer()
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb)
  const channels = Array.from({ length: 4 }, (_, i) => gl.COLOR_ATTACHMENT0 + i)
  for (const channel of channels) {
    const target = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, target)
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, width, height)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, channel, gl.TEXTURE_2D, target, 0)
  }
  gl.drawBuffers(channels)
  if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw Error('Incomplete ocean targets')
  const filter = gl.getExtension('EXT_texture_filter_anisotropic')
  function texture(unit, name, w, h, bytes) {
    const t = gl.TEXTURE_2D, raw = bytes instanceof Float32Array
    gl.activeTexture(gl.TEXTURE0 + unit)
    gl.bindTexture(t, gl.createTexture())
    gl.texImage2D(t, 0, raw ? gl.RGBA32F : gl.RGBA8, w, h, 0, gl.RGBA, raw ? gl.FLOAT : gl.UNSIGNED_BYTE, bytes)
    gl.texParameteri(t, gl.TEXTURE_MIN_FILTER, raw ? gl.NEAREST : gl.LINEAR_MIPMAP_LINEAR)
    gl.texParameteri(t, gl.TEXTURE_MAG_FILTER, raw ? gl.NEAREST : gl.LINEAR)
    if (!raw) {
      gl.generateMipmap(t)
      if (filter) gl.texParameterf(t, filter.TEXTURE_MAX_ANISOTROPY_EXT, 4)
    }
    gl.uniform1i(at(name), unit)
  }
  texture(0, 'pattern', patternSize, patternSize, new Uint8Array(pattern))
  texture(1, 'shelf', 64, 128, new Float32Array(64 * 128 * 4).fill(6))
  texture(2, 'coast', 64, 64, new Float32Array(64 * 64 * 4).fill(40000.5))
  texture(3, 'terrain', 1, 1, new Float32Array(4))
  gl.uniform4f(at('shelfBox'), -100000, -100000, .000005, 64)
  gl.uniform3fv(at('absorbs'), sea.absorbs)
  gl.uniform3fv(at('scatters'), sea.scatters)
  gl.uniform3fv(at('bed'), sea.bed)
  gl.uniform3f(at('sun'), .1, .99, .05)
  gl.uniform4fv(at('patchAt'), patchAt)
  gl.uniform4f(at('surf'), 7.5, .25, sea.gravity, sea.foams)
  gl.uniform1f(at('roller'), 1)
  const read = index => {
    gl.readBuffer(channels[index])
    const out = new Uint8Array(4 * width * height)
    gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, out)
    return out
  }
  const draw = (pixel, offset = 0, normals = false) => {
    gl.uniform1f(at('metres'), pixel / .6)
    gl.uniform1f(at('delta'), offset / .6)
    gl.uniform3f(at('cameraPosition'), 0, 400 * pixel, 0)
    gl.clear(gl.COLOR_BUFFER_BIT)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    const base = read(2), kinds = read(3), normal = normals ? read(1) : undefined
    if (gl.getError() || gl.isContextLost()) throw Error('Water draw failed')
    const luma = new Float32Array(width * height)
    for (let i = 0; i < luma.length; i++) {
      const k = i * 4
      if (![5, 6].includes(kinds[k + 3])) throw Error('Non-water pixel in controlled sea')
      luma[i] = (.2126 * base[k] ** 2 + .7152 * base[k + 1] ** 2 + .0722 * base[k + 2] ** 2) / 65025
    }
    return { luma, normal }
  }
  // Unfold the octahedral map before measuring the angular change.
  // Normals on opposite sides of a seam may be almost parallel.
  function unpack(bytes, k) {
    let x = (256 * bytes[k] + bytes[k + 2]) * 2 / 65535 - 1
    let y = (256 * bytes[k + 1] + bytes[k + 3]) * 2 / 65535 - 1
    const z = 1 - Math.abs(x) - Math.abs(y)
    if (z < 0) {
      const oldX = x
      x = (x < 0 ? -1 : 1) * (1 - Math.abs(y))
      y = (y < 0 ? -1 : 1) * (1 - Math.abs(oldX))
    }
    const length = Math.hypot(x, y, z)
    return [x / length, y / length, z / length]
  }
  const results = []
  for (const { wind, maps, variance } of water) {
    maps.forEach((bytes, i) => texture(4 + i, ['long_', 'middle_', 'fine_'][i], tileSize, tileSize, new Uint8Array(bytes)))
    gl.uniform4f(at('body'), ...variance, sea.index)
    gl.uniform4f(at('seaState'), 0, 17, Math.hypot(...wind), 0)
    gl.uniform2fv(at('airflow'), wind)
    if (kelp) {
      // On a square field of value noise, edges line up halfway between
      // knots. Measure energy on those rows and columns on an otherwise
      // featureless shelf. Use linear light before temporal reconstruction.
      const beds = [1, 2, 3, 4, 6, 8.5, 12, 16, 23].map(pixel => {
        const { luma } = draw(pixel)
        let mean = 0, square = 0
        for (const y of luma) { mean += y; square += y * y }
        mean /= luma.length
        const spread = Math.sqrt(Math.max(0, square / luma.length - mean * mean))
        function grid(stride, length, lines) {
          let power = 0, re = 0, im = 0
          for (let i = 1; i < length; i++) {
            let energy = 0
            for (let j = 0; j < lines; j++) {
              const k = i * stride + j * (stride === 1 ? width : 1)
              energy += (luma[k] - luma[k - stride]) ** 2
            }
            const phase = 2 * Math.PI * .0061 * pixel / .6 * (i - length / 2)
            re += Math.cos(phase) * energy
            im += Math.sin(phase) * energy
            power += energy
          }
          return Math.hypot(re, im) / power
        }
        let xx = 0, zz = 0, xz = 0
        for (let y = 1; y < height-1; y++) for (let x = 1; x < width-1; x++) {
          const i = y * width + x, dx = luma[i+1] - luma[i-1], dz = luma[i+width] - luma[i-width]
          xx += dx*dx
          zz += dz*dz
          xz += dx*dz
        }
        const axis = Math.hypot(xx-zz, 2*xz) / (xx+zz)
        return { pixel, mean, spread, axis, rows: grid(width, height, width), columns: grid(1, width, height) }
      })
      results.push({ wind, beds })
      continue
    }
    if (chart) {
      // Move the left edge across a column of pixel centres, holding
      // the camera, sampled triangle, waves and light fixed. The small
      // atlas has one flat root tile repeated over the four quadrants.
      gl.uniform1f(at('seaLevel'), 12)
      const crossings = []
      const atlas = new Float32Array(4 * span * (below + span))
      for (const bed of [0, 6]) {
        atlas.fill(bed, 0, 4 * span * below)
        atlas.fill(1 + (top << 10), 4 * span * below)
        texture(3, 'terrain', span, below + span, atlas)
        for (const metres of [2, 20, 80]) {
          const pass = offset => {
            gl.uniform4f(at('shelfBox'), .5 * metres + offset, -20480, 1 / 40960, 64)
            return draw(.6 * metres).luma
          }
          const inside = pass(-.125), outside = pass(.125)
          let change = 0, mean = 0
          for (let y = 0; y < height; y++) {
            const i = y * width + width / 2
            change += Math.abs(inside[i] - outside[i])
            mean += outside[i]
          }
          crossings.push({ metres, bed, change: change / height, mean: mean / height })
        }
      }
      results.push({ wind, crossings })
      continue
    }
    const joins = [.4, .7, .9, 6, 40].map(pixel => {
      const a = draw(pixel, -.001 * pixel, true), b = draw(pixel, .001 * pixel, true)
      let change = 0, direction = 0, count = 0
      for (let y = 0; y < height; y += 2) for (let x = 0; x < width; x += 2) {
        const i = y * width + x
        change += Math.abs(a.luma[i] - b.luma[i])
        const [x0, y0, z0] = unpack(a.normal, 4 * i)
        const [x1, y1, z1] = unpack(b.normal, 4 * i)
        const dot = x0 * x1 + y0 * y1 + z0 * z1
        direction += Math.acos(Math.min(1, Math.max(-1, dot)))
        count++
      }
      return { pixel, change: change / count, degrees: direction * 180 / (Math.PI * count) }
    })
    const zoom = [.1, 1, 4, 12, 35, 50].map(pixel => {
      const { luma: a } = draw(pixel)
      let tone = 0, detail = 0, bright = 0, count = 0
      for (let y = 1; y < height - 1; y++) for (let x = 1; x < width - 1; x++) {
        const i = y * width + x, value = a[i]
        const r = value - (a[i - 1] + a[i + 1] + a[i - width] + a[i + width]) / 4
        tone += value
        detail += Math.abs(r)
        if (r > .075) bright++
        count++
      }
      return { pixel, tone: tone / count, detail: detail / count, bright }
    })
    results.push({ wind, joins, zoom })
  }
  return results
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  console.log(JSON.stringify(await probeOcean(), null, 2))
}
