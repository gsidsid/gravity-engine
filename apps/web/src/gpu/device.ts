import type { AbstractEngine } from '@babylonjs/core/Engines/abstractEngine.js'
import { WebGPUEngine } from '@babylonjs/core/Engines/webgpuEngine.js'
import type { WebGPUPipelineContext } from '@babylonjs/core/Engines/WebGPU/webgpuPipelineContext.js'
import { WebGPUShaderProcessingContext } from '@babylonjs/core/Engines/WebGPU/webgpuShaderProcessingContext.js'
import { ShaderLanguage } from '@babylonjs/core/Materials/shaderLanguage.js'
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh.js'
import { MaterialProcessor } from './materials.ts'
import { compile, prepareMaterials } from './shader.ts'
import { selectSurfaceOutputs } from './surfaces.ts'
import { DrawRange, DrawUniforms } from './uniforms.ts'
import { reserveVertices } from './vertices.ts'

// Effects keep their original language for preprocessing and binding layout.
// The pipeline context tells Babylon which language it receives at submission.
class TranslatedMaterial extends WebGPUShaderProcessingContext {}

class Renderer extends WebGPUEngine {
  private readonly materials = new MaterialProcessor()
  private readonly preparing = new WeakMap<WebGPUPipelineContext, symbol>()

  private readonly uniforms = new DrawUniforms()
  private world?: AbstractMesh['_uniformBuffer']

  prepareWorld(mesh: AbstractMesh) {
    // Claim the first world slot only. A different pose in another pass
    // retains Babylon's separate allocation and its own lifetime.
    const previous = this.world
    this.world = mesh._uniformBuffer
    try { mesh.getMeshUniformBuffer() } finally { this.world = previous }
  }

  override createUniformBuffer(...args: Parameters<WebGPUEngine['createUniformBuffer']>) {
    // Both shader front ends build the same LeftOver block. Pool only
    // additional slots owned by the current effect. World blocks share
    // a layout across materials, so group them by device.
    const [data] = args
    if (data instanceof Float32Array && this.world?.getData() === data)
      return this.uniforms.allocate(this, this, data)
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
        this.uniforms.bind(pipeline, name, buffer)
    }
    super.bindUniformBufferBase(...args)
  }

  override flushFramebuffer(fromEndFrame?: boolean) {
    this.uniforms.flush(this._device.queue)
    super.flushFramebuffer(fromEndFrame)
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

  private selectDraw() {
    // A world block can be bound before its effect becomes active. Use
    // the exact owner recorded by this draw, including non-pooled meshes.
    const pipeline = this._currentEffect?.getPipelineContext() as WebGPUPipelineContext | null
    if (pipeline?.shaderProcessingContext.availableBuffers.Mesh)
      this.uniforms.bind(pipeline, 'Mesh', this._currentDrawContext.buffers.Mesh)
    selectSurfaceOutputs(this, this._currentEffect)
  }

  // Visibility can shorten a batch after Babylon has prepared its draw.
  // Avoid building or binding a pipeline when no primitive survived.
  override drawElementsType(mode: number, start: number, count: number, instances?: number) {
    if (count) {
      this.selectDraw()
      super.drawElementsType(mode, start, count, instances)
    }
  }

  override drawArraysType(mode: number, start: number, count: number, instances?: number) {
    if (count) {
      this.selectDraw()
      super.drawArraysType(mode, start, count, instances)
    }
  }

  override _getShaderProcessor(language: ShaderLanguage) {
    return language === ShaderLanguage.GLSL ? this.materials : super._getShaderProcessor(language)
  }

  override _getShaderProcessingContext(language: ShaderLanguage, pureMode: boolean) {
    return language === ShaderLanguage.GLSL
      ? new TranslatedMaterial(ShaderLanguage.WGSL, pureMode)
      : super._getShaderProcessingContext(language, pureMode)
  }

  override async _preparePipelineContextAsync(...args: Parameters<WebGPUEngine['_preparePipelineContextAsync']>) {
    const [context, vertex, fragment, raw, rawVertex, rawFragment, rebind, defines, varyings, key, ready] = args
    const pipeline = context as WebGPUPipelineContext
    if (!(pipeline.shaderProcessingContext instanceof TranslatedMaterial))
      return super._preparePipelineContextAsync(...args)

    // An effect may be rebuilt in place. Only this version may install stages
    // or deliver a failure. isReady must not expose the previous pair meanwhile.
    const device = this._device, ticket = Symbol()
    this.preparing.set(pipeline, ticket)
    pipeline.stages = null
    const current = () => !this.isDisposed && !pipeline.isDisposed && this._device === device &&
      this.preparing.get(pipeline) === ticket
    const prefix = raw ? '' : '#version 450\n' + (defines ? defines + '\n' : '')
    try {
      const [vs, fs] = await Promise.all([
        compile(this, prefix + vertex, 'vertex'),
        compile(this, prefix + fragment, 'fragment'),
      ])
      if (!current()) return
      // Keep the authored stages available for diagnostics from the first ready callback.
      return super._preparePipelineContextAsync(context, vs, fs, raw, rawVertex, rawFragment, rebind, null, varyings, key, () => {
        pipeline.sources = { vertex, fragment, rawVertex, rawFragment }
        ready()
      })
    } catch (error) {
      if (current()) throw error
    }
  }
}

/** Called by materials that bind a Mesh block, just before their first use. */
export function prepareWorld(mesh: AbstractMesh) {
  if (!mesh._uniformBuffer?.useUbo || mesh._uniformBuffer.getBuffer()) return
  const engine = mesh.getScene().getEngine()
  if (engine instanceof Renderer) engine.prepareWorld(mesh)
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
  /** Load the procedural material compilers and let flight rebuild its own GPU state on loss. */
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
      requiredFeatures: flight ? ['float32-filterable', 'timestamp-query'] : [],
    },
  })
  let timer: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(Error(`WebGPU did not start within ${startMs / 1000} seconds`)), startMs)
  })
  async function initialize() {
    // Only native WGSL reaches Babylon's backend. Never load CDN compilers.
    const local = { jsPath: '', wasmPath: '' }
    await engine.initAsync(local, local)
    if (engine.isDisposed) return
    engine.maxFramesInFlight = 2
    if (flight) await prepareMaterials(engine)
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
