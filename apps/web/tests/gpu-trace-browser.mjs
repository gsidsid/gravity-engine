import { drawDepth } from './gpu-depth-browser.mjs'
import { lightView } from '../src/sandbox/light/dispatch.ts'
import { pathGrid } from '../src/sandbox/light/pathGrid.ts'
import { pathCamera, pathInputs, pathOutputs, pathMath, pathFloats, writePathCamera } from '../src/sandbox/light/pathBindings.ts'
import { sceneRays } from '../src/sandbox/light/rays.ts'
import { tracePaths } from '../src/sandbox/light/trace.wgsl.ts'
import { rasterControl, compareLighting } from './light-oracle-browser.mjs'
import { settlement } from './gpu-rays-browser.mjs'

const full = [35, 25]
const width = Math.ceil(full[0] / 2), height = Math.ceil(full[1] / 2)
export const shader = pathCamera + pathInputs + pathOutputs + pathMath + tracePaths + `
@compute @workgroup_size(8, 8)
fn dense(@builtin(global_invocation_id) id: vec3u) {
  if (all(id.xy < textureDimensions(guideOut))) { tracePixel(id.xy); }
}`

export function baseSurface({ RawTexture, scene, Constants }, [width, height] = full) {
  const data = new Uint8Array(width * height * 4)
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++)
    data.set([122, 156, y * 7, [30, 87, 164, 242][(x + y) % 4]], (y * width + x) * 4)
  return new RawTexture(data, width, height, Constants.TEXTUREFORMAT_RGBA, scene, false, false, 1,
    Constants.TEXTURETYPE_UNSIGNED_BYTE)
}

export function surfaces(fixture, size = full) {
  const { RawTexture, RawCubeTexture, scene, Constants } = fixture
  const [pathW, pathH] = size.map(v => Math.ceil(v / 2))
  const pixels = (width, height, f, byte = false) => {
    const data = []
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) data.push(...f(x, y))
    const red = data.length === width * height
    return new RawTexture(byte ? Uint8Array.from(data) : Float32Array.from(data), width, height,
      red ? Constants.TEXTUREFORMAT_R : Constants.TEXTUREFORMAT_RGBA, scene, false, false, 1,
      byte ? Constants.TEXTURETYPE_UNSIGNED_BYTE : Constants.TEXTURETYPE_FLOAT)
  }
  const codes = [1, 2, 3, 5, 6, 9, 10, 17, 1, 0, 7]
  const cube = Array.from({ length: 6 }, (_, face) => Uint8Array.from({ length: 4 * 4 * 4 }, (_, i) =>
    [70 + face * 18, 105 + face * 12, 120 + Math.floor(i / 4) * 3, 255][i % 4]))
  return {
    sky: new RawCubeTexture(scene, cube, 4, Constants.TEXTUREFORMAT_RGBA, 0, true, false, 3),
    depthMap: pixels(...size, (x, y) => {
      const depth = x % 7 === 5 ? 13.25 : 15
      return [(x + y * 3) % 23 === 0 ? 1 : (1 - .125 / depth) / (1 - .125 / 100000)]
    }),
    emission: pixels(...size, (x, y) =>
      [0, 0, 0, x === 0 ? -4100 : x === 1 ? -6.25 : (x + 2 * y) % 19 === 1 ? 1 : 0]),
    surfaceNormal: pixels(...size, (x, y) => x % 6 === 5 ? [128, 0, 0, 0] :
      y % 5 === 0 ? [155, 192, 31, 27] : [127, 255, 255, 255], true),
    surfaceBase: baseSurface(fixture, size),
    surfaceMeta: pixels(...size, (x, y) => [12, 175, 177, codes[(x + y) % codes.length]], true),
    sunMap: pixels(16, 16, x => [x < 7 ? 0 : x > 8 ? 4 : 1.2]),
    roof: pixels(16, 16, x => [x < 8 ? 3 : 0]),
    bouncePast: pixels(pathW, pathH, () => [.3, .2, .1, 24]),
    guidePast: pixels(pathW, pathH, x => [0, 1, x > pathW * .6 ? -15 : 15, 1]),
  }
}

