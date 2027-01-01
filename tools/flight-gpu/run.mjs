// Local macOS experiment. Nothing in this directory is imported by the game.
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { availableParallelism, cpus, totalmem } from 'node:os'
import { fileURLToPath, pathToFileURL } from 'node:url'
const root = fileURLToPath(new URL('../../', import.meta.url))
const tool = fileURLToPath(new URL('./', import.meta.url))
function stop(message) {
  console.error('Flight GPU probe: ' + message)
  process.exit(2)
}
const args = process.argv.slice(2)
if (args.length > 1 || !['--bench', '--check'].includes(args[0] ?? '--check'))
  stop('Use node tools/flight-gpu/run.mjs [--bench|--check]')
if (process.platform !== 'darwin' || process.arch !== 'arm64')
  stop('Requires an Apple Silicon Mac and native arm64 Node.')
if (parseInt(process.versions.node) < 24) stop('Requires Node 24 or newer.')
const samples = args[0] === '--bench' ? 31 : 0
const web = createRequire(new URL('../../apps/web/package.json', import.meta.url))
for (const name of ['playwright', 'sharp']) {
  try {
    web.resolve(name)
  } catch {
    stop('Install the locked web dependencies with npm ci --prefix apps/web.')
  }
}
const { chromium } = web('playwright')
const sharp = web('sharp')
const { grid } = await import('../../apps/web/src/sandbox/land/field.ts')
const { cell, decode, quads, woodland } = await import('../../apps/web/src/sandbox/land/tile.ts')
const { unpack } = await import('../../apps/web/src/sandbox/simulation/survey.ts')
const { approachFor, siteFor, worldFor } =
  await import('../../apps/web/src/sandbox/simulation/worlds.ts')
const scratch = join(root, '.local/flight-gpu')
mkdirSync(scratch, { recursive: true })
const run = mkdtempSync(join(scratch, samples ? 'bench-' : 'check-'))
const native = join(run, 'probe')
const build = spawnSync(
  'xcrun',
  [
    'clang',
    '-Wall',
    '-Wextra',
    '-Werror',
    '-fobjc-arc',
    '-O3',
    '-framework',
    'Foundation',
    '-framework',
    'Metal',
    '-framework',
    'QuartzCore',
    join(tool, 'metal.m'),
    '-o',
    native,
  ],
  { stdio: 'inherit' },
)
if (build.status !== 0) stop('Could not build the Metal probe. Check xcrun, clang and the macOS SDK.')
// Keep the app's bindings intact, even if a different build is open for play.
const pkg = join(run, 'worker')
const release = spawnSync('tools/wasm.sh', ['trajectory,contact,surface', pkg], {
  cwd: root,
  stdio: 'inherit',
  env: { ...process.env, CARGO_BUILD_JOBS: '1', GRAVITY_WASM_PROFILE: 'release' },
})
if (release.status !== 0) stop('The locked flight worker build failed. See CONTRIBUTING.md for setup.')
writeFileSync(join(pkg, 'package.json'), '{"type":"module"}')
const { initSync, ground_tile, landscape } = await import(pathToFileURL(join(pkg, 'gravity.js')))
const wasm = readFileSync(join(pkg, 'gravity_bg.wasm'))
initSync({ module: wasm })

const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex')
function fixture(world, tile) {
  const key = JSON.stringify(world)
  if (!tile) {
    const { east, south, vertices, biomes, soils } = unpack(landscape(key, false, 0, 0))
    return { ...world, axis: east, south, vertices, biomes, soils }
  }
  // The small case is a candidate use of survey skylight on a real level-0
  // tile. Exclude the skirt and use the decoded positions, including both edges.
  const { position } = decode(ground_tile(key, tile.level, tile.x, tile.z), tile, woodland(world))
  const n = quads + 1
  const axis = Float64Array.from({ length: n }, (_, i) => position[3 * i])
  const south = Float64Array.from({ length: n }, (_, j) => position[3 * j * n + 2])
  const vertices = new Float32Array(4 * n * n)
  for (let i = 0; i < n * n; i++) vertices[4 * i] = position[3 * i + 1]
  return { ...world, axis, south, vertices }
}

function validate(expected, rgba, exact) {
  assert.equal(rgba.length, 4 * expected.length)
  let changed = 0,
    max = 0,
    sum = 0
  for (let i = 0; i < expected.length; i++) {
    const k = 4 * i
    if (rgba[k] !== 255 || rgba[k + 2] !== 0 || rgba[k + 3] !== 255) throw Error('Unwritten pixel ' + i)
    const delta = Math.abs(rgba[k + 1] - expected[i])
    if (delta) changed++
    sum += delta
    max = Math.max(max, delta)
  }
  const mean = sum / expected.length
  assert(max <= (exact ? 0 : 1) && mean <= 0.01, 'Skylight differs: ' + JSON.stringify({ max, mean }))
  return { pixels: expected.length, changed, max, mean }
}

assert.throws(() => validate([192], [0, 0, 0, 0], false), /Unwritten/)
assert.throws(() => validate([192], [255, 189, 0, 255], false), /Skylight differs/)

