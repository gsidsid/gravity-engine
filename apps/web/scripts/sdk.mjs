// Disposable PostgreSQL and two independent pilot connections in headless
// Chromium. Use a release Vite build, the worker and a native reference.
// Exit 0 passes and 1 fails. 75 means the game server paused itself because it
// fell too far behind, so the run says nothing about the SDK. Try again later.
import { build, preview } from 'vite'
import { chromium } from 'playwright'
import { spawn, spawnSync } from 'node:child_process'
import { createInterface } from 'node:readline'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createHash } from 'node:crypto'
import { readFileSync, rmSync, mkdtempSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { once } from 'node:events'
import { connect, createServer } from 'node:net'
import assert from 'node:assert/strict'
import { compareTenMinutes } from './ten-minutes.mjs'
const base = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')
const root = resolve(base, 'apps/host/tests/sdk')
const dir = mkdtempSync(resolve(base, '.local/sdk-build-'))
const full = (name) => resolve(base, name)
const wasm = readFileSync(full('apps/host/sdk/pkg/gravity_bg.wasm'))
const sha = (b) => createHash('sha256').update(b).digest('hex')
const release = resolve(
  base,
  process.env.CARGO_TARGET_DIR || process.env.CARGO_BUILD_TARGET_DIR || 'target',
  'release',
)
const host = process.env.GRAVITY_SDK_HOST
  ? full(process.env.GRAVITY_SDK_HOST)
  : resolve(release, 'gravity-universe')
const native = resolve(release, 'gravity-predict')
let server, browser, authority
const outDir = dir
const trials = Number(process.env.GRAVITY_TRIALS || 3)
assert.ok(Number.isInteger(trials) && trials > 0 && trials <= 10)
assert.match(process.env.GRAVITY_PG_DIR ?? '', /^\/tmp\/gravity\.\w+$/)
const report = {
  browser: '',
  cases: [],
  tenMinutes: {},
  wasm: sha(wasm),
  wasmBytes: wasm.byteLength,
  wasmGzipBytes: gzipSync(wasm).length,
  host: sha(readFileSync(host)),
  native: sha(readFileSync(native)),
  profile: 'release',
}
const dist = (a, b) => Math.hypot(...a.map((x, i) => x - b[i]))
const stats = (values) => {
  const at = (p) => values[Math.ceil(p * values.length) - 1]
  return { n: values.length, p50: at(0.5), p95: at(0.95), p99: at(0.99), max: at(1) }
}
const TICK_US = 1e6 / 60
const PAUSED = /safe frontier lag exceeded at tick (\d+) \((\d+) us\), writer paused/
class ServerPaused extends Error {}
/** Start the server and keep what it says about each tick. */
function start(args) {
  const child = spawn(host, args, { cwd: base, stdio: ['ignore', 'pipe', 'pipe'] })
  const lines = createInterface({ input: child.stdout })
  const ticks = []
  let log = ''
  lines.on('line', (line) => {
    const row = line.startsWith('{') ? JSON.parse(line) : {}
    if (row.lag_us && row.sql_us) ticks.push(row)
  })
  child.stderr.setEncoding('utf8').on('data', (text) => {
    process.stderr.write(text)
    log += text
  })
  // "close" follows the last output, so the reason for an exit is complete.
  return { child, lines, ticks, log: () => log, closed: once(child, 'close') }
}
function pace({ ticks }) {
  const spread = (key) => {
    const { p50, p95, max } = stats(ticks.map((t) => t[key].max / 1000).sort((a, b) => a - b))
    return { p50, p95, max }
  }
  if (!ticks.length) return { ticks: 0 }
  return {
    ticks: ticks.length,
    commitMs: spread('sql_us'),
    lagMs: spread('lag_us'),
    simulationMs: spread('simulation_us'),
    commitsOverOneTick: ticks.filter((t) => t.sql_us.max > TICK_US).length,
  }
}
/** Every exit is checked, also one that came before this call. */
async function stop() {
  if (!authority) return
  const last = authority
  authority = undefined
  const { child } = last
  if (child.exitCode === null && child.signalCode === null) child.kill('SIGINT')
  const [code, signal] = await last.closed
  const pause = PAUSED.exec(last.log())
  if (code !== 0 && pause) {
    const seen = { atTick: Number(pause[1]), behindMs: Number(pause[2]) / 1000, ...pace(last) }
    throw new ServerPaused(JSON.stringify({ result: 'server paused', ...seen }))
  }
  assert.equal(code, 0, 'authority stopped abnormally ' + signal)
}
const lost = (text) =>
  /connection (closed|failed)|Failed to fetch|ERR_CONNECTION_|WebSocket connection to/i.test(text)
/** A pause explains a lost connection and nothing else. Any other failure stands. */
async function explain(error) {
  if (!authority || !lost(error.message.split('\n')[0]) || !pageErrors.every(lost)) return error
  // The browser can notice before the server has finished exiting.
  await Promise.race([authority.closed, new Promise((done) => setTimeout(done, 2000))])
  if (!PAUSED.test(authority.log())) return error
  return stop().then(
    () => error,
    (reason) => reason,
  )
}
/** A loopback relay that delays both directions unevenly and keeps the order. */
async function delayed(port, rtt) {
  const sockets = new Set()
  const relay = createServer((client) => {
    const origin = connect(port, '127.0.0.1')
    for (const [from, to] of [
      [client, origin],
      [origin, client],
    ]) {
      sockets.add(from.setNoDelay(true))
      // One chain for each direction. Separate timers could change the order.
      let chain = Promise.resolve()
      const later = (action) => {
        const due = performance.now() + (rtt / 2) * (0.875 + Math.random() / 4)
        chain = chain.then(async () => {
          const left = due - performance.now()
          if (left > 0) await new Promise((done) => setTimeout(done, left))
          action()
        })
      }
      from.on('data', (chunk) => later(() => to.write(chunk)))
      from.on('close', () => later(() => to.destroy()))
      from.on('error', () => {})
    }
  })
  relay.listen(0, '127.0.0.1')
  await once(relay, 'listening')
  const close = () => {
    for (const socket of sockets) socket.destroy()
    relay.close()
  }
  return { rtt, port: relay.address().port, close }
}
let pageErrors = []
try {
  await build({
    root,
    configFile: false,
    logLevel: 'error',
    worker: { format: 'es' },
    build: { outDir, target: 'es2022', emptyOutDir: true },
  })
  server = await preview({
    root,
    configFile: false,
    logLevel: 'error',
    build: { outDir },
    preview: { host: '127.0.0.1', port: 5173, strictPort: true },
  })
  browser = await chromium.launch({ channel: process.env.GRAVITY_BROWSER || 'chrome' })
  report.browser = browser.version()
  for (let trial = 0; trial < trials; trial++) {
    const world = 'sdk' + trial
    const setup = [
      '--profile',
      'physical',
      '--world',
      world,
      '--blueprint',
      'examples/workshop/shipyard.json',
    ]
    pageErrors = []
    const running = start([...setup, '--port', '0', '--metrics', '1'])
    authority = running
    const line = await once(running.lines, 'line', { signal: AbortSignal.timeout(10000) })
    const ready = JSON.parse(line[0])
    const page = await browser.newPage()
    const errors = pageErrors
    page.on('pageerror', (error) => errors.push(error.message))
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text())
    })
    await page.goto('http://127.0.0.1:5173/')
    await page.waitForFunction(() => typeof window.run === 'function', null, { timeout: 5000 })
    const result = await page.evaluate(async (status) => window.run(status), ready)
    if (!trial) {
      const relays = await Promise.all([30, 100, 200].map((rtt) => delayed(ready.port, rtt)))
      try {
        const ports = relays.map(({ rtt, port }) => ({ rtt, port }))
        report.clock = await page.evaluate(([info, relays]) => window.clocks(info, relays), [ready, ports])
      } finally {
        for (const relay of relays) relay.close()
      }
    }
    assert.deepEqual(
      errors.filter((text) => !lost(text)),
      [],
    )
    if (errors.length) throw Error('connection failed after the run: ' + errors[0])
    const endings = await page.evaluate((info) => window.endings(info), ready)
    // Hold the promise in the page, so that nothing here waits before the server stops.
    const stopping = page.evaluate(() => window.stopped())
    stopping.catch(() => {})
    await stop()
    endings.stopped = await stopping
    assert.deepEqual(endings, {
      grant: 'bad_grant',
      rules: 'incompatible',
      replaced: 'replaced',
      stopped: 'stopping',
    })
    report.endings = endings
    await page.close()
    const proc = spawnSync(native, [], {
      input: JSON.stringify(result.batch),
      encoding: 'utf8',
      timeout: 8000,
    })
    assert.equal(proc.status, 0, proc.stderr)
    const [a, b, c] = proc.stdout
      .trim()
      .split('\n')
      .map((row) => JSON.parse(row))
    assert.equal(b.trace.reused, b.trace.readings.length)
    const readings = result.answer.trace.readings
    assert.equal(readings.length, a.trace.readings.length)
    const error = { positionM: 0, velocityMS: 0, rangeM: 0, radiusM: 0 }
    for (let i = 0; i < readings.length; i++) {
      const r = readings[i],
        t = a.trace.readings[i]
      for (const k of ['at_us', 'frame', 'fuel_mg', 'spent_mg', 'firing', 'planned', 'records'])
        assert.deepEqual(r.own[k], t.own[k])
      error.positionM = Math.max(error.positionM, dist(r.own.position_m, t.own.position_m))
      error.velocityMS = Math.max(error.velocityMS, dist(r.own.velocity_m_s, t.own.velocity_m_s))
      error.rangeM = Math.max(error.rangeM, Math.abs(r.relative.range_m - t.relative.range_m))
      const [seen, reference] = [r.relative.extrapolation, t.relative.extrapolation]
      assert.equal(seen.state, 'within')
      assert.equal(reference.state, 'within')
      error.radiusM = Math.max(error.radiusM, Math.abs(seen.radius_m - reference.radius_m))
    }
    assert.ok(
      error.positionM < 1e-5 && error.velocityMS < 1e-7 && error.rangeM < 1e-5 && error.radiusM < 1e-9,
      JSON.stringify(error),
    )
    const check = spawnSync(host, [...setup, '--verify'], {
      cwd: base,
      encoding: 'utf8',
      timeout: 10000,
    })
    assert.equal(check.status, 0, check.stderr)
    const { history, balance } = JSON.parse(check.stdout)
    assert.equal(history.tick, history.replayed)
    assert.equal(balance.fuel.spent_mg, result.observed.spentMg)
    const editsMs = stats(result.observed.timings)
    assert.ok(editsMs.p95 < 50, '50 ms warm edit budget exceeded')
    report.tenMinutes[trial + 1] = compareTenMinutes(c, result.ten)
    report.cases.push({
      ...result.observed,
      editsMs,
      error,
      readings: readings.length,
      replayed: history.replayed,
      server: pace(running),
    })
  }
  console.log(JSON.stringify(report))
} catch (error) {
  const reason = await explain(error)
  if (!(reason instanceof ServerPaused)) throw reason
  // Only a pass is written to standard output.
  console.error(reason.message)
  if (reason !== error) console.error('The run ended with: ' + error.message.split('\n')[0])
  console.error(
    'The game server fell too far behind and paused. This is not an SDK result. Run again on a quieter machine.',
  )
  process.exitCode = 75
} finally {
  // An earlier error is the one to show.
  await stop().catch((error) => console.error(error.message))
  await browser?.close()
  await server?.close()
  rmSync(dir, { force: true, recursive: true })
}
