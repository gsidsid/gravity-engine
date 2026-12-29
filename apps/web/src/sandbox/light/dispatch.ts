import { submission } from '../../gpu/commands.ts'
import type { WebGPUEngine } from '@babylonjs/core/Engines/webgpuEngine'
import type { WebGPUHardwareTexture } from '@babylonjs/core/Engines/WebGPU/webgpuHardwareTexture'
import type { InternalTexture } from '@babylonjs/core/Materials/Textures/internalTexture'

/** Babylon's view of a single-mip lighting target. */
export function lightView(texture: InternalTexture) {
  return (texture._hardwareTexture as WebGPUHardwareTexture).view!
}

export type DispatchSlot<T> = {
  uniforms: GPUBuffer
  data: Float32Array<ArrayBuffer>
  bindings: WeakMap<object, WeakMap<object, T>>
}

/** One upload with aligned constants for every dispatch of a filter chain.
 * A second camera in a submission must not overwrite the first camera's
 * constants. Reuse a slot only after Babylon has submitted the frame. */
export class DispatchSlots<T> {
  readonly pitch: number
  private readonly engine: WebGPUEngine
  private readonly label: string
  private readonly size: number
  private readonly slots: DispatchSlot<T>[] = []
  private submitted = -1
  private invocation = 0

  constructor(engine: WebGPUEngine, label: string, floats: number, count: number) {
    this.engine = engine
    this.label = label
    const alignment = engine._device.limits.minUniformBufferOffsetAlignment
    this.pitch = Math.ceil(floats * 4 / alignment) * alignment
    // Alignment applies to *offsets*. Standalone uniforms and the last
    // record in a chain need no trailing padding on uploads or on the GPU.
    this.size = this.pitch * (count - 1) + floats * 4
  }

  next() {
    const serial = submission(this.engine)
    if (this.submitted !== serial) {
      this.submitted = serial
      this.invocation = 0
    }
    const at = this.invocation++
    if (!this.slots[at]) {
      const { size, label } = this
      this.slots[at] = {
        uniforms: this.engine._device.createBuffer({ label, size, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST }),
        data: new Float32Array(size / 4),
        bindings: new WeakMap(),
      }
    }
    return this.slots[at]
  }

  /** The two keys are distinct texture owners. A resize or a change between
   * wet and dry surfaces automatically selects a different set of bindings. */
  find(slot: DispatchSlot<T>, first: object, second: object, create: () => T): T {
    let cache = slot.bindings.get(first)
    if (!cache) slot.bindings.set(first, cache = new WeakMap())
    let value = cache.get(second)
    if (value === undefined) cache.set(second, value = create())
    return value
  }

  dispose() {
    for (const slot of this.slots) slot.uniforms.destroy()
    this.slots.length = 0
  }
}