async function browserProbe(browser, position, config) {
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  try {
    // A loopback secure origin, wholly fulfilled in memory. No server or flags.
    await page.route('**/*', (route) => {
      const { origin, pathname } = new URL(route.request().url())
      if (origin !== 'http://127.0.0.1') return route.abort()
      if (pathname === '/position')
        return route.fulfill({ body: position, contentType: 'application/octet-stream' })
      if (pathname === '/browser.mjs')
        return route.fulfill({ path: join(tool, 'browser.mjs'), contentType: 'text/javascript' })
      return route.fulfill({
        body: '<!doctype html>',
        contentType: 'text/html',
        headers: {
          'Cross-Origin-Opener-Policy': 'same-origin',
          'Cross-Origin-Embedder-Policy': 'require-corp',
        },
      })
    })
    await page.goto('http://127.0.0.1/')
    const shader = config.backend === 'webgpu' ? readFileSync(join(tool, 'horizon.wgsl'), 'utf8') : undefined
    const result = await page.evaluate(async (c) => (await import('/browser.mjs')).probe(c), {
      ...config,
      shader,
    })
    assert.deepEqual(errors, [])
    assert(result.isolated, 'Expected a cross-origin-isolated timer')
    return result
  } finally {
    await page.close()
  }
}

function metrics(times) {
  return Object.fromEntries(
    Object.entries(times).map(([name, raw]) => {
      if (name !== 'gpuBatch') assert.equal(raw.length, samples)
      if (!raw.length) return [name, null]
      assert(raw.every((ms) => Number.isFinite(ms) && ms >= 0))
      const sorted = raw.toSorted((a, b) => a - b)
      const at = (q) => sorted[Math.ceil(sorted.length * q) - 1]
      return [name, { p50: at(0.5), p95: at(0.95), raw }]
    }),
  )
}

async function compare() {
  const browser = await chromium.launch({
    channel: process.env.GRAVITY_BROWSER ?? 'chrome', args: ['--enable-gpu'], timeout: 90000,
  })
  const backends = ['cpu', 'webgpu', 'metal']
  try {
    const report = {
      samples,
      units: 'ms per grid',
      date: new Date().toISOString(),
      node: process.version,
      host: { cpu: cpus()[0]?.model, logicalCPUs: cpus().length, availableParallelism: availableParallelism(), memoryBytes: totalmem() },
      revision: execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim(),
      macOS: execFileSync('sw_vers', ['-productVersion'], { encoding: 'utf8' }).trim(),
      chrome: browser.version(),
      wasm: sha256(wasm),
      cases: [],
    }
    for (const mission of ['badlands', 'ice']) {
      const world = worldFor({ mission, ...siteFor(mission) })
      const { east, south } = approachFor(mission)
      const tile = {
        level: 0,
        x: Math.floor(east / (quads * cell)),
        z: Math.floor(south / (quads * cell)),
      }
      for (const key of [undefined, tile]) {
        const data = fixture(world, key)
        const { position, illumination } = grid(data)
        const n = data.axis.length
        const expected = illumination.filter((_, i) => i % 4 === 1)
        const input = new Float32Array(4 * n * n)
        for (let i = 0; i < n * n; i++)
          for (let c = 0; c < 3; c++) input[4 * i + c] = position[3 * i + c]
        assert(input.every(Number.isFinite))
        assert(new Set(expected).size > 1, 'Flat reference cannot prove parity')
        const bytes = Buffer.from(input.buffer)
        const name = mission + (key ? '-tile' : '-survey')
        const path = join(run, name + '.bin')
        const batch = key ? 64 : 12
        writeFileSync(path, bytes)
        const results = {}
        const order = mission === 'ice' ? backends.toReversed() : backends
        const maps = [expected]
        for (const backend of order) {
          const result =
            backend === 'metal'
              ? JSON.parse(
                  execFileSync(
                    native,
                    [join(tool, 'horizon.metal'), path, String(n), String(batch), String(samples)],
                    { maxBuffer: 4 << 20, timeout: 90000 },
                  ),
                )
              : await browserProbe(browser, bytes, { backend, n, batch, samples })
          const rgba = Buffer.from(result.rgba, 'base64')
          const diff = validate(expected, rgba, backend === 'cpu')
          const timing = samples
            ? { setup: result.setup, first: result.first, ms: metrics(result.times) }
            : {}
          const sky = rgba.filter((_, i) => i % 4 === 1)
          results[backend] = { device: result.device, diff, output: sha256(sky), ...timing }
          const p50 = Object.entries(timing.ms ?? {}).map(
            ([mode, t]) => mode + '=' + (t?.p50.toFixed(3) ?? 'n/a'),
          )
          console.log(
            name,
            backend,
            diff.changed + '/' + diff.pixels + ' differ, max ' + diff.max,
            ...p50,
          )
          maps[1 + backends.indexOf(backend)] = sky
        }
        // Reference, browser JavaScript, WebGPU and native Metal.
        const image = Buffer.alloc(maps.length * n * n)
        for (let y = 0; y < n; y++)
          maps.forEach((m, i) => image.set(m.subarray(n * y, n * (y + 1)), n * (maps.length * y + i)))
        await sharp(image, { raw: { width: maps.length * n, height: n, channels: 1 } })
          .png()
          .toFile(join(run, name + '.png'))
        report.cases.push({
          name,
          world,
          tile: key,
          n,
          batch,
          input: sha256(bytes),
          expected: sha256(expected),
          results,
        })
      }
    }
    const output = join(run, 'result.json')
    writeFileSync(output, JSON.stringify(report, null, 2) + '\n')
    console.log(output)
  } finally {
    await browser.close()
  }
}
await compare().catch((error) => stop(error.message))