export function camera({ Matrix }, web, frame, mode) {
  const { x, y, dx, dy } = pathGrid(frame)
  const history = x => Matrix.FromValues(0,0,0,0, 0,0,0,0, 0,0,0,0, x,0,0,15)
  const observer = Matrix.FromValues(1,0,0,0, 0,0,-1,0, 0,1,0,0, 2,15,1,1)
  const plane = { across: [1, 0, 0], up: [0, .6, -.8], toward: [0, .8, .6], box: [-1, -2, 8, 4] }
  web.deckHeight = mode === 'dropped' ? 172 : 180
  const rays = sceneRays(web, Matrix.Identity(), [-1, -1, 8, 4],
    mode === 'incoming' ? .41 : 1, mode === 'incoming' ? undefined : plane)
  if (mode === 'open') rays.roots = [-1, 0, 0, 0]
  return {
    observer, siteBefore: history(0), shipBefore: history(7.5),
    full, clip: [.125, 100000], lens: [.26, .16, .005, -.006], pathGrid: [x, y, dx, dy],
    rays, frame, sparing: Number(mode === 'history'), moving: 0, reset: 0, sunward: plane.toward,
    sunSpread: .0068, sunLight: [4.75, 4.4, 4.3], kindled: .33, skyMips: mode === 'open' ? 0 : 2,
    shown: .65, grounded: Number(mode !== 'open'),
  }
}

export async function native({ device, read }, maps) {
  const view = name => lightView(maps[name].getInternalTexture())
  const module = device.createShaderModule({ label: 'Trace fixture', code: shader })
  const errors = (await module.getCompilationInfo()).messages.filter(m => m.type === 'error')
  if (errors.length) throw Error(errors.map(m => m.lineNum + ' ' + m.message).join('\n'))
  const pipeline = await device.createComputePipelineAsync({
    label: 'Dense reference', layout: 'auto', compute: { module, entryPoint: 'dense' },
  })
  const uniforms = device.createBuffer({ size: 4 * pathFloats, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST })
  const depth = device.createTexture({
    size: full, format: 'depth32float', usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.RENDER_ATTACHMENT,
  })
  await drawDepth(device, view('depthMap'), depth)
  const outputs = Array.from({ length: 3 }, () => device.createTexture({
    size: [width, height], format: 'rgba16float', usage: GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.COPY_SRC,
  }))
  const sampler = device.createSampler({ magFilter: 'linear', minFilter: 'linear', mipmapFilter: 'linear' })
  const entries = [
    { buffer: uniforms }, depth.createView(),
    ...['emission', 'surfaceNormal', 'surfaceBase', 'surfaceMeta', 'web', 'sunMap', 'roof', 'bouncePast', 'guidePast', 'sky'].map(view),
    sampler, ...outputs.map(t => t.createView()),
  ]
  const group = device.createBindGroup({ layout: pipeline.getBindGroupLayout(0),
    entries: entries.map((resource, binding) => ({ binding, resource })) })
  const data = new Float32Array(pathFloats)
  return {
    draw(frame) {
      writePathCamera(data, frame)
      device.queue.writeBuffer(uniforms, 0, data)
      const commands = device.createCommandEncoder()
      const pass = commands.beginComputePass()
      pass.setPipeline(pipeline)
      pass.setBindGroup(0, group)
      pass.dispatchWorkgroups(Math.ceil(width / 8), Math.ceil(height / 8))
      pass.end()
      device.queue.submit([commands.finish()])
    },
    read: i => read(outputs[i]),
    dispose() { for (const r of [...outputs, uniforms, depth]) r.destroy() },
  }
}

