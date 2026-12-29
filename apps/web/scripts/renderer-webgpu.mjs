// Node metadata and Playwright helpers for the production renderer probes.
// Keep timing and pixel proofs separate. Do not query a second adapter.
import { arch, availableParallelism, cpus, loadavg, platform, release, totalmem } from 'node:os'
import { installGpuProfile } from './flight-gpu-profile.mjs'
import { installUploads } from './flight-uploads.mjs'
import { observeGPU } from './flight-controls.mjs'
import { lenses, stops } from '../src/sandbox/view/navigation.ts'

export function machine(browser) {
  const logical = cpus()
  return {
    browser: browser.version(), platform: platform(), arch: arch(), os: release(),
    cpu: logical[0]?.model, cores: logical.length, availableCPUs: availableParallelism(),
    memory: totalmem(), load: loadavg(),
  }
}

// Compare before-flight pressure with the same host during the sample.
// A VM cannot report contention from another guest or the physical GPU.
// Keep the observed rate intact even when the host was busy.
export function cpuMeter(cores = cpus()) {
  let idle = 0, total = 0
  for (const { times } of cores) {
    idle += times.idle
    total += times.user + times.nice + times.sys + times.irq + times.idle
  }
  return { count: cores.length, idle, total }
}

export function cpuBusy(start, end = cpuMeter()) {
  const elapsed = end.total - start.total, idle = end.idle - start.idle
  if (start.count !== end.count || !(elapsed > 0 && idle >= 0 && idle <= elapsed)) return null
  return Math.round(1000 * (1 - idle / elapsed)) / 10
}

// Use only intervals fully inside the moving replay. A counter taken
// during city generation or JSON transfer would bias a short flight.
export function routeCpu(frames, counters, origin) {
  const start = frames.find(f => f.at >= 0)?.frameBeganMs
  const end = frames.at(-1)?.ms
  const cpu = counters.filter(c => c.ms >= origin + start && c.ms <= origin + end)
    .map(c => ({ ms: c.ms - origin, v: c.v }))
  const flightCpuPercent = cpu.length < 2 ? null : cpuBusy(cpu[0].v, cpu.at(-1).v)
  return { cpu, flightCpuPercent }
}

// A replay may jump several waypoints between two pictures. Attribute
// submissions to the input frame that encoded them and charge the whole
// interval from the last ready frame, including the first movement stall.
export function routeRate(frames, submissions) {
  const first = frames.findIndex(frame => frame.at >= 0)
  if (first <= 0) return
  const start = frames[first - 1].ms
  let cursor = 0, prior = start, count = 0, missing = 0
  const intervals = []
  for (let i = first; i < frames.length; i++) {
    const frame = frames[i], end = frames[i + 1]?.frameBeganMs ?? Infinity
    while (cursor < submissions.length && submissions[cursor].t < frame.frameBeganMs) cursor++
    if (cursor === submissions.length || submissions[cursor].t >= end) {
      delete frame.submittedAt
      delete frame.submittedIntervalMs
      missing++
      continue
    }
    const { t } = submissions[cursor++]
    frame.submittedAt = t
    // Attribute the transition into a camera stop to its first picture.
    frame.submittedIntervalMs = t - prior
    count++
    intervals.push(frame.submittedIntervalMs)
    prior = t
  }
  const elapsed = Math.max(prior, frames.at(-1).ms) - start
  intervals.sort((a, b) => a - b)
  const quantile = q => intervals[Math.ceil(q * count) - 1] ?? null
  return { count, missing, elapsed, fps: elapsed > 0 ? 1000 * count / elapsed : null,
    p50Ms: quantile(.5), p95Ms: quantile(.95), worstMs: quantile(1) }
}

// Equal-duration legs. Store requested stops separately from actual dolly
// positions. A short reversal can legitimately interrupt a transition.
export function zoomPlan(spec) {
  if (spec === undefined) return []
  const byName = {
    cockpit: stops.cockpit, close: lenses.close, ship: stops.ship,
    overlook: (stops.ship + stops.distant) / 2,
    distant: stops.distant, orbit: stops.orbit, farOrbit: lenses.farOrbit,
  }
  const names = spec.split(',')
  if (names.length > 16 || names.some(name => !Object.hasOwn(byName, name)))
    throw Error('Use --zoom with up to 16 comma-separated stops from ' + Object.keys(byName).join(','))
  return names.map(name => ({ name, level: byName[name] }))
}

