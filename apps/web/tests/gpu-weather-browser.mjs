// Compare the regular weather draw with the same tiled submission used over water.
export async function weather(fixture, receivers = false) {
  const { engine, Matrix, EffectRenderer, EffectWrapper, Constants, read, device } = fixture
  const { Pipeline } = await import('/src/sandbox/light/pipeline.ts')
  const { rainPoints, soakShader, weatherSurfaces } = await import('/src/sandbox/light/rain.ts')
  const quad = new EffectRenderer(engine)
  const w = receivers ? 21 : 79, h = receivers ? 19 : 53, n = w * h
  const byte = Constants.TEXTURETYPE_UNSIGNED_BYTE, rgba = Constants.TEXTUREFORMAT_RGBA
  const mrt = types => engine.createMultipleRenderTarget({ width: w, height: h }, {
    textureCount: types.length, types, formats: types.map(() => rgba), samplingModes: types.map(() => 1),
    generateDepthBuffer: false, generateMipMaps: false,
  }, true)
  const main = mrt([Constants.TEXTURETYPE_HALF_FLOAT, byte, byte, byte]), soak = mrt([byte, byte, byte])
  const names = ['depthMap', 'surfaceNormal', 'surfaceBase', 'surfaceMeta', 'roof', 'nearHeights', 'nearBed',
    'wideHeights', 'wideBed', 'shipHeights', 'shipBed', 'coatHeights', 'coatBed', 'snowGrain', 'frostFern']
  function dense() {
    return new EffectWrapper({
      engine, shaderLanguage: fixture.ShaderLanguage.WGSL, fragmentShader: soakShader,
      uniformNames: ['weatherTiles', 'full', 'fall', 'yard', 'observer', 'toSite', 'toShip', 'toCoat',
        'clip', 'lens', 'plan', 'liquid', 'chill', 'pile', 'detailGrain', 'tide', 'portShare'], samplerNames: names.slice(),
    })
  }
  const before = dense(), after = weatherSurfaces(engine)
  await Promise.all([before, after].map(m => m.effect.whenCompiledAsync()))
  const stage = Object.assign(Object.create(Pipeline.prototype), {
    engine, quad, images: { current: { main, weather: () => soak, w, h } },
    extra: { stage: '', times: 0 }, drawn_: { name: 'soak', target: soak },
  })
  const normal = new Uint8Array(n * 4), base = new Uint8Array(n * 4), meta = new Uint8Array(n * 4)
  for (let i = 0; i < n; i++) {
    normal.set([128, 255, 0, 255], i * 4)
    base.set([i & 255, 176, 120, 175], i * 4)
    meta.set([0, 255, i & 255, [5, 6, 0, 4][i % 4]], i * 4)
  }
  // All four corners, both sides of a boundary, a heated strip and a moving vehicle.
  const active = [0, w - 1, n - w, n - 1, w * 8 + 7, w * 8 + 8, w * 29 + 35, w * 29 + 36]
  active.forEach((p, i) => { meta[p * 4 + 3] = [1, 2, 3, 7, 9, 10, 17, 249][i] })
  if (receivers) {
    active.length = 0
    for (let i = 0; i < n; i++) {
      normal.set([127, 255, 255, 0], 4*i)
      base.set([200, 190, 175, 165], 4*i)
      meta.set([5, 203, 173, 5], 4*i)
    }
    for (const [i, metal, code] of [[0,191,3], [w-1,127,3], [n-w,254,3], [n-1,224,11],
      [8*w+7,162,3], [8*w+8,191,1]]) {
      active.push(i)
      meta.set([metal, 203, 173, code], 4*i)
    }
  }
  const raw = [normal, base, meta]
  raw.forEach((v, i) => engine.updateTextureData(main.textures[i + 1], v, 0, 0, w, h))
  const spare = engine.createRawTexture(new Uint8Array([128, 50, 101, 255]), 1, 1, rgba, false, false, 1, null, byte)
  // Depth is addressed by pixel. Shelter rejects a roof with no valid
  // 3x3 neighborhood, so give it the full survey extent as well.
  const roof = engine.createRawTexture(new Uint8Array(n*4).fill(255), w, h, rgba, false, false, 1, null, byte)
  const depth = engine.createMultipleRenderTarget({ width: w, height: h }, {
    textureCount: 1, generateMipMaps: false, generateDepthBuffer: true, generateDepthTexture: true,
    depthTextureFormat: Constants.TEXTUREFORMAT_DEPTH32_FLOAT,
  }, true)
  const image = depth.depthStencilTexture._hardwareTexture.underlyingResource
  if (image.format !== 'depth32float') throw Error('Expected a production depth texture')
  const commands = device.createCommandEncoder()
  commands.beginRenderPass({
    colorAttachments: [], depthStencilAttachment: {
      view: image.createView(), depthLoadOp: 'clear', depthClearValue: 128 / 255, depthStoreOp: 'store',
    },
  }).end()
  device.queue.submit([commands.finish()])
  const bind = (wrapper, clipped, sheltered) => {
    engine.bindFramebuffer(soak)
    // Poison all channels to expose holes in the copy or the edge quads.
    engine.clear({ r: .23, g: .76, b: .61, a: .43 }, true, false, false)
    quad.setViewport()
    quad.applyEffectWrapper(wrapper)
    engine.setDepthWrite(false)
    if (clipped) engine.enableScissor(3, 2, w - 5, h - 8)
    const e = wrapper.effect
    names.forEach((s, i) => e._bindTexture(s, i === 0 ? depth.depthStencilTexture : i < 4 ? main.textures[i] : spare))
    e.setFloat2('full', w, h)
    if (receivers) {
      e._bindTexture('roof', roof)
      e.setFloat3('tide', -10, 1, 5e-7)
      e.setFloat('portShare', sheltered ? 1 : 0)
    }
    e.setFloat('yard', sheltered ? 0 : -1)
    e.setFloat4('fall', 1, 19, 0, .4)
    for (const key of ['observer', 'toSite', 'toShip', 'toCoat']) e.setMatrix(key, Matrix.IdentityReadOnly)
    e.setFloat2('clip', .12, 52000)
    e.setFloat4('lens', .68, .4, 0, 0)
    e.setFloat4('plan', -10, -10, 20, 20)
    e.setFloat4('liquid', .4, .42, .44, .13)
    e.setFloat4('chill', 0, 0, receivers ? 0 : 1, 0)
    e.setFloat4('pile', 0, 0, 0, 1)
    e.setFloat('detailGrain', .001)
    return e
  }
  const count = rainPoints({ yard: -1, tide: [0, 1] }, true, w, h)
  async function run(mode, clip, sheltered = false) {
    const e = bind(mode === 'old' ? before : after, clip, sheltered)
    const tiled = mode === 'tiles' && stage.wetSquares(e, count)
    if (!tiled) {
      if (mode !== 'old') e.setFloat('weatherTiles', 0)
      stage.draw()
    }
    if (clip) engine.disableScissor()
    engine.unBindFramebuffer(soak)
    const data = new Uint8Array(n * 12)
    for (let i = 0; i < 3; i++) data.set(await read(soak.textures[i]), i * 4 * n)
    return { tiled, data }
  }
  const ref = (await run('old', false)).data
  const results = []
  for (const clip of [false, true, false]) for (const mode of ['direct', 'tiles']) {
    const reference = (await run('old', clip)).data
    const { tiled, data } = await run(mode, clip)
    results.push([tiled, data.filter((v, i) => v !== reference[i]).length])
  }
  const changed = active.filter(p => ref[4 * n + p * 4 + 1] !== base[p * 4 + 1]).length
  const leaked = raw.some((input, k) => input.some((v, i) => !active.includes(i >> 2) && ref[k * n * 4 + i] !== v))
  const responses = {}
  if (receivers) {
    const pixel = (p, data = ref) => [8*n,8*n+3,4*n,4*n+3].map(i => data[i + p*4])
    if (normal.slice(0,4).some((v, i) => v !== ref[i])) throw Error('Soil normal changed')
    Object.assign(responses, { soil: pixel(0), leaf: pixel(w-1), film: pixel(n-w), body: pixel(n-1),
      metal: pixel(w*8+8), sheltered: pixel(w-1, (await run('direct', false, true)).data) })
  }
  for (const resource of [before, after, quad, main, soak, spare, roof, depth]) resource.dispose()
  return { results, changed, leaked, ...responses }
}

