import type { AbstractEngine } from '@babylonjs/core/Engines/abstractEngine.js'
import { WebGPUEngine } from '@babylonjs/core/Engines/webgpuEngine.js'
import type { WebGPUPipelineContext } from '@babylonjs/core/Engines/WebGPU/webgpuPipelineContext.js'
import { ShaderLanguage } from '@babylonjs/core/Materials/shaderLanguage.js'
import { selectSurfaceOutputs } from './surfaces.ts'
import { DrawRange, DrawUniforms } from './uniforms.ts'
import { reserveVertices } from './vertices.ts'

class Renderer extends WebGPUEngine {
  private readonly uniforms = new DrawUniforms()

  override createUniformBuffer(...args: Parameters<WebGPUEngine['createUniformBuffer']>) {
    // Pool only additional uniform slots owned by the current effect.
    const [data] = args
    const pipeline = this._currentEffect?.getPipelineContext() as WebGPUPipelineContext | null
    if (data instanceof Float32Array && pipeline?.uniformBuffer?.getData() === data &&
        pipeline.uniformBuffer._numBuffers > 0 && pipeline.shaderProcessingContext.availableBuffers.LeftOver)
      return this.uniforms.allocate(this, pipeline, data)
    return super.createUniformBuffer(...args)
  }

  override updateUniformBuffer(...args: Parameters<WebGPUEngine['updateUniformBuffer']>) {
    const [buffer, data, offset, count] = args
    if (buffer instanceof DrawRange)
      return this.uniforms.write(buffer, data instanceof Float32Array ? data : new Float32Array(data), offset, count)
    super.updateUniformBuffer(...args)
  }

  override bindUniformBufferBase(...args: Parameters<WebGPUEngine['bindUniformBufferBase']>) {
    const [buffer, , name] = args
    if (name === 'LeftOver') {
      const pipeline = this._currentEffect?.getPipelineContext() as WebGPUPipelineContext
      if (pipeline?.uniformBuffer && pipeline.shaderProcessingContext.availableBuffers.LeftOver)
        this.uniforms.bind(pipeline, buffer)
    }
    super.bindUniformBufferBase(...args)
  }

  override flushFramebuffer(fromEndFrame?: boolean) {
    this.uniforms.flush(this._device.queue)
    super.flushFramebuffer(fromEndFrame)
  }

  /** Preserve Babylon's upload, geometry, notification and buffer rotation
   * contract. Queue the native camera immediately after the geometry in
   * that same submission. No other view may borrow these commands. */
  submitView(view: GPUCommandBuffer[]) {
    // WebGPUEngine 9.40.0 fills slots 0 and 1 in flushFramebuffer, then
    // submits the array. Keep the private dependency here with DrawRange.
    const commands = this['_commandBuffers']
    if (!Array.isArray(commands) || commands.length !== 2) throw Error('Unexpected WebGPU submission layout')
    commands.push(...view)
    try { this.flushFramebuffer() } finally { commands.length = 2 }
  }

  /** WebGPUEngine 9.40 opens the swap image just to clear its new depth
   * buffer in _initializeMainAttachments. A fresh swap image loads black.
   * Keep Babylon's attachment allocation and depth initialization, but
   * leave the first canvas pass at the new size to the native camera. */
  resizeFlight(scale: number) {
    const start = this['_startMainRenderPass']
    this['_startMainRenderPass'] = (...args: unknown[]) => {
      // Only the initialization pass suspends timestamps during resize.
      if (!this['_timestampQuery'].framesSuspended) return start.apply(this, args)
      const { depthStencilAttachment } = this['_mainRenderPassWrapper'].renderPassDescriptor
      this._renderEncoder.beginRenderPass({
        label: 'Flight resize depth',
        colorAttachments: [],
        depthStencilAttachment: { ...depthStencilAttachment,
          depthClearValue: this.useReverseDepthBuffer ? this._clearReverseDepthValue : this._clearDepthValue },
      }).end()
    }
    // setHardwareScalingLevel also calls resize when the scale is unchanged.
    try { this.setHardwareScalingLevel(scale) } finally { this['_startMainRenderPass'] = start }
  }

  override _releaseBuffer(buffer: Parameters<WebGPUEngine['_releaseBuffer']>[0]) {
    if (!(buffer instanceof DrawRange)) return super._releaseBuffer(buffer)
    if (--buffer.references) return false
    if (!--buffer.page.live) this._bufferManager.releaseBuffer(buffer.page.buffer)
    return true
  }

