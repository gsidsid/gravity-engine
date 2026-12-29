import { afterDraws } from '../../gpu/commands.ts'
import type { WebGPUEngine } from '@babylonjs/core/Engines/webgpuEngine'
import type { RenderTargetWrapper } from '@babylonjs/core/Engines/renderTargetWrapper'
import { lightView } from './dispatch'

// Development only. Feed identical history into both WebGPU implementations.
// Check every component, including sun visibility and reflection distance.
// The CPU receives eleven words after frame submission, never the full images.
const shader = /* wgsl */ `
@group(0) @binding(0) var bounce: texture_2d<f32>;
@group(0) @binding(1) var mirror: texture_2d<f32>;
@group(0) @binding(2) var baseBounce: texture_2d<f32>;
@group(0) @binding(3) var baseMirror: texture_2d<f32>;
@group(0) @binding(4) var<storage,read_write> errors: array<atomic<u32>,11>;

fn largest(d: vec4f) -> f32 {
  return max(max(d.x, d.y), max(d.z, d.w));
}
fn invalid(v: vec4f) -> bool {
  return any((bitcast<vec4u>(v) & vec4u(0x7f800000u)) == vec4u(0x7f800000u));
}
@compute @workgroup_size(16,8)
fn compare(@builtin(global_invocation_id) id: vec3u) {
  let p = id.xy;
  if (any(p >= textureDimensions(bounce))) { return; }
  let b = textureLoad(bounce,p,0);
  let m = textureLoad(mirror,p,0);
  let r = textureLoad(baseBounce,p,0);
  let t = textureLoad(baseMirror,p,0);
  atomicAdd(&errors[8], 1u);
  if (invalid(b) || invalid(m) || invalid(r) || invalid(t)) {
    atomicAdd(&errors[0], 1u);
    return;
  }
  let db = abs(b-r);
  let dm = abs(m-t);
  if (sign(m.w) != sign(t.w)) { atomicAdd(&errors[10], 1u); }
  // Two missing images must never be mistaken for a successful match.
  if (any(abs(r.xyz) > vec3f(.0001)) || any(abs(t.xyz) > vec3f(.0001))) {
    atomicAdd(&errors[9], 1u);
  }
  let scaled = max(largest(db/max(vec4f(1.),abs(r))), largest(dm/max(vec4f(1.),abs(t))));
  if (scaled == 0.) { return; }
  atomicAdd(&errors[1], 1u);
  if (scaled > .001) { atomicAdd(&errors[2], 1u); }
  if (scaled > .01) { atomicAdd(&errors[3], 1u); }
  atomicMax(&errors[4], bitcast<u32>(scaled));
  atomicMax(&errors[5], bitcast<u32>(largest(db)));
  atomicMax(&errors[6], bitcast<u32>(largest(vec4f(dm.xyz,0.))));
  atomicMax(&errors[7], bitcast<u32>(dm.w));
}`

export class WaveletCheck {
  private readonly engine: WebGPUEngine
  private readonly program: GPUComputePipeline
  private readonly summary: GPUBuffer
  private readonly copy: GPUBuffer
  private readonly resolve: boolean
  private pending = false
  private disposed = false
  private count = 0
  private worst = 0
  private invalidFrames = 0

  constructor(engine: WebGPUEngine, resolve = false) {
    this.engine = engine
    this.resolve = resolve
    const device = engine._device
    const label = 'Light • ' + (resolve ? 'resolve' : 'wavelet') + ' comparison'
    const module = device.createShaderModule({ label, code: shader })
    this.program = device.createComputePipeline({
      label, layout: 'auto', compute: { module, entryPoint: 'compare' },
    })
    this.summary = device.createBuffer({ size: 44, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC | GPUBufferUsage.COPY_DST })
    this.copy = device.createBuffer({ size: 44, usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST })
  }

  run(result: RenderTargetWrapper, reference: RenderTargetWrapper) {
    if (this.pending) return
    this.pending = true
    const { engine, program, summary, copy } = this
    const { width, height } = result, frame = engine.frameId
    const maps = this.resolve
      ? [result.texture!, result.texture!, reference.texture!, reference.texture!]
      : [...result.textures!.slice(0, 2), ...reference.textures!.slice(0, 2)]
    const group = engine._device.createBindGroup({
      layout: program.getBindGroupLayout(0),
      entries: [
        ...maps.map((t, binding) => ({ binding, resource: lightView(t) })),
        { binding: 4, resource: { buffer: summary } },
      ],
    })
    const encoder = afterDraws(engine)
    encoder.clearBuffer(summary)
    const pass = encoder.beginComputePass({ label: program.label })
    pass.setPipeline(program)
    pass.setBindGroup(0, group)
    pass.dispatchWorkgroups(Math.ceil(width / 16), Math.ceil(height / 8))
    pass.end()
    encoder.copyBufferToBuffer(summary, 0, copy, 0, 44)
    engine.onEndFrameObservable.addOnce(() => {
      if (this.disposed) return
      void copy.mapAsync(GPUMapMode.READ).then(() => {
        if (this.disposed) return
        const buffer = copy.getMappedRange()
        const [invalid, changed, above001, above01, , , , , tested, active, tags] = new Uint32Array(buffer)
        const [, , , , maxScaled, maxBounce, maxMirror, maxDistance] = new Float32Array(buffer)
        copy.unmap()
        this.worst = Math.max(this.worst, maxScaled)
        if (invalid || tested !== width * height) this.invalidFrames++
        const status = engine.getRenderingCanvas()?.dataset
        if (status) status[this.resolve ? 'lightResolveCheck' : 'lightCheck'] = JSON.stringify({
          comparisons: ++this.count, frame, width, height, pixels: width * height,
          tested, active, invalid, changed, above001, above01, maxScaled,
          ...(this.resolve ? { maxColor: maxMirror, maxDepth: maxDistance, tags } : { maxBounce, maxMirror, maxDistance }),
          worst: this.worst, invalidFrames: this.invalidFrames,
        })
      }).catch((error) => {
        if (!this.disposed) console.error('Light • comparison readback', error)
      }).finally(() => { this.pending = false })
    })
  }

  dispose() {
    this.disposed = true
    this.summary.destroy()
    this.copy.destroy()
  }
}