export function zoomEvidence(plan, frames) {
  return plan.map(({ name, level }, i) => {
    const steps = frames.filter(f => f.zoomLeg === i)
    if (!steps.length) return { name, level, frames: 0, skipped: true }
    if (steps.some(f => f.zoomTarget !== level || ![f.level, f.distance, f.fov].every(Number.isFinite)))
      throw Error('Missing or mismatched camera inputs at ' + name)
    const at = steps.find(f => Math.abs(f.level - level) < .005)
    const last = steps.at(-1)
    // Pixel captures and incomplete telemetry cannot establish a frame rate.
    const intervals = steps.map(f => f.submittedIntervalMs)
    const complete = intervals.every(ms => Number.isFinite(ms) && ms >= 0)
    const span = complete ? intervals.reduce((sum, ms) => sum + ms, 0) : 0
    if (complete) intervals.sort((a, b) => a - b)
    return {
      name, level, frames: steps.length, first: steps[0].frame, last: last.frame,
      reachedAt: at?.frame ?? null, levelAtEnd: last.level,
      distanceAtEnd: last.distance, fovAtEnd: last.fov,
      submittedFps: span > 0 ? 1000 * intervals.length / span : null,
      p95Ms: span > 0 ? intervals[Math.ceil(.95 * intervals.length) - 1] : null,
    }
  })
}

export async function watchRenderer(page, report) {
  page.on('pageerror', report)
  page.on('crash', () => report('Renderer process crashed'))
  page.on('console', message => {
    const s = message.text()
    if (message.type() === 'error' || /GPUValidationError|device lost|shader module is invalid/i.test(s)) report(s)
  })
  await page.addInitScript(observeGPU)
  if (process.env.GRAVITY_UPLOAD_TRACE === '1') await page.addInitScript(installUploads)
  if (process.env.GRAVITY_GPU_TRACE) await page.addInitScript(installGpuProfile, process.env.GRAVITY_GPU_TRACE)
}

export async function rendererDevice(page, errors) {
  const gpu = await page.evaluate(() => {
    const summary = window.__flightGPU
    if (summary && window.__commandTrace) summary.trace = window.__commandTrace
    if (summary && window.__flightUploads) summary.uploads = window.__flightUploads
    return summary
  }).catch(() => undefined)
  if (!gpu?.devices?.length) errors.push('No flight WebGPU device observed')
  for (const error of gpu?.errors ?? []) errors.push(error)
  for (const loss of gpu?.losses ?? []) errors.push('WebGPU device lost: ' + loss.message)
  return gpu
}

// Repeated-frame estimates are valid only when the pass really executed
// on every sample. Controls on both sides account for drift during a run.
export function pairedCosts(series, repeats, key = 'intervals') {
  const costs = {}
  function clean(row) {
    const a = row?.[key]
    if (!a?.length || a.length !== row.intervals.length || !a.every(Number.isFinite)) return
    const samples = a.toSorted((x,y)=>x-y).slice(Math.floor(a.length*.1),Math.ceil(a.length*.9))
    return samples.reduce((x,y)=>x+y,0)/samples.length
  }
  for (const [i, row] of series.entries()) {
    const control = row.pass === 'control'
    const a = clean(series.slice(0,i+1).findLast(r=>r.pass==='control'))
    const b = clean(series.slice(i).find(r=>r.pass==='control'))
    const measured = clean(row)
    const active = control || row.activeFrames === row.intervals.length
    const estimate = control ? measured : (measured - (a+b)*.5)/repeats
    ;(costs[row.pass]??=[]).push(active && Number.isFinite(estimate) ? +estimate.toFixed(3) : null)
  }
  return costs
}

// A small cockpit lamp or a hole in a ridge can disappear inside a
// favourable full-frame average. Keep the worst 16x16 tile and the tail.
export function imageDifference(a,b,width,height) {
  if (a.length!==width*height*3 || b.length!==a.length) throw Error('Expected matched RGB images')
  const columns=Math.ceil(width/16)
  const tiles=new Uint32Array(columns*Math.ceil(height/16)), histogram=new Uint32Array(256)
  let total=0,signed=0,large=0,sum=0,peak=0
  for (let y=0,i=0;y<height;y++) for (let x=0;x<width;x++) {
    let error=0
    for (let c=0;c<3;c++,i++) {
      const d=b[i]-a[i], gap=Math.abs(d)
      signed+=d;total+=gap;sum+=d*d
      error+=gap
      peak=Math.max(peak,gap)
      histogram[gap]++
      if (gap>16) large++
    }
    tiles[(y>>4)*columns+(x>>4)]+=error
  }
  let worstTile
  for (let i=0;i<tiles.length;i++) {
    const x=(i%columns)*16,y=Math.floor(i/columns)*16
    const w=Math.min(16,width-x),h=Math.min(16,height-y),mean=tiles[i]/(3*w*h)
    if (!worstTile||mean>worstTile.meanAbsolute) worstTile={x,y,width:w,height:h,meanAbsolute:mean}
  }
  let p99=0,left=Math.ceil(.99*a.length)
  while (left>histogram[p99]) left-=histogram[p99++]
  return {meanAbsolute:total/a.length,bias:signed/a.length,rms:Math.sqrt(sum/a.length),
    over16:large/a.length,peak,p99,worstTile}
}

