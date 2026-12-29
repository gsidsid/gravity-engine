import type { WebGPUEngine } from '@babylonjs/core/Engines/webgpuEngine.js'
import type { RenderTargetWrapper as Target } from '@babylonjs/core/Engines/renderTargetWrapper.js'
import type { InternalTexture as Image } from '@babylonjs/core/Materials/Textures/internalTexture.js'
import { ActiveTiles, publishTiles, readTiles } from '../../gpu/activeTiles.ts'
import { afterDraws } from '../../gpu/commands.ts'
import { DispatchSlots, lightView } from './dispatch.ts'
import { pathCamera, pathFloats, pathInputs, pathMath, pathOutputs, writePathCamera, type PathCamera } from './pathBindings.ts'
import { tracePaths } from './trace.wgsl.ts'
import { gatherPaths } from './gather.wgsl.ts'
import { waveletShader } from './wavelet.ts'

export type PathImages = {
  depth: Image
  emission: Image
  normal: Image
  base: Image
  meta: Image
  web: Image
  sun: Image
  roof: Image
  sky: Image
  paths: Target
  previous: Target
  history: Target
  wave: Target[]
  compare?: boolean
}
const visibility = pathCamera + publishTiles + pathOutputs + /* wgsl */ `
@group(0) @binding(1) var depthMap: texture_depth_2d;
@group(0) @binding(2) var emission: texture_2d<f32>;
@group(0) @binding(3) var surfaceMeta: texture_2d<f32>;
@group(0) @binding(4) var historyGuide: texture_storage_2d<rgba16float,write>;
var<workgroup> occupied: atomic<u32>;

@compute @workgroup_size(16,8)
fn classify(@builtin(workgroup_id) group: vec3u, @builtin(num_workgroups) groups: vec3u,
            @builtin(global_invocation_id) id: vec3u, @builtin(local_invocation_index) lane: u32) {
  let p = id.xy;
  let inside = all(p < textureDimensions(guideOut));
  if (inside) {
    let q = min(p * 2u + vec2u(camera.pathGrid.xy), vec2u(camera.full) - 1u);
    let kind = u32(textureLoad(surfaceMeta, q, 0).a * 255. + .5) & 7u;
    if (kind != 0u && textureLoad(depthMap, q, 0) < 1. && textureLoad(emission, q, 0).a <= .5) {
      atomicStore(&occupied, 1u);
    }
  }
  workgroupBarrier();
  if (atomicLoad(&occupied) != 0u) {
    if (lane == 0u) { publishTile(group.xy, groups.x); }
  } else if (inside) {
    // The final filtered pair reuses the two raw path images. A skipped
    // region has black radiance and no guide in either time direction.
    storePath(p, vec4f(0.), vec4f(0.), vec4f(0.));
    textureStore(historyGuide, p, vec4f(0.));
  }
}
`

const common = pathCamera + pathOutputs + pathMath + readTiles
const trace = common + pathInputs + tracePaths + /* wgsl */ `
@compute @workgroup_size(16,8)
fn trace(@builtin(workgroup_id) group: vec3u, @builtin(num_workgroups) groups: vec3u,
         @builtin(local_invocation_id) lane: vec3u) {
  let p = tileAt(group, groups, 0u) * vec2u(16,8) + lane.xy;
  if (all(p < textureDimensions(guideOut))) { tracePixel(p); }
}
`

const gather = common + gatherPaths + /* wgsl */ `
@compute @workgroup_size(16,8)
fn gather(@builtin(workgroup_id) group: vec3u, @builtin(num_workgroups) groups: vec3u,
          @builtin(local_invocation_id) lane: vec3u, @builtin(local_invocation_index) index: u32) {
  gatherTile(tileAt(group, groups, 0u) * vec2u(16,8), lane.xy, index);
}
`

type Kernel = { pipeline: GPUComputePipeline; layout: GPUBindGroupLayout }
type Bindings = {
  classify: GPUBindGroup
  gather: GPUBindGroup
  filters: GPUBindGroup[]
  trace?: GPUBindGroup
  web?: Image
  sun?: Image
  roof?: Image
  sky?: Image
}

function images(start: number, maps: Image[]) {
  return maps.map((image, i) => ({ binding: start + i, resource: lightView(image) }))
}

/** No readback or CPU visibility estimate. Build one list from this
 * camera's actual weathered G-buffer for tracing, gathering and all four
 * denoise levels. Every dispatch reads the same immutable view snapshot. */
export class Paths {
  readonly prepared: Promise<void>
  private readonly slots: DispatchSlots<Bindings>
  private readonly engine: WebGPUEngine
  private readonly tiles: ActiveTiles
  private readonly sky: GPUSampler
  private kernels?: { classify: Kernel; trace: Kernel; gather: Kernel; denoise?: Kernel }
  private failure?: Error