function checkTrace(mode, frame, expected, actual) {
  const [bounce, mirror, guide] = actual
  const reference = compareLighting(mode, expected, actual, (a, b, i) =>
    Math.sign(a[2][i + 2]) !== Math.sign(b[2][i + 2]) || a[2][i + 3] !== b[2][i + 3] ||
    (a[0][i + 3] < 0) !== (b[0][i + 3] < 0) || (a[1][i + 3] < 0) !== (b[1][i + 3] < 0))
  const row = { mode, frame, active: 0, clear: 0, rest: 0, hit: 0, ship: 0, far: 0, lit: 0, reference }
  // Evaluate the expected guide from the written source, independently of
  // the camera packet and shader. The final 2×2 block straddles both edges.
  const [dx, dy] = [[0, 0], [1, 1], [1, 0], [0, 1]][frame % 4]
  for (let i = 0; i < guide.length; i += 4) {
    const x = Math.min(full[0] - 1, 2 * (i / 4 % width) + dx)
    const y = Math.min(full[1] - 1, 2 * Math.floor(i / 4 / width) + dy)
    const fail = what => { throw Error(mode + ' ' + what + ' at surface [' + x + ',' + y + ']') }
    const kind = (x + y) % 11
    if ((x + 3 * y) % 23 === 0 || kind === 9 || (x > 1 && (x + 2 * y) % 19 === 1)) {
      if (actual.some(t => t.subarray(i, i + 4).some(v => v !== 0))) fail('stale empty path')
      row.clear++
      continue
    }
    const distance = x === 0 ? 65000 : x === 1 ? 100 : x % 7 === 5 ? 13.25 : 15
    const ship = kind === 5 || kind === 6
    const halfStep = 2 ** (Math.floor(Math.log2(distance)) - 10)
    if (Math.abs(guide[i + 2] - (ship ? -distance : distance)) > halfStep) fail('signed depth')
    const [u, v] = x % 6 === 5 ? [32768, 0] : y % 5 === 0 ? [39711, 49179] : [32767, 65535]
    if (Math.abs(guide[i] - (2 * u / 65535 - 1)) > .0005 ||
        Math.abs(guide[i + 1] - (2 * v / 65535 - 1)) > .0005) fail('encoded normal')
    if (guide[i + 3] !== 0 && guide[i + 3] !== 1) fail('sun visibility')
    if (mode === 'open' && kind !== 3 && kind !== 4) {
      const ambient = [.13, .16, .2]
      for (let c = 0; c < 3; c++)
        if (Math.abs(bounce[i + c] - ambient[c] * .65 * 2.9) > .00025) fail('open sky')
    }
    if (mirror[i + 3] === 0 || bounce[i + 3] === 0) fail('missing path')
    row.active++
    if (ship) row.ship++
    if (distance > 60000) row.far++
    if (guide[i + 3] > 0) row.lit++
    if (bounce[i + 3] < 0) row.rest++
    if (bounce[i + 3] > 0 && bounce[i + 3] < 39.9) row.hit++
  }
  return row
}

// The raster control used this cube before the first path dispatch.
// A raw texture read only checks storage. Exercise the sampled view, too.
export async function checkCube(fixture, sky) {
  const probe = await fixture.fragment({
    source: `
    var sky: texture_cube<f32>;
    var skySampler: sampler;
    @fragment fn main(input: FragmentInputs) -> FragmentOutputs {
      let face = u32(input.position.x);
      let level = floor(input.position.y);
      let direction = array<vec3f,6>(vec3f(1,0,0),vec3f(-1,0,0),vec3f(0,1,0),vec3f(0,-1,0),vec3f(0,0,1),vec3f(0,0,-1))[face];
      fragmentOutputs.color = textureSampleLevel(sky,skySampler,direction,level);
    }`, samplers: ['sky'], width: 6, height: 3,
  })
  probe.draw(e => e.setTexture('sky', sky))
  const sample = await probe.read()
  probe.dispose()
  for (let i = 0; i < 18; ++i) {
    const face = i % 6
    // 4×4 blue ramp averages to 142.5 at the centre, with one byte
    // of rounding in the two-stage box filter.
    const expected = [70 + 18 * face, 105 + 12 * face, 142.5, 255]
    for (let c = 0; c < 4; ++c) if (!(Math.abs(sample[i * 4 + c] - expected[c]) <= (c === 2 ? 1.5 : 1)))
      throw Error(`Invalid face ${face}, level ${Math.floor(i / 6)}, channel ${c}: ${sample[i * 4 + c]}`)
  }
}

export async function exercise(fixture, encoded) {
  const web = settlement(fixture), maps = { ...surfaces(fixture), web: web.texture }
  fixture.engine.flushFramebuffer()
  const paths = await native(fixture, maps), expected = await rasterControl(encoded, 'trace', width * height * 4), rows = []
  await checkCube(fixture, maps.sky)
  for (const [mode, frame] of [['open', 0], ['town', 1], ['incoming', 2], ['dropped', 3], ['history', 1031]]) {
    const view = camera(fixture, web, frame, mode)
    const a = expected?.(mode)
    paths.draw(view)
    const b = []
    for (let i = 0; i < 3; i++) b.push(await paths.read(i))
    rows.push(checkTrace(mode, frame, a, b))
  }
  paths.dispose()
  web.dispose()
  for (const [name, map] of Object.entries(maps)) if (name !== 'web') map.dispose()
  return rows
}