export async function checkReceivers({ scene, RawTexture, fragment, EffectWrapper, engine, ShaderLanguage }) {
  const { rainReceiver, rainReceiverWGSL } = await import('../src/sandbox/renderer/rainGround.ts')
  const { bend } = await import('../src/sandbox/land/curve.ts')
  const { blades: near, tufts, debris } = await import('../src/sandbox/genesis/lawn.wgsl.ts')
  const { blades, undergrowth, snowy } = await import('../src/sandbox/light/growth.ts')
  const { plantVertex, plantFragment } = await import('../src/sandbox/land/botany.ts')
  const { floorVertex, floorFragment } = await import('../src/sandbox/land/bracken.ts')
  const materials = [
    ...[near, tufts, debris].map(source => ({ ...source, shaderLanguage: ShaderLanguage.WGSL })),
    snowy(blades({ vertexSource: plantVertex, fragmentSource: plantFragment })),
    snowy(undergrowth({ vertexSource: floorVertex, fragmentSource: floorFragment })),
  ]
  for (const { vertexSource, fragmentSource, shaderLanguage } of materials) {
    const wrapper = new EffectWrapper({ engine, shaderLanguage, vertexShader: vertexSource, fragmentShader: fragmentSource,
      defines: shaderLanguage ? [] : [bend(), '#define GLOBE'] })
    await wrapper.effect.whenCompiledAsync()
    wrapper.dispose()
  }
  const grid = new Uint8Array(256*256*4)
  for (let i=0; i<grid.length/4; i++) grid.set([i & 255, 33, 196, i >> 8], 4*i)
  const raw = RawTexture.CreateRGBATexture(grid, 256, 256, scene, false, false, 1)
  const glsl = {
    width: 256, height: 256, samplers:['raw'],
    source: `precision highp float;
      precision highp int;
      uniform sampler2D raw;
      ${rainReceiver}
      void main() {
        vec4 decoded = texelFetch(raw, ivec2(gl_FragCoord.xy), 0);
        int tag = rainReceiver(decoded);
        decoded.g = float(tag + 127) / 255.;
        gl_FragColor = decoded;
      }`,
  }
  const wgsl = {
    ...glsl, shaderLanguage: ShaderLanguage.WGSL,
    source: `var raw: texture_2d<f32>;
      ${rainReceiverWGSL}
      @fragment
      fn main(input: FragmentInputs) -> FragmentOutputs {
        var decoded = textureLoad(raw, vec2i(fragmentInputs.position.xy), 0);
        let tag = rainReceiver(&decoded);
        decoded.g = f32(tag + 127) / 255.;
        fragmentOutputs.color = decoded;
      }`,
  }
  for (const options of [glsl,wgsl]) {
    const decoder = await fragment(options)
    decoder.draw(effect => effect.setTexture('raw',raw))
    const decoded = await decoder.read()
    decoder.dispose()
    verify(decoded)
  }
  raw.dispose()
}

function verify(decoded) {
  for (let code=0; code<256; code++) for (let r=0; r<256; r++) {
    const i = 4 * (code * 256 + r)
    const tag = code !== 3 || !r || r === 255 ? 0 : r < 128 ? -r : r - 128
    if (decoded[i] !== (tag ? 0 : r) || decoded[i+1] !== 127+tag ||
        decoded[i+2] !== 196 || decoded[i+3] !== (tag > 0 ? 1 : code))
      throw Error('Lost byte ' + [code, r] + ' received ' + decoded.slice(i, i+4))
  }
}
