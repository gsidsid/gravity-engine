// A draw submitted to the browser can still have seconds of work in the
// GPU queue. Check one fence per animation turn during the opaque launch.
// There is no readback, blocking wait or per-frame fence in flight.
export function launchFence(gl: WebGL2RenderingContext) {
  let ticket: WebGLSync | null = null
  let final = false
  function reset() {
    if (ticket) gl.deleteSync(ticket)
    ticket = null
    final = false
  }
  return {
    reset,
    pending() {
      if (!ticket) return false
      const state = gl.clientWaitSync(ticket, 0, 0)
      if (state === gl.TIMEOUT_EXPIRED) return true
      gl.deleteSync(ticket)
      ticket = null
      if (state === gl.WAIT_FAILED) final = false
      return false
    },
    /** A completed, fully assembled picture must precede controls. Render
     * the exposed picture again because WebGL may discard the back buffer
     * at the end of the animation turn. */
    submitted(complete: boolean) {
      if (ticket) return false
      if (complete && final) return true
      final = complete
      if (!gl.fenceSync) return complete
      ticket = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
      if (!ticket) {
        final = false
        return false
      }
      // A subsequent animation turn normally flushes WebGL. Explicitly
      // submit the last one so releasing the controls never needs a draw.
      if (final) gl.flush()
      return false
    },
  }
}
