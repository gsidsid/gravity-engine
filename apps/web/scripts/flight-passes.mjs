// Manual replay only. Rotate one nonblocking WebGPU query across frames.
// Nested or per-mesh queries can force tile stores and distort the result.
// "whole" is an independent measurement, never a sum of pass medians.
export const sections = [
  'whole', 'update', 'prepare', 'opaque', 'maps', 'paths',
  'shade', 'blend', 'air', 'resolve', 'glare', 'film',
]

export function markSections(source) {
  // Both the probe and the laboratory integrator share one visibility
  // boundary. Mark it once, outside of any compute pass.
  const native = source.includes('this.ray.publish({')
  const markers = [
    ['      order.begin()', 'prepare'],
    ['      this.drawing = true', 'opaque'],
    ['    this.drawing = false', 'maps'],
    ['    const view = {\n      observer: camera.getWorldMatrix()', 'paths'],
    ['    const pooled = this.haze.active', 'shade'],
    ['    this.depthTest(true)\n    engine.depthCullingState.depthTest = true', 'blend'],
    ...(native ? [['    this.ray.publish({', 'resolve']] : [
      ['    this.temporal.run({', 'resolve'],
      ['    const source = this.bloom.run(', 'glare'],
    ]),
  ]
  const mark = value => 'globalThis.__flightPass?.(' + value + ')'
  for (const [where, label] of markers) {
    if (source.split(where).length !== 2) throw Error('Missing or ambiguous pass boundary ' + label)
    source = source.replace(where, mark(JSON.stringify(label)) + '\n' + where)
  }
  const finish = '  private finish() {', bind = '    this.drawn_.name = name'
  if (source.split(finish).length !== 2 || source.split(bind).length !== 2)
    throw Error('Missing lighting fixture boundary')
  if (native) return source.replace(finish, finish + '\n    ' + mark('"air"'))
  return source.replace(finish, finish + '\n    ' + mark('"air"'))
    .replace(bind, `    if (name === 'film')
      ${mark('name')}
${bind}`)
}

// The last two boundaries belong to RaySynapse's encoder. Write
// timestamps into that encoder, never the one used for the overlays.
export function markNativeSections(source) {
  const points = [
    ['c=b.beginComputePass(c);', 'if(c?.label==="Bloom pyramid")globalThis.__flightPass?.("glare",b);'],
    ['b=Module.gravity && (b.label===', 'if(b.label==="Output")globalThis.__flightPass?.("film",d);'],
  ]
  for (const [key, marker] of points) {
    if (source.split(key).length !== 2) throw Error('Missing native camera boundary ' + key)
    source = source.replace(key, marker + key)
  }
  return source
}

// Self-contained so Playwright can inject it alongside flightTimer. An
// absent phase has no sample. A partial query never sets frame.gpuMs.
export function passTimer(timer, labels, host, report) {
  if (!timer) return
  let index = 0, active, measuring = false, ended = false
  report.boundaries = 0
  function boundary(key, encoder) {
    if (!active || active.name === 'whole' || ended) return
    if (key !== 'update') report.boundaries++
    if (key === active.name && !measuring) {
      timer.begin(encoder)
      measuring = true
    } else if (key !== active.name && measuring) {
      timer.end(active, encoder)
      measuring = false
      ended = true
    }
  }
  host.__flightPass = boundary
  return {
    begin() {
      active = { name: labels[index] }
      index = (index + 5) % labels.length
      ended = false
      if (active.name === 'whole') {
        timer.begin()
        measuring = true
      } else boundary('update')
    },
    end(frame) {
      if (!active) return
      if (frame) frame.gpuPass = active
      if (measuring) timer.end(frame && (active.name === 'whole' ? frame : active))
      active = undefined
      measuring = false
    },
    close() {
      this.end()
      delete host.__flightPass
      return timer.close()
    },
  }
}

export function passSummary(frames) {
  return Object.fromEntries(sections.map(name => {
    const rows = frames.filter(frame => frame.gpuPass?.name === name)
    const times = rows.map(frame => name === 'whole' ? frame.gpuMs : frame.gpuPass.gpuMs)
      .filter(Number.isFinite).sort((a, b) => a - b)
    const stats = { scheduled: rows.length, measured: times.length }
    if (times.length) {
      stats.medianMs = times[Math.floor(times.length * 0.5)]
      stats.p95Ms = times[Math.floor(times.length * 0.95)]
    }
    return [name, stats]
  }))
}
