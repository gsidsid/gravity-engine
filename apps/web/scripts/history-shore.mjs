// Exercise the actual final resolve on signed RGBA16F history, without a game,
// server or art pack. Run node scripts/history-shore.mjs from apps/web.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { chromium } from 'playwright'

const hooks = registerHooks({
  resolve(name, context, next) {
    const parent = context.parentURL
    if (parent?.includes('/src/sandbox/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (name.endsWith('.json')) return { ...next(name, context), importAttributes: { type: 'json' } }
      if (/^\.\.?\//.test(name) && !/\.(ts|js)$/.test(name))
        name += existsSync(new URL(name + '.ts', parent)) ? '.ts' : '/index.ts'
    }
    return next(name, context)
  },
})
const { resolveShader } = await import('../src/sandbox/light/passes.ts').finally(() => hooks.deregister())

function probe(source) {
  const gl = document.createElement('canvas').getContext('webgl2', { antialias: false })
  if (!gl?.getExtension('EXT_color_buffer_float')) throw Error('Requires float render targets')
  const program = gl.createProgram()
  function attach(type, code) {
    const shader = gl.createShader(type)
    gl.shaderSource(shader, '#version 300 es\n' + code)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader))
    gl.attachShader(program, shader)
  }
  attach(gl.VERTEX_SHADER, `out vec2 vUV;
    void main() {
      vUV = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
      gl_Position = vec4(vUV * 2. - 1., 0., 1.);
    }`)
  attach(gl.FRAGMENT_SHADER, source)
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program))
  gl.useProgram(program)
  const u = name => gl.getUniformLocation(program, name)
  const groups = [
    // The sign distinguishes a moving hull from the ground. Sky has no depth.
    ['shore', 5, 16, 95], ['wet snow', 4, 64, 0], ['leaves', 3, 24, 96],
    ['hull', 8, -16, 16], ['sky', 0, 0, 35],
  ]
  const edges = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]
  const size = 8, width = size * edges.length, height = size * groups.length
  const near = .125, far = 8192
  // Projection to R32F and back puts 24 m just below 24 (23.999907).
  // Storing that result in RGBA16F can give the lower neighbour on
  // Metal or exactly 24 on a round-to-nearest path. Other test depths
  // are exact on both. Changing colour must never change either result.
  const tagged = (value, z) => value === z || (z === 24 && value === 24 - 2 ** -6)
  const one = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]
  gl.uniformMatrix4fv(u('observer'), false, one)
  gl.uniform2f(u('clip'), near, far)
  gl.uniform2f(u('target'), width, height)
  gl.uniform1f(u('gale'), 5)
  const target = gl.TEXTURE_2D
  const textures = Array.from({ length: 6 }, () => gl.createTexture())
  function texture(index, name, w, h, format, pixels) {
    gl.activeTexture(gl.TEXTURE0 + index)
    gl.bindTexture(target, textures[index])
    const filter = name === 'past' ? gl.LINEAR : gl.NEAREST
    gl.texParameteri(target, gl.TEXTURE_MAG_FILTER, filter)
    gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, filter)
    gl.texParameteri(target, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(target, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.texImage2D(target, 0, format, w, h, 0, format === gl.R32F ? gl.RED : gl.RGBA,
      format === gl.RGBA8 ? gl.UNSIGNED_BYTE : gl.FLOAT, pixels)
    if (name) gl.uniform1i(u(name), index)
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER, gl.createFramebuffer())
  texture(4, '', width, height, gl.RGBA16F, null)
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, target, textures[4], 0)
  texture(5, 'emission', width, height, gl.RGBA16F, null)
  if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw Error('Incomplete image')
  gl.viewport(0, 0, width, height)

  // Each 8x8 patch has a distinct edge orientation and material. Both
  // histories have the same depth and centre colour. Change ONLY the
  // old light beyond the edge. The current view is identical in every pair.
  function grid(n, set) {
    for (let y = 0; y < groups.length * n; y++) for (let x = 0; x < edges.length * n; x++) {
      const [dx, dy] = edges[Math.floor(x / n)]
      set(y * edges.length * n + x, groups[Math.floor(y / n)],
        dx * (x % n - n / 2) + dy * (y % n - n / 2), Math.abs(dx) + Math.abs(dy))
    }
  }
  function current(n, oldGlint) {
    const w = edges.length * n, h = groups.length * n
    const lit = new Float32Array(w * h * 4), depth = new Float32Array(w * h), meta = new Uint8Array(lit.length)
    grid(n, (p, [, code, z, other], side, reach) => {
      // One prior frame actually drawn by the resolve. Account for its
      // 3x3 nearest-depth dilation, so the centre keeps its own tag and
      // light. The moving glint can affect only the other surface.
      const past = oldGlint !== undefined
      const across = past && side > (z ? -reach : reach)
      const metres = across ? (z < 0 ? 48 : other) : Math.abs(z)
      const bright = past ? oldGlint && side > reach : side > 0
      lit.set(bright ? (past ? [12, 10, 8, 1] : [.88, .67, .6, 1]) : [.16, .19, .23, 1], 4 * p)
      meta[4 * p + 3] = across ? 5 : code
      depth[p] = metres ? (1 - near / metres) / (1 - near / far) : 1
    })
    gl.uniform2f(u('full'), w, h)
    texture(0, 'lit', w, h, gl.RGBA16F, lit)
    texture(1, 'depthMap', w, h, gl.R32F, depth)
    texture(2, 'surfaceMeta', w, h, gl.RGBA8, meta)
  }
  function resolve(pixels) {
    texture(3, 'past', width, height, gl.RGBA16F, pixels)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    const out = new Float32Array(width * height * 4)
    gl.readPixels(0, 0, width, height, gl.RGBA, gl.FLOAT, out)
    if (gl.getError() || !out.every(Number.isFinite)) throw Error('Invalid resolve')
    return out
  }
  gl.uniform1f(u('age'), 0)
  gl.uniform4f(u('lens'), 1, 1, 0, 0)
  const first = [false, true].map(glint => {
    current(size, glint)
    return resolve(null)
  })
  function draw(mode, bright) {
    if (mode === 'two frames') return resolve(first[Number(bright)])
    const pixels = new Float32Array(width * height * 4)
    grid(size, (p, [, , here, other], side) => {
      const across = side > 0
      let z = here
      if (mode === 'wrong centre' || (mode === 'foreign' && across)) z = other
      // A continuous plane at a grazing angle, 25 pixels from its horizon.
      if (mode === 'slope') z *= 25 / (25 + side)
      if (mode === 'parallel' && p % size > size / 2) z = other
      pixels.set(across && bright ? [2.2, 1.9, 1.4, z] : [.16, .19, .23, z], 4 * p)
    })
    return resolve(pixels)
  }
  const report = {}
  for (const n of [size, 6]) {
    current(n)
    for (const [sx, sy, jx, jy, zoom = 1] of [
      [.42, 0, 0, 0], [0, -.35, -.25, .17], [-.2, .39, .31, -.42], [.37, .48, -.18, -.31],
      [.03, .29, .17, -.05], [.07, -.15, -.1, .08, 1.01], [0, 0, .125, -.25],
    ]) {
      const before = [zoom, 0, 0, 0, 0, zoom, 0, 0, -2 * sx / width, -2 * sy / height, -1, -1, 0, 0, 0, 0]
      gl.uniformMatrix4fv(u('siteBefore'), false, before)
      gl.uniformMatrix4fv(u('shipBefore'), false, before)
      gl.uniform4f(u('lens'), 1, 1, -2 * jx / (n * edges.length), -2 * jy / (n * groups.length))
      gl.uniform2f(u('jitter'), jx, jy)
      const moving = !!(sx || sy)
      gl.uniform1f(u('moving'), Number(moving))
      const modes = moving ? ['foreign', 'same layer', 'slope', 'wrong centre', 'reset', 'two frames'] : ['still']
      if (sx === 0 && sy !== 0) modes.push('parallel')
      for (const mode of modes) {
        gl.uniform1f(u('age'), mode === 'reset' ? 0 : mode === 'two frames' ? 1 : 8)
        const a = mode === 'parallel' ? draw('same layer', true) : draw(mode, false)
        const b = draw(mode, true)
        const out = report[mode] ??= { count: 0, changed: 0, peak: 0, bySurface: {}, rgb: [] }
        for (const [i, [name, , z]] of groups.entries()) for (let j = 0; j < edges.length; j++) {
          const p = 4 * ((i * size + size / 2) * width + j * size + size / 2)
          if (a[p + 3] !== b[p + 3] || !tagged(a[p + 3], z)) throw Error('Incorrect signed depth for ' + name)
          if (mode === 'two frames' && (!tagged(first[0][p + 3], z) ||
            [0, 1, 2, 3].some(c => first[0][p + c] !== first[1][p + c])))
            throw Error('The first frame did not isolate ' + name)
          const delta = Math.max(...[0, 1, 2].map(c => Math.abs(a[p + c] - b[p + c])))
          out.rgb.push(...a.subarray(p, p + 3), ...b.subarray(p, p + 3))
          out.count++
          out.changed += Number(delta > .001)
          out.peak = Math.max(out.peak, delta)
          out.bySurface[name] = Math.max(out.bySurface[name] ?? 0, delta)
        }
      }
    }
  }
  // In the same output footprint, the jitter phase can trade a near
  // blade for another one behind it. Vary just the colour of the prior
  // surface. Only the foliage cases with subpixel motion may respond.
  const foliage = { count: 0, accepted: 0, leaked: 0, rgb: [] }
  gl.uniform2f(u('full'), width, height)
  gl.uniform4f(u('lens'), 1, 1, 0, 0)
  gl.uniform2f(u('jitter'), 0, 0)
  gl.uniform1f(u('moving'), 1)
  gl.uniform1f(u('gale'), 20)
  for (const [name, accept, code, prior, speed, forward, rear = 27] of [
    ['still', true, 3, 26.5, 0, 0], ['slow', true, 3, 26.5, .15, 0],
    ['flat', false, 3, 26.5, 0, 0], ['revealed', false, 3, 80, 0, 0],
    // A near blade covers the distant one at this sampling phase.
    // A pan or a dolly through the same footprint is a real reveal.
    ['overlap', true, 3, 34, 0, 0, 35], ['separated', false, 3, 35, 0, 0, 27],
    ['behind', false, 3, 16, 0, 0, 35], ['far', false, 3, 70, 0, 0, 90],
    ['zoom', false, 3, 34, 0, .018, 35], ['drift', false, 3, 34, .06, 0, 35],
    ['stone', false, 1, 34, 0, 0, 35], ['lake', false, 5, 34, 0, 0, 35],
    ['water', false, 5, 26.5, 0, 0], ['rock', false, 1, 26.5, 0, 0],
    ['vehicle', false, 19, 26.5, 0, 0], ['moving', false, 251, 26.5, 0, 0],
    ['approach', false, 3, 26.5, 0, .15], ['pan', false, 3, 26.5, .8, 0],
    ['reset', false, 3, 26.5, 0, 0], ['hull', false, 3, -26.5, 0, 0],
  ]) {
    gl.uniform1f(u('age'), name === 'reset' ? 0 : 12)
    gl.uniformMatrix4fv(u('siteBefore'), false, [1,0,0,0,0,1,0,0,-2*speed/width,0,-1,-1,0,0,0,forward])
    const lit = new Float32Array(width*height*4)
    const depth = new Float32Array(width*height)
    const meta = new Uint8Array(lit.length)
    const history = new Float32Array(lit.length)
    grid(size, (p, _, side) => {
      const z = name !== 'flat' && side > 0 ? rear : 24
      lit.set(side > 0 ? [.32,.5,.22,1] : [.1,.18,.09,1], 4*p)
      depth[p] = (1 - near/z) / (1 - near/far)
      meta[4*p+3] = code
    })
    texture(0, 'lit', width, height, gl.RGBA16F, lit)
    texture(1, 'depthMap', width, height, gl.R32F, depth)
    texture(2, 'surfaceMeta', width, height, gl.RGBA8, meta)
    const [a,b] = [.16,.26].map(value => {
      for (let j = 0; j < history.length; j += 4) history.set([.13,value,.11,prior], j)
      return resolve(history)
    })
    for (let j = 0; j < edges.length; j++) {
      // Centre of each patch on the middle row keeps the forward
      // translation inside one pixel even at the sides of this grid.
      const p = 4 * ((2*size + size/2)*width + j*size + size/2)
      if (a[p+3] !== b[p+3] || !tagged(a[p+3], 24)) throw Error('Bad test depth in ' + name)
      const response = Math.abs(a[p+1]-b[p+1])
      foliage.rgb.push(a[p+1], b[p+1])
      foliage.count++
      if (accept && response > .01) foliage.accepted++
      if (!accept && response > 0) foliage.leaked++
      if (accept ? response <= .01 : response > 0) throw Error('Unexpected leaf response in ' + name + ' at ' + j + ' of ' + response)
    }
  }
  report.foliage = foliage
  // Move a bright sky past a dark ridge and back during the cabin zoom.
  // Start each pair with a real, flat history. Change only its brightness.
  // The first eight FP32 values below clear used to share the sky's tag.
  const ridge = { count: 0, mistagged: 0, leaked: 0, retained: 0, rgb: [] }
  gl.uniform2f(u('clip'), .035, 52000)
  gl.uniform1f(u('moving'), 1)
  for (const start of [1, 6]) {
    function horizon(n, sky, bright) {
      const w = edges.length * n, h = groups.length * n
      const lit = new Float32Array(w*h*4), depth = new Float32Array(w*h), meta = new Uint8Array(w*h*4)
      grid(n, (p, group, side, reach) => {
        const previous = bright !== undefined
        // Leave a full 3x3 opening for the newly visible sky. A stale
        // surface tag at clear depth can remain behind a legacy backdrop.
        const open = previous ? sky : side > (sky ? -reach - 1 : 0)
        if (previous ? bright : side > 0) lit.set([2.2, 1.9, 1.5, 1], 4*p)
        else lit.set([.09, .11, .12, 1], 4*p)
        const row = groups.indexOf(group)
        depth[p] = open ? 1 : 1 - (start + row) * 2 ** -24
        meta[4*p+3] = open && row % 2 ? 0 : 1
      })
      gl.uniform2f(u('full'), w, h)
      texture(0, 'lit', w, h, gl.RGBA16F, lit)
      texture(1, 'depthMap', w, h, gl.R32F, depth)
      texture(2, 'surfaceMeta', w, h, gl.RGBA8, meta)
    }
    gl.uniform1f(u('age'), 0)
    const layers = [false, true].map(sky => [false, true].map(bright => {
      horizon(size, sky, bright)
      return resolve(null)
    }))
    gl.uniform1f(u('age'), 6)
    for (const n of [size, 6]) for (const zoom of [.99, 1.01]) for (const sky of [false, true]) {
      horizon(n, sky)
      gl.uniform2f(u('jitter'), .19, -.31)
      gl.uniform4f(u('lens'), 1, 1, -.38/(n*edges.length), .62/(n*groups.length))
      gl.uniformMatrix4fv(u('siteBefore'), false, [zoom,0,0,0,0,zoom,0,0,-.42/width,.18/height,-1,-1,0,0,0,0])
      for (const [layer, history] of layers.entries()) {
        const [a,b] = history.map(resolve)
        for (let y = size/2; y < height; y += size) for (let x = size/2; x < width; x += size) {
          const p = 4 * (y*width+x)
          const delta = Math.max(...[0,1,2].map(c => Math.abs(a[p+c]-b[p+c])))
          ridge.count++
          ridge.rgb.push(...a.subarray(p,p+4), ...b.subarray(p,p+4))
          if (a[p+3] !== b[p+3] || (sky ? a[p+3] !== 0 : a[p+3] <= 0)) ridge.mistagged++
          if (!!layer !== sky) ridge.leaked += Number(delta > 0)
          else ridge.retained += Number(delta > .01)
        }
      }
    }
  }
  report.ridge = ridge
  // Two slopes at the same quantised Z still have distinct clip W. Vary
  // only the emission mark, including ordinary and pre-lit surfaces.
  const range = { rgb: [], tags: [] }
  gl.uniform1f(u('age'), 0)
  gl.uniform2f(u('full'), width, height)
  const depth = new Float32Array(width * height).fill(1 - 8 * 2 ** -24)
  const marks = new Float32Array(width * height * 4)
  const meta = new Uint8Array(marks.length).fill(1)
  texture(0, 'lit', width, height, gl.RGBA16F, new Float32Array(marks.length).fill(.5))
  texture(1, 'depthMap', width, height, gl.R32F, depth)
  texture(2, 'surfaceMeta', width, height, gl.RGBA8, meta)
  for (const mark of [0, 1, -30000 / 16, -31008 / 16, -98304 / 16]) {
    for (let i = 3; i < marks.length; i += 4) marks[i] = mark
    texture(5, 'emission', width, height, gl.RGBA16F, marks)
    const pixels = resolve(null)
    range.tags.push(pixels[3])
    range.rgb.push(...pixels.subarray(0, 4))
    for (let i = 3; i < pixels.length; i += 4)
      if (pixels[i] !== pixels[3]) throw Error('Nonuniform range on a uniform slope')
  }
  report.range = range
  return report
}

