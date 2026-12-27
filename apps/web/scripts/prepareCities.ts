import { availableParallelism, freemem } from 'node:os'
import { resolve } from 'node:path'
import { Worker } from 'node:worker_threads'

// Keep embedded Vite servers, the CI fixture builds and watch loops cheap.
// The local CLI and the sandbox should get the same packages as npm run build.
export function cityPackages(
  env: NodeJS.ProcessEnv = process.env,
  executable = process.argv[1] ?? '',
) {
  if (env.GRAVITY_PACKAGE_ROADS !== undefined) return env.GRAVITY_PACKAGE_ROADS === '1'
  const lifecycle = env.npm_lifecycle_event
  const direct = (!lifecycle || lifecycle === 'npx') && /(?:^|[\\/])vite(?:\.js)?$/.test(executable)
  return !env.CI && (lifecycle === 'build' || lifecycle === 'dev' || direct)
}

// Each planner owns its own WASM world and a temporary packed copy. Leave
// room for Vite and the browser, even on a developer's small laptop.
export function cityLanes(cores = availableParallelism(), memory = freemem()) {
  return Math.max(1, Math.min(3, cores - 2, Math.floor(memory / (768 * 1024 ** 2))))
}

/** One local server can receive the same request from multiple tabs or
 * predictors. Share the job until the manifest is published, including
 * when a reload interrupts the original HTTP request. */
export function cityQueue(root: string, log: (line: string) => void, lanes = cityLanes()) {
  const script = resolve(root, 'scripts/preparePort.mjs')
  const jobs = new Map<string, Promise<void>>()
  const active = new Set<Worker>()
  const slots = Array.from({ length: lanes }, () => Promise.resolve())
  let next = 0, closed = false
  function prepare({ theme, revision }: { theme: string, revision: string }, coverage?: string) {
    const id = coverage ? revision + '/' + coverage : revision
    const label = theme + (coverage ? ' orbital survey' : ' port')
    const known = jobs.get(id)
    if (known) return known
    const index = next++ % slots.length
    const job = slots[index].then(() => new Promise<void>((done, fail) => {
      if (closed) return fail(Error('City preparation stopped'))
      log('Preparing ' + label + ' once for this flight worker…')
      const worker = new Worker(script, { workerData: { root, revision, coverage } })
      active.add(worker)
      worker.once('error', fail)
      worker.once('exit', code => {
        active.delete(worker)
        if (closed || code) fail(Error('Could not prepare ' + label))
        else {
          log('Prepared ' + label)
          done()
        }
      })
    })).finally(() => jobs.delete(id))
    jobs.set(id, job)
    slots[index] = job.catch(() => {})
    return job
  }
  return {
    prepare,
    close() {
      closed = true
      for (const worker of active) void worker.terminate()
    },
  }
}
