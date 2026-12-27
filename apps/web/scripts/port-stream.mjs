// From apps/web, build with GRAVITY_PACKAGE_ROADS=1 before running this
// production test. Never infer frame times from a software WebGL run.
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { chromium } from 'playwright'
import { preview } from 'vite'

const option = { type: 'string' }
const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { dist: option, out: option, width: option, height: option, timeout: option, progress: option, early: { type: 'boolean' } },
})
const dist = resolve(values.dist ?? 'dist')
const out = resolve(values.out ?? 'artifacts/port-stream')
const width = Number(values.width ?? 1024)
const height = Number(values.height ?? 640)
const interval = Number(values.progress ?? 60000)
const timeout = Number(values.timeout ?? 1_800_000)
for (const n of [width, height, timeout, interval]) assert(Number.isSafeInteger(n) && n > 0)
mkdirSync(out, { recursive: true })
const flights = {
  station: ['station'],
  snowport: ['snowport&stand=U1', 'ice'],
  dustport: ['dustport&stand=U2', 'badlands'],
  spaceport: ['spaceport&stand=U1', 'alpine'],
}
const initial = [...readFileSync(join(dist, 'sandbox.html'), 'utf8').matchAll(/(?:src|href)="(\/assets\/[^"]+\.js)"/g)]
  .map(([, url]) => url)
assert(initial.some((s) => s.startsWith('/assets/sandbox-')))
assert(!initial.some((s) => /^\/assets\/(scene|terminal|city)-/.test(s)), 'Scenery landed in the initial page')
console.log('Initial JavaScript bytes', initial.reduce((sum, url) => sum + statSync(join(dist, url)).size, 0))

// Count issued draws from linked port programs, including instanced city
// batches. Checking for a downloaded module alone would miss a failed reveal.
function observe() {
  const gl = WebGL2RenderingContext.prototype
  const shaders = new WeakMap()
  const programs = new WeakMap()
  const active = new WeakMap()
  const draws = (window.portDraws = { ports: 0, daylight: 0, linked: 0, issued: 0, frames: 0, jobs: {} })
  const next = () => {
    draws.frames++
    requestAnimationFrame(next)
  }
  requestAnimationFrame(next)
  const post = Worker.prototype.postMessage
  Worker.prototype.postMessage = function (...args) {
    const kind = args[0]?.kind
    if (typeof kind === 'string') draws.jobs[kind] = (draws.jobs[kind] ?? 0) + 1
    return post.apply(this, args)
  }
  function hook(name, f) {
    const original = gl[name]
    gl[name] = function (...args) {
      const result = original.apply(this, args)
      f(this, ...args)
      return result
    }
  }
  hook('shaderSource', (_, shader, code) => {
    if (/^\s*#define\s+PORT_FACE\b/m.test(code))
      shaders.set(shader, /^#define CITY_COVER\b/m.test(code) ? 'daylight' : 'ports')
  })
  hook('attachShader', (_, program, shader) => {
    if (shaders.has(shader)) {
      programs.set(program, shaders.get(shader))
      draws.linked++
    }
  })
  hook('useProgram', (ctx, p) => active.set(ctx, programs.get(p)))
  for (const name of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced'])
    hook(name, (ctx) => {
      const kind = active.get(ctx)
      if (ctx.canvas.id === 'space') {
        draws.issued++
        if (kind) draws[kind]++
      }
    })
}

const server = await preview({
  configFile: false,
  logLevel: 'error',
  build: { outDir: dist },
  preview: { host: '127.0.0.1', port: 0 },
})
const url = 'http://127.0.0.1:' + server.httpServer.address().port + '/sandbox.html?flight='
let browser
try {
  browser = await chromium.launch({ channel: process.env.GRAVITY_BROWSER ?? 'chrome', args: ['--mute-audio'] })
  const cases = positionals.length ? positionals : ['station', 'snowport']
  for (const name of cases) {
    assert(Object.hasOwn(flights, name))
    const [flight, theme] = flights[name]
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 })
    page.setDefaultTimeout(timeout)
    const seen = new Set()
    const errors = []
    const snapshots = []
    const save = () => writeFileSync(join(out, name + '.json'), JSON.stringify({ flight, assets: [...seen], errors, snapshots }, null, 2))
    const fault = (e) => {
      if (errors.length < 8) {
        console.error(name, String(e).slice(0, 800))
        errors.push(String(e).slice(0, 800))
        save()
      }
    }
    page.on('pageerror', fault)
    page.on('crash', () => fault('page crash'))
    page.on('console', (m) => {
      if (m.type() === 'error' || /INVALID_|feedback loop|CONTEXT_LOST_WEBGL/i.test(m.text())) fault(m.text())
    })
    page.on('response', (r) => {
      const path = new URL(r.url()).pathname
      if (/^\/assets\/(?:sandbox|city|scene|terminal|roads|districts|gravity_bg)-.*\.(?:js|bin|wasm)$/.test(path)) {
        if (!r.ok()) fault(r.status() + ' ' + path)
        seen.add(path)
        save()
      }
    })
    async function capture(phase, screenshot = true) {
      const state = await page.evaluate(() => ({
        ...document.querySelector('#space')?.dataset,
        elapsed: Math.round(performance.now()),
        draws: window.portDraws,
        fault: document.querySelector('.fault')?.textContent,
      }))
      snapshots.push({ phase, ...state })
      console.log(name, phase, JSON.stringify(state))
      save()
      assert(!state.fault, state.fault)
      if (screenshot) await page.screenshot({ path: join(out, name + '-' + phase + '.png'), timeout: 60000 })
    }
    try {
      await page.addInitScript(observe)
      await page.goto(url + flight, { waitUntil: 'domcontentloaded' })
      await page.waitForSelector('#space[data-state=ready], .fault')
      await capture('ready')
      if (theme && !values.early) {
        const deadline = Date.now() + timeout
        for (;;) {
          try {
            await page.waitForSelector('#space[data-scenery=whole], .fault', {
              timeout: Math.max(1, Math.min(interval, deadline - Date.now())),
            })
            break
          } catch (e) {
            if (e.name !== 'TimeoutError') throw e
            const expired = Date.now() >= deadline
            await capture(expired ? 'timeout' : 'progress', expired)
            if (expired) throw e
          }
        }
        await capture('scenery', false)
        await page.waitForFunction(() =>
          document.querySelector('.fault') ||
          (document.querySelector('#space')?.dataset.scenery === 'whole' && window.portDraws.ports > 0),
          undefined, { timeout: 60_000 },
        )
        await capture('whole')
        assert.equal(snapshots.at(-1).surface, theme)
      }
      if (theme) assert.equal(snapshots[0].surface, theme)
      const paths = [...seen]
      assert(paths.some((p) => p.startsWith('/assets/scene-')))
      for (const group of ['terminal', 'city', 'districts']) {
        const files = paths.filter((p) => p.startsWith('/assets/' + group + '-'))
        assert.equal(files.length, theme ? 1 : 0, name + ' ' + group)
        if (group === 'districts' && theme) assert(files[0].startsWith('/assets/districts-' + theme + '-'))
      }
      assert.deepEqual(errors, [])
    } catch (e) {
      fault(e)
      process.exitCode = 1
    } finally {
      await page.close()
    }
  }
} finally {
  await browser?.close()
  await server.close()
}
