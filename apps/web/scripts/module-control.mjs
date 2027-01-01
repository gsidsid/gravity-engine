import assert from 'node:assert/strict'

// Inspect the actual WGSL submitted by this device. Ignore descriptors
// with compilation hints, alternate flags or other non-default options.
export function trackModules(device, reuse) {
  const definitions = new Map(), modules = []
  if (globalThis.__telemetry) globalThis.__telemetry.moduleControl = { reuse, modules }
  const create = device.createShaderModule.bind(device)
  device.createShaderModule = desc => {
    if (Object.keys(desc).some(k => k !== 'code' && k !== 'label')) return create(desc)
    const label = desc.label ?? ''
    let set = definitions.get(label)
    if (!set) definitions.set(label, set = new Map())
    const id = modules.length + 1
    const same = set.get(desc.code)
    const row = { id, label, chars: desc.code.length, first: same?.id ?? id, at: performance.now() }
    modules.push(row)
    if (same?.module) return same.module
    const module = create(desc)
    row.created = performance.now()
    if (!same) set.set(desc.code, { id, module: reuse ? module : undefined })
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
  const hook = 'engine.maxFramesInFlight = 2'
  return {
    name: 'flight-module-control', enforce: 'pre',
    transform(source, id) {
      if (!id.replaceAll('\\', '/').endsWith('/src/gpu/device.ts')) return
      assert.equal(source.split(hook).length, 2, 'Missing device hook')
      return source.replace(hook, () => `;(${trackModules})(engine._device, ${mode === 'reuse'})\n  ${hook}`)
    },
    generateBundle(_options, bundle) {
      assert(Object.values(bundle).some(chunk => chunk.code?.includes('moduleControl')), 'Missing module trial')
    },
  }
}
