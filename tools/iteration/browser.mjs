// §14.5 browser edit probes. Each lane has its own Vite process, source
// tree, cache, loopback port, browser context and output. Only immutable npm
// dependencies and a single prestarted Chromium process are shared.
import assert from 'node:assert/strict'
import { execFileSync, fork } from 'node:child_process'
import { cpus, freemem, loadavg, release, tmpdir, totalmem } from 'node:os'
import { parseArgs } from 'node:util'
import { basename, join, resolve } from 'node:path'
import {
  cpSync,
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { gzipSync } from 'node:zlib'
import { compileCatalog } from '../../apps/web/scripts/content/catalog.mjs'
import {
  root,
  web,
  fixtureDir,
  fromWeb,
  clients,
  gpuModules,
  modules,
  pins,
  budgets,
  kinds,
  summary,
  sources,
  hash,
} from './browser/fixture.mjs'

const options = parseArgs({
  options: {
    preview: { type: 'boolean' },
    out: { type: 'string' },
    factor: { type: 'string' },
    workers: { type: 'string' },
    restart: { type: 'boolean' },
  },
}).values
const preview = !!options.preview
const count = preview ? 8 : 50
const workerFilter = options.workers === undefined ? undefined : Number(options.workers)
const factorFilter = options.factor === undefined ? undefined : Number(options.factor)
if (preview && ((workerFilter ?? 1) !== 1 || (factorFilter ?? 0) !== 0))
  throw Error('Preview is one small worktree')
const cells = (
  preview
    ? [[1, 0]]
    : [
        [1, 0],
        [3, 10],
        [1, 1],
        [3, 1],
        [1, 10],
        [3, 0],
      ]
).filter(
  ([w, f]) =>
    (workerFilter === undefined || workerFilter === w) &&
    (factorFilter === undefined || factorFilter === f),
)
if (!cells.length) throw Error('Select --workers 1|3 and --factor 0|1|10')
const matrix = cells.length === 6
const revision = sources()
const store = options.out
  ? resolve(options.out)
  : join(root, preview ? '.local' : 'evidence', 'iteration', 'browser')
mkdirSync(store, { recursive: true })
const output = mkdtempSync(join(store, (preview ? 'preview-' : 'run-') + revision.slice(0, 12) + '-'))
const scratch = realpathSync(mkdtempSync(join(tmpdir(), 'gravity-hmr-')))
const { chromium } = fromWeb('playwright')
const measured = [],
  events = []
const start = performance.now()
function log(e) {
  events.push({ at_ms: Math.round(performance.now() - start), ...e })
  console.log(JSON.stringify(e))
}
const report = {
  format: 1,
  command:
    'node tools/iteration/browser.mjs' +
    process.argv
      .slice(2)
      .map((v) => ' ' + v)
      .join(''),
  source_revision: revision,
  scope: matrix ? 'six browser cells' : 'focused browser subset',
  started: new Date().toISOString(),
  machine: {
    cpu: cpus()[0].model,
    logical_cores: cpus().length,
    ram: totalmem(),
    os: release(),
    platform: process.platform,
    arch: process.arch,
  },
  settings: {
    count_per_path_per_worker: count,
    workloads: kinds,
    budgets,
    chromium_processes: 1,
    fixture: pins.id,
    clock_us: pins.at_us,
    seed: pins.seed,
    asset: pins.sha256,
    node: process.version,
    worktree: 'private copies of the tested closure and full generated unrelated population',
    pressure: 'one or three concurrent Vite processes, other machine activity uncontrolled',
    measurement: 'source write to revision check and assertion, then receipt and workload checks',
    bytes:
      'Node readFile/writeFile for paths within each tree, Vite HTTP body and GPU readback separately',
  },
  cells: [],
  comparisons: [],
}
let browserServer, prepared
const active = new Set()

function prepare(tree, factor) {
  const t = performance.now()
  mkdirSync(join(tree, 'src/presentation'), { recursive: true })
  mkdirSync(join(tree, 'src/gpu'), { recursive: true })
  for (const name of gpuModules)
    copyFileSync(join(web, 'src/gpu', name), join(tree, 'src/gpu', name))
  for (const name of clients) copyFileSync(join(fixtureDir, name), join(tree, name))
  for (const name of modules)
    copyFileSync(join(web, 'src/presentation', name), join(tree, 'src/presentation', name))
  for (const file of ['package.json', 'package-lock.json'])
    copyFileSync(join(web, file), join(tree, file))
  symlinkSync(join(web, 'node_modules'), join(tree, 'node_modules'), 'dir')
  const ts = JSON.parse(readFileSync(join(web, 'tsconfig.json')))
  ts.include = ['*.ts', 'src/presentation', 'src/gpu']
  writeFileSync(join(tree, 'tsconfig.json'), JSON.stringify(ts))
  cpSync(join(scratch, 'catalog/public'), join(tree, 'public/models'), { recursive: true })
  writeFileSync(
    join(tree, 'fixture.json'),
    JSON.stringify({
      ...pins,
      manifest: '/models/' + basename(prepared.manifests.public.path),
    }),
  )
  const clone_ms = performance.now() - t
  const volume = JSON.parse(
    execFileSync('python3', ['tools/iteration/volume.py', tree, '--factor', String(factor)], {
      cwd: root,
    }),
  )
  return { clone_ms, volume, setup_ms: performance.now() - t }
}

function spawn(task, code) {
  const phases = Object.fromEntries(
    ['ready', 'measured', 'done', 'exited'].map((name) => [name, Promise.withResolvers()]),
  )
  for (const p of Object.values(phases)) p.promise.catch(() => {})
  const worker = fork(join(fixtureDir, 'worker.mjs'), [], {
    cwd: task.tree,
    execArgv: [],
    env: { ...process.env, RAYON_NUM_THREADS: '1', UV_THREADPOOL_SIZE: '2', GOMAXPROCS: '1' },
    stdio: ['ignore', 'inherit', 'inherit', 'ipc'],
  })
  active.add(worker)
  const abort = (e) => Object.values(phases).forEach((p) => p.reject(e))
  let complete = false
  worker.on('message', (e) => {
    if (e.type === 'error') abort(Error(code + ' ' + e.message))
    else if (e.type === 'progress') log({ lane: code, ...e })
    else {
      if (e.type === 'done') complete = true
      phases[e.type].resolve(e)
    }
  })
  worker.on('error', abort)
  worker.on('exit', (exit, signal) => {
    active.delete(worker)
    if (exit !== 0 || !complete) abort(Error(code + ' exited ' + (signal ?? exit)))
    else phases.exited.resolve()
  })
  worker.send(task)
  return {
    wait: (phase) => phases[phase].promise,
    send: (message) => worker.send(message),
    stop: () => {
      if (active.has(worker)) worker.kill('SIGTERM')
    },
  }
}

const pressure = () => ({ free_bytes: freemem(), load_1_5_15_min: loadavg() })
async function runCell(width, factor, ordinal, restart = false) {
  const code = restart ? 'restart' : width + 'w-' + factor + 'x'
  const dir = join(scratch, code)
  const cell = { code, width, factor, before: pressure(), lanes: [] }
  const tasks = []
  for (let lane = 0; lane < width; lane++) {
    const tree = join(dir, String(lane))
    const out = join(dir, 'verdicts-' + lane)
    mkdirSync(out, { recursive: true })
    const prep = prepare(tree, factor)
    cell.lanes.push({ lane, ...prep })
    tasks.push({
      tree,
      out,
      lane,
      endpoint: browserServer.wsEndpoint(),
      reverse: restart || (ordinal + lane) % 2 === 1,
      count: restart ? 8 : count,
    })
  }
  if (ordinal === 0 && !restart) {
    const t = performance.now()
    execFileSync(
      process.execPath,
      [join(web, 'node_modules/typescript/bin/tsc'), '--noEmit', '--pretty', 'false'],
      {
        cwd: tasks[0].tree,
        stdio: 'inherit',
      },
    )
    report.fixture_typecheck_ms = performance.now() - t
  }
  log({ cell: code, prepared: cell.lanes.map((l) => l.volume.counts) })
  const started = performance.now()
  const lanes = tasks.map((t) => spawn(t, code + '/' + t.lane))
  const barrier = (phase) => Promise.all(lanes.map((l) => l.wait(phase)))
  let success = false
  try {
    const boot = await barrier('ready')
    for (const [i, { setup }] of boot.entries()) {
      cell.lanes[i].setup = setup
      const environment = hash(
        JSON.stringify({
          revision,
          node: process.version,
          platform: process.platform,
          arch: process.arch,
          vite: setup.vite,
          browser: setup.browser,
          adapter: setup.hello.device,
          dimensions: [setup.hello.width, setup.hello.height],
          asset: setup.hello.asset,
          seed: pins.seed,
          instant: pins.at_us,
          catalog: report.catalog_revision,
        }),
      )
      report.environment ??= environment
      assert.equal(report.environment, environment, 'Runtime changed between lanes')
      if (!restart) {
        report.reference_hash ??= setup.reference_hash
        assert.equal(
          setup.reference_hash,
          report.reference_hash,
          'GPU references differ across worktrees',
        )
      }
    }
    cell.cold_wall_ms = performance.now() - started
    const measuredAt = performance.now()
    lanes.forEach((l) => l.send('run'))
    await barrier('measured')
    cell.warm_wall_ms = performance.now() - measuredAt
    lanes.forEach((l) => l.send('verify'))
    const results = await barrier('done')
    await barrier('exited')
    const rows = []
    for (const [i, r] of results.entries()) {
      Object.assign(cell.lanes[i], r.details)
      const decorated = r.rows.map((row) => ({ cell: code, lane: i, ...row }))
      rows.push(...decorated)
      cell.lanes[i].paths = Object.fromEntries(
        kinds.map((k) => [
          k,
          summary(
            r.rows.filter((e) => e.kind === k),
            budgets[k],
          ),
        ]),
      )
    }
    if (restart) {
      const control = measured.filter((row) => row.cell === report.cells[0].code && row.lane === 0)
      for (const row of rows) {
        const other = control.find((r) => r.revision === row.revision)
        assert(
          other &&
            row.pixels === other.pixels &&
            row.observed === other.observed &&
            row.valid === other.valid,
          'Clean restart disagrees at ' + row.revision,
        )
      }
      cell.exact_comparisons = rows.length
    }
    measured.push(...rows)
    cell.after = pressure()
    cell.paths = Object.fromEntries(
      kinds.map((k) => [
        k,
        summary(
          rows.filter((e) => e.kind === k),
          budgets[k],
        ),
      ]),
    )
    assert.equal(revision, sources(), 'Source changed during test')
    log({
      cell: code,
      verdict: 'checked',
      warm_ms: Math.round(cell.warm_wall_ms),
      p95_ms: Object.fromEntries(kinds.map((k) => [k, cell.paths[k].total_ms.p95])),
    })
    success = true
    return cell
  } finally {
    if (!success) lanes.forEach((l) => l.stop())
    else rmSync(dir, { force: true, recursive: true })
  }
}
async function boot() {
  const start = performance.now()
  browserServer = await chromium.launchServer({
    host: '127.0.0.1',
    port: 0,
    channel: process.env.GRAVITY_BROWSER ?? 'chrome',
    headless: !process.env.GRAVITY_HEADED,
    args: process.env.GRAVITY_SOFTWARE
      ? ['--enable-unsafe-webgpu', '--use-vulkan=swiftshader', '--enable-unsafe-swiftshader']
      : ['--enable-gpu'],
  })
  return performance.now() - start
}
function archive(name, rows) {
  const bytes = gzipSync(rows.map((v) => JSON.stringify(v) + '\n').join(''))
  writeFileSync(join(output, name), bytes)
  return { name, rows: rows.length, bytes: bytes.length, sha256: hash(bytes) }
}

function stop() {
  for (const worker of active) worker.kill('SIGTERM')
}
process.once('SIGINT', stop)
process.once('SIGTERM', stop)
try {
  log({ output, revision, preview, cells })
  prepared = await compileCatalog({ file: 'examples/assets/relay.json', out: join(scratch, 'catalog') })
  report.catalog_revision = prepared.revision
  report.art_build_ms = prepared.elapsed_ms
  report.launch_ms = await boot()
  for (const [idx, [width, factor]] of cells.entries())
    report.cells.push(await runCell(width, factor, idx))
  if (matrix || options.restart) {
    await browserServer.close()
    report.restart_launch_ms = await boot()
    report.restart = await runCell(1, 0, 1, true)
  }
  for (const cell of report.cells) {
    const small = report.cells.find((c) => c.width === cell.width && c.factor === 0)
    for (const kind of kinds) {
      const result = cell.paths[kind]
      const threshold = small ? small.paths[kind].total_ms.p95 * 1.25 + 50 : null
      const p95 = result.total_ms.p95
      report.comparisons.push({
        cell: cell.code,
        kind,
        p95_ms: p95,
        goal_ms: budgets[kind],
        growth_limit_ms: threshold,
        passed:
          result.wrong_answers === 0 &&
          p95 <= budgets[kind] &&
          (threshold === null || p95 <= threshold),
      })
    }
  }
  report.passed = report.comparisons.every((c) => c.passed)
  if (!report.passed) process.exitCode = 1
} catch (e) {
  report.passed = false
  report.error = e.stack ?? String(e)
  console.error(report.error)
  process.exitCode = 1
} finally {
  stop()
  await browserServer?.close()
  rmSync(scratch, { recursive: true, force: true })
  report.wall_ms = performance.now() - start
  report.trials = archive('trials.ndjson.gz', measured)
  report.events = archive('events.ndjson.gz', events)
  writeFileSync(join(output, 'summary.json'), JSON.stringify(report, null, 2) + '\n')
  console.log(
    JSON.stringify({
      output,
      passed: report.passed,
      wall_ms: report.wall_ms,
      comparisons: report.comparisons,
    }),
  )
}
