import { lightView } from '../src/sandbox/light/dispatch.ts'
import { gatherPaths } from '../src/sandbox/light/gather.wgsl.ts'
import { pathCamera, pathMath, pathOutputs, pathFloats, writePathCamera } from '../src/sandbox/light/pathBindings.ts'
import { rasterControl } from './light-oracle-browser.mjs'
import { settlement } from './gpu-rays-browser.mjs'
import { baseSurface, camera } from './gpu-trace-browser.mjs'

export const shader = pathCamera + pathOutputs + pathMath + gatherPaths + `
@compute @workgroup_size(16,8)
fn gather(@builtin(workgroup_id) group: vec3u, @builtin(local_invocation_id) lane: vec3u,
    @builtin(local_invocation_index) index: u32) {
  gatherTile(group.xy * vec2u(16, 8), lane.xy, index);
}`

const names = ['bounceNow', 'mirrorNow', 'guideNow', 'bouncePast', 'mirrorPast', 'guidePast', 'surfaceBase']
async function native({ device, read }, width, height, maps) {
  const module = device.createShaderModule({ label: 'Path accumulation', code: shader })
  const errors = (await module.getCompilationInfo()).messages.filter(m => m.type === 'error')
  if (errors.length) throw Error(errors.map(m => m.lineNum + ' ' + m.message).join('\n'))
  const pipeline = await device.createComputePipelineAsync({
    label: 'Dense gather', layout: 'auto', compute: { module, entryPoint: 'gather' },
  })
  const data = new Float32Array(pathFloats)
  const uniforms = device.createBuffer({ size: data.byteLength, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST })
  const outputs = Array.from({ length: 3 }, () => device.createTexture({
    size: [width, height], format: 'rgba16float', usage: GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.COPY_SRC,
  }))
  const group = device.createBindGroup({ layout: pipeline.getBindGroupLayout(0), entries: [
    { binding: 0, resource: { buffer: uniforms } },
    ...names.map((name, i) => ({ binding: 1 + i, resource: lightView(maps[name].getInternalTexture()) })),
    ...outputs.map((t, i) => ({ binding: 13 + i, resource: t.createView() })),
  ] })
  return {
    draw(view) {
      writePathCamera(data, view)
      device.queue.writeBuffer(uniforms, 0, data)
      const commands = device.createCommandEncoder()
      const pass = commands.beginComputePass()
      pass.setPipeline(pipeline)
      pass.setBindGroup(0, group)
      pass.dispatchWorkgroups(Math.ceil(width / 16), Math.ceil(height / 8))
      pass.end()
      device.queue.submit([commands.finish()])
    },
    read: i => read(outputs[i]),
    dispose() { for (const r of [...outputs, uniforms]) r.destroy() },
  }
}

function compare(mode, current, a, b) {
  const row = { mode, mixed: 0, clear: 0, rest: 0, capped: 0, classification: 0,
    peak: [0, 0, 0], mean: [0, 0, 0], worst: [] }
  for (let i = 0; i < a[0].length; i += 4) {
    if (a[2][i + 2] === 0) row.clear++
    if (current[0][i + 3] < 0) row.rest++
    if (a[0][i + 3] > 1) row.mixed++
    if (a[0][i + 3] === 28 || a[0][i + 3] === 256) row.capped++
    if (a[2][i + 2] !== b[2][i + 2] || (a[0][i + 3] > 1) !== (b[0][i + 3] > 1)) row.classification++
    for (let k = 0; k < 3; k++) for (let c = 0; c < 4; c++) {
      const old = a[k][i + c], value = b[k][i + c]
      if (!Number.isFinite(old + value)) throw Error('Non-finite ' + mode + ' result ' + k + ' pixel ' + i / 4)
      const error = Math.abs(old - value) / Math.max(1, Math.abs(old))
      if (error > row.peak[k]) row.worst[k] = [i / 4, c, old, value]
      row.peak[k] = Math.max(row.peak[k], error)
      row.mean[k] += error / a[k].length
    }
  }
  return row
}

async function render(stage, view) {
  stage.draw(view)
  const results = []
  for (let i = 0; i < 3; i++) results.push(await stage.read(i))
  return results
}

export async function exercise(fixture, encoded) {
  const { Matrix, RawTexture, Constants, scene } = fixture
  const web = settlement(fixture)
  const [width, height] = camera(fixture, web, 0, 'town').full.map(n => Math.ceil(n / 2))
  const maps = { surfaceBase: baseSurface(fixture) }
  const words = width * height * 4
  for (const key of names.slice(0, 6))
    maps[key] = new RawTexture(new Uint16Array(words), width, height, Constants.TEXTUREFORMAT_RGBA,
      scene, false, false, 1, Constants.TEXTURETYPE_HALF_FLOAT)
  const gather = await native(fixture, width, height, maps)
  fixture.engine.flushFramebuffer()
  const raster = await rasterControl(encoded, 'gather', words, 6)
  const rows = []
  let prior
  for (const [mode, frame] of [
    ['reset', 0], ['reproject', 1], ['still', 2], ['moving', 3],
    ['rest', 1031], ['borrow', 1031], ['poison', 1031], ['outside', 1031], ['edge', 1031],
  ]) {
    const view = camera(fixture, web, frame, frame > 1000 ? 'history' : 'town')
    // Freeze the incident light alongside its independently gathered result.
    // GPU-specific sky filtering must not contaminate this reprojection test.
    const controls = raster(mode)
    const current = controls.slice(3)
    const past = Array.from({ length: 3 }, () => new Float32Array(words))
    for (let i = 0; i < words; i += 4) {
      const x = (i / 4) % width, y = Math.floor(i / (4 * width))
      past[0].set([.16 + .01 * x, .35, y * .15, mode === 'still' ? 256 : 60], i)
      past[1].set([2 + y / 2, .25 + x / 12, 4, 113], i)
      past[2].set([0, 1, x > width * .6 ? -15 : 15, (x + y) % 2], i)
      if (mode === 'poison') past[(x + y) % 2][i] = x % 2 ? NaN : Infinity
    }
    view.reset = Number(mode === 'reset' || mode === 'borrow')
    view.moving = Number(mode === 'moving')
    if (mode === 'reproject') {
      // Put the actual preceding frame under the same oblique view.
      const [x, y, a, b] = view.lens
      view.siteBefore = view.shipBefore = Matrix.FromValues(1/x,0,0,0, a,b,0,-1, 0,-1/y,0,0, -2/x-15*a,1/y-15*b,0,15)
    }
    if (mode === 'outside' || mode === 'edge') {
      // One ULP inside the clip plane can still round to UV == 1.
      const edge = mode === 'outside' ? 16 : 14.999999046325684
      view.siteBefore = view.shipBefore = Matrix.FromValues(0,0,0,0, 0,0,0,0, 0,0,0,0, edge,0,0,15)
    }
    const signals = [...current, ...(mode === 'reproject' ? prior : past)]
    for (let i = 0; i < 6; i++) maps[names[i]].update(new Uint16Array(new Float16Array(signals[i]).buffer))
    const expected = controls.slice(0, 3)
    const actual = await render(gather, view)
    rows.push(compare(mode, current, expected, actual))
    prior = actual
  }
  gather.dispose()
  web.dispose()
  for (const t of Object.values(maps)) t.dispose()
  return rows
}
