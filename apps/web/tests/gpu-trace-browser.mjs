import { lightView } from '../src/sandbox/light/dispatch.ts'
import { pathGrid } from '../src/sandbox/light/pathGrid.ts'
import { pathCamera, pathInputs, pathOutputs, pathMath, pathFloats, writePathCamera } from '../src/sandbox/light/pathBindings.ts'
import { sceneRays } from '../src/sandbox/light/rays.ts'
import { tracePaths } from '../src/sandbox/light/trace.wgsl.ts'
import { traceShader } from '../src/sandbox/light/passes.ts'
import { settlement } from './gpu-rays-browser.mjs'

const full = [35, 25]
const width = Math.ceil(full[0] / 2), height = Math.ceil(full[1] / 2)
export const shader = pathCamera + pathInputs + pathOutputs + pathMath + tracePaths + `
@compute @workgroup_size(8, 8)
fn dense(@builtin(global_invocation_id) id: vec3u) {
  if (all(id.xy < textureDimensions(guideOut))) { tracePixel(id.xy); }
}`

// depth32float cannot be an ordinary upload destination. Render the same
// R32F values into a real depth attachment for the native pass.
async function depthAttachment(device, source) {
  const module = device.createShaderModule({ code: `
    @group(0) @binding(0) var values: texture_2d<f32>;
    @vertex fn vertex(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
      return vec4f(f32(i & 1u) * 4. - 1., f32(i & 2u) * 2. - 1., 0., 1.);
    }
    @fragment fn depth(@builtin(position) p: vec4f) -> @builtin(frag_depth) f32 {
      return textureLoad(values, vec2i(p.xy), 0).r;
    }` })
  const texture = device.createTexture({
    size: full, format: 'depth32float', usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.RENDER_ATTACHMENT,
  })
  const pipeline = await device.createRenderPipelineAsync({
    layout: 'auto', vertex: { module, entryPoint: 'vertex' }, fragment: { module, entryPoint: 'depth', targets: [] },
    depthStencil: { format: 'depth32float', depthWriteEnabled: true, depthCompare: 'always' },
  })
  const commands = device.createCommandEncoder()
  const pass = commands.beginRenderPass({
    colorAttachments: [],
    depthStencilAttachment: { view: texture.createView(), depthLoadOp: 'clear', depthClearValue: 1, depthStoreOp: 'store' },
  })
  pass.setPipeline(pipeline)
  pass.setBindGroup(0, device.createBindGroup({
    layout: pipeline.getBindGroupLayout(0), entries: [{ binding: 0, resource: source }],
  }))
  pass.draw(3)
  pass.end()
  device.queue.submit([commands.finish()])
  return texture
}

