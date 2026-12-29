// Playwright injection for the production port tests. The probes watch commands
// actually submitted to the GPU, including reused render bundles. They never
// change a shader, a bind group, or any data passed into the application.
export function observeFlightGPU(mode = false) {
  const berth = mode === true
  const contact = mode === 'contact' && (window.contactProof = {
    launch: {}, live: {}, losses: 0, errors: [], timeline: [], timeOrigin: performance.timeOrigin, submissions: 0,
  })
  function event(kind, extra = {}) {
    const canvas = document.querySelector('#space')
    const { state, launch, terrain, shadows } = canvas?.dataset ?? {}
    contact.timeline.push({ kind, ms: Math.round(performance.now()), state, launch, terrain, shadows,
      submission: contact.submissions, visibility: document.visibilityState, ...extra })
  }
  if (!navigator.gpu) throw Error('WebGPU unavailable')
  const modules = new WeakMap(), pipelines = new WeakMap(), recording = new WeakMap()
  const encoders = new WeakMap(), commands = new WeakMap(), groups = new WeakMap(), bytes = new WeakMap()
  const watched = new Set(['room', 'inside', 'airflow', 'jets', 'settling', 'thrust', 'drift', 'warning',
    'bearing', 'beam', 'airJets', 'airWakeFlow', 'airWind', 'creepAt'])
  const round = (n, stride) => Math.ceil(n / stride) * stride
  // WGSL layout in four-byte units. Babylon compiles these parameters into
  // named uniform blocks. Respect explicit padding from the shader compiler.
  function uniformBlocks(source) {
    source = source.replace(/\/\/.*|\/\*[\s\S]*?\*\//g, '')
    const structs = new Map(), aliases = new Map(), layouts = new Map()
    // Tint emits named array types (e.g. warning : Arr) for the packed
    // warning lamps and air-jet streams. Follow aliases before aligning them.
    for (const [, name, target] of source.matchAll(/\balias\s+(\w+)\s*=\s*([^;]+);/g))
      aliases.set(name, target.replace(/\s/g, ''))
    for (const [, name, body] of source.matchAll(/\bstruct\s+(\w+)\s*\{([^}]*)\}/g)) structs.set(name, body)
    function layout(type) {
      if (aliases.has(type)) return layout(aliases.get(type))
      const scalar = /^(?:f32|u32|i32)$/.test(type)
      if (scalar) return { align: 1, size: 1 }
      const vector = /^vec([234])(?:[fui]|<[fui]32>)$/.exec(type)
      if (vector) return { align: +vector[1] === 3 ? 4 : +vector[1], size: +vector[1] }
      const matrix = /^mat([234])x([234])(?:f|<f32>)$/.exec(type)
      if (matrix) {
        const align = +matrix[2] === 2 ? 2 : 4
        return { align, size: +matrix[1] * align }
      }
      const array = /^array<(.+),(\d+)[ui]?>$/.exec(type)
      if (array) {
        const item = layout(array[1])
        return item && { align: item.align, size: +array[2] * round(item.size, item.align) }
      }
      if (layouts.has(type)) return layouts.get(type)
      const body = structs.get(type)
      if (!body) return
      let start = 0, depth = 0, size = 0, align = 1
      const fields = []
      for (let i = 0; i <= body.length; i++) {
        if (body[i] === '<') depth++
        if (body[i] === '>') depth--
        if (depth || (i < body.length && body[i] !== ',')) continue
        const item = body.slice(start, i).trim()
        start = i + 1
        if (!item) continue
        const match = /(\w+)\s*:\s*([^:]+)$/.exec(item)
        if (!match) return
        const nested = layout(match[2].replace(/\s/g, ''))
        if (!nested) return
        const alignment = Number(/@align\((\d+)/.exec(item)?.[1]) / 4 || nested.align
        const length = Number(/@size\((\d+)/.exec(item)?.[1]) / 4 || nested.size
        align = Math.max(align, alignment)
        size = round(size, alignment)
        const key = match[1].replace(/_\d+$/, '')
        if (watched.has(key)) fields.push({ key, offset: size, size: nested.size })
        if (nested.fields) for (const f of nested.fields) fields.push({ ...f, offset: f.offset + size })
        size += length
      }
      const result = { align, size: round(size, align), fields }
      layouts.set(type, result)
      return result
    }
    const blocks = []
    const resource = /((?:@\w+\(\s*\d+[ui]?\s*\)\s*)+)var\s*<\s*uniform\s*>\s*\w+\s*:\s*(\w+)/g
    for (const [, attrs, type] of source.matchAll(resource)) {
      const fields = layout(type)?.fields
      if (!fields?.length) continue
      const group = +/@group\(\s*(\d+)/.exec(attrs)?.[1], binding = +/@binding\(\s*(\d+)/.exec(attrs)?.[1]
      if (Number.isInteger(group) && Number.isInteger(binding)) blocks.push({ group, binding, fields })
    }
    return blocks
  }

  // Obtain bytes from the exact range issued to the queue. Offsets are in
  // elements for typed arrays, in bytes for ArrayBuffer and DataView.
  function upload(buffer, offset, data, at = 0, count) {
    const step = data.BYTES_PER_ELEMENT ?? 1
    const start = at * step, length = count === undefined ? data.byteLength - start : count * step
    if (!length || length % 4) return
    const source = new Uint8Array(data.buffer ?? data, (data.byteOffset ?? 0) + start, length)
    if ((buffer.usage & GPUBufferUsage.VERTEX) && length <= 65536 && !(length % 64) && !(source.byteOffset % 4))
      window.berthPoses(new Float32Array(source.buffer, source.byteOffset, length / 4))
    if (!(buffer.usage & GPUBufferUsage.UNIFORM) || buffer.size > (1 << 20)) return
    let copy = bytes.get(buffer)
    if (!copy) bytes.set(buffer, copy = new Uint8Array(buffer.size))
    copy.set(source, offset)
  }
  function observe(proto, name, inspect) {
    const original = proto[name]
    proto[name] = function (...args) {
      const result = original.apply(this, args)
      inspect(this, result, ...args)
      return result
    }
  }
  observe(GPUAdapter.prototype, 'requestDevice', (_, result) => result.then(device => {
    const info = device.adapterInfo
    const stats = contact || (berth ? window.berthProbe : window.portDraws)
    stats.adapter = { vendor: info.vendor, architecture: info.architecture, software: info.isFallbackAdapter }
    if (contact) {
      event('device')
      window.drainContact = async () => {
        if (!contact.losses) {
          try {
            await device.queue.onSubmittedWorkDone()
            event('drained')
          } catch (error) {
            event('drain failed', { message: String(error) })
            contact.errors.push(String(error))
          }
        }
        await new Promise(resolve => setTimeout(resolve, 0))
      }
    }
    device.addEventListener('uncapturederror', e => {
      if (contact && contact.errors.length < 10) {
        contact.errors.push(e.error.message)
        event('uncaptured', { type: e.error.constructor.name, message: e.error.message })
      }
      console.error('WebGPU validation', e.error.message)
    })
    device.lost.then(info => {
      if (contact) event('lost', {
        reason: info.reason, message: info.message, lastTerrain: contact.lastTerrain,
        launchDraws: { ...contact.launch }, liveDraws: { ...contact.live },
      })
      if (info.reason === 'destroyed') return
      if (contact) contact.losses++
      console.error('WebGPU device lost', info.message)
    })
  }, error => {
    if (!contact) return
    contact.errors.push(String(error))
    event('device rejected', { message: String(error) })
  }))
  if (berth) {
    observe(GPUQueue.prototype, 'writeBuffer', (_, __, ...args) => upload(...args))
    observe(GPUDevice.prototype, 'createBindGroup', (_, group, { entries }) => {
      const refs = new Map()
      for (const { binding, resource } of entries) if (resource.buffer?.usage & GPUBufferUsage.UNIFORM)
        refs.set(binding, { buffer: resource.buffer, offset: resource.offset ?? 0 })
      if (refs.size) groups.set(group, refs)
    })
  }
  observe(GPUDevice.prototype, 'createShaderModule', (_, module, { code }) => {
    if (contact) {
      // Defines have been consumed. Inspect the two climate functions in
      // the translated pipeline, independent of the selected destination.
      if (code.includes('@vertex')) {
        if (/\bcontactBounds\w*\s*:/.test(code) && /\bcontactShare\w*\s*:/.test(code))
          modules.set(module, 'contact')
      } else if (code.includes('@fragment') && code.includes('glacial')) {
        const annual = /\bfn\s+yearly\w*\s*\([^{}]*\{([^}]*)\}/.exec(code)?.[1]
        const ice = /\bfn\s+glacial\w*\s*\([^{}]*\{([^}]*)\}/.exec(code)?.[1]
        if (annual && ice) {
          const warm = /\b277\.5/.test(annual)
          const bare = /\breturn\s+0(?:\.0*)?f?\s*;/.test(ice)
          const kind = warm && bare ? 'warm' : !warm && bare ? 'temperate' :
            !warm && ice.includes('smoothstep') ? 'general' : 'undecoded'
          modules.set(module, kind)
          if (kind === 'undecoded') contact.climate = { annual, ice }
        }
      }
    } else if (berth) {
      // Skip all stages which cannot use one of the measured effects.
      if (/(\broom|\bbearing|\bairJets|\bcreepAt)(?:_\d+)?\s*:/.test(code))
        modules.set(module, uniformBlocks(code))
    } else {
      // PORT_FACE adds the portFace attribute. CITY_COVER adds the rooftop
      // survey samplers. Shader preprocessor defines are gone by this stage.
      modules.set(module, { port: /\bportFace\b|\bportFace_\d+\b/.test(code), city: /\bcity(?:Roofs|Survey)Texture/.test(code) })
    }
  })
  function linked(pipeline, { vertex, fragment }) {
    const a = modules.get(vertex.module), b = modules.get(fragment?.module)
    if (contact) {
      if (a === 'contact' && fragment?.targets.length) {
        const key = (b ?? 'undecoded') + (fragment.targets[3] ? ' camera' : ' cube')
        pipelines.set(pipeline, key)
      }
    } else if (berth) {
      const blocks = [...a ?? [], ...b ?? []]
      if (blocks.length) pipelines.set(pipeline, blocks)
    } else if (a?.port) {
      pipelines.set(pipeline, b?.city ? 'daylight' : 'ports')
      window.portDraws.linked++
    }
  }
  observe(GPUDevice.prototype, 'createRenderPipeline', (_, result, description) => linked(result, description))
  observe(GPUDevice.prototype, 'createRenderPipelineAsync', (_, promise, description) =>
    promise.then(result => linked(result, description), () => {}))

  function list(encoder) {
    let entries = encoders.get(encoder)
    if (!entries) encoders.set(encoder, entries = [])
    return entries
  }
  function state(pass) {
    let value = recording.get(pass)
    if (!value) recording.set(pass, value = { encoder: pass, bound: [] })
    return value
  }
  observe(GPUCommandEncoder.prototype, 'beginRenderPass', (encoder, pass) => { state(pass).encoder = encoder })
  for (const proto of [GPURenderPassEncoder.prototype, GPURenderBundleEncoder.prototype]) {
    observe(proto, 'setPipeline', (pass, _, pipeline) => { state(pass).pipeline = pipelines.get(pipeline) })
    if (berth) observe(proto, 'setBindGroup', (pass, _, index, group, offsets, start = 0, count) => {
      const entries = groups.get(group)
      if (!entries || !offsets?.length) {
        state(pass).bound[index] = entries
        return
      }
      // Dynamic uniform buffer offsets are supplied in binding-number order.
      const moved = new Map(entries)
      const keys = [...entries.keys()].sort((a, b) => a - b)
      keys.slice(0, count ?? offsets.length).forEach((key, j) => {
        const r = entries.get(key)
        moved.set(key, { buffer: r.buffer, offset: r.offset + offsets[start + j] })
      })
      state(pass).bound[index] = moved
    })
    for (const name of ['draw', 'drawIndexed']) observe(proto, name, (pass, _, count, instances = 1) => {
      if (!count || !instances) return
      const { encoder, pipeline, bound } = state(pass)
      if (contact) {
        if (pipeline && name === 'drawIndexed' && count > 3) list(encoder).push(pipeline)
      } else if (!berth) list(encoder).push(pipeline)
      else if (pipeline) list(encoder).push({ pipeline, bound: bound.slice() })
    })
  }
  observe(GPURenderPassEncoder.prototype, 'executeBundles', (pass, _, bundles) => {
    for (const bundle of bundles) for (const entry of commands.get(bundle) ?? []) list(state(pass).encoder).push(entry)
  })
  for (const proto of [GPUCommandEncoder.prototype, GPURenderBundleEncoder.prototype])
    observe(proto, 'finish', (encoder, result) => commands.set(result, list(encoder)))
  observe(GPUQueue.prototype, 'submit', (_, __, submitted) => {
    if (contact) contact.submissions++
    for (const cmd of submitted) for (const item of commands.get(cmd) ?? []) {
      if (contact) {
        const counters = document.querySelector('#space')?.dataset.state === 'ready' ? contact.live : contact.launch
        if (!counters[item]) event('first draw', { pass: item })
        contact.lastTerrain = { ms: Math.round(performance.now()), pass: item, submission: contact.submissions }
        counters[item] = (counters[item] ?? 0) + 1
      } else if (!berth) {
        const stats = window.portDraws
        stats.issued++
        if (item) stats[item]++
      } else if (window.berthProbe.started) {
        const values = {}
        for (const block of item.pipeline) {
          const ref = item.bound[block.group]?.get(block.binding)
          const data = ref && bytes.get(ref.buffer)
          if (!data) continue
          for (const { key, offset, size } of block.fields) {
            const at = ref.offset + offset * 4
            if (at + size * 4 <= data.byteLength) values[key] = new Float32Array(data.buffer, at, size)
          }
        }
        window.berthDraw(values)
      }
    }
  })
}
