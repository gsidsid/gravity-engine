// Inject before Babylon. All arms render the same draws in the same order.
// Track intervals, never infer the faulting draw from the last issued draw.
export function witness(arm, gpuCheckpoint) {
  const now = () => performance.now()
  const report = window.__fault = { arm, origin: performance.timeOrigin, frames: [], groups: [],
    programs: [], retirements: [], events: [], operations: 0, retired: 0, errors: [] }
  const mark = (event, detail) => {
    const m = { event, detail, ms: now(), frame: report.frames.length, through: report.operations, retired: report.retired }
    report.events.push(m)
    window.__faultMark?.(m)
  }
  const fail = error => {
    if (!report.errors.length) mark('failure', String(error))
    if (report.errors.length < 4) report.errors.push(String(error))
  }
  let after = window.__afterFlightFrame, device, boundary, finish
  const leave = f => {
    const { planetScene: land, canvas } = f
    boundary?.('frame')
    const frame = { ms: now(), through: report.operations, retired: report.retired,
      ready: canvas.dataset.state === 'ready', covered: !!land?.auditTiles?.covered,
      whole: !!land?.whole, lighting: !!f.lumen?.web?.usable, shadows: canvas.dataset.shadows, scene: canvas.dataset.scenery,
      restored: !!window.__live?.restore?.received }
    report.frames.push(frame)
    if (!report.errors.length) mark('frame', frame)
    return after?.(f)
  }
  Object.defineProperty(window, '__afterFlightFrame', { get: () => leave, set: v => { after = v }, configurable: true })
  window.__endFault = async () => {
    window.__holdFlight = true
    if (!device || !finish) return fail('No instrumented WebGL2 device')
    if (!report.errors.length) await finish()
  }
  const proto = HTMLCanvasElement.prototype, context = proto.getContext
  proto.getContext = function (...args) {
    const gl = context.apply(this, args)
    if (!gl || args[0] !== 'webgl2' || this.id !== 'space' || device === gl) return gl
    if (device) { fail('Device replaced'); return gl }
    device = gl
    this.addEventListener('webglcontextlost', e => {
      report.lost = { ms: now(), status: e.statusMessage, through: report.operations, retired: report.retired }
      fail('WebGL context lost')
    }, { once: true, capture: true })
    const ext = gl.getExtension('WEBGL_debug_renderer_info')
    report.renderer = gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER)
    mark('context', report.renderer)
    const issue = gl.fenceSync.bind(gl), poll = gl.clientWaitSync.bind(gl)
    const drain = arm === 'drain' ? gpuCheckpoint(gl) : null
    const tickets = [], native = new WeakMap()
    let timer, batch, program, target, blend = false
    function retire(op, issued, source) {
      if (op <= report.retired) return
      report.retired = op
      report.retirements.push({ through: op, issued, observed: now(), source })
    }
    function check() {
      timer = undefined
      if (report.errors.length) return
      while (tickets.length) {
        const { ticket, end, submitted } = tickets[0]
        const result = poll(ticket, 0, 0)
        if (result === gl.TIMEOUT_EXPIRED) { timer = setTimeout(check, 16); return }
        if (result !== gl.ALREADY_SIGNALED && result !== gl.CONDITION_SATISFIED) return fail('Progress fence failed')
        gl.deleteSync(ticket)
        tickets.shift()
        retire(end, submitted, 'split')
      }
    }
    boundary = reason => {
      if (!batch) return
      const item = batch
      batch = undefined
      item.reason = reason
      item.end = report.operations
      item.submitted = now()
      if (report.errors.length || reason === 'native' || reason === 'finish') return
      if (arm === 'split') {
        const ticket = issue(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
        if (!ticket) return fail('No progress fence')
        tickets.push({ ticket, end: item.end, submitted: item.submitted })
        gl.flush()
        if (timer === undefined) timer = setTimeout(check, 0)
      } else if (drain) {
        try {
          drain()
          retire(item.end, item.submitted, 'drain')
        } catch (e) { fail(e) }
      }
    }
    finish = async () => {
      boundary('finish')
      // Even the untreated arm proves retirement through the last monitored
      // command. Worker callbacks may still upload after this point.
      const end = report.operations, at = now(), ticket = issue(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
      if (!ticket) return fail('Missing final fence')
      gl.flush()
      while (!report.errors.length && now() - at < 15000) {
        await new Promise(done => setTimeout(done, 20))
        const result = poll(ticket, 0, 0)
        if (result === gl.TIMEOUT_EXPIRED) continue
        if (result !== gl.ALREADY_SIGNALED && result !== gl.CONDITION_SATISFIED) return fail('Final fence failed')
        gl.deleteSync(ticket)
        retire(end, at, 'final')
        report.proof = { through: end, at, ms: now() }
        mark('proof', report.proof)
        return
      }
      fail('Incomplete final fence')
    }
    if (arm === 'stock') return gl
    const programs = new WeakMap(), fragments = new WeakMap(), cubes = new WeakMap(), outputs = new WeakMap()
    const wrap = (key, fn) => {
      const original = gl[key]
      if (original) gl[key] = function (...a) { return fn(original, a) }
    }
    // Babylon can reach getUniformLocation after a falsy LINK_STATUS if
    // neither shader nor program reports a compiler log. Observe its own
    // checks only. A missing uniform after a successful link is normal.
    const links = new WeakMap()
    wrap('getProgramParameter', (fn, a) => {
      const value = fn.apply(gl, a)
      if (a[0] && a[1] === gl.LINK_STATUS) {
        const status = { program: programs.get(a[0])?.id, value, lookups: 0 }
        links.set(a[0], status)
        if (!value) mark('unlinked', { ...status, lost: gl.isContextLost() })
      }
      return value
    })
    wrap('getProgramInfoLog', (fn, a) => {
      const text = fn.apply(gl, a), status = links.get(a[0])
      if (status && !status.value) mark('programLog', { ...status, length: text?.length ?? null, lost: gl.isContextLost() })
      return text
    })
    wrap('getUniformLocation', (fn, a) => {
      const status = links.get(a[0])
      if (status && !status.value && status.lookups++ === 0)
        mark('unlinkedUniform', { ...status, uniform: a[1], lost: gl.isContextLost() })
      return fn.apply(gl, a)
    })
    wrap('shaderSource', (fn, a) => {
      const name = a[1].match(/#define SHADER_NAME fragment:([^\n]+)/)?.[1]
      if (name) fragments.set(a[0], { name: name.trim(), length: a[1].length,
        flags: a[1].match(/^#define (?:TILED|CONTACT_GROUND|DUNE_TILE|ALPINE_TILE|PORT_FINISH|CITY_INTERIOR|THIN_INSTANCES)\b[^\n]*/gm) })
      return fn.apply(gl, a)
    })
    wrap('attachShader', (fn, a) => {
      const frag = fragments.get(a[1])
      if (frag) {
        if (!programs.has(a[0])) programs.set(a[0], { id: report.programs.length + 1, seen: new Set() })
        report.programs[programs.get(a[0]).id - 1] = frag
      }
      return fn.apply(gl, a)
    })
    wrap('useProgram', (fn, a) => {
      if (a[0] && !programs.has(a[0])) programs.set(a[0], { id: report.programs.push({ name: '?' }), seen: new Set() })
      program = programs.get(a[0])
      return fn.apply(gl, a)
    })
    for (const key of ['enable', 'disable']) wrap(key, (fn, a) => {
      if (a[0] === gl.BLEND) blend = key === 'enable'
      return fn.apply(gl, a)
    })
    wrap('bindFramebuffer', (fn, a) => {
      if (a[0] !== gl.READ_FRAMEBUFFER) target = a[1]
      return fn.apply(gl, a)
    })
    wrap('drawBuffers', (fn, a) => {
      if (target) outputs.set(target, Array.from(a[0]).filter(Boolean).length)
      return fn.apply(gl, a)
    })
    wrap('framebufferTexture2D', (fn, a) => {
      if (target && a[0] !== gl.READ_FRAMEBUFFER && a[1] === gl.COLOR_ATTACHMENT0) {
        const side = a[2] - gl.TEXTURE_CUBE_MAP_POSITIVE_X
        if (a[3] && side >= 0 && side < 6) cubes.set(target, side)
        else cubes.delete(target)
      }
      return fn.apply(gl, a)
    })
    wrap('fenceSync', (fn, a) => {
      boundary('native')
      const ticket = fn.apply(gl, a)
      if (ticket) native.set(ticket, { op: report.operations, issued: now() })
      return ticket
    })
    wrap('clientWaitSync', (fn, a) => {
      const result = fn.apply(gl, a), item = native.get(a[0])
      if (item && (result === gl.ALREADY_SIGNALED || result === gl.CONDITION_SATISFIED)) retire(item.op, item.issued, 'native')
      return result
    })
    const draws = ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced', 'drawRangeElements']
    const commands = draws.concat(['compileShader', 'linkProgram', 'bufferData', 'bufferSubData', 'copyBufferSubData',
      'texImage2D', 'texSubImage2D', 'texStorage2D', 'texImage3D', 'texSubImage3D', 'texStorage3D',
      'generateMipmap', 'blitFramebuffer', 'clear', 'clearBufferfv', 'clearBufferiv', 'clearBufferuiv', 'clearBufferfi'])
    for (const key of commands) {
      const draw = draws.includes(key), instanced = key.endsWith('Instanced')
      const index = key === 'drawRangeElements' ? 3 : key.startsWith('drawArrays') ? 2 : 1
      wrap(key, (fn, a) => {
        if (report.errors.length || report.proof) return fn.apply(gl, a)
        if (key === 'linkProgram') links.delete(a[0])
        let size = 0, first, vertices = 0
        if (draw) {
          vertices = a[index] * (instanced ? a.at(-1) : 1)
          const face = cubes.get(target), count = outputs.get(target) ?? 1
          const dest = !target ? 'screen' : face != null ? 'cube' : count >= 4 ? 'mrt' : 'offscreen'
          const kind = dest + '/' + count + '/' + (+blend) + '/' + (+instanced) + '/' + (a[index] <= 3)
          if (program && !program.seen.has(kind)) {
            program.seen.add(kind)
            first = { program: program.id, kind, face, count: a[index], instances: instanced ? a.at(-1) : 1 }
          }
        } else if (key === 'bufferData' || key === 'bufferSubData') {
          const src = a[key === 'bufferData' ? 1 : 2], unit = src?.BYTES_PER_ELEMENT || 1
          size = typeof src === 'number' ? src : a[4] ? a[4] * unit : (src?.byteLength ?? 0) - (a[3] || 0) * unit
        } else if (key.startsWith('tex')) size = a.at(-1)?.byteLength ?? 0
        const isolate = first || vertices >= 1500000 || size >= 8388608
        if (isolate) boundary('prior')
        if (!batch) {
          batch = { start: report.operations + 1, frame: report.frames.length + 1, ms: now(), first,
            key, draws: 0, references: 0, bytes: 0, links: 0, compiles: 0 }
          report.groups.push(batch)
        }
        report.operations++
        if (draw) {
          batch.draws++
          batch.references += vertices
          if (vertices > (batch.max ?? -1)) { batch.max = vertices; batch.program = program?.id }
        } else {
          batch.bytes += size
          if (key === 'linkProgram') batch.links++
          if (key === 'compileShader') batch.compiles++
        }
        const result = fn.apply(gl, a)
        if (isolate || batch.draws >= 128 || batch.references >= 1500000 || batch.bytes >= 8388608)
          boundary(first ? 'first' : 'burst')
        return result
      })
    }
    return gl
  }
}
