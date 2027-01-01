import { fragmentSource, shaderLanguage } from '../src/sandbox/ocean/surface.ts'
import { WaveMaps } from '../src/sandbox/ocean/mipmaps.ts'
import { packPatches } from '../src/sandbox/ocean/cascades.ts'
import { createPattern, patternSize } from '../src/sandbox/ocean/pattern.ts'
import { seas } from '../src/sandbox/ocean/liquids.ts'
import { iceControl } from '../scripts/ice-control.mjs'

// Reconstruct the previous work order with the same production shader.
// The early material exit must preserve every channel, including open leads.
function lateIce(source) {
  const start = source.indexOf('  var packRim = 0.;')
  const read = source.indexOf('    if (pack.on)')
  const end = source.indexOf('    packRim = pack.under;')
  const lean = source.indexOf('  // Lean a face')
  const rim = source.indexOf('    // Under the rim')
  if (!(start > 0 && read > start && end > read && lean > end && rim > lean)) throw Error('Missing ice work boundary')
  return source.slice(0, start) + source.slice(lean, rim) +
    source.slice(read, end) + source.slice(rim).replaceAll('packRim', 'pack.under')
}

// True material attachments, fixed plane. Vary metres per output pixel,
// camera grazing angle, sunlight, thickness, latitude and the ice boundary.
export async function compare({ scene, fragment, RawTexture, Constants }, capture = false) {
  const width = 128, height = 80
  const sea = seas.ocean, patchAt = [], textures = {}
  const waves = new WaveMaps(scene, sea)
  for (const { name, texture, cascade } of waves.layers) {
    textures[name] = texture
    cascade.step(0, 11, 6)
  }
  waves.upload()
  packPatches(patchAt, [0, 0])
  function chart(name, n, h, fill) {
    const t = RawTexture.CreateRGBATexture(new Float32Array(4 * n * h).fill(fill), n, h,
      scene, false, false, Constants.TEXTURE_NEAREST_SAMPLINGMODE, Constants.TEXTURETYPE_FLOAT)
    textures[name] = t
  }
  textures.pattern = RawTexture.CreateRGBATexture(createPattern(), patternSize, patternSize, scene,
    true, false, Constants.TEXTURE_TRILINEAR_SAMPLINGMODE)
  textures.pattern.wrapU = textures.pattern.wrapV = Constants.TEXTURE_WRAP_ADDRESSMODE
  textures.pattern.anisotropicFilteringLevel = 4
  chart('coast', 64, 64, 40000.5)
  chart('shelf', 64, 128, 6)
  for (const name of ['terrain', 'shallows']) chart(name, 1, 1, 0)
  textures.washMap = RawTexture.CreateRGBATexture(new Uint8Array([63, 107, 0, 0]), 1, 1, scene)
  const render = (source, defines) => fragment({
    name: 'Ice study', source, width, height, shaderLanguage, defines,
    outputs: ['rgba16float', 'rgba8unorm', 'rgba8unorm', 'rgba8unorm'],
    samplers: Object.keys(textures),
    uniforms: ['shelfBox','absorbs','scatters','bed','sun','patchAt','surf','roller','metres',
      'cameraPosition','body','seaState','airflow','seaLevel','ice','shoreOrigin','rain','detailGrain',
      'impact','contactPoint','stir','washOrigin'],
    vertexShader: `
      attribute position: vec2f;
      varying location: vec3f;
      varying worldPoint: vec3f;
      varying blow: vec4f;
      uniform metres: f32;
      @vertex
      fn main(input: VertexInputs) -> FragmentInputs {
        vertexOutputs.position = vec4f(input.position,0.,1.);
        let p = input.position*vec2f(64.,40.)*uniforms.metres;
        vertexOutputs.location = vec3f(p.x,0.,p.y);
        vertexOutputs.worldPoint = vertexOutputs.location;
        vertexOutputs.blow = vec4f(0.);
      }`,
  })
  const original = await render(lateIce(fragmentSource))
  const ordered = await render(fragmentSource)
  const control = await render(iceControl(fragmentSource))
  const reports = []
  let checkedPack = false
  const frost = [1, 5.603309108069891e-6, -1.837616353722778e-7, 4.1125660033494755]
  for (const [metres, x, z, ice, low] of [
    [.04, 0, 0, frost, true], [.10, 233, 155, frost, false], [.2, 87, -50, frost, true],
    [.35, -150, 430, frost, true], [.65, 150, 267, frost, false], [1, 0, 0, frost, true],
    [2, 50, -150, frost, false], [4, -500, 800, frost, true], [14, 0, 0, frost, false],
    [.2, 37, -200, [.5, 0, 0, .29], false], [.5, 0, 0, [.25, .01, 0, .4], true],
    // Pressure ridges and broken plates near the narrowest branches of the leads.
    ...[-200, -100].flatMap(z => [.04,.1,.2,.35,.5,1].map(m => [m,-30,z,frost,true])),
    [1, 0, 0, [0, 0, 0, 0], false],
  ]) {
    const sun = low ? [.96,.15,.236] : [.3,.94,.16]
    async function sample(fx, pitch = metres, rain = 0, grazing = low, disturbed = false) {
      fx.draw(e => {
        for (const name in textures) e.setTexture(name, textures[name])
        e.setFloat4('shelfBox', -100000, -100000, .000005, 64).setFloat('seaLevel', 0)
        e.setFloat3('absorbs', ...sea.absorbs).setFloat3('scatters', ...sea.scatters)
        e.setFloat3('bed', ...sea.bed).setFloat3('sun', ...sun)
        e.setArray4('patchAt', patchAt).setFloat4('surf', 7.5, .25, sea.gravity, sea.foams).setFloat('roller', 1)
        e.setFloat4('body', ...waves.layers.map(l => l.cascade.variance), sea.index)
        e.setFloat4('seaState', 0, 17, 12.53, +disturbed).setFloat2('airflow', 11, 6)
        e.setFloat4('impact', .37, +disturbed, 0, 0).setFloat2('contactPoint', .1, -.9)
        e.setFloat4('stir', -.8, .8, 2, .45 * disturbed).setFloat3('washOrigin', 0, 0, 1/256)
        e.setFloat('metres', pitch).setFloat4('ice', ...ice).setFloat2('shoreOrigin', x, z)
        e.setFloat('rain', rain).setFloat('detailGrain', .001)
        e.setFloat3('cameraPosition', 0, (grazing ? 50 : 350) * pitch, (grazing ? -240 : 0) * pitch)
      }, { clear: [0, 0, 0, 0] })
      const images = []
      for (let i = 0; i < 4; i++) images.push(await fx.read(i))
      return images
    }
    const reference = await sample(original), next = await sample(ordered)
    const exact = reference.map((plane, i) => plane.reduce((n, v, k) => n + Number(v !== next[i][k]), 0))
    const tags = {}
    let shadow = 0
    for (let i = 3; i < reference[3].length; i += 4) {
      const tag = reference[3][i]
      tags[tag] = (tags[tag] ?? 0) + 1
      if (tag === 1 && reference[3][i - 2] < 250) shadow++
    }
    // Exercise the actual ablation fixture on frozen and open water.
    if (!checkedPack && tags[1] || !ice[0]) {
      const liquid = await sample(control)
      if (liquid[3].some((v,i) => i % 4 === 3 && v !== 5 && v !== 6))
        throw Error('Diagnostic control retained ice or lost a surface')
      if (ice[0]) checkedPack = true
      else if (liquid.some((plane,i) => plane.some((v,j) => next[i][j] !== v)))
        throw Error('Diagnostic control altered open water')
    }
    // Compare matching camera samples before reconstruction. Exercise the
    // finest visible rain rings and their transition to roughness at range.
    const open = [], wake = []
    if (!ice[0]) {
      const compact = await render(fragmentSource, '#define OPEN_WATER true')
      const spray = await render(fragmentSource, '#define ACTIVE_WAKE true')
      for (const [pitch, rain, grazing] of [[.04, 28, true], [.2, 0, false], [1, 28, true], [14, 28, false]]) {
        const quiet = await sample(ordered, pitch, rain, grazing)
        const active = await sample(ordered, pitch, rain, grazing, true)
        if (pitch < 1 && !quiet[1].some((v, i) => v !== active[1][i]))
          throw Error('Wake did not change a visible normal')
        const quick = await sample(compact, pitch, rain, grazing)
        const stirred = await sample(spray, pitch, rain, grazing, true)
        // A different program can contract multiply-adds differently.
        // Measure in stored codes, including the half-float glow channel.
        const codes = a => new Uint16Array(Float16Array.from(a).buffer)
        const compare = (full, test) => full.map((plane, i) => {
          const a = i ? plane : codes(plane), b = i ? test[i] : codes(test[i])
          let changed = 0, largest = 0
          for (let k = 0; k < a.length; k++) {
            if (!Number.isFinite(plane[k] + test[i][k])) throw Error('Non-finite water attachment')
            if (a[k] !== b[k]) changed++
            largest = Math.max(largest, Math.abs(a[k] - b[k]))
          }
          return { changed, largest, length: a.length }
        })
        open.push(compare(quiet, quick))
        wake.push(compare(active, stirred))
      }
      compact.dispose()
      spray.dispose()
    }
    const planes = capture && next.map(a => new Uint8Array(a.buffer,a.byteOffset,a.byteLength).toBase64())
    reports.push({ metres, x, z, low, tags, exact, shadow, planes, open, wake })
  }
  original.dispose()
  ordered.dispose()
  control.dispose()
  for (const { name } of waves.layers) delete textures[name]
  waves.dispose()
  for (const image of Object.values(textures)) image.dispose()
  return reports
}
