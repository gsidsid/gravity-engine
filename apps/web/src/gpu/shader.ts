import type { WebGPUEngine } from '@babylonjs/core/Engines/webgpuEngine.js'

export type Stage = 'vertex' | 'fragment' | 'compute'
export type ShaderJob = { id: number, source: string, stage: Stage }
export type ShaderReply = { ready: true } | { failed: string } | { id: number, code: string } | { id: number, error: string }
type Ticket = { resolve: (s: string) => void, reject: (e: Error) => void }

/** One worker owns both WASM heaps. Never transfer a GPU object or reuse
 * results across renderer lifetimes. Identical stages in a burst share work. */
export class MaterialCompiler {
  readonly ready: Promise<void>
  private startup?: { resolve: () => void, reject: (e: Error) => void }
  private readonly worker: Worker
  private readonly pending = new Map<number, Ticket>()
  private readonly jobs = new Map<string, Promise<string>>()
  private serial = 0
  private stopped?: Error
  private timer?: ReturnType<typeof setTimeout>

  constructor(worker: Worker) {
    this.worker = worker
    this.ready = new Promise((resolve, reject) => { this.startup = { resolve, reject } })
    worker.onmessage = ({ data }: MessageEvent<ShaderReply>) => {
      if ('failed' in data) return this.close(Error(data.failed))
      if ('ready' in data) {
        this.startup?.resolve()
        this.startup = undefined
        this.watch()
        return
      }
      const job = this.pending.get(data.id)
      if (!job) return
      this.pending.delete(data.id)
      if ('error' in data) job.reject(Error(data.error))
      else job.resolve(data.code)
      this.watch()
    }
    worker.onerror = e => this.close(Error(e.message || 'Could not load the flight shader worker'))
    worker.onmessageerror = () => this.close(Error('Unreadable shader worker response'))
    this.watch()
  }

  // An Emscripten loader may never resolve on a missing or invalid WASM file.
  // Limit lack of progress, not the total duration of a long queue.
  private watch() {
    clearTimeout(this.timer)
    if (this.startup || this.pending.size) {
      this.timer = setTimeout(() => this.close(Error('Flight shader worker stalled')), 30_000)
    }
  }

  translate(source: string, stage: Stage): Promise<string> {
    if (this.stopped) return Promise.reject<string>(this.stopped)
    if (this.startup) return this.ready.then(() => this.translate(source, stage))
    const key = stage + '\n' + source
    const current = this.jobs.get(key)
    if (current) return current
    const id = ++this.serial
    const result = new Promise<string>((resolve, reject) => {
      this.pending.set(id, { resolve, reject })
      if (this.pending.size === 1) this.watch()
      this.worker.postMessage({ id, source, stage } satisfies ShaderJob)
    }).finally(() => {
      this.jobs.delete(key)
      if (this.pending.delete(id)) this.watch()
    })
    this.jobs.set(key, result)
    return result
  }

  close(reason: Error) {
    if (this.stopped) return
    this.stopped = reason
    this.worker.terminate()
    clearTimeout(this.timer)
    this.startup?.reject(reason)
    this.startup = undefined
    for (const job of this.pending.values()) job.reject(reason)
    this.pending.clear()
    this.jobs.clear()
  }
}

const compilers = new WeakMap<WebGPUEngine, { device: GPUDevice, compiler: MaterialCompiler }>()

export async function prepareMaterials(engine: WebGPUEngine) {
  const device = engine._device, previous = compilers.get(engine)
  if (previous && previous.device === device) return previous.compiler.ready
  previous?.compiler.close(Error('Flight material device replaced'))
  const worker = new Worker(new URL('./shader.worker.ts', import.meta.url), { type: 'module', name: 'Flight materials' })
  const compiler = new MaterialCompiler(worker)
  compilers.set(engine, { device, compiler })
  const release = (reason: Error) => {
    compiler.close(reason)
    if (compilers.get(engine)?.compiler === compiler) compilers.delete(engine)
  }
  engine.onDisposeObservable.addOnce(() => release(Error('Flight material device released')))
  void device.lost.then(info => release(Error(`WebGPU device lost (${info.reason}): ${info.message}`)))
  await compiler.ready
}

/** Translate a complete Vulkan shader, including explicit resource bindings. */
export async function compile(engine: WebGPUEngine, source: string, stage: Stage): Promise<string> {
  const session = compilers.get(engine)
  if (!session || session.device !== engine._device) throw Error('This WebGPU device has no material compiler')
  const code = await session.compiler.translate(source, stage)
  if (session.device !== engine._device || compilers.get(engine) !== session) throw Error('Flight material device released')
  return code
}
