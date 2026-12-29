// Playwright observer, installed before application startup. These peaks describe
// all native pipelines requested, including warm-ups. They do not count draws.
// A higher limit on an M-series adapter must not hide a baseline incompatibility.
export function watchLayouts(verbose = false) {
  const baseline = {
    maxVertexBuffers: 8, maxVertexAttributes: 16, maxVertexBufferArrayStride: 2048,
    maxInterStageShaderVariables: 16, maxColorAttachments: 8, maxBindGroups: 4,
    maxSampledTexturesPerShaderStage: 16, maxSamplersPerShaderStage: 16,
    maxStorageBuffersPerShaderStage: 8, maxStorageTexturesPerShaderStage: 4,
    maxUniformBuffersPerShaderStage: 12,
  }
  const peaks = Object.fromEntries(Object.keys(baseline).map(k => [k, 0]))
  const report = window.layoutReport = {
    baseline, peaks, exceedsBaseline: [], exceedsDevice: [], granted: [],
    render: 0, compute: 0, implicitLayouts: 0, unknownInterfaces: 0, unknownGroups: 0,
    ...(verbose ? { pipelines: [] } : {}),
  }
  if (!navigator.gpu) return
  const devices = new WeakSet(), groups = new WeakMap(), layouts = new WeakMap(), stages = new WeakMap()
  function watch(name, after) {
    const native = GPUDevice.prototype[name]
    GPUDevice.prototype[name] = function (options) {
      const result = native.call(this, options)
      after(this, result, options)
      return result
    }
  }

  // Preserve lightweight summaries only, never live resources or shader bodies.
  // The shader interface is needed because inter-stage slots are not named
  // in the render pipeline descriptor. Handle both direct and struct IO.
  watch('createShaderModule', (_, module, { code, label }) => {
    const signatures = new Map()
    for (const match of code.matchAll(/@(vertex|fragment)\s+fn\s+(\w+)\s*\(/g)) {
      const [, stage, entry] = match
      const header = code.slice(match.index + match[0].length, code.indexOf('{', match.index))
      const [params, output] = header.split('->')
      const args = params.slice(0, params.lastIndexOf(')'))
      function fields(text) {
        if (!text) return ''
        const names = text.includes('@') ? [] : (text.match(/\b\w+\b/g) ?? [])
        // Some native shaders mix a structure with direct built-ins.
        for (const [, name] of text.matchAll(/:\s*(\w+)/g)) names.push(name)
        let body = text
        for (const name of new Set(names)) {
          if (/^(?:vec[234]|mat[234]|[iuf]32)/.test(name)) continue
          const decl = new RegExp('\\bstruct\\s+' + name + '\\s*\\{([^}]*)\\}').exec(code)
          if (decl) body += '\n' + decl[1]
        }
        return body
      }
      const varyings = fields(stage === 'vertex' ? output : args)
      const locations = [...varyings.matchAll(/@location\(\s*(\d+)/g)].map(m => +m[1])
      const slots = locations.length ? Math.max(...locations) + 1 : 0
      const signature = { slots, label }
      if (verbose && stage === 'vertex') signature.inputs = [...fields(args)
        .matchAll(/@location\(\s*(\d+)\w*\s*\)\s*(?:@\w+\([^)]*\)\s*)*(\w+)/g)]
        .map(([, index, name]) => [+index, name.replace(/_param$/, '')])
      signatures.set(entry, signature)
    }
    if (signatures.size) stages.set(module, signatures)
  })
  function signature(stage) {
    const all = stages.get(stage.module)
    return all?.get(stage.entryPoint ?? 'main') ?? (all?.size === 1 ? all.values().next().value : undefined)
  }

  // Count the visibility of actual binding layouts, rather than counting
  // sampler expressions or guessing resource usage from shader names.
  const resources = [
    'maxSampledTexturesPerShaderStage', 'maxSamplersPerShaderStage',
    'maxStorageBuffersPerShaderStage', 'maxStorageTexturesPerShaderStage', 'maxUniformBuffersPerShaderStage',
  ]
  watch('createBindGroupLayout', (_, group, { entries }) => {
    const perStage = [0, 1, 2].map(() => Array(resources.length).fill(0))
    for (const item of entries) {
      const kind = item.texture ? 0 : item.sampler ? 1 : item.storageTexture ? 3 :
        item.buffer ? (item.buffer.type ?? 'uniform') === 'uniform' ? 4 : 2 : -1
      if (kind < 0) { report.unknownGroups++; continue }
      for (let s = 0; s < 3; s++) if (item.visibility & (1 << s)) perStage[s][kind]++
    }
    groups.set(group, perStage)
  })
  watch('createPipelineLayout', (_, layout, { bindGroupLayouts }) => {
    const total = [0, 1, 2].map(() => Array(resources.length).fill(0))
    for (const group of bindGroupLayouts) {
      if (!group) continue
      const perStage = groups.get(group)
      if (!perStage) { report.unknownGroups++; continue }
      for (let s = 0; s < 3; s++) for (let i = 0; i < resources.length; i++) total[s][i] += perStage[s][i]
    }
    const usage = { maxBindGroups: bindGroupLayouts.length }
    for (let i = 0; i < resources.length; i++) usage[resources[i]] = Math.max(total[0][i], total[1][i], total[2][i])
    layouts.set(layout, usage)
  })

  function pipeline(device, _, { label, layout, vertex, fragment }) {
    if (!devices.has(device)) {
      devices.add(device)
      report.granted.push(Object.fromEntries(Object.keys(baseline).map(k => [k, device.limits[k]])))
    }
    const usage = { ...layouts.get(layout) }
    if (layout === 'auto') report.implicitLayouts++
    else if (!layouts.has(layout)) report.unknownGroups++
    let inputs
    if (vertex) {
      report.render++
      const buffers = vertex.buffers ?? []
      let count = 0, locations = 0, stride = 0
      for (const buffer of buffers) {
        if (!buffer) continue
        stride = Math.max(stride, buffer.arrayStride)
        for (const attribute of buffer.attributes) {
          count++
          locations = Math.max(locations, attribute.shaderLocation + 1)
        }
      }
      const v = signature(vertex), f = fragment && signature(fragment)
      if (!v || (fragment && !f)) report.unknownInterfaces++
      inputs = v?.inputs
      usage.maxVertexBuffers = buffers.length
      usage.maxVertexAttributes = Math.max(count, locations)
      usage.maxVertexBufferArrayStride = stride
      usage.maxInterStageShaderVariables = Math.max(v?.slots ?? 0, f?.slots ?? 0)
      usage.maxColorAttachments = fragment?.targets.length ?? 0
    } else report.compute++
    for (const [key, n] of Object.entries(usage)) {
      peaks[key] = Math.max(peaks[key], n)
      if (n > baseline[key] && !report.exceedsBaseline.includes(key)) report.exceedsBaseline.push(key)
      if (n > device.limits[key] && !report.exceedsDevice.includes(key)) report.exceedsDevice.push(key)
    }
    if (verbose) report.pipelines.push({
      label, inputs, usage,
      buffers: vertex?.buffers?.map(b => b && ({
        arrayStride: b.arrayStride, stepMode: b.stepMode,
        attributes: b.attributes.map(({ format, offset, shaderLocation }) => ({ format, offset, shaderLocation })),
      })),
    })
  }
  for (const type of ['Render', 'Compute']) {
    watch('create' + type + 'Pipeline', pipeline)
    watch('create' + type + 'PipelineAsync', pipeline)
  }
}
