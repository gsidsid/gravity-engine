import { lightView } from '../src/sandbox/light/dispatch.ts'
import { gatherPaths } from '../src/sandbox/light/gather.wgsl.ts'
import { pathCamera, pathMath, pathOutputs, pathFloats, writePathCamera } from '../src/sandbox/light/pathBindings.ts'
import { rasterControl, compareLighting } from './light-oracle-browser.mjs'
import { settlement } from './gpu-rays-browser.mjs'
import { baseSurface, camera, checkCube, native as dense, surfaces } from './gpu-trace-browser.mjs'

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

// Resting paths borrow only from valid neighbours on this signed surface.
// Use a scalar CPU sum so tile borders and edge replication are observable
// even on hardware without a recorded raster comparison.
function borrowed(light, guide, i, width) {
  const sum = [0, 0, 0]
  let n = 0
  for (let d = 0; d < 9; d++) {
    const x = Math.min(width - 1, Math.max(0, i / 4 % width + d % 3 - 1))
    const y = Math.min(guide.length / (4 * width) - 1, Math.max(0,
      Math.floor(i / (4 * width)) + Math.floor(d / 3) - 1))
    const t = (y * width + x) * 4
    if (light[t + 3] < 0 || Math.abs(guide[t + 2] - guide[i + 2]) > .04 * Math.abs(guide[i + 2])) continue
    for (let k = 0; k < 3; k++) sum[k] += light[t + k]
    n++
  }
  return sum.map(x => x / Math.max(1, n))
}

function checkGather(mode, width, current, expected, actual) {
  const reference = compareLighting(mode, expected, actual, (a, b, i) =>
    a[2][i + 2] !== b[2][i + 2] || (a[0][i + 3] > 1) !== (b[0][i + 3] > 1))
  const row = { mode, mixed: 0, clear: 0, rest: 0, capped: 0, reference }
  const guide = current[2]
  const rejected = ['reset', 'borrow', 'poison', 'outside', 'edge'].includes(mode)
  for (let i = 0; i < guide.length; i += 4) {
    const fail = what => { throw Error(mode + ' ' + what + ' at path ' + i / 4) }
    const count = actual[0][i + 3]
    if (count < 1 || count > (mode === 'moving' ? 28 : 256)) fail('history length')
    for (let c = 0; c < 3; c++) if (guide[i + c] !== actual[2][i + c]) fail('changed guide')
    if (guide[i + 2] === 0) row.clear++
    if (current[0][i + 3] < 0) row.rest++
    if (count > 1) row.mixed++
    if (count === 28 || count === 256) row.capped++
    if (mode === 'reproject' && guide[i + 2] !== 0) continue
    // The two constant history transforms land strictly inside their
    // respective sign bands. Only the upright test normal matches the past.
    if (!rejected && guide[i + 2] !== 0 && guide[i + 1] > .9) {
      if (mode === 'still' && count !== 256) fail('still cap')
      if (mode === 'moving' && count !== 28) fail('motion cap')
      if (mode === 'rest' && Math.round(count) !== (current[0][i + 3] < 0 ? 60 : 61)) fail('rest count')
      continue
    }
    if (count !== 1 || guide[i + 3] !== actual[2][i + 3]) fail('retained invalid history')
    for (let k = 0; k < 2; k++) {
      const signal = current[k]
      if (signal[i + 3] >= 0) {
        for (let c = 0; c < 3; c++) if (signal[i + c] !== actual[k][i + c]) fail('altered current light')
      } else {
        const average = borrowed(signal, guide, i, width)
        for (let c = 0; c < 3; c++) {
          const spacing = Math.max(2 ** -24, 2 ** (Math.floor(Math.log2(average[c])) - 10))
          if (Math.abs(average[c] - actual[k][i + c]) > spacing) fail('borrowed light')
        }
      }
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
  // Without a hardware-specific control, trace fresh incident paths. Never
  // compare the device to another adapter's half-precision output.
  const incident = encoded ? undefined : { ...surfaces(fixture), web: web.texture }
  const maps = { surfaceBase: incident?.surfaceBase ?? baseSurface(fixture) }
  const words = width * height * 4
  for (const key of names.slice(0, 6))
    maps[key] = new RawTexture(new Uint16Array(words), width, height, Constants.TEXTUREFORMAT_RGBA,
      scene, false, false, 1, Constants.TEXTURETYPE_HALF_FLOAT)
  const gather = await native(fixture, width, height, maps)
  fixture.engine.flushFramebuffer()
  const raster = await rasterControl(encoded, 'gather', words, 6)
  const trace = incident && await dense(fixture, incident)
  if (incident) await checkCube(fixture, incident.sky)
  const rows = []
  let prior
  for (const [mode, frame] of [
    ['reset', 0], ['reproject', 1], ['still', 2], ['moving', 3],
    ['rest', 1031], ['borrow', 1031], ['poison', 1031], ['outside', 1031], ['edge', 1031],
  ]) {
    const view = camera(fixture, web, frame, frame > 1000 ? 'history' : 'town')
    // Freeze the incident light alongside its independently gathered result.
    // GPU-specific sky filtering must not contaminate this reprojection test.
    const controls = raster?.(mode)
    const current = controls ? controls.slice(3) : await render(trace, view)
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
    const actual = await render(gather, view)
    rows.push(checkGather(mode, width, current, controls, actual))
    prior = actual
  }
  gather.dispose()
  trace?.dispose()
  for (const [key, map] of Object.entries(incident ?? {}))
    if (key !== 'web' && key !== 'surfaceBase') map.dispose()
  web.dispose()
  for (const t of Object.values(maps)) t.dispose()
  return rows
}
