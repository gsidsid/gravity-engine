import { raySynapse } from '../scripts/raysynapse.ts'
import { webGPUArgs } from '../scripts/gpu-observer.mjs'
import { globSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
let includes

// The source module under test is imported from a Playwright callback, outside
// Vite's scan. Prebundle its Babylon imports in the same graph as the scene.
// Late discovery otherwise invalidates the page's in-flight imports with 504.
function babylonModules() {
  if (includes) return includes
  const modules = new Set()
  const sources = ['src/raysynapse/**/*.ts', 'src/sandbox/**/*.ts', 'src/gpu/**/*.ts', 'src/fleet/**/*.ts',
    'src/presentation/babylon.ts', 'tests/*-browser.mjs']
  for (const path of globSync(sources, { cwd: root })) {
    const source = readFileSync(root + path, 'utf8')
    for (const [, name] of source.matchAll(/['"](@babylonjs\/core\/[\w./-]+)['"]/g)) modules.add(name)
  }
  return includes = [...modules].sort()
}

/**
 * Run a Playwright function on a fresh Babylon WebGPU scene. Pass serializable
 * data as the second argument and use window.fixture inside the callback.
 * Sources under /src are served by Vite, including the local flight compilers.
 */
export function withGPU(run, input, options) {
  return withGPUPage(page => page.evaluate(run, input), options)
}

/** Reuse a device across shader probes, or let a multi-engine probe own its devices. */
export async function withGPUPage(run, {
  flight = true, width = 256, height = 256, timeout = 120000, stallMs, executablePath, autoOpen = true, plugins = [],
} = {}) {
  const [{ createServer }, { chromium }] = await Promise.all([import('vite'), import('playwright')])
  const fixture = '/__gpu_fixture.html'
  const server = await createServer({
    root, cacheDir: 'node_modules/.vite-gpu-fixture',
    configFile: false, logLevel: 'error',
    // A synthetic navigation response has no loopback address in Chromium.
    // Serve the document from the same socket as Vite's modules and workers.
    plugins: [raySynapse(), ...plugins, {
      name: 'gpu-fixture',
      configureServer(server) {
        server.middlewares.use((req, res, next) => {
          if (req.url !== fixture) return next()
          res.setHeader('Content-Type', 'text/html; charset=utf-8')
          res.end('<!doctype html><meta charset="UTF-8"><link rel="icon" href="data:,"><canvas></canvas>')
        })
      },
    }],
    optimizeDeps: { noDiscovery: true, exclude: ['raysynapse'], include: babylonModules() },
    server: { host: '127.0.0.1', port: 0, strictPort: false, hmr: false },
  })
  const env = process.env
  let browser, timer, stall, compilation
  const errors = []
  try {
    await server.listen()
    browser = await chromium.launch({
      headless: !env.GRAVITY_HEADED, channel: executablePath ? undefined : env.GRAVITY_BROWSER, executablePath,
      args: webGPUArgs(),
    })
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 })
    // A terminal compiler error can leave whenCompiledAsync pending while
    // Babylon waits for a replacement variant. Fail on the original error.
    const failure = Promise.withResolvers()
    let stage = 'navigation', started = performance.now()
    const phases = []
    const elapsed = () => Math.round(performance.now() - started) + 'ms'
    const location = () => [stage, ...phases, elapsed()].join(' → ')
    let effectFailure
    const error = message => {
      const line = String(message).slice(0, 3000)
      // Babylon reports the effect header before the actual WGSL
      // diagnostic. Keep that first diagnostic instead of a shader dump.
      if (line.includes('Unable to compile effect:')) {
        effectFailure = line
        compilation ??= setTimeout(() => failure.reject(Error(location() + '\n' + line)), 200)
        return
      }
      if (effectFailure && !/error|failed/i.test(line)) return
      if (errors.length < 8) errors.push(line)
      failure.reject(Error(location() + '\n' + errors[0]))
    }
    const progress = name => {
      if (phases.length) console.log(location())
      stage = name
      phases.length = 0
      started = performance.now()
      if (stallMs) {
        clearTimeout(stall)
        stall = setTimeout(() => error('GPU fixture stopped making progress'), stallMs)
      }
    }
    page.on('pageerror', e => error(e.stack || e.message))
    page.on('crash', () => error('GPU fixture page crashed'))
    page.on('console', entry => {
      if (entry.type() === 'error') error(entry.text())
      if (entry.type() !== 'debug') return
      const text = entry.text()
      if (text.startsWith('WebGPU probe ')) progress(text)
      // A phase identifies the pending operation without extending the
      // probe's deadline. The watchdog must run outside the GPU process.
      if (text.startsWith('WebGPU phase ')) phases.push(elapsed() + ' ' + text.slice('WebGPU phase '.length))
    })
    const start = async () => {
      await page.goto('http://127.0.0.1:' + server.httpServer.address().port + fixture)
      progress('device initialization')
      if (autoOpen) await page.evaluate(async options => {
        const { open } = await import('/tests/gpu-fixture-browser.mjs')
        window.fixture = await open(options)
        const { engine, device } = window.fixture
        engine.onEffectErrorObservable.add(({ effect, errors }) => {
          if (!effect.isDisposed && effect.allFallbacksProcessed() && !effect.isReady()) console.error(errors)
        })
        void device.lost.then(info => {
          if (!engine.isDisposed) console.error('WebGPU device lost', info.message)
        })
      }, { flight, width, height })
      progress('probe execution')
      const result = await run(page)
      progress('queue completion')
      if (autoOpen) await page.evaluate(() => window.fixture.finish())
      if (effectFailure || errors.length) throw Error(errors.join('\n') || effectFailure)
      return result
    }
    return await Promise.race([start(), failure.promise, new Promise((_, reject) => {
      timer = setTimeout(() => reject(Error('GPU fixture timeout during ' + location())), timeout)
    })])
  } catch (cause) {
    if (errors.length && !String(cause).includes(errors[0])) throw Error(String(cause) + '\n' + errors.join('\n'), { cause })
    throw cause
  } finally {
    clearTimeout(timer)
    clearTimeout(compilation)
    clearTimeout(stall)
    try { await browser?.close() } finally { await server.close() }
  }
}
