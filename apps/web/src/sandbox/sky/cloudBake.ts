// In hidden launch on virtual Metal the first scene submission may still
// be in flight when the noise program links. Retire that work first, then
// issue no more than sixteen layers between nonblocking GPU checkpoints.
export function cloudBake(
  gl: WebGL2RenderingContext,
  depths: readonly number[],
  draw: (kind: number, first: number, end: number) => void,
) {
  let kind = 0, first = 0, issued = 0
  let ticket: WebGLSync | null = null
  function reset() {
    if (ticket && !gl.isContextLost()) gl.deleteSync(ticket)
    ticket = null
    kind = first = 0
  }
  function advance(now: number) {
    if (gl.isContextLost()) return false
    if (ticket) {
      const state = gl.clientWaitSync(ticket, 0, 0)
      if (gl.isContextLost()) return false
      if (state === gl.TIMEOUT_EXPIRED) {
        if (now - issued > 30000) throw Error('Cloud noise checkpoint timed out')
        return false
      }
      gl.deleteSync(ticket)
      ticket = null
      if (state !== gl.ALREADY_SIGNALED && state !== gl.CONDITION_SATISFIED)
        throw Error('Cloud noise checkpoint failed')
      if (kind === depths.length) return true
      const count = Math.max(1, depths[kind])
      const end = Math.min(first + 16, count)
      draw(kind, first, end)
      first = end
      if (end === count) {
        kind++
        first = 0
      }
      if (gl.isContextLost()) return false
    }
    issued = now
    ticket = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
    if (!ticket) {
      if (!gl.isContextLost()) throw Error('Cannot fence cloud noise')
      return false
    }
    gl.flush()
    return false
  }
  return { advance, reset }
}
