// A draw submitted to the browser can still have seconds of work in the
// GPU queue. Check one fence per animation turn during the opaque launch.
// There is no readback, blocking wait or per-frame fence in flight.
export function launchFence(gl: WebGL2RenderingContext) {
  let ticket: WebGLSync | null = null
  let final = false
  let deferUntil = -Infinity
  function reset() {
    if (ticket) gl.deleteSync(ticket)
    ticket = null
    final = false
    deferUntil = -Infinity
  }
  return {
    reset,
    // A cold Metal pipeline can take seconds even for a single triangle.
    // Stop feeding it scene uploads while that launch ticket is outstanding.
    // If it stalls, resume the normal assembly schedule after ten seconds.
    // The ordinary completion fence still guards the first exposed picture.
    defersAssembly(now: number) {
      return !!ticket && now < deferUntil
    },
    pending() {
      if (!ticket) return false
      const state = gl.clientWaitSync(ticket, 0, 0)
      if (state === gl.TIMEOUT_EXPIRED) return true
      gl.deleteSync(ticket)
      ticket = null
      deferUntil = -Infinity
      if (state === gl.WAIT_FAILED) final = false
      return false
    },
    /** A completed, fully assembled picture must precede controls. Render
     * the exposed picture again because WebGL may discard the back buffer
     * at the end of the animation turn. */
    submitted(complete: boolean, coldTileAt?: number) {
      if (ticket) return false
      if (complete && final) return true
      final = complete
      if (!gl.fenceSync) return complete
      // Send the expensive first use now, before queuing the usual ticket.
      // The next animation turn submits the ticket, as on other hidden draws.
      if (!final && coldTileAt !== undefined) gl.flush()
      ticket = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
      if (!ticket) {
        final = false
        return false
      }
      if (!final && coldTileAt !== undefined) deferUntil = coldTileAt + 10_000
      // Only the final release fence is flushed in the same turn.
      if (final) gl.flush()
      return false
    },
  }
}
