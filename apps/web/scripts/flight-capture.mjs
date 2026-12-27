// Diagnostic build only. This function is serialized into the flight page.
// Capture colour and signed depth together, issue one fence, and read into
// JavaScript only after both copies finish. Never replay or skip a picture.
export function flightCapture(gl, width, height, accept, fail) {
  const free = [], pending = []
  const area = width * height
  let image, distance, final, timer, closed = false, sequence = 0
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
    for (const {slot, ticket} of pending) {
      gl.deleteSync(ticket)
      free.push(slot)
    }
    for (const slot of free) gl.deleteBuffer(slot.buffer)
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
        const {slot, ticket, item, deep, start} = pending[0]
        const state = gl.clientWaitSync(ticket, 0, 0)
        const now = performance.now()
        if (state === gl.WAIT_FAILED || now - start > 10000 || gl.isContextLost())
          throw Error('Flight capture fence failed for frame ' + item.r.frame)
        if (state === gl.TIMEOUT_EXPIRED) break
        if (item.r.frame !== sequence++) throw Error('Out-of-order flight capture')
        // A poll gives only an upper bound on completion. This is not a
        // compositor presentation timestamp, in particular across stalls.
        item.r.fenceByMs = now
        const previous = gl.getParameter(gl.PIXEL_PACK_BUFFER_BINDING)
        try {
          gl.bindBuffer(gl.PIXEL_PACK_BUFFER, slot.buffer)
          gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, slot.image)
          if (deep) gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, area*4, slot.depth)
        } finally {
          gl.bindBuffer(gl.PIXEL_PACK_BUFFER, previous)
        }
        let heights
        if (deep) {
          heights = new Float32Array(area)
          for (let i = 0; i < area; i++) {
            const value = slot.depth[i*4+3]
            if (!Number.isFinite(value)) throw Error('Invalid depth at frame ' + item.r.frame)
            heights[i] = value
          }
        }
        gl.deleteSync(ticket)
        pending.shift()
        free.push(slot)
        accept(item, slot.image, heights)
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
      const slot = free.pop() ?? {buffer:gl.createBuffer(), image:new Uint8ClampedArray(area*4), bytes:0}
      const bytes = area * (target ? 20 : 4)
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, slot.buffer)
      if (slot.bytes < bytes) {
        gl.bufferData(gl.PIXEL_PACK_BUFFER, bytes, gl.STREAM_READ)
        slot.bytes = bytes
      }
      function copy(source, w, h, to, filter, format, offset) {
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, source)
        gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, to.framebuffer)
        gl.blitFramebuffer(0, 0, w, h, 0, height, width, 0, gl.COLOR_BUFFER_BIT, filter)
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, to.framebuffer)
        gl.readPixels(0, 0, width, height, gl.RGBA, format, offset)
      }
      image ??= make(gl.RGBA8)
      copy(null, gl.drawingBufferWidth, gl.drawingBufferHeight, image, gl.LINEAR, gl.UNSIGNED_BYTE, 0)
      if (target) {
        distance ??= make(gl.RGBA16F)
        slot.depth ??= new Float32Array(area*4)
        copy(target._framebuffer, target.width, target.height, distance, gl.NEAREST, gl.FLOAT, area*4)
      }
      const ticket = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
      if (!ticket) throw Error('No flight capture fence')
      pending.push({slot, ticket, item, deep:!!target, start})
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
