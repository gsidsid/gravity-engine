// Diagnostic build only. This function is serialized into the flight page.
// Capture colour and signed depth together, issue one fence, and read into
// JavaScript only after both copies finish. Never replay or skip a picture.
export function flightCapture(gl, width, height, accept, fail) {
  // Bound the number of blocking GPU-process copies without batching
  // observations. Every submitted frame still gets its own fence and
  // timestamp, even across the change from local depth to orbit.
  const batchSize = 4
  const free = [], pending = [], batches = []
  const area = width * height
  let image, distance, filling, final, timer, closed = false, sequence = 0
  function make(type) {
    const framebuffer = gl.createFramebuffer(), buffer = gl.createRenderbuffer()
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, framebuffer)
    gl.bindRenderbuffer(gl.RENDERBUFFER, buffer)
    gl.renderbufferStorage(gl.RENDERBUFFER, type, width, height)
    gl.framebufferRenderbuffer(gl.DRAW_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, buffer)
    if (gl.checkFramebufferStatus(gl.DRAW_FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE)
      throw Error('Incomplete flight capture framebuffer')
    return {framebuffer, buffer}
  }
  function release() {
    closed = true
    clearTimeout(timer)
    for (const {ticket} of pending) gl.deleteSync(ticket)
    for (const slot of [...free, ...batches]) gl.deleteBuffer(slot.buffer)
    batches.length = 0
    filling = undefined
    for (const side of [image, distance]) if (side) {
      gl.deleteFramebuffer(side.framebuffer)
      gl.deleteRenderbuffer(side.buffer)
    }
    free.length = pending.length = 0
  }
  function error(reason) {
    if (closed) return
    release()
    fail(String(reason))
  }
  function poll() {
    timer = undefined
    if (closed) return
    try {
      while (pending.length) {
        const {slot, ticket, item, start} = pending[0]
        const state = gl.clientWaitSync(ticket, 0, 0)
        const now = performance.now()
        if (state === gl.WAIT_FAILED || now - start > 10000 || gl.isContextLost())
          throw Error('Flight capture fence failed for frame ' + item.r.frame)
        if (state === gl.TIMEOUT_EXPIRED) break
        if (item.r.frame !== sequence++) throw Error('Out-of-order flight capture')
        // A poll gives only an upper bound on completion. This is not a
        // compositor presentation timestamp, in particular across stalls.
        item.r.fenceByMs = now
        gl.deleteSync(ticket)
        pending.shift()
        slot.ready++
      }
      while (batches.length) {
        const slot = batches[0]
        if (slot.ready !== slot.items.length || (slot === filling && !final)) break
        const previous = gl.getParameter(gl.PIXEL_PACK_BUFFER_BINDING)
        const read = performance.now()
        try {
          gl.bindBuffer(gl.PIXEL_PACK_BUFFER, slot.buffer)
          gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, slot.data, 0, slot.bytes)
        } finally {
          gl.bindBuffer(gl.PIXEL_PACK_BUFFER, previous)
        }
        if (gl.isContextLost()) throw Error('Context lost during capture')
        slot.items.at(-1).item.r.readBatchMs = performance.now() - read
        for (const {item, deep, offset} of slot.items) {
          const image = new Uint8ClampedArray(slot.data.buffer, offset, area*4)
          let heights
          if (deep) {
            const depth = new Float32Array(slot.data.buffer, offset+area*4, area*4)
            heights = new Float32Array(area)
            for (let i = 0; i < area; i++) {
              const value = depth[i*4+3]
              if (!Number.isFinite(value)) throw Error('Invalid depth at frame ' + item.r.frame)
              heights[i] = value
            }
          }
          accept(item, image, heights)
        }
        slot.items.length = slot.ready = slot.bytes = 0
        free.push(batches.shift())
      }
      if (pending.length) timer = setTimeout(poll, 4)
      else if (final) {
        release()
        final(sequence)
      }
    } catch (e) { error(e) }
  }
  function enqueue(item, target) {
    if (closed || final) throw Error('Flight capture after the last picture')
    // Always restore Babylon state. In particular, an attached pixel
    // pack buffer would make subsequent synchronous reads invalid.
    const read = gl.getParameter(gl.READ_FRAMEBUFFER_BINDING)
    const draw = gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING)
    const storage = gl.getParameter(gl.RENDERBUFFER_BINDING)
    const pixels = gl.getParameter(gl.PIXEL_PACK_BUFFER_BINDING)
    const scissor = gl.isEnabled(gl.SCISSOR_TEST)
    const pack = [gl.PACK_ROW_LENGTH, gl.PACK_SKIP_ROWS, gl.PACK_SKIP_PIXELS]
    const saved = pack.map(p => gl.getParameter(p))
    const start = performance.now()
    try {
      if (pending.length >= 16) throw Error('Capture fell more than 16 frames behind')
      if (target && !target._framebuffer) throw Error('Missing signed depth')
      if (scissor) gl.disable(gl.SCISSOR_TEST)
      for (let i=0; i<pack.length; i++) if (saved[i]) gl.pixelStorei(pack[i], 0)
      if (!filling) {
        filling = free.pop() ?? {buffer:gl.createBuffer(), items:[], bytes:0, ready:0}
        batches.push(filling)
      }
      const slot = filling, offset = slot.bytes
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, slot.buffer)
      if (!slot.data) {
        slot.data = new Uint8Array(area * batchSize * 20)
        gl.bufferData(gl.PIXEL_PACK_BUFFER, slot.data.byteLength, gl.STREAM_READ)
      }
      function copy(source, w, h, to, filter, format, offset) {
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, source)
        gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, to.framebuffer)
        gl.blitFramebuffer(0, 0, w, h, 0, height, width, 0, gl.COLOR_BUFFER_BIT, filter)
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, to.framebuffer)
        gl.readPixels(0, 0, width, height, gl.RGBA, format, offset)
      }
      image ??= make(gl.RGBA8)
      copy(null, gl.drawingBufferWidth, gl.drawingBufferHeight, image, gl.LINEAR, gl.UNSIGNED_BYTE, offset)
      if (target) {
        distance ??= make(gl.RGBA16F)
        copy(target._framebuffer, target.width, target.height, distance, gl.NEAREST, gl.FLOAT, offset+area*4)
      }
      const ticket = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
      if (!ticket) throw Error('No flight capture fence')
      slot.items.push({item, deep:!!target, offset})
      slot.bytes += area * (target ? 20 : 4)
      if (slot.items.length === batchSize) filling = undefined
      pending.push({slot, ticket, item, start})
      item.r.captureBacklog = pending.length
      if (timer === undefined) timer = setTimeout(poll, 4)
    } catch (e) { error(e) }
    finally {
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, read)
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, draw)
      gl.bindRenderbuffer(gl.RENDERBUFFER, storage)
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pixels)
      for (let i=0; i<pack.length; i++) if (saved[i]) gl.pixelStorei(pack[i], saved[i])
      if (scissor) gl.enable(gl.SCISSOR_TEST)
    }
  }
  return {enqueue, finish(done) {
    if (closed) return
    final = done
    gl.flush()
    if (timer === undefined) timer = setTimeout(poll, 0)
  }}
}