const browser = await chromium.launch({
  channel: process.env.GRAVITY_BROWSER,
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage({ viewport: { width: 96, height: 64 } })
  const result = await page.evaluate(probe, resolveShader)
  for (const row of Object.values(result)) {
    row.hash = createHash('sha256').update(new Float32Array(row.rgb)).digest('hex')
    delete row.rgb
  }
  console.log(JSON.stringify(result, null, 2))
  assert.equal(result.foliage.count, 160)
  assert.equal(result.foliage.accepted, 24)
  assert.equal(result.foliage.leaked, 0)
  assert.equal(result.reset.changed, 0)
  assert.equal(result.still.changed, 0)
  assert.equal(result['wrong centre'].changed, 0)
  assert(result['same layer'].peak > .05, 'A valid moving glint lost its history')
  assert.equal(result.slope.hash, result['same layer'].hash, 'A grazing surface lost useful history')
  assert.equal(result.parallel.changed, 0, 'Motion along an edge lost valid interpolation')
  assert.equal(result.foreign.changed, 0, 'A reflection from a different depth leaked into the next frame')
  assert.equal(result['two frames'].changed, 0, 'Previous-frame glint contaminated a moving silhouette')
  assert.equal(result.ridge.mistagged, 0, 'A ridge and open sky must retain distinct depth tags')
  assert.equal(result.ridge.leaked, 0, 'Light crossed a revealed horizon during zoom')
  assert(result.ridge.retained > 0, 'A moving horizon rejected all same-layer history')
  const [normal, legacy, first, second, veryFar] = result.range.tags
  assert.equal(legacy, normal)
  assert.deepEqual([first, second], [30000, 31008])
  assert(Math.abs(veryFar - 65000) < 32, 'The history tag must stay within finite half-float range')
} finally {
  await browser.close()
}
