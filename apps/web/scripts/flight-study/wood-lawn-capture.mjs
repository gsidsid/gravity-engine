// profile.mjs BUILD forest OUT --plain --settle --lawn
// Observe only pasture messages and the matching turf texture writes.
// No GPU queries, framebuffer readbacks, shader changes or ground records.
export function recordLawn() {
  const log = window.__lawnEvidence = { version:1, jobs:[], rises:[], errors:[], workers:0,
    layout:'Events tagged with the next frame index. Zero includes warm-up. Owners index jobs. Shares are 0..255 from the rise upload, one per 16x16 chart square.' }
  const send = Worker.prototype.postMessage, gl = WebGL2RenderingContext.prototype, write = gl.texSubImage2D
  const states = new WeakMap(), slots = new Array(256).fill(-1)
  const stamp = () => {
    const r = window.__routeLog
    return [r?.mode ?? 'startup', r?.frames.length ?? 0, !!r?.done]
  }
  const fail = x => { if (log.errors.length < 8) log.errors.push(x) }
  let active
  function watch(worker) {
    const state = { worker:++log.workers, pending:new Map() }
    states.set(worker,state)
    const receive = worker.onmessage
    if (typeof receive !== 'function') { fail('Pasture worker missing receiver'); return state }
    worker.onmessage = function(event) {
      const { data } = event
      const id = (data.chart ?? data.plot ?? data.strewn)?.id
      const job = state.pending.get(id)
      if (!job || !Number.isFinite(data.ms)) {
        fail('Unmatched pasture reply')
        return receive.call(this,event)
      }
      state.pending.delete(id)
      job.end = stamp()
      job.workerMs = data.ms
      if (data.plot) job.blades = data.plot.count
      if ((job.kind === 'survey') !== !!data.chart) fail('Wrong pasture reply type')
      active = job
      try { return receive.call(this,event) }
      finally { active = undefined }
    }
    return state
  }
  Worker.prototype.postMessage = function(task) {
    const kind = task?.survey ? 'survey' : task?.afar ? 'afar' : task?.sow ? 'sow' : task?.strew ? 'strew' : null
    const p = kind && task[kind]
    if (p?.ground instanceof Float32Array && Number.isInteger(p.world) && Number.isInteger(p.id) &&
        Number.isInteger(p.i) && Number.isInteger(p.j)) {
      const s = states.get(this) ?? watch(this)
      const job = { row:log.jobs.length, worker:s.worker, id:p.id, kind, i:p.i, j:p.j,
        scale:p.scale ?? p.ring ?? p.level, start:stamp() }
      if (s.pending.has(p.id)) fail('Duplicate live pasture ID')
      s.pending.set(p.id,job)
      log.jobs.push(job)
    }
    return send.apply(this,arguments)
  }
  gl.texSubImage2D = function(target,level,x,y,w,h,format,type,data) {
    const result = write.apply(this,arguments)
    if (active?.kind === 'survey' && w === 16 && h === 16) {
      const wrap = i => ((i%8)+8)%8
      const k = (active.scale*8+wrap(active.j))*8+wrap(active.i)
      if (x !== k%8*16 || y !== Math.floor(k/8)*16 || active.slot != null || data?.byteLength !== 1024)
        fail('Unexpected turf square upload')
      slots[k] = active.row
      active.slot = k
    }
    if (x === 0 && y === 512 && w === 32 && h === 128) {
      if (data?.byteLength !== 16384 || data.length !== 16384) {
        fail('Unexpected rise layout')
        return result
      }
      const share = new Array(256)
      for (let k = 0; k < 256; k++) {
        const p = ((k%8)*4+Math.floor(k/8)*4*w)*4+1
        const value = share[k] = data[p]
        if (value && slots[k] < 0) fail('Visible square without upload')
        for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++)
          if (value !== data[p+4*(j*w+i)]) fail('Mixed rise values')
      }
      log.rises.push({ at:stamp(), owners:slots.slice(), share })
    }
    return result
  }
}

export function lawnSummary(log) {
  const totals = {}
  const row = ([mode,index,done]) => totals[mode+(done?' after':index?'':' warm')] ??=
    { sent:0, returned:0, workerMs:0, fields:0, plots:0, litter:0, surveys:[0,0,0,0], written:[0,0,0,0], discarded:0, rises:0 }
  for (const job of log.jobs) {
    row(job.start).sent++
    if (!job.end) continue
    const r = row(job.end)
    r.returned++
    r.workerMs += job.workerMs
    if (job.kind === 'survey') {
      r.surveys[job.scale]++
      if (job.slot == null) r.discarded++
      else r.written[job.scale]++
    } else if (job.kind === 'afar') r.fields++
    else if (job.kind === 'sow') r.plots++
    else r.litter++
  }
  for (const rise of log.rises) row(rise.at).rises++
  return totals
}