// The browser can deliver animation callbacks while WebGPU skips draws to
// keep input latency bounded. Count only submitted command buffers with a
// render attachment on the flight canvas. Ignore auxiliary canvases, shadow
// passes, unsubmitted encoders and repeated passes on the same swap image.
// This reports submission cadence. No waits or readbacks and no inference
// about the time the OS compositor actually presented those pictures.
export function observeCanvas() {
  if (!navigator.gpu) return
  const images = new WeakSet(), views = new WeakMap(), encoders = new WeakMap(), commands = new WeakMap()
  const submitted = new WeakSet()
  const frames = window.__canvasFrames = []
  const get = GPUCanvasContext.prototype.getCurrentTexture
  GPUCanvasContext.prototype.getCurrentTexture = function () {
    const image = get.call(this)
    if (this.canvas.id === 'space') images.add(image)
    return image
  }
  const view = GPUTexture.prototype.createView
  GPUTexture.prototype.createView = function (options) {
    const v = view.call(this, options)
    if (images.has(this)) views.set(v, this)
    return v
  }
  const begin = GPUCommandEncoder.prototype.beginRenderPass
  GPUCommandEncoder.prototype.beginRenderPass = function (options) {
    const pass = begin.call(this, options)
    const primary = options.colorAttachments[0]
    const image = views.get(primary?.resolveTarget ?? primary?.view)
    if (image) encoders.set(this, image)
    return pass
  }
  const finish = GPUCommandEncoder.prototype.finish
  GPUCommandEncoder.prototype.finish = function (options) {
    const buffer = finish.call(this, options)
    const image = encoders.get(this)
    if (image) commands.set(buffer, image)
    return buffer
  }
  const submit = GPUQueue.prototype.submit
  GPUQueue.prototype.submit = function (buffers) {
    submit.call(this, buffers)
    // Babylon supplies an array. Never consume an arbitrary iterable twice.
    if (!Array.isArray(buffers)) return
    for (const buffer of buffers) {
      const image = commands.get(buffer)
      if (!image || submitted.has(image)) continue
      submitted.add(image)
      const t = performance.now(), c = document.querySelector('#space')
      frames.push({ t, size: c.dataset.renderSize ?? c.width + 'x' + c.height })
      window.__recordUploads?.(t, c.dataset.state)
    }
  }
}

// Exact swap image of the selected pose, before returning control to the
// browser. This proof runs only on picture runs. It needs no additional
// render, waits for the engine to submit, and preserves top-down rows.
export async function readCanvas(engine, region) {
  const image = engine._context.getCurrentTexture()
  const { format } = image
  const { x = 0, y = 0, width, height } = region ?? image
  if (![x, y, width, height].every(Number.isInteger) || x < 0 || y < 0 || width < 1 || height < 1 ||
      x + width > image.width || y + height > image.height)
    throw RangeError('Readback outside the WebGPU canvas')
  if (!['bgra8unorm', 'rgba8unorm'].includes(format) || !(image.usage & GPUTextureUsage.COPY_SRC))
    throw Error('Expected a copyable 8-bit WebGPU flight canvas, got ' + format)
  const stride = Math.ceil(width / 64) * 256
  const buffer = engine._device.createBuffer({
    label: 'Flight • selected frame', size: stride * height, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ,
  })
  try {
    engine._endCurrentRenderPass()
    engine._renderEncoder.copyTextureToBuffer({texture:image, origin:{x,y}}, {buffer, bytesPerRow:stride}, [width,height])
    await new Promise(done => engine.onEndFrameObservable.addOnce(done))
    await buffer.mapAsync(GPUMapMode.READ)
    const src = new Uint8Array(buffer.getMappedRange())
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const pen = canvas.getContext('2d', {alpha:false}), pixels = pen.createImageData(width, height)
    const swap = format === 'bgra8unorm'
    for (let row = 0, i = 0; row < height; row++) {
      for (let j = row * stride, end = j + width * 4; j < end; j += 4, i += 4) {
        pixels.data[i] = src[j + (swap ? 2 : 0)]
        pixels.data[i + 1] = src[j + 1]
        pixels.data[i + 2] = src[j + (swap ? 0 : 2)]
        pixels.data[i + 3] = 255
      }
    }
    pen.putImageData(pixels, 0, 0)
    return { width, height, format, png: canvas.toDataURL('image/png').split(',')[1] }
  } finally { buffer.destroy() }
}
