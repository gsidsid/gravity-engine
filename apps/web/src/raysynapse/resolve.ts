type Programs = {
  descriptor: GPURenderPipelineDescriptor
  native?: GPURenderPipeline
  reduced?: GPURenderPipeline
}

/** Specialize only the physical linear resolve that belongs to this
 * renderer. RaySynapse can bind either a pair of HDR targets or just
 * history, each with its own layout. Keep the original pipeline ready
 * throughout compilation and never wait for a variant to draw a frame. */
export class ResolvePrograms {
  private readonly modules = new WeakSet<GPUShaderModule>()
  private readonly programs = new WeakMap<GPURenderPipeline, Programs>()
  grid: 0 | 1 | 2 = 0

  module(shader: GPUShaderModule, code: string) {
    if (code.includes('override flightGrid: u32')) this.modules.add(shader)
  }

  track(descriptor: GPURenderPipelineDescriptor, pipeline: GPURenderPipeline) {
    const fragment = descriptor.fragment
    if (fragment?.entryPoint === 'psResolve' && this.modules.has(fragment.module) && descriptor.layout !== 'auto')
      this.programs.set(pipeline, { descriptor })
    return pipeline
  }

  select(device: GPUDevice, original: GPURenderPipeline) {
    const grid = this.grid
    const programs = grid && this.programs.get(original)
    if (!programs) return original
    const key = grid === 1 ? 'native' : 'reduced'
    if (programs[key]) return programs[key]
    // A rejected optional compilation must not be retried every frame.
    // A replacement device gets a fresh cache with the new renderer.
    programs[key] = original
    const descriptor = programs.descriptor
    const fragment = descriptor.fragment!
    void device.createRenderPipelineAsync({
      ...descriptor, label: 'Flight resolve · ' + key,
      fragment: { ...fragment, constants: { ...fragment.constants, flightGrid: grid } },
    }).then(pipeline => { programs[key] = pipeline }, () => {})
    return original
  }
}
