// From apps/web, reuse dist and a separate renderer-fixture.mjs build.
// node scripts/frame-suite.mjs --fixture /tmp/fixture --out /tmp/trial --only low-forest,live-dustport
// Add --resume after interruption. Use a fresh --out for --visual or a changed build.
// --visual --cameras records real camera controls on live cases using --fixture.
// --visual --pace-visual limits motion jobs to their simulated timeline.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { createHash, hash } from 'node:crypto'
import { closeSync, existsSync, globSync, mkdirSync, mkdtempSync, openSync, readdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { availableParallelism, cpus, hostname, platform, totalmem } from 'node:os'
import { join, relative } from 'node:path'
import { isDeepStrictEqual, parseArgs } from 'node:util'
import { frameCases, uiCoverage } from './frame-cases.mjs'
import { visualTiming } from './flight-paths.mjs'
import { cameraProof } from './flight-camera.mjs'
import { describeAlert, visualAlerts } from './flight-exposure.mjs'
import { pathGrid } from '../src/sandbox/light/pathGrid.ts'
import { routeRate, zoomEvidence, zoomPlan } from './renderer-webgpu.mjs'

const digest = data => hash('sha256', JSON.stringify(data))
const read = file => JSON.parse(readFileSync(file, 'utf8'))
const positive = n => Number.isFinite(n) && n > 0
const complete = row => ['measured', 'degraded', 'captured', 'checked'].includes(row?.status)

function pictureSizes(job, frames) {
  const sizes = {}
  for (const f of frames) {
    assert(f.outputWidth === job.width && f.output === job.height, 'Output changed during flight')
    const size = f.width + 'x' + f.internalHeight
    sizes[size] = (sizes[size] ?? 0) + 1
  }
  return sizes
}

// Both runners sample the guest in Node every 250 ms. Include gaps at
// each edge of the window, even while the browser is unresponsive.
function cpuCoverage({ cpu, frames, sample } = {}) {
  const start = sample ? sample.start : frames?.find(f => f.at >= 0)?.frameBeganMs
  const end = sample ? start + sample.elapsed : frames?.at(-1)?.ms
  if (!Array.isArray(cpu) || !(end > start)) return { status: 'unavailable' }
  const ticks = cpu.map(c => c?.ms).filter(t => Number.isFinite(t) && t >= start && t <= end)
  let previous = start, fromMs = start, gapMs = 0
  for (const t of [...ticks, end]) {
    if (t - previous > gapMs) {
      fromMs = previous
      gapMs = t - previous
    }
    previous = t
  }
  // Allow scheduling jitter. Only flag gaps exceeding three periods.
  const status = gapMs > 3 * 250 ? 'incomplete' : ticks.length < 2 ? 'unavailable' : 'covered'
  return { status, samples: ticks.length, fromMs, gapMs }
}

// Depth-matched samples, distinct from the one column below the camera.
// A reason explains a short sample. It never removes a quality warning.
function terrainSamples(frames) {
  const metres = {}
  let measured = 0
  function reason({ target, balanced, visited, range, radius, ready, sent, queued } = {}) {
    if (target === false) return balanced ? 'balancing' : 'transition'
    if (!target) return
    if (visited === 0 && range > radius) return 'adaptive'
    if (ready === 4) return 'resident'
    if (sent) return 'inFlight'
    if (queued) return 'queued'
  }
  for (const { grid } of frames) {
    if (!grid?.rows) continue
    measured++
    for (const [step, row] of Object.entries(grid.rows)) {
      const total = metres[step] ??= { tested: 0, short: 0, reasons: { unknown: 0 } }
      total.tested += row.tested
      total.short += row.short
      total.reasons.unknown += row.short
    }
    for (const [name, count] of Object.entries(grid.shortGroups ?? {})) {
      const cause = reason(grid.splits?.[name])
      if (!cause) continue
      const { reasons } = metres[name.split(':')[0]]
      reasons[cause] = (reasons[cause] ?? 0) + count
      reasons.unknown -= count
    }
  }
  return { measured, unavailable: frames.length - measured, metres }
}

// Keep the actual applied bands, including any oscillation or jump
// straight from fast to stopped. Movement is sampled once per submission.
export function speedBands(frames, visual) {
  const changes = []
  let lead, last
  for (const f of frames) {
    const m = f.motionDetail
    if (!m || !Number.isFinite(m.speed) || ![0,1,2].includes(m.tier)) return
    if (m.tier !== last) {
      changes.push({ tier: m.tier, sim: f.sim, speed: m.speed, count: 0,
        prefetchSeconds: lead == null ? 0 : f.sim - lead })
      lead = undefined
      last = m.tier
    }
    if (m.preparing < m.tier) lead ??= f.sim
    else lead = undefined
    const part = changes.at(-1)
    part.count++
    if (!visual && Number.isFinite(f.submittedIntervalMs)) {
      part.worstMs = Math.max(part.worstMs ?? 0, f.submittedIntervalMs)
      part.stalls = (part.stalls ?? 0) + +(f.submittedIntervalMs > 100)
    }
  }
  return changes
}

function motion(job, d, row, visual) {
  const { frames, params, path, summary, submissions } = d
  const stops = zoomPlan(job.zoom)
  assert(d.site === job.site && d.start?.mission === job.mission && d.start.backend === 'webgpu', 'Wrong flight')
  assert.deepEqual(d.viewport, [job.width, job.height])
  assert.deepEqual(params.zoomStops, stops)
  assert(params.cameraMode === job.camera && params.pixels === visual && params.realtime === !visual &&
    params.dpr === 1 && !params.timeGPU && !params.frameProfile && !d.diagnostic && !params.warm &&
    (job.profile === 'hold' || params.speed === job.speed) &&
    ['steps', 'profile', 'rate', 'seed', 'margin'].every(k => job[k] === params[k]), 'Wrong replay settings')
  assert(path?.length === job.steps + 1 && frames.at(-1)?.at === job.steps, 'Incomplete route')
  row.route = digest([d.start.place, d.start.seed, d.start.stand, path])
  row.durationSeconds = path.at(-1).seconds
  row.speedMps = path.slice(1).reduce((metres, p, i) => metres +
    Math.hypot(p.east - path[i].east, p.south - path[i].south, p.up - path[i].up), 0) / row.durationSeconds
  assert(Number.isFinite(row.speedMps), 'Missing waypoint coordinates')
  row.events = summary.events
  row.problems = summary.delivery.problems
  row.warnings.push(...Object.keys(row.problems))
  const moving = frames.filter(f => f.at >= 0)
  assert(!!params.reel === job.args.includes('--reel'), 'Wrong reel setting')
  assert(!!params.brake === !!job.brake, 'Wrong speed profile')
  row.bands = speedBands(moving, visual)
  if (job.brake) {
    assert(path[1].targetMps === job.speed && path.at(-1).targetMps === 0,
      'Braking run did not slow to a stop')
    if (row.bands?.map(b => b.tier).join(',') !== '2,1,0') row.warnings.push('incomplete speed handover')
  }
  assert(!!params.paceVisual === job.args.includes('--pace-visual'), 'Wrong visual pace mode')
  if (visual) {
    if (params.paceVisual) row.visualTiming = visualTiming(frames,path)
    if (job.args.includes('--align-phase')) {
      assert(params.align && d.start.count % 32 === 0 && isDeepStrictEqual(d.start.jitter, frames[0]?.jitter),
        'Wrong starting sample phase')
      for (const [i, f] of frames.entries()) {
        const { jx, jy } = pathGrid(i)
        assert(f.at === i - 1 && f.phase === i % 32 && f.film === d.start.film + i &&
          f.animation === (i ? f.sim : 0) && isDeepStrictEqual(f.jitter, [jx, jy]), 'Sample drift at frame ' + i)
      }
      row.phaseWait = d.phaseWait ?? 0
    }
    assert(moving.length === path.length && d.plates?.length &&
      d.plates.map(p => p.at).join(',') === job.args[job.args.indexOf('--plates') + 1] &&
      d.plates.every(p => p.name), 'Incomplete picture sequence')
    row.plates = d.plates.map(p => p.name)
    row.terrain = terrainSamples(moving)
    if (d.terrainError) {
      const { sampled, unknown } = d.terrainError
      const short = Object.values(row.terrain.metres).reduce((n, v) => n+v.short, 0)
      assert(sampled+unknown === short, 'Missing terrain displacement probes')
      row.terrain.displacement = d.terrainError
    }
  } else {
    row.cadence = routeRate(frames, submissions)
    assert(row.cadence?.count >= 2 && !row.cadence.missing && moving.every(f =>
      Number.isFinite(f.frameBeganMs) && f.submittedIntervalMs >= 0 && stops[f.zoomLeg]), 'Incomplete submissions')
  }
  row.zoom = zoomEvidence(stops, moving)
  for (const [i, z] of row.zoom.entries()) {
    if (z.reachedAt == null) row.warnings.push('zoom ' + (i + 1) + ' ' + z.name + (z.skipped ? ' skipped' : ' interrupted'))
  }
  if (job.camera === 'side') {
    // The external camera is steered across the ground track in the same
    // east/south axes as the route. Verify the realized view after clamping.
    let checked = 0
    for (const f of moving) {
      const j = Math.max(1, f.leg ?? f.at), a = path[j-1], b = path[j]
      const dx = b.east-a.east, dz = b.south-a.south
      if (Math.hypot(dx,dz)<.01 || Math.abs(f.level-2)>.005) continue
      const [x,,z] = f.eye
      assert(Math.abs(dx*x+dz*z) < .04*Math.hypot(dx,dz)*Math.hypot(x,z),
        'Expected sideways view at waypoint ' + f.at)
      checked++
    }
    assert(checked, 'Missing side view')
  }
  row.sizes = pictureSizes(job, moving)
}

function live(job, r, row, visual) {
  assert(r.flight === job.site && r.start?.mission === job.mission && r.start.graphics === 'webgpu', 'Wrong launch')
  assert.deepEqual(r.start.output, [job.width, job.height])
  row.loading = r.loading.times
  row.reload = r.reload
  row.route = digest([r.start.stand, r.start.seed])
  if (visual) {
    assert(r.pictures?.settled && (job.cameras || r.pictures.yaw7) && !r.sample, 'Incomplete picture sweep')
    if (job.cameras) {
      row.plates = cameraProof(job, r.camera)
      row.warnings.push(...new Set(r.camera.faults.flatMap(f => f.reasons)))
      row.sizes = pictureSizes(job, r.camera.frames)
    }
    row.pictures = r.pictures
    return
  }
  const { submitted, elapsed, intervals, sizes, setup, begin, end, status } = r.sample
  assert(setup === 'webgpu' && end > begin && status !== 'Ended' && row.loading.ready && row.reload?.ready, 'Incomplete live flight')
  row.clockRate = (end - begin) * 1000 / elapsed
  if (Math.abs(row.clockRate - 1) > .05) row.warnings.push('simulation clock drift exceeds 5%')
  if (job.plot) {
    const { completed, interrupted, size } = r.sample.plot ?? {}
    const { start } = r.sample
    assert(submitted === 0 && !intervals.length && !Object.keys(sizes).length, 'Unexpected hidden 3D submissions')
    assert(interrupted === false && size?.length === 2 && size.every(positive) && elapsed >= job.ms &&
      Number.isFinite(start) && Number.isFinite(elapsed) && completed?.length >= 2 &&
      completed.every((t, i) => t >= start && t <= start + elapsed && (!i || t > completed[i - 1])),
      'Incomplete direct maneuver chart')
    const gaps = completed.slice(1).map((t, i) => t - completed[i]).sort((a, b) => a - b)
    row.plot = { size, elapsed, submitted, redraws: completed.length, hz: 1000 * completed.length / elapsed,
      p95Ms: gaps[Math.ceil(.95 * gaps.length) - 1], worstMs: gaps.at(-1) }
    return
  }
  assert(submitted >= 2 && elapsed >= job.ms && submitted === intervals.length + 1 &&
    Object.values(sizes).reduce((sum, n) => sum + n, 0) === submitted &&
    intervals.every(t => Number.isFinite(t) && t >= 0), 'Incomplete submissions')
  const sorted = intervals.toSorted((a, b) => a - b)
  const q = fraction => sorted[Math.ceil(fraction * sorted.length) - 1]
  row.cadence = { count: submitted, elapsed, fps: 1000 * submitted / elapsed, p50Ms: q(.5), p95Ms: q(.95), worstMs: q(1) }
  row.sizes = sizes
}

// Cadence counts submitted canvas images, never animation callbacks or
// compositor presents. An incomplete route can still carry useful diagnostics.
export function measurement(job, data, visual = false) {
  const isLive = job.kind === 'live'
  const r = isLive ? data.results?.[0] : data
  const device = isLive ? r?.gpu : r?.device
  const gpu = device?.devices?.at(-1)
  const software = gpu?.fallback || /swiftshader|llvmpipe|lavapipe/i.test(JSON.stringify(gpu))
  const adapter = software ? 'software' : gpu?.fallback === false ? 'hardware' : 'unknown'
  const errors = [...(r?.summary?.errors ?? r?.errors ?? []), ...(device?.errors ?? [])]
  if (r?.failure) errors.push(r.failure)
  if (device?.losses?.length || r?.graphicsLosses?.length) errors.push('WebGPU device lost')
  const row = { job, adapter, gpu, host: data.host, baselineCpuPercent: r?.baselineCpuPercent,
    flightCpuPercent: r?.flightCpuPercent, errors, warnings: [] }
  try {
    if (!visual) {
      row.cpuCoverage = cpuCoverage(r)
      if (row.cpuCoverage.status === 'incomplete')
        row.warnings.push('CPU sampler gap of ' + Math.round(row.cpuCoverage.gapMs) + ' ms')
    }
    if (device?.trace) row.warnings.push('instrumented command trace')
    if (device?.uploads) row.warnings.push('instrumented upload trace')
    if (isLive) {
      assert(data.results.length === 1 && data.duration === job.ms, 'Wrong live sample')
      live(job, r, row, visual)
    } else motion(job, r, row, visual)
    if (visual && (!isLive || job.cameras)) row.alerts = visualAlerts(isLive ? r.camera.frames : r.frames)
    if (!visual && !row.plot) assert(positive(row.cadence.fps), 'Missing cadence')
    if (Object.keys(row.sizes ?? {}).some(size => size !== job.width + 'x' + job.height))
      row.warnings.push('scaled internal resolution')
    assert(adapter !== 'unknown' && data.host?.cores && data.host.browser, 'Missing hardware metadata')
  } catch (error) { errors.push(error.message) }
  row.status = errors.length ? 'unqualified' : row.warnings.length ? 'degraded' : visual ? 'captured' : row.plot ? 'checked' : 'measured'
  return row
}

// Paired differences are observations, never a CPU correction or a claim
// of significance. The caller also checks the runner identity and mode.
export function pair(before, after) {
  if (after.job.plot || before?.job.plot) return { excluded: 'direct maneuver chart only' }
  if (!before) return { excluded: 'no baseline' }
  if (before.job.site !== after.job.site && after.job.change) return { excluded: after.job.change }
  if (after.job.kind === 'motion' && before.adapter === 'hardware' && after.adapter === 'hardware' &&
      before.route && after.route && before.route !== after.route)
    return { excluded: 'different route, rerun the baseline with the same flight path' }
  const gaps = [before, after].flatMap((r, i) => r.cpuCoverage?.status === 'incomplete' ?
    [i ? 'candidate' : 'baseline'] : [])
  if (gaps.length) return { excluded: 'CPU sampler gap in ' + gaps.join(' and ') }
  if ([before, after].some(r => r.status !== 'measured' || r.adapter !== 'hardware'))
    return { excluded: 'requires two clean hardware timings' }
  const key = ({ job, gpu, host: { load, ...machine }, route }) => ({ job, gpu, machine, route })
  if (!isDeepStrictEqual(key(before), key(after))) return { excluded: 'different device, case settings or route' }
  const drift = after.baselineCpuPercent - before.baselineCpuPercent
  if (![before, after].every(r => Number.isFinite(r.baselineCpuPercent)) || Math.abs(drift) > 5)
    return { excluded: 'missing baseline CPU or drift above 5 percentage points' }
  return { baselineFps: before.cadence.fps, fpsPercent: (after.cadence.fps / before.cadence.fps - 1) * 100,
    p95DeltaMs: after.cadence.p95Ms - before.cadence.p95Ms, cpuDriftPoints: drift }
}

function execute(args, dir, timeout) {
  const fd = openSync(join(dir, 'recorder.log'), 'w')
  const child = spawn(process.execPath, args, { stdio: ['ignore', fd, fd] })
  closeSync(fd)
  return new Promise(resolve => {
    let error, kill
    const timer = setTimeout(() => {
      error = 'Timeout after ' + timeout + 's'
      child.kill('SIGTERM') // allow Playwright to tear down Chromium
      kill = setTimeout(() => child.kill('SIGKILL'), 5000)
    }, timeout * 1000)
    child.on('error', e => { error = e.message })
    child.on('close', (code, signal) => {
      clearTimeout(timer)
      clearTimeout(kill)
      resolve(error ?? (code === 0 ? null : 'Recorder exited ' + (signal ?? code)))
    })
  })
}

function fingerprint(path) {
  assert(path && existsSync(join(path, 'sandbox.html')), 'Supply a built --dist (live) or --fixture (motion)')
  const sum = createHash('sha256')
  const entries = readdirSync(path, { recursive: true, withFileTypes: true })
  for (const file of entries.filter(f => f.isFile()).map(f => join(f.parentPath, f.name)).sort())
    sum.update(relative(path, file)).update(hash('sha256', readFileSync(file)))
  return sum.digest('hex')
}

function print(row) {
  const { job, adapter, gpu, host, cadence, zoom, baselineCpuPercent, flightCpuPercent, comparison } = row
  const view = zoom?.map(z => z.name + (z.reachedAt == null ? '?' : '')).join('→')
  console.log([job.id, row.status, job.width + 'x' + job.height, job.camera ?? 'live',
    view, row.speedMps != null && row.speedMps.toFixed(1) + ' m/s',
    cadence && cadence.fps?.toFixed(2) + ' submitted FPS, p95 ' + cadence.p95Ms?.toFixed(1) + ' ms',
    row.plot && row.plot.hz.toFixed(2) + ' chart redraws/s, p95 ' + row.plot.p95Ms.toFixed(1) + ' ms',
    job.change !== comparison?.excluded && job.change,
    row.loading && 'ready ' + row.loading.ready + ' ms', row.reload && 'reload ' + row.reload.ready + ' ms',
    row.phaseWait != null && 'aligned after ' + row.phaseWait + ' frames',
    host && [host.cpu, host.cores + ' CPUs', (host.memory / 2 ** 30).toFixed(1) + ' GiB', host.platform, host.browser].join(' '),
    baselineCpuPercent != null && 'CPU ' + baselineCpuPercent + '%→' + (flightCpuPercent ?? '?') + '%',
    row.cpuCoverage?.status === 'unavailable' && 'no interval CPU samples',
    adapter, gpu?.vendor, gpu?.architecture, gpu?.description,
    comparison && (comparison.excluded ?? comparison.fpsPercent.toFixed(1) + '% vs baseline'),
    ...row.warnings, ...row.errors].filter(Boolean).join(' | '))
  for (const alert of row.alerts ?? []) console.log(' ', describeAlert(alert))
}

export async function runSuite(options, invoke = execute) {
  const { out, only, visual = false, suite = only ? 'full' : 'smoke', resume, baseline } = options
  const timeout = Number(options.timeout ?? 420), shard = Number(options.shard ?? 0), shards = Number(options.shards ?? 1)
  assert(out && Number.isInteger(timeout) && timeout > 0 && timeout <= 86400, 'Set --out and a timeout in seconds')
  const ids = only?.split(',')
  assert(!options.cameras || (visual && options.fixture), 'Use --cameras with --visual and --fixture')
  const pace = options['pace-visual']
  assert(!pace || visual && !options.cameras, 'Use --pace-visual only with --visual motion recordings')
  assert(!options.reel || visual && !options.cameras, 'Use --reel only for visual motion jobs')
  const jobs = frameCases({ visual, suite, shard, shards })
    .filter(job => (!ids || ids.includes(job.id)) && (!options.cameras || job.kind === 'live'))
    .map(job => options.reel && job.kind === 'motion' ? { ...job, args: [...job.args, '--reel'] } : job)
    .map(job => pace && job.kind === 'motion' ? { ...job, args: [...job.args, '--pace-visual'] } : job)
    .map(job => options.cameras ? { ...job, cameras: true, args: job.args.map(arg => arg === '--inspect' ? '--cameras' : arg) } : job)
  assert(jobs.length && (!ids || jobs.length === ids.length), 'Empty selection or unknown, duplicate or off-shard --only id')
  const dirs = { motion: options.fixture, live: options.cameras ? options.fixture : options.dist ?? 'dist' }
  const builds = {}
  for (const { kind } of jobs) builds[kind] ??= fingerprint(dirs[kind])
  const cpu = cpus()
  const runner = { node: digest(hostname()), platform: platform(), cores: cpu.length, cpu: cpu[0]?.model,
    availableCPUs: availableParallelism(), memory: totalmem(), browser: process.env.GRAVITY_BROWSER ?? null,
    headed: !!process.env.GRAVITY_HEADED, software: process.env.GRAVITY_SOFTWARE === '1' }
  if (process.env.GRAVITY_UPLOAD_TRACE === '1') runner.uploads = true
  const key = digest([runner, builds, visual, jobs])
  const file = join(out, 'report.json')
  const prior = existsSync(file) && read(file)
  assert(!prior || (resume && key === prior.key), 'Use a fresh --out or --resume with the same runner, builds and cases')
  const base = baseline && read(baseline)
  const report = { key, runner, builds, visual, suite, shard, shards, jobs, uiCoverage,
    baseline: base?.key,
    metric: visual ? 'visual evidence only' : 'submitted flight canvas images per wall second',
    plotMetric: !visual && jobs.some(job => job.plot) ? 'completed maneuver chart draws per wall second' : undefined,
    results: prior?.results ?? {} }
  mkdirSync(out, { recursive: true })
  function save() {
    writeFileSync(file + '.tmp', JSON.stringify(report, null, 2) + '\n')
    renameSync(file + '.tmp', file)
  }
  save()
  for (const job of jobs) {
    const old = report.results[job.id]
    const reuse = complete(old) && existsSync(join(out, old.artifact))
    const dir = reuse ? join(out, old.directory) : mkdtempSync(join(out, job.id + '-'))
    const args = [job.script, '--out', dir, '--dist', dirs[job.kind], ...job.args]
    let row = { job, warnings: [], errors: [] }, failure
    try {
      if (!reuse) failure = await invoke(args, dir, timeout)
      const files = globSync(job.kind === 'live' ? 'measurements.json' : '*/frames.json', { cwd: dir })
      assert(files.length === 1, 'Expected one raw recording')
      row = measurement(job, read(join(dir, files[0])), visual)
      row.artifact = join(relative(out, dir), files[0])
    } catch (e) { failure = [failure, e.message].filter(Boolean).join(', ') }
    row.directory = relative(out, dir)
    if (failure) {
      row.status = 'failed'
      row.errors.push(failure)
    }
    if (!reuse) writeFileSync(join(dir, 'result.json'), JSON.stringify(row, null, 2) + '\n')
    if (base) row.comparison = !isDeepStrictEqual(base.runner, runner) || base.visual !== visual ?
      { excluded: 'different runner or mode' } : pair(base.results[job.id], row)
    report.results[job.id] = row
    save()
    print(row)
  }
  return report
}

if (import.meta.main) {
  const s = { type: 'string' }, flag = { type: 'boolean' }
  const { values } = parseArgs({ options: { out: s, dist: s, fixture: s, only: s, suite: s, shard: s,
    shards: s, timeout: s, resume: flag, visual: flag, reel: flag, 'pace-visual': flag, cameras: flag, baseline: s } })
  const report = await runSuite(values)
  if (Object.values(report.results).some(r => !complete(r))) process.exitCode = 1
}