export function surfaces({ RawTexture, RawCubeTexture, scene, Constants }, size = full) {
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
    surfaceBase: pixels(...size, (x, y) => [122, 156, y * 7, [30, 87, 164, 242][(x + y) % 4]], true),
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

async function oracle({ fragment }, maps) {
  const axes = ['observer', 'siteBefore', 'shipBefore']
  const scalar = ['frame', 'sparing', 'shown', 'sunSpread', 'kindled', 'skyMips', 'grounded']
  const fx = await fragment({
    width, height, source: traceShader.replace('in vec2 vUV', 'varying vec2 vUV'),
    outputs: ['rgba16float', 'rgba16float', 'rgba16float'], samplers: Object.keys(maps),
    uniforms: [...axes, ...scalar, 'lens', 'clip', 'full', 'pathGrid', 'sunward', 'sunLight',
      'roots', 'toSite', 'streetRise', 'chartBend', 'terminalLow', 'terminalHigh', 'plan', 'portShare',
      'sunMapped', 'sunAcross', 'sunUp', 'sunToward', 'sunBox'],
  })
  return {
    draw(view) {
      fx.draw(e => {
        const { rays: r } = view
        for (const [key, map] of Object.entries(maps)) e.setTexture(key, map)
        for (const key of axes) e.setMatrix(key, view[key])
        for (const key of scalar) e.setFloat(key, view[key])
        for (const key of ['clip', 'full']) e.setFloat2(key, ...view[key])
        for (const key of ['lens', 'pathGrid']) e.setFloat4(key, ...view[key])
        for (const key of ['sunward', 'sunLight']) e.setFloat3(key, ...view[key])
        e.setMatrix('toSite', r.toSite)
        e.setFloat4('roots', ...r.roots)
        e.setFloat4('plan', ...r.plan)
        e.setFloat('portShare', r.portShare)
        e.setFloat('streetRise', r.streetRise)
        e.setFloat('chartBend', r.chartBend)
        e.setFloat3('terminalLow', ...r.terminalBounds.slice(0,3))
        e.setFloat3('terminalHigh', ...r.terminalBounds.slice(3))
        e.setFloat('sunMapped', Number(!!r.sun))
        if (r.sun) {
          e.setFloat3('sunAcross', ...r.sun.across)
          e.setFloat3('sunUp', ...r.sun.up)
          e.setFloat3('sunToward', ...r.sun.toward)
          e.setFloat4('sunBox', ...r.sun.box)
        }
      })
    },
    read: i => fx.read(i),
    dispose: () => fx.dispose(),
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
  const depth = await depthAttachment(device, view('depthMap'))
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

function compare(mode, frame, a, b) {
  const row = { mode, frame, active: 0, clear: 0, rest: 0, hit: 0, ship: 0, far: 0, lit: 0,
    classification: 0, peak: [0, 0, 0], mean: [0, 0, 0], worst: [] }
  for (let i = 0; i < width * height * 4; i += 4) {
    const depth = a[2][i + 2]
    if (depth === 0) row.clear++
    else row.active++
    if (depth < 0) row.ship++
    if (Math.abs(depth) > 60000) row.far++
    if (a[2][i + 3] > 0) row.lit++
    if (a[0][i + 3] < 0) row.rest++
    if (a[0][i + 3] > 0 && a[0][i + 3] < 39.9) row.hit++
    if (Math.sign(depth) !== Math.sign(b[2][i + 2]) || a[2][i + 3] !== b[2][i + 3] ||
        (a[0][i + 3] < 0) !== (b[0][i + 3] < 0) || (a[1][i + 3] < 0) !== (b[1][i + 3] < 0))
      row.classification++
    for (let k = 0; k < 3; k++) for (let c = 0; c < 4; c++) {
      const old = a[k][i + c], current = b[k][i + c]
      if (!Number.isFinite(old + current)) throw Error('Non-finite ' + mode + ' path ' + k + ' pixel ' + i / 4)
      const d = Math.abs(old - current) / Math.max(1, Math.abs(old))
      if (d > row.peak[k]) row.worst[k] = [i / 4, c, old, current]
      row.peak[k] = Math.max(row.peak[k], d)
      row.mean[k] += d / (width * height * 4)
    }
  }
  return row
}

export async function exercise(fixture) {
  const web = settlement(fixture), maps = { ...surfaces(fixture), web: web.texture }
  fixture.engine.flushFramebuffer()
  const paths = await native(fixture, maps), expected = await oracle(fixture, maps), rows = []
  for (const [mode, frame] of [['open', 0], ['town', 1], ['incoming', 2], ['dropped', 3], ['history', 1031]]) {
    const view = camera(fixture, web, frame, mode)
    expected.draw(view)
    const a = []
    for (let i = 0; i < 3; i++) a.push(await expected.read(i))
    paths.draw(view)
    const b = []
    for (let i = 0; i < 3; i++) b.push(await paths.read(i))
    rows.push(compare(mode, frame, a, b))
  }
  paths.dispose()
  expected.dispose()
  web.dispose()
  for (const [name, map] of Object.entries(maps)) if (name !== 'web') map.dispose()
  return rows
}
