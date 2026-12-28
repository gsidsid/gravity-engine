// Diagnostic fixture. The timing window is an ordinary flight with all
// simulation inputs and geometry intact. Positive controls test throughput
// under additional main-thread or lighting work. Neither is a saving.
export function installResponse(plan) {
  let before = window.__beforeFlightFrame, after = window.__afterFlightFrame
  let installed, active, graphics, device, waiting = []
  const frames = []
  function start({scene, lumen}) {
    const gl = scene.getEngine()._gl
    const original = lumen.draw, submit = lumen.submit
    if (typeof original !== 'function' || typeof submit !== 'function' || lumen.extra.times)
      throw Error('Missing or occupied lighting diagnostic')
    device = gl
    graphics = lumen
    const stages = new Set(['trace','gather','smooth','shade'])
    let inside
    lumen.submit = function(points) {
      if (inside) inside.calls++
      return submit.call(this, points)
    }
    lumen.draw = function(points = 0) {
      const name = this.drawn_.name
      if (!active || !stages.has(name)) return original.call(this, points)
      if (inside || !this.drawn_.target || points || this.extra.times) throw Error('Unexpected lighting path')
      const stage = inside = active.stages[name] ??= {invocations:0,calls:0}
      stage.invocations++
      // The existing pipeline moves to scratch and back between each copy
      // so the GPU cannot eliminate repeated, fully occluded draws.
      this.extra.stage = name
      this.extra.times = active.copies
      try { return original.call(this, points) }
      finally {
        this.extra.stage = ''
        this.extra.times = 0
        inside = undefined
      }
    }
    installed = true
  }
  function poll() {
    const gl = device
    let retired = 0
    while (waiting.length) {
      const code = gl.clientWaitSync(waiting[0], 0, 0)
      if (code === gl.TIMEOUT_EXPIRED) break
      if (code !== gl.CONDITION_SATISFIED && code !== gl.ALREADY_SIGNALED) throw Error('Fence failed')
      gl.deleteSync(waiting.shift())
      retired++
    }
    return {retired, pending:waiting.length}
  }
  const enter = (...args) => {
    const value = before?.(...args), log = window.__routeLog
    if (!value || !installed || !log || log.done || !log.frames.length) return value
    const arm = plan[log.sequence]
    if (!arm || active || graphics.extra.times) throw Error('Unclean response entry')
    const at = performance.now()
    const previous = arm.fence ? poll() : undefined
    active = {key:arm.key, index:log.frames.length, copies:arm.copies, stages:{}, previous, at}
    const begin = performance.now()
    // A known delay entirely on the page. Record its real length, including
    // descheduling. The wall interval alone cannot tell us how much CPU ran.
    if (arm.delay > 0) while (performance.now() - begin < arm.delay) {}
    active.delay = performance.now() - begin
    return value
  }
  const leave = f => {
    if (!installed && f.canvas.dataset.state === 'ready' && f.lumen && f.surface) start(f)
    const log = window.__routeLog, n = log?.frames.length
    if (active) {
      active.drawn = performance.now()
      if (active.previous) {
        active.here = poll()
        const sync = device.fenceSync(device.SYNC_GPU_COMMANDS_COMPLETE,0)
        if (!sync) throw Error('Fence unavailable')
        waiting.push(sync)
      }
    }
    const result = after?.(f)
    if (log?.frames.length === n + 1) {
      if (!n) {
        frames.length = 0
        performance.mark('flight-matrix-start-' + log.sequence)
      } else {
        if (!active) throw Error('Missing response control')
        log.frames.at(-1).response = active
        frames.push(active)
        if (log.done) {
          performance.mark('flight-matrix-stop-' + log.sequence)
          if (frames.length !== log.steps) throw Error('Missed response interval')
          for (const sync of waiting) device.deleteSync(sync)
          waiting = []
        }
      }
    }
    active = undefined
    return result
  }
  for (const [name,get,set] of [
    ['__beforeFlightFrame',()=>enter,f=>{before=f}],
    ['__afterFlightFrame',()=>leave,f=>{after=f}],
  ]) Object.defineProperty(window,name,{configurable:true,get,set})
}
