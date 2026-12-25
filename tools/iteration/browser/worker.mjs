import assert from 'node:assert/strict'
import { once } from 'node:events'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { instrument } from './meter.mjs'
import { fromWeb, web, hash, ordered, edit, calibration, fixed, pins, kinds } from './fixture.mjs'

const now = () => performance.now()
const round = (ms) => Math.round(ms * 1000) / 1000
const send = (message) => process.send(message)
const [task] = await once(process, 'message')
const { tree, out, count, lane, reverse, endpoint } = task
const meter = instrument(tree)
let browser, context, server
const source = (kind) => join(tree, kind + '.ts')
const timeout = async (p, operation, ms = 20000) => {
  let timer
  try {
    return await Promise.race([
      p,
      new Promise((_, fail) => {
        timer = setTimeout(() => fail(Error('Timeout waiting for ' + operation)), ms)
      }),
    ])
  } finally {
    clearTimeout(timer)
  }
}

async function main() {
  const start = now()
  const { createServer, version } = await import(pathToFileURL(fromWeb.resolve('vite')).href)
  const { chromium } = fromWeb('playwright')
  const imports_ms = now() - start
  const serverStart = now()
  server = await createServer({
    root: tree,
    configFile: false,
    plugins: [meter.plugin],
    cacheDir: join(tree, '.vite-private'),
    optimizeDeps: { entries: ['index.html'] },
    logLevel: 'error',
    server: {
      host: '127.0.0.1',
      port: 0,
      strictPort: false,
      fs: { allow: [tree, join(web, 'node_modules')] },
    },
  })
  await server.listen()
  const server_ms = now() - serverStart
  const url = 'http://127.0.0.1:' + server.httpServer.address().port
  browser = await chromium.connect(endpoint)
  context = await browser.newContext({ viewport: { width: 440, height: 330 }, deviceScaleFactor: 1 })
  const page = await context.newPage()
  page.setDefaultTimeout(20000)
  const cdp = await context.newCDPSession(page)
  await cdp.send('Performance.enable')
  async function memory() {
    const { metrics } = await cdp.send('Performance.getMetrics')
    return Object.fromEntries(
      metrics
        .filter((m) => ['JSHeapUsedSize', 'Nodes', 'JSEventListeners', 'Documents'].includes(m.name))
        .map((m) => [m.name, m.value]),
    )
  }
  const faults = [],
    obsolete = []
  let generation, request
  function failure(text) {
    faults.push(text)
    request?.reject(Error(text))
  }
  page.on('console', (m) => {
    if (m.type() === 'error') failure(m.text())
  })
  page.on('pageerror', (e) => failure(String(e)))
  page.on('request', (req) => {
    if (req.url().startsWith('http') && new URL(req.url()).origin !== url)
      failure('Non-loopback resource')
  })
  page.on('framenavigated', () => {
    if (generation) failure('Unexpected full reload')
  })
  await page.exposeFunction('gravityResult', (record) => {
    if (
      !request ||
      record.generation !== generation ||
      record.revision !== request.revision ||
      record.kind !== request.kind ||
      (record.kind === 'projection' && record.value.calibration !== request.calibration)
    ) {
      obsolete.push({ kind: record.kind, revision: record.revision })
      return false
    }
    const target = request
    request = undefined
    target.resolve({ record, received: now() })
    return true
  })
  const open = now()
  await page.goto(url)
  await page.waitForFunction(() => window.bench?.hello)
  const hello = await page.evaluate(() => window.bench.hello)
  const initial_ms = now() - open
  generation = hello.generation
  assert.equal(hello.asset, pins.sha256)
  assert.equal(hello.projection.revision, hash(readFileSync(source('projection'))))
  assert.equal(hello.projection.reading, fixed(290500))
  assert.equal(hello.camera.revision, hash(readFileSync(source('camera'))))
  assert.equal(hello.camera.picked, pins.entity)
  assert.equal(hello.projection.calibration, hash(calibration(0)))
  const plan = ordered(count, lane, reverse)
  const warm = [edit('projection', -3), edit('camera', -3), edit('projection', -2), edit('camera', -2)]
  const radii = [
    ...new Set(
      [...warm, ...plan].filter((e) => e.kind === 'camera').flatMap((e) => [e.actual, e.expected]),
    ),
  ]
  const referenceStart = now()
  const references = await timeout(
    page.evaluate((list) => window.bench.reference(list), radii),
    'GPU references',
    60000,
  )
  const reference_ms = now() - referenceStart
  const images = new Map(references.map((r) => [r.radius, r]))
  assert.equal(images.size, radii.length)
  assert.equal(
    new Set(references.map((r) => r.pixels)).size,
    images.size,
    'Repeated GPU reference image',
  )
  assert(
    references.every(
      (r) => r.picked === pins.entity && r.readback_bytes === hello.width * hello.height * 4,
    ),
  )
  const reference_hash = hash(JSON.stringify([...images.entries()].sort(([a], [b]) => a - b)))
  const reservations = { mesh: 0, geometry: 0, shader: 0 }
  function next(e, cal = hash(calibration(0))) {
    assert.equal(request, undefined)
    request = { ...Promise.withResolvers(), kind: e.kind, revision: e.revision, calibration: cal }
    return request.promise
  }
  const files = new Set(),
    captured = []
  async function trial(e, serial) {
    const folder = join(out, String(serial))
    mkdirSync(folder)
    const file = source(e.kind)
    const pending = next(e)
    meter.begin()
    const t = now()
    writeFileSync(file, e.source)
    const saved = now()
    const { record, received } = await timeout(pending, e.kind + ' ' + e.revision)
    const { value } = record
    // Reject stale contents even if a prior HMR delivery matched the
    // original request before a second edit reached the server.
    assert.equal(hash(readFileSync(file)), e.revision, 'Superseded source')
    assert.equal(record.at_us, pins.at_us)
    let valid, correct
    if (e.kind === 'projection') {
      valid = value.reading === fixed(e.expected)
      correct = value.reading === fixed(e.actual)
    } else {
      const reference = images.get(e.expected)
      valid = value.radius === e.expected && value.pixels === reference.pixels
      correct =
        value.radius === e.actual &&
        value.pixels === images.get(e.actual).pixels &&
        value.picked === pins.entity &&
        value.readback_bytes === hello.width * hello.height * 4
      assert.deepEqual(value.landmark, images.get(e.actual).landmark)
    }
    correct = correct && valid === (e.role !== 'failure')
    const first = now()
    const m = meter.end()
    const fileName = e.kind + '.ts'
    const receipt = {
      kind: e.kind,
      index: e.index,
      role: e.role,
      revision: e.revision,
      expected: e.expected,
      observed: value.reading ?? value.radius,
      pixels: value.pixels,
      valid,
      correct,
      save_ms: round(saved - t),
      watch_ms: round((m.watch[0]?.at ?? saved) - saved),
      transform_ms: round((m.transforms[0]?.at ?? received) - (m.watch[0]?.at ?? saved)),
      reply_ms: round(received - t),
      browser_ms: round(record.elapsed_ms),
      first_ms: round(first - t),
      http_requests: m.http.length,
      http_bytes: m.http_bytes,
      unknown_http_bytes: m.unknown_http_bytes,
      transforms: m.transforms.length,
      files: m.files.size,
      read_bytes: m.read_bytes,
      write_bytes: m.write_bytes,
      readback_bytes: value.readback_bytes ?? 0,
      metadata: m.metadata,
      rss_bytes: process.memoryUsage.rss(),
    }
    writeFileSync(join(folder, 'verdict.json'), JSON.stringify(receipt))
    assert(correct, 'Unexpected result ' + JSON.stringify(receipt))
    assert.equal(record.meshes, hello.meshes, 'Mesh rebuild')
    assert.equal(record.cameras, 0, 'Retained trial camera')
    assert.deepEqual(record.added, reservations, 'Unexpected resource build')
    assert.deepEqual(faults, [])
    assert.equal(m.unrelated.size, 0, 'Touched padded data')
    assert.equal(m.scans.size, 0, 'Scanned directories ' + [...m.scans])
    assert.equal(m.watch.length, 1, 'Expected one Vite update ' + JSON.stringify(m.watch))
    assert.equal(m.watch[0].name, fileName)
    assert.deepEqual(
      m.transforms.map((row) => row.name),
      [fileName],
      'Unexpected transform closure',
    )
    assert.deepEqual(m.http, ['/' + fileName], 'Unexpected network closure')
    assert.equal(m.unknown_http_bytes, 0, 'Unmeasured response')
    assert(m.read_bytes >= m.write_bytes && m.write_bytes === Buffer.byteLength(e.source))
    for (const name of m.files) files.add(name)
    receipt.total_ms = round(now() - t)
    return receipt
  }
  const warmStart = now()
  for (const [i, e] of warm.entries()) await trial(e, 'warm-' + i)
  const warmup_ms = now() - warmStart
  const setup = {
    vite: version,
    browser: browser.version(),
    hello,
    reference_hash,
    imports_ms,
    server_ms,
    initial_ms,
    reference_ms,
    warmup_ms,
    setup_ms: now() - start,
    cold_work: { ...meter.totals },
    memory: await memory(),
  }
  send({ type: 'ready', setup })
  const [instruction] = await once(process, 'message')
  assert.equal(instruction, 'run')
  const before = { ...meter.totals }
  const cpu = process.cpuUsage()
  const began = now()
  const baselineHeap = await memory(),
    memorySamples = [baselineHeap]
  for (const [index, e] of plan.entries()) {
    const row = await trial(e, index)
    captured.push(row)
    if (index === 0 || e.role === 'failure' || (index + 1) % 20 === 0)
      send({
        type: 'progress',
        done: index + 1,
        total: plan.length,
        kind: row.kind,
        role: row.role,
        first_ms: row.first_ms,
        total_ms: row.total_ms,
        valid: row.valid,
      })
    if ((index + 1) % 10 === 0) memorySamples.push(await memory())
  }
  const elapsed_ms = round(now() - began)
  const usage = process.cpuUsage(cpu)
  const counts = Object.fromEntries(Object.entries(meter.totals).map(([k, v]) => [k, v - before[k]]))
  assert.equal(counts.asset_requests, 0)
  assert.equal(counts.transforms, plan.length)
  assert.deepEqual(obsolete, [])
  const peak = Object.fromEntries(
    Object.keys(baselineHeap).map((k) => [k, Math.max(...memorySamples.map((m) => m[k]))]),
  )
  send({ type: 'measured', elapsed_ms })
  const [wrap] = await once(process, 'message')
  assert.equal(wrap, 'verify')
  // Defer a real browser verdict, supersede it and deliver it after a
  // different build. The old result must not enter the current sample.
  await page.evaluate(() => window.bench.hold())
  const old = edit('projection', 55)
  writeFileSync(source(old.kind), old.source)
  await page.waitForFunction(() => window.bench.waiting)
  const newer = edit('projection', 56)
  await trial(newer, 'superseding')
  await page.evaluate(() => window.bench.release())
  assert.deepEqual(obsolete, [{ kind: old.kind, revision: old.revision }])
  // A dependency update changes the displayed result without changing its
  // immediate parent. Both hashes are necessary to identify the answer.
  const changes = []
  for (const value of [100, 0]) {
    const dependency = calibration(value)
    const event = next(newer, hash(dependency))
    writeFileSync(source('zero'), dependency)
    const { record } = await timeout(event, 'transitive calibration')
    assert.equal(record.value.reading, fixed(newer.expected + value))
    changes.push({
      revision: record.revision,
      dependency: record.value.calibration,
      reading: record.value.reading,
    })
  }
  const final = await page.evaluate(() => window.bench.dispose())
  assert.deepEqual(final.added, reservations)
  assert.equal(final.residency.models, 0)
  assert.deepEqual(faults, [])
  assert.equal(obsolete.length, 1)
  send({
    type: 'done',
    rows: captured,
    details: {
      lane,
      reverse,
      elapsed_ms,
      files: [...files].sort(),
      counts,
      cpu_us: usage,
      peak_rss_kib: process.resourceUsage().maxRSS,
      browser_heap: {
        start: baselineHeap,
        peak,
        last: memorySamples.at(-1),
        samples: memorySamples.length,
      },
      excluded_fault_checks: { cancelled: old.revision, accepted: newer.revision, obsolete, changes },
    },
  })
}

try {
  await main()
} catch (error) {
  send({ type: 'error', message: error.stack ?? String(error) })
  process.exitCode = 1
} finally {
  await context?.close()
  await browser?.close()
  await server?.close()
  meter.dispose()
  process.disconnect()
}
