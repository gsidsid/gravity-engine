import type { WebGPUEngine } from '@babylonjs/core/Engines/webgpuEngine.js'

export type Stage = 'vertex' | 'fragment' | 'compute'
export type ShaderJob = { id: number, source: string, stage: Stage }
export type ShaderReply = { id: number, code: string } | { id: number, error: string }
type Ticket = { resolve: (s: string) => void, reject: (e: Error) => void }

/** One worker owns both WASM heaps. Never transfer a GPU object or reuse
 * results across renderer lifetimes. Identical stages in a burst share work. */
export class MaterialCompiler {
  readonly ready: Promise<string>
  private readonly worker: Worker
  private readonly pending = new Map<number, Ticket>()
  private readonly jobs = new Map<string, Promise<string>>()
  private serial = 0
  private stopped?: Error
  private timer?: ReturnType<typeof setTimeout>

  constructor(worker: Worker) {
    this.worker = worker
    this.ready = new Promise((resolve, reject) => this.pending.set(0, { resolve, reject }))
    worker.onmessage = ({ data }: MessageEvent<ShaderReply>) => {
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
    if (this.pending.size) {
      this.timer = setTimeout(() => this.close(Error('Flight shader worker stalled')), 30_000)
    }
  }

  translate(source: string, stage: Stage) {
    if (this.stopped) return Promise.reject<string>(this.stopped)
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
    for (const job of this.pending.values()) job.reject(reason)
    this.pending.clear()
    this.jobs.clear()
  }
}

const compilers = new WeakMap<WebGPUEngine, MaterialCompiler>()

export async function prepareMaterials(engine: WebGPUEngine) {
  const worker = new Worker(new URL('./shader.worker.ts', import.meta.url), { type: 'module', name: 'Flight materials' })
  const compiler = new MaterialCompiler(worker)
  const release = () => {
    compiler.close(Error('Flight material device released'))
    compilers.delete(engine)
  }
  engine.onDisposeObservable.addOnce(release)
  void engine._device.lost.then(release)
  compilers.set(engine, compiler)
  await compiler.ready
}

/** Translate a complete Vulkan shader, including explicit resource bindings. */
export async function compile(engine: WebGPUEngine, source: string, stage: Stage): Promise<string> {
  const compiler = compilers.get(engine)
  if (!compiler) throw Error('This WebGPU device has no material compiler')
  const code = await compiler.translate(source, stage)
  if (compilers.get(engine) !== compiler) throw Error('Flight material device released')
  return code
}
