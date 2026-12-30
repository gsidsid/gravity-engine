// Run from apps/web with node scripts/ocean-lens.mjs. Measure the material
// before lighting and history. The unchanging part of each 2x2 pixel quad
// stays at the same point of the same wave while the footprint grows.
import { pathToFileURL } from 'node:url'
import { withGPU } from '../tests/gpu-fixture.mjs'

export async function probeOcean({ chart = false, kelp = false } = {}) {
  return withGPU(renderSea, { chart, kelp })
}

async function renderSea({ chart, kelp }) {
  const { scene, fragment, RawTexture, Constants } = window.fixture
  // Generate spectral maps in the renderer so no image arrays cross Playwright.
  const { fragmentSource, shaderLanguage } = await import('/src/sandbox/ocean/surface.ts')
  const { packPatches } = await import('/src/sandbox/ocean/cascades.ts')
  const { WaveMaps } = await import('/src/sandbox/ocean/mipmaps.ts')
  const { createPattern, patternSize } = await import('/src/sandbox/ocean/pattern.ts')
  const { seas } = await import('/src/sandbox/ocean/liquids.ts')
  const { below, span } = await import('/src/sandbox/land/footing.ts')
  const { top } = await import('/src/sandbox/land/tile.ts')
  const sea = seas.ocean
  const patchAt = []
  packPatches(patchAt, [0, 0])
  const width = 256, height = 144

  // In an ordinary draw the bed and wave heights change at the same
  // time as the projected size. Use a constant flat shelf here. For
  // boundary probes, anchor even pixels and vary only their neighbours.
  const vertexShader = `
    attribute position: vec2f;
    varying location: vec3f;
    varying worldPoint: vec3f;
    varying blow: vec4f;
    uniform metres: f32;
    @vertex
    fn main(input: VertexInputs) -> FragmentInputs {
      vertexOutputs.position = vec4f(input.position,0.,1.);
      let p = input.position*vec2f(128.,72.)*uniforms.metres;
      vertexOutputs.location = vec3f(p.x,0.,p.y);
      vertexOutputs.worldPoint = vertexOutputs.location;
      vertexOutputs.blow = vec4f(0.);
    }`
  const source = fragmentSource
    .replace('@fragment', 'uniform delta: f32;\n@fragment')
    .replace('let p = location.xz;', 'let p = location.xz+uniforms.delta*(floor(input.position.xy)%vec2f(2.));')
  if (!source.includes('location.xz+uniforms.delta')) throw Error('Water probe could not vary the sample footprint')
  const samplers = ['long_', 'middle_', 'fine_', 'pattern', 'coast', 'washMap', 'terrain', 'shelf', 'shallows']
  const fx = await fragment({
    name: 'Ocean lens', source, vertexShader, width, height, outputs: Array(4).fill('rgba8unorm'),
    shaderLanguage, samplers,
    uniforms: ['shelfBox', 'absorbs', 'scatters', 'bed', 'sun', 'patchAt', 'surf', 'roller',
      'metres', 'delta', 'cameraPosition', 'body', 'seaState', 'airflow', 'seaLevel'],
  })
  const textures = {}
  const waves = new WaveMaps(scene, sea)
  for (const { name, texture } of waves.layers) textures[name] = texture
  function texture(name, w, h, bytes) {
    const raw = bytes instanceof Float32Array
    textures[name]?.dispose()
    const map = textures[name] = RawTexture.CreateRGBATexture(bytes, w, h, scene, !raw, false,
      raw ? Constants.TEXTURE_NEAREST_SAMPLINGMODE : Constants.TEXTURE_TRILINEAR_SAMPLINGMODE,
      raw ? Constants.TEXTURETYPE_FLOAT : Constants.TEXTURETYPE_UNSIGNED_BYTE)
    map.wrapU = map.wrapV = Constants.TEXTURE_WRAP_ADDRESSMODE
    if (!raw) map.anisotropicFilteringLevel = 4
  }
  texture('pattern', patternSize, patternSize, createPattern())
  texture('shelf', 64, 128, new Float32Array(64 * 128 * 4).fill(6))
  texture('coast', 64, 64, new Float32Array(64 * 64 * 4).fill(40000.5))
  texture('terrain', 1, 1, new Float32Array(4))
  texture('washMap', 1, 1, new Uint8Array(4))
  texture('shallows', 1, 1, new Float32Array(4))
  let shelfBox = [-100000, -100000, .000005, 64], wind, variance
  const draw = async (pixel, offset = 0, normals = false) => {
    fx.draw(e => {
      for (const name of samplers) e.setTexture(name, textures[name])
      e.setFloat4('shelfBox', ...shelfBox).setFloat('seaLevel', chart ? 12 : 0)
      e.setFloat3('absorbs', ...sea.absorbs).setFloat3('scatters', ...sea.scatters)
      e.setFloat3('bed', ...sea.bed).setFloat3('sun', .1, .99, .05)
      e.setArray4('patchAt', patchAt).setFloat4('surf', 7.5, .25, sea.gravity, sea.foams).setFloat('roller', 1)
      e.setFloat4('body', ...variance, sea.index).setFloat4('seaState', 0, 17, Math.hypot(...wind), 0)
      e.setFloat2('airflow', ...wind).setFloat('metres', pixel / .6).setFloat('delta', offset / .6)
      e.setFloat3('cameraPosition', 0, 400 * pixel, 0)
    }, { clear: [0, 0, 0, 0] })
    const base = await fx.read(2), kinds = await fx.read(3), normal = normals ? await fx.read(1) : undefined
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
  async function sweep(values, measure) {
    const series = []
    for (const value of values) series.push(await measure(value))
    return series
  }
  const results = []
  for (wind of [[22, 8], [3, 1]]) {
    for (const { cascade } of waves.layers) {
      cascade.reset()
      cascade.step(0, ...wind)
    }
    variance = waves.layers.map(({ cascade }) => cascade.variance)
    waves.upload()
    if (kelp) {
      // On a square field of value noise, edges line up halfway between
      // knots. Measure energy on those rows and columns on an otherwise
      // featureless shelf. Use linear light before temporal reconstruction.
      const beds = await sweep([1, 2, 3, 4, 6, 8.5, 12, 16, 23], async pixel => {
        const { luma } = await draw(pixel)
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
      const crossings = []
      const atlas = new Float32Array(4 * span * (below + span))
      for (const bed of [0, 6]) {
        atlas.fill(bed, 0, 4 * span * below)
        atlas.fill(1 + (top << 10), 4 * span * below)
        texture('terrain', span, below + span, atlas)
        for (const metres of [2, 20, 80]) {
          const pass = async offset => {
            shelfBox = [.5 * metres + offset, -20480, 1 / 40960, 64]
            return (await draw(.6 * metres)).luma
          }
          const inside = await pass(-.125), outside = await pass(.125)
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
    const joins = await sweep([.4, .7, .9, 6, 40], async pixel => {
      const a = await draw(pixel, -.001 * pixel, true), b = await draw(pixel, .001 * pixel, true)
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
    const zoom = await sweep([.1, 1, 4, 12, 35, 50], async pixel => {
      const { luma: a } = await draw(pixel)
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
  fx.dispose()
  for (const { name } of waves.layers) delete textures[name]
  waves.dispose()
  for (const map of Object.values(textures)) map.dispose()
  return results
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  console.log(JSON.stringify(await probeOcean(), null, 2))
}
