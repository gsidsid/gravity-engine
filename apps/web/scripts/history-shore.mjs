// Exercise the flight resolve on signed RGBA16F history without a full flight.
// Run node scripts/history-shore.mjs from apps/web.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { withGPU } from '../tests/gpu-fixture.mjs'

async function probe() {
  const { engine, scene, fragment, read, Matrix, RawTexture, Constants } = window.fixture
  const { resolveShader } = await import('/src/sandbox/light/passes.ts')
  const { Temporal } = await import('/src/sandbox/light/temporal.ts')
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
  const fx = await fragment({
    name: 'Shore resolve', source: resolveShader.replace('in vec2 vUV', 'varying vec2 vUV'),
    width, height, outputs: ['rgba16float'],
    samplers: ['lit', 'past', 'surfaceMeta', 'depthMap', 'cloudLight', 'cloudAway'],
    uniforms: ['observer', 'lens', 'clip', 'siteBefore', 'shipBefore', 'full', 'target', 'jitter',
      'age', 'moving', 'shipDepth', 'gale', 'bodies', 'bodyBefore', 'cloudView', 'cloudy', 'planet'],
  })
  const temporal = new Temporal(engine)
  await temporal.prepared
  const output = engine.createRenderTargetTexture({ width, height }, {
    type: Constants.TEXTURETYPE_HALF_FLOAT, format: Constants.TEXTUREFORMAT_RGBA,
    creationFlags: Constants.TEXTURE_CREATIONFLAG_STORAGE, samplingMode: Constants.TEXTURE_BILINEAR_SAMPLINGMODE,
    generateDepthBuffer: false, generateMipMaps: false,
  })
  function half(pixels) {
    const data = new Uint16Array(pixels.length), view = new DataView(data.buffer)
    for (let i = 0; i < pixels.length; i++) view.setFloat16(i * 2, pixels[i], true)
    return data
  }
  const previous = RawTexture.CreateRGBATexture(half(new Float32Array(width * height * 4)), width, height,
    scene, false, false, Constants.TEXTURE_BILINEAR_SAMPLINGMODE, Constants.TEXTURETYPE_HALF_FLOAT)
  previous.wrapU = previous.wrapV = Constants.TEXTURE_CLAMP_ADDRESSMODE
  let inputs
  function upload(w, h, lit, depth, meta) {
    // Current colour, scene depth and material tags always arrive together.
    if (inputs) for (const resource of Object.values(inputs)) resource.dispose()
    inputs = {
      lit: RawTexture.CreateRGBATexture(half(lit), w, h, scene, false, false,
        Constants.TEXTURE_NEAREST_SAMPLINGMODE, Constants.TEXTURETYPE_HALF_FLOAT),
      depthMap: new RawTexture(depth, w, h, Constants.TEXTUREFORMAT_R, scene, false, false,
        Constants.TEXTURE_NEAREST_SAMPLINGMODE, Constants.TEXTURETYPE_FLOAT),
      surfaceMeta: RawTexture.CreateRGBATexture(meta, w, h, scene, false, false,
        Constants.TEXTURE_NEAREST_SAMPLINGMODE),
    }
    for (const resource of Object.values(inputs)) resource.wrapU = resource.wrapV = Constants.TEXTURE_CLAMP_ADDRESSMODE
  }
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
    upload(w, h, lit, depth, meta)
  }
  async function study(compute) {
    const observer = Matrix.Identity()
    let lens = [1, 1, 0, 0], jitter = [0, 0], age = 0, moving = false, gale = 5
    let siteBefore = observer, shipBefore = observer
    async function resolve(pixels) {
      previous.update(half(pixels ?? new Float32Array(width * height * 4)))
      const size = inputs.lit.getSize()
      engine.beginFrame()
      if (compute) {
        temporal.run({
          lit: { width: size.width, height: size.height, texture: inputs.lit.getInternalTexture() },
          depth: inputs.depthMap.getInternalTexture(), meta: inputs.surfaceMeta.getInternalTexture(),
          previous: { texture: previous.getInternalTexture() }, output, observer, siteBefore, shipBefore,
          lens, near, far, jitter, age, moving, gale, cabin: 0, bodies: 0,
        })
      } else {
        fx.draw(e => {
          e.setMatrix('observer', observer).setMatrix('siteBefore', siteBefore).setMatrix('shipBefore', shipBefore)
          e.setFloat4('lens', ...lens).setFloat2('jitter', ...jitter).setFloat2('clip', near, far)
          e.setFloat2('target', width, height).setFloat2('full', size.width, size.height)
          e.setFloat('age', age).setFloat('moving', Number(moving)).setFloat('gale', gale)
          e.setFloat('shipDepth', 0).setFloat('bodies', 0).setFloat('cloudy', 0)
          for (const [name, input] of Object.entries(inputs)) e.setTexture(name, input)
          e.setTexture('past', previous)
          e._bindTexture('cloudLight', engine.emptyTexture)
          e._bindTexture('cloudAway', engine.emptyTexture)
        })
      }
      engine.endFrame()
      const out = compute ? await read(output.texture) : await fx.read()
      if (!out.every(Number.isFinite)) throw Error('Invalid resolve')
      return out
    }
    const first = []
    for (const glint of [false, true]) {
      current(size, glint)
      first.push(await resolve(null))
    }
    async function draw(mode, bright) {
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
        siteBefore = shipBefore = Matrix.FromArray(before)
        lens = [1, 1, -2 * jx / (n * edges.length), -2 * jy / (n * groups.length)]
        jitter = [jx, jy]
        moving = !!(sx || sy)
        const modes = moving ? ['foreign', 'same layer', 'slope', 'wrong centre', 'reset', 'two frames'] : ['still']
        if (sx === 0 && sy !== 0) modes.push('parallel')
        for (const mode of modes) {
          age = mode === 'reset' ? 0 : mode === 'two frames' ? 1 : 8
          const a = mode === 'parallel' ? await draw('same layer', true) : await draw(mode, false)
          const b = await draw(mode, true)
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
    lens = [1, 1, 0, 0]
    jitter = [0, 0]
    moving = true
    gale = 20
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
      age = name === 'reset' ? 0 : 12
      siteBefore = Matrix.FromArray([1,0,0,0,0,1,0,0,-2*speed/width,0,-1,-1,0,0,0,forward])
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
      upload(width, height, lit, depth, meta)
      const pair = []
      for (const value of [.16, .26]) {
        for (let j = 0; j < history.length; j += 4) history.set([.13, value, .11, prior], j)
        pair.push(await resolve(history))
      }
      const [a, b] = pair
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
    return report
  }
  const results = { fragment: await study(false), compute: await study(true) }
  for (const resource of [...Object.values(inputs), previous, fx, output, temporal]) resource.dispose()
  return results
}

for (const [name, result] of Object.entries(await withGPU(probe))) {
  for (const row of Object.values(result)) {
    row.hash = createHash('sha256').update(new Float32Array(row.rgb)).digest('hex')
    delete row.rgb
  }
  console.log(name, JSON.stringify(result, null, 2))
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
}