  constructor(engine: WebGPUEngine, denoise = true) {
    this.engine = engine
    this.tiles = new ActiveTiles(engine, 'Light • visible tiles')
    this.slots = new DispatchSlots(engine, 'Light • camera', pathFloats, 1)
    const device = engine._device
    this.sky = device.createSampler({ magFilter: 'linear', minFilter: 'linear', mipmapFilter: 'linear' })
    const kernel = async (entryPoint: string, code: string) => {
      const label = 'Light • ' + entryPoint
      const module = device.createShaderModule({ label, code })
      const pipeline = await device.createComputePipelineAsync({ label, layout: 'auto', compute: { module, entryPoint } })
      return { pipeline, layout: pipeline.getBindGroupLayout(0) }
    }
    this.prepared = Promise.all([
      kernel('classify', visibility), kernel('trace', trace), kernel('gather', gather),
      denoise ? kernel('denoise', waveletShader(true)) : undefined,
    ]).then(([classify, trace, gather, denoise]) => {
      this.kernels = { classify, trace, gather, denoise }
    })
    void this.prepared.catch(error => { this.failure = new Error('Light paths: ' + String(error)) })
  }

  ready() {
    if (this.failure) throw this.failure
    return !!this.kernels
  }

  run(camera: PathCamera, f: PathImages, extra?: { stage: string; times: number }) {
    if (!this.ready()) throw Error('Light paths are not ready')
    const k = this.kernels!, { engine, tiles } = this
    const s = this.slots.next(), device = engine._device
    writePathCamera(s.data, camera)
    device.queue.writeBuffer(s.uniforms, 0, s.data.buffer)
    const raw = f.paths.textures!, past = f.previous.textures!, now = f.history.textures!
    const bind = (kernel: Kernel, entries: GPUBindGroupEntry[]) => device.createBindGroup({
      layout: kernel.layout, entries: [{ binding: 0, resource: { buffer: s.uniforms } }, ...entries],
    })
    // Resolution, history parity and weather choose the image set. The
    // atlas, physical maps and sky can become ready between two views.
    const b = this.slots.find(s, f.history, f.base, () => {
      const classify = bind(k.classify, [
        ...images(1, [f.depth, f.emission, f.meta, now[2]]), ...images(13, raw),
      ])
      const gather = bind(k.gather, [...images(1, [...raw, ...past, f.base]), ...images(13, now)])
      const filters: GPUBindGroup[] = []
      if (k.denoise) {
        const pair = (input: Image[], out: Image[]) => bind(k.denoise!, images(1, [
          input[0], input[1], now[2], now[0], f.base, out[0], out[1],
        ]))
        // Sky is already zero in the raw pair. Each filter writes only
        // valid samples, so the last destination must remain this pair.
        const work = f.wave[0].textures!
        const forward = pair(work, raw)
        filters.push(pair(now, work), forward, pair(raw, work), forward)
      }
      return { classify, gather, filters }
    })
    if (!b.trace || f.web !== b.web || f.sun !== b.sun || f.roof !== b.roof || f.sky !== b.sky) {
      b.trace = bind(k.trace, [
        ...images(1, [f.depth, f.emission, f.normal, f.base, f.meta, f.web, f.sun, f.roof, past[0], past[2], f.sky]),
        { binding: 12, resource: this.sky }, ...images(13, raw),
      ])
      b.web = f.web
      b.sun = f.sun
      b.roof = f.roof
      b.sky = f.sky
    }
    const w = Math.ceil(f.paths.width / 16), h = Math.ceil(f.paths.height / 8)
    const encoder = afterDraws(engine)
    // Only the dense reference reads radiance where the guide is invalid.
    // Give it the canonical empty signal without touching the tiled result.
    if (f.compare) encoder.beginRenderPass({
      label: 'Light • reference invalid paths',
      colorAttachments: now.slice(0, 2).map(image => ({
        view: lightView(image), loadOp: 'clear', storeOp: 'store', clearValue: [0, 0, 0, 0],
      })),
    }).end()
    tiles.reset(encoder, w, h)
    const pass = encoder.beginComputePass({ label: 'Light • visible paths' })
    const repeats = (stage: string) => extra?.stage === stage ? extra.times + 1 : 1
    try {
      pass.setBindGroup(0, b.classify)
      tiles.publish(pass, k.classify.pipeline, w, h)
      pass.setBindGroup(0, b.trace)
      for (let j = 0, n = repeats('trace'); j < n; j++) tiles.dispatch(pass, k.trace.pipeline)
      pass.setBindGroup(0, b.gather)
      for (let j = 0, n = repeats('gather'); j < n; j++) tiles.dispatch(pass, k.gather.pipeline)
      if (k.denoise) {
        for (let j = 0, n = repeats('smooth'); j < n; j++) {
          for (let i = 0; i < b.filters.length; i++) {
            pass.setBindGroup(0, b.filters[i])
            tiles.dispatch(pass, k.denoise.pipeline, i)
          }
        }
      }
    } finally {
      pass.end()
    }
    return k.denoise ? f.paths : f.history
  }

  dispose() {
    this.tiles.dispose()
    this.slots.dispose()
  }
}
