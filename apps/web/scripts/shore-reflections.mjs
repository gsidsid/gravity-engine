// Exercise the production mirror filter. A smooth patch is one of the four
// subpixels, with pale rock in the neighbouring footprints on the same plane.
// Run with node scripts/shore-reflections.mjs from apps/web.
import { withGPU } from '../tests/gpu-fixture.mjs'
import { pathGrid } from '../src/sandbox/light/pathGrid.ts'

const count = await withGPU(async phases => {
  const { scene, engine, fragment, read, Matrix, RawTexture, Constants } = window.fixture
  const { smoothShader } = await import('/tests/lighting-control-browser.mjs')
  const { Wavelet } = await import('/src/sandbox/light/wavelet.ts')
  const wavelet = new Wavelet(engine)
  const maps = ['surfaceBase', 'bounceMap', 'mirrorMap', 'guideMap', 'countMap']
  const textures = []
  const lens = [.4, .4, 0, 0], observer = Matrix.Identity()
  function texture(i, size, samples) {
    const pixels = new Uint8Array(size * size * 4)
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++)
      pixels.set(samples(x, y), 4 * (y * size + x))
    textures[i]?.dispose()
    textures[i] = RawTexture.CreateRGBATexture(pixels, size, size, scene, false, false, Constants.TEXTURE_NEAREST_SAMPLINGMODE)
  }

  let checks = 0
  for (let level = 0; level < 4; level++) {
    const stride = 1 << level, width = stride * 2 + 1
    const centre = (x, y) => x === stride && y === stride
    const pixel = { x: stride, y: stride, width: 1, height: 1 }
    const fx = await fragment({
      name: 'Mirror footprint', source: smoothShader, shaderLanguage: window.fixture.ShaderLanguage.WGSL,
      width, height: width, outputs: ['rgba8unorm', 'rgba8unorm'], samplers: maps,
      uniforms: ['lens', 'observer', 'stride', 'level', 'full', 'pathCorner'],
    })
    const work = [0, 1].map(() => engine.createMultipleRenderTarget({ width, height: width }, {
      textureCount: 2, types: Array(2).fill(Constants.TEXTURETYPE_HALF_FLOAT),
      formats: Array(2).fill(Constants.TEXTUREFORMAT_RGBA),
      samplingModes: Array(2).fill(Constants.TEXTURE_NEAREST_SAMPLINGMODE),
      creationFlags: Array(2).fill(Constants.TEXTURE_CREATIONFLAG_STORAGE),
      generateDepthBuffer: false, generateMipMaps: false,
    }, true))
    texture(1, width, () => [34, 45, 52, 255])
    texture(2, width, (x, y) => centre(x, y) ? [54, 54, 54, 255] : [145, 145, 145, 255])
    texture(3, width, () => [0, 0, 128, 255])
    texture(4, width, () => [0, 0, 0, 255])
    const history = { width, height: width, textures: textures.slice(1, 4).map(t => t.getInternalTexture()) }
    for (const full of [width * 2, width * 2 - 1]) {
      for (const [turn, [dx, dy]] of [[0,0], [1,1], [1,0], [0,1]].entries()) {
        const { x, y } = phases[turn]
        async function draw(roughness) {
          texture(0, full, (u, v) => [0, 0, 0, roughness(u, v)])
          // Isolate each reference stride, then exercise all four stages
          // of the production compute filter on the same shoreline.
          engine.beginFrame()
          fx.draw(e => {
            e.setFloat4('lens', ...lens).setMatrix('observer', observer)
            e.setFloat('stride', stride).setFloat('level', level)
            e.setFloat2('full', full, full).setFloat2('pathCorner', x, y)
            maps.forEach((name, i) => e.setTexture(name, textures[i]))
          })
          const filtered = wavelet.run(history, textures[0].getInternalTexture(), work, observer, lens, x, y)
          engine.endFrame()
          const reference = await fx.read(1, pixel)
          const output = await read(filtered.textures[1], pixel)
          return [reference[0], Math.round(output[0] * 255)]
        }
        // Only the sampled full-resolution pixels describe this path.
        const selected = (x, y) => x === Math.min(full - 1, (x & ~1) + dx)
          && y === Math.min(full - 1, (y & ~1) + dy)
        const water = await draw(() => 45)
        const same = await draw((x, y) => selected(x, y) ? 45 : 216)
        const edge = await draw((x, y) => selected(x, y) === centre(x >> 1, y >> 1) ? 45 : 216)
        for (const i of [0, 1]) {
          if (water[i] <= 54 || same[i] !== water[i] || edge[i] !== 54)
            throw Error(JSON.stringify({ level, full, turn, water, same, edge }))
          checks++
        }
      }
    }
    fx.dispose()
    for (const target of work) target.dispose()
  }
  for (const texture of textures) texture.dispose()
  wavelet.dispose()
  return checks
}, [0, 1, 2, 3].map(pathGrid))
console.log('ok', count, 'shoreline reflection footprints')
