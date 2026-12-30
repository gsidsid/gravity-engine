import assert from 'node:assert/strict'

// Keep exact text keys in this one-device diagnostic only. Two materials can
// have different defines, vertex layouts and pipelines but identical WGSL.
// Page timestamps include queueing, browser dispatch and worker scheduling.
export function trackModules(device, worker, reuse) {
  const pending = new Map(), inputs = new Map(), outputs = new Map()
  const jobs = [], modules = []
  if (globalThis.__telemetry) globalThis.__telemetry.moduleControl = { reuse, jobs, modules }
  const post = worker.postMessage.bind(worker)
  worker.postMessage = function (job, ...rest) {
    const { id, stage, source } = job, key = stage + '\n' + source
    if (!inputs.has(key)) inputs.set(key, id)
    const row = { id, stage, source: inputs.get(key), chars: source.length, at: performance.now() }
    jobs.push(row)
    pending.set(id, row)
    post(job, ...rest)
  }
  worker.addEventListener('message', ({ data: { id, code } }) => {
    const job = pending.get(id)
    if (!job) return
    job.received = performance.now()
    pending.delete(id)
    if (!code) return
    if (!outputs.has(code)) outputs.set(code, { job })
    job.output = outputs.get(code).job.id
    job.wgsl = code.length
  })
  const create = device.createShaderModule.bind(device)
  device.createShaderModule = desc => {
    const same = outputs.get(desc.code)
    // Only the ordinary material stages. Any descriptor with explicit hints
    // or other compilation options gets a fresh module as usual.
    if (!same || desc.label !== same.job.stage || Object.keys(desc).some(k => k !== 'code' && k !== 'label'))
      return create(desc)
    const id = modules.length + 1
    const row = { id, job: same.job.id, first: same.first ?? id, at: performance.now() }
    modules.push(row)
    if (reuse && same.module) return same.module
    const module = create(desc)
    row.created = performance.now()
    same.first ??= id
    same.module ??= module
    const info = module.getCompilationInfo.bind(module)
    module.getCompilationInfo = () => {
      const validation = info()
      validation.then(() => { row.checked ??= performance.now() }, () => {})
      return validation
    }
    return module
  }
}

export function moduleControl(mode) {
  assert(['audit', 'reuse'].includes(mode), 'Use --module-control audit or reuse')
  const hook = 'const compiler = new MaterialCompiler(worker)'
  return {
    name: 'flight-module-control', enforce: 'pre',
    transform(source, id) {
      if (!id.replaceAll('\\', '/').endsWith('/src/gpu/shader.ts')) return
      assert.equal(source.split(hook).length, 2, 'Missing flight compiler hook')
      return source.replace(hook, () => `;(${trackModules})(device, worker, ${mode === 'reuse'})\n  ${hook}`)
    },
    generateBundle(_options, bundle) {
      assert(Object.values(bundle).some(chunk => chunk.code?.includes('moduleControl')), 'Missing module trial')
    },
  }
}