  override createVertexBuffer(...args: Parameters<WebGPUEngine['createVertexBuffer']>) {
    return typeof args[0] === 'number' ? reserveVertices(this, args[0], args[2]) : super.createVertexBuffer(...args)
  }

  // Babylon also calls initAsync directly when it restores a presentation.
  // An uncancellable requestDevice can finish after the canvas was retired.
  override async initAsync(...args: Parameters<WebGPUEngine['initAsync']>) {
    if (this.isDisposed) throw Error('WebGPU renderer disposed')
    try {
      await super.initAsync(...args)
    } finally {
      if (this.isDisposed) this._device?.destroy()
    }
  }

  // Visibility can shorten a batch after Babylon has prepared its draw.
  // Avoid building or binding a pipeline when no primitive survived.
  override drawElementsType(mode: number, start: number, count: number, instances?: number) {
    if (count) {
      selectSurfaceOutputs(this, this._currentEffect)
      super.drawElementsType(mode, start, count, instances)
    }
  }

  override drawArraysType(mode: number, start: number, count: number, instances?: number) {
    if (count) {
      selectSurfaceOutputs(this, this._currentEffect)
      super.drawArraysType(mode, start, count, instances)
    }
  }

  override _getShaderProcessor(language: ShaderLanguage) {
    if (language !== ShaderLanguage.WGSL) throw Error('Flight materials must supply native WGSL')
    return super._getShaderProcessor(language)
  }

  override _preparePipelineContextAsync(...args: Parameters<WebGPUEngine['_preparePipelineContextAsync']>) {
    // WGSL feature directives must precede even the IO structs that
    // Babylon puts ahead of the material source.
    const [, vertex, fragment, , , , , defines] = args
    if (defines?.includes('#define PACKED_FOLIAGE')) {
      args[1] = 'enable f16;\n' + vertex
      args[2] = 'enable f16;\n' + fragment
    }
    return super._preparePipelineContextAsync(...args)
  }
}

export function halfPrecision(engine: AbstractEngine) {
  return engine instanceof Renderer && engine._device.features.has('shader-f16')
}

/** Keep Babylon's device access and backend check at the engine boundary. */
export function gpu(engine: AbstractEngine): Renderer {
  if (!(engine instanceof Renderer)) throw Error('This renderer requires WebGPU')
  return engine
}

export function device(engine: AbstractEngine): GPUDevice {
  return gpu(engine)._device
}

export interface GPUOptions {
  /** Use flight limits, frame timing and explicit recovery after device loss. */
  flight?: boolean
  largeWorld?: boolean
  startMs?: number
}

export async function startGPU(canvas: HTMLCanvasElement, options: GPUOptions = {}) {
  const { flight, largeWorld, startMs = 30_000 } = options
  if (!window.isSecureContext || !navigator.gpu) {
    throw Error('WebGPU requires a supported browser on HTTPS or localhost')
  }
  const engine = new Renderer(canvas, {
    antialias: !flight,
    stencil: false,
    doNotHandleContextLost: !!flight,
    useLargeWorldRendering: largeWorld,
    powerPreference: 'high-performance',
    // Presentation is portable across device replacements. Flight opens
    // a new renderer on loss and uses wider limits for cube filtering.
    setMaximumLimits: !!flight,
    enableAllFeatures: false,
    deviceDescriptor: {
      // Babylon intersects this list with the adapter's advertised features.
      requiredFeatures: flight ? ['float32-filterable', 'timestamp-query', 'shader-f16'] : [],
    },
  })
  let timer: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(Error(`WebGPU did not start within ${startMs / 1000} seconds`)), startMs)
  })
  async function initialize() {
    // Explicitly disable both default compiler downloads.
    const disabled = { jsPath: '', wasmPath: '' }
    await engine.initAsync(disabled, disabled)
    if (engine.isDisposed) return
    engine.maxFramesInFlight = 2
  }
  try {
    await Promise.race([initialize(), timeout])
    canvas.dataset.graphics = 'webgpu'
    return engine
  } catch (error) {
    // The constructor registered the engine even if no adapter replied.
    engine.dispose()
    throw error
  } finally {
    clearTimeout(timer)
  }
}
