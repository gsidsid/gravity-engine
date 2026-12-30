// Playwright observer, installed before application startup. These peaks describe
// all native pipelines requested, including warm-ups. They do not count draws.
// A higher limit on an M-series adapter must not hide a baseline incompatibility.
export function watchLayouts(verbose = false, page = window) {
  const baseline = {
    maxVertexBuffers: 8, maxVertexAttributes: 16, maxVertexBufferArrayStride: 2048,
    maxInterStageShaderVariables: 16, maxColorAttachments: 8, maxBindGroups: 4,
    maxColorAttachmentBytesPerSample: 32,
    maxSampledTexturesPerShaderStage: 16, maxSamplersPerShaderStage: 16,
    maxStorageBuffersPerShaderStage: 8, maxStorageTexturesPerShaderStage: 4,
    maxUniformBuffersPerShaderStage: 12,
  }
  const peaks = Object.fromEntries(Object.keys(baseline).map(k => [k, 0]))
  const report = page.layoutReport = {
    baseline, peaks, exceedsBaseline: [], exceedsDevice: [], granted: [],
    aboveBaselineTargets: [], unknownFormats: [],
    render: 0, compute: 0, implicitLayouts: 0, implicitBounds: {}, unknownInterfaces: 0, unknownGroups: 0,
    ...(verbose ? { pipelines: [] } : {}),
  }
  if (!page.navigator.gpu) return
  const { GPUDevice } = page
  const devices = new WeakSet(), groups = new WeakMap(), layouts = new WeakMap(), stages = new WeakMap()
  const resources = [
    'maxSampledTexturesPerShaderStage', 'maxSamplersPerShaderStage',
    'maxStorageBuffersPerShaderStage', 'maxStorageTexturesPerShaderStage', 'maxUniformBuffersPerShaderStage',
  ]
  const resourcesByModule = new WeakMap()
  function watch(name, after) {
    const native = GPUDevice.prototype[name]
    GPUDevice.prototype[name] = function (options) {
      const result = native.call(this, options)
      after(this, result, options)
      return result
    }
  }

  // WebGPU § Color Target State charges output bytes per sample in slot order.
  // Component alignment and byte cost differ from texture allocation size.
  const colors = new Map()
  function formats(alignment, bytes, names) {
    for (const format of names.split(' ')) colors.set(format, { alignment, bytes })
  }
  formats(1, 1, 'r8unorm r8snorm r8uint r8sint')
  formats(1, 2, 'rg8unorm rg8snorm rg8uint rg8sint')
  formats(1, 4, 'rgba8uint rgba8sint')
  formats(1, 8, 'rgba8unorm rgba8unorm-srgb rgba8snorm bgra8unorm bgra8unorm-srgb')
  formats(2, 2, 'r16float r16uint r16sint r16unorm r16snorm')
  formats(2, 4, 'rg16float rg16uint rg16sint rg16unorm rg16snorm')
  formats(2, 8, 'rgba16float rgba16uint rgba16sint rgba16unorm rgba16snorm')
  formats(4, 4, 'r32float r32uint r32sint')
  formats(4, 8, 'rg32float rg32uint rg32sint rgb10a2unorm rgb10a2uint rg11b10ufloat')
  formats(4, 16, 'rgba32float rgba32uint rgba32sint')
  function colorBytes(targets) {
    let size = 0
    for (const target of targets) {
      if (!target) continue
      const cost = colors.get(target.format)
      if (!cost) {
        if (!report.unknownFormats.includes(target.format)) report.unknownFormats.push(target.format)
        continue
      }
      size = Math.ceil(size / cost.alignment) * cost.alignment + cost.bytes
    }
    return size
  }

  // Preserve lightweight summaries only, never live resources or shader bodies.
  // The shader interface is needed because inter-stage slots are not named
  // in the render pipeline descriptor. Handle both direct and struct IO.
  watch('createShaderModule', (_, module, { code, label }) => {
    // Implicit layouts are opaque to the JS API. Count module declarations
    // separately as upper bounds, as an entry point may use only a subset.
    const bindings = /((?:@\w+\s*\([^)]*\)\s*)+)var(?:\s*<\s*(\w+)[^>]*>)?\s+\w+\s*:\s*(\w+)/g
    const bounds = { maxBindGroups: 0 }
    for (const [, annotations, address, type] of code.matchAll(bindings)) {
      const group = /@group\(\s*(\d+)/.exec(annotations)
      if (!group) continue
      bounds.maxBindGroups = Math.max(bounds.maxBindGroups, +group[1] + 1)
      const key = address === 'storage' ? resources[2] : address === 'uniform' ? resources[4] :
        type.startsWith('texture_storage') ? resources[3] : type.startsWith('texture_') ? resources[0] :
        type.startsWith('sampler') ? resources[1] : undefined
      if (key) bounds[key] = (bounds[key] ?? 0) + 1
    }
    resourcesByModule.set(module, bounds)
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
      // WebGPU's inter-stage validation charges certain fragment built-ins
      // against the variable count. The position built-in is free.
      const system = /@builtin\(\s*(front_facing|sample_index|sample_mask|primitive_index|subgroup_invocation_id|subgroup_size)\s*\)/g
      const builtins = stage === 'fragment' ? (varyings.match(system)?.length ?? 0) : 0
      const clip = /@builtin\(\s*clip_distances\s*\)[^:]*:\s*array<\s*f32,\s*(\d+)/.exec(varyings)
      const clipSlots = clip ? Math.ceil(+clip[1] / 4) : 0
      const signature = { slots: slots + clipSlots, count: locations.length + builtins + clipSlots, label }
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

  function pipeline(device, _, { label, layout, vertex, fragment, compute, primitive }) {
    if (!devices.has(device)) {
      devices.add(device)
      report.granted.push(Object.fromEntries(Object.keys(baseline).map(k => [k, device.limits[k]])))
    }
    const usage = { ...layouts.get(layout) }
    if (layout === 'auto') {
      report.implicitLayouts++
      for (const stage of [vertex, fragment, compute]) {
        if (!stage) continue
        const bounds = resourcesByModule.get(stage.module)
        if (!bounds) { report.unknownGroups++; continue }
        for (const [key, n] of Object.entries(bounds))
          report.implicitBounds[key] = Math.max(report.implicitBounds[key] ?? 0, n)
      }
    } else if (!layouts.has(layout)) report.unknownGroups++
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
      usage.maxInterStageShaderVariables = Math.max(
        v?.slots ?? 0, (v?.count ?? 0) + Number(primitive?.topology === 'point-list'), f?.count ?? 0,
      )
      const targets = fragment?.targets ?? []
      usage.maxColorAttachments = targets.length
      const bytes = colorBytes(targets)
      usage.maxColorAttachmentBytesPerSample = bytes
      if (bytes > baseline.maxColorAttachmentBytesPerSample)
        report.aboveBaselineTargets.push({ label, bytes, formats: targets.map(t => t?.format ?? null) })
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

export function layoutIssues(report) {
  const issues = report.exceedsDevice.map(key => key + ' exceeds the granted device limit')
  for (const key of report.exceedsBaseline) {
    if (key !== 'maxColorAttachmentBytesPerSample' && !report.exceedsDevice.includes(key))
      issues.push(key + ' exceeds the core WebGPU limit')
  }
  if (report.unknownInterfaces) issues.push('Unmeasured stage interfaces: ' + report.unknownInterfaces)
  if (report.unknownGroups) issues.push('Unmeasured bind groups: ' + report.unknownGroups)
  for (const format of report.unknownFormats) issues.push('Unknown WebGPU color target format ' + format)
  for (const { label, bytes, formats } of report.aboveBaselineTargets) {
    // probeLevels selects two groups of three on 32-byte devices. The wide
    // pipeline still counts toward the raw peak and the granted device limit.
    if (label === 'Observation levels' && formats.length === 6 && formats.every(f => f === 'rgba8unorm')) continue
    issues.push((label || 'Render pipeline') + ' requires ' + bytes + ' color attachment bytes per sample')
  }
  return issues
}
