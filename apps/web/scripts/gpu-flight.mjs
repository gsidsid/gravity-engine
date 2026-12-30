import { webGPUArgs } from './gpu-observer.mjs'
import { createServer, preview } from 'vite'
import { chromium } from 'playwright'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { performance } from 'node:perf_hooks'
import { machine } from './renderer-webgpu.mjs'
import { layoutIssues, watchLayouts } from './gpu-layouts.mjs'

// Exercise the real application, including its asset and simulation workers.
// This harness is for validation. Enabling shader diagnostics perturbs timing.
const env = process.env
const target = process.argv[2] ?? 'forest&day=7'
const location = target.startsWith('/') ? target : '/sandbox.html?flight=' + target
const out = process.argv[3] ?? 'artifacts/webgpu'
const timeout = Number(env.GRAVITY_TIMEOUT ?? 150000)
await mkdir(out, { recursive: true })
const host = { host: '127.0.0.1', port: 0, strictPort: false }
const dev = !env.GRAVITY_PREVIEW
const server = dev ? await createServer({ logLevel: 'error', server: host }) :
  await preview({ logLevel: 'error', preview: host })
if (dev) await server.listen()
const url = 'http://127.0.0.1:' + server.httpServer.address().port + location
const baseline = env.GRAVITY_BASELINE === '1'
const report = { location, dev, baseline, errors: [], warnings: [], requests: [] }
const logs = []
let browser
try {
  browser = await chromium.launch({
    headless: !env.GRAVITY_HEADED,
    channel: env.GRAVITY_BROWSER,
    args: webGPUArgs(),
  })
  report.browser = browser.version()
  report.machine = machine(browser)
  const page = await browser.newPage({ viewport: { width: 1024, height: 576 }, deviceScaleFactor: 1 })
  page.setDefaultTimeout(timeout)
  const problem = text => {
    if (report.errors.length < 24) report.errors.push(text.slice(0, 2500))
    if (report.errors.length <= 2) console.error(text.slice(0, 155))
  }
  page.on('pageerror', e => problem(e.stack ?? e.message))
  page.on('crash', () => problem('Renderer process crashed'))
  page.on('requestfailed', r => {
    if (report.requests.length < 15) report.requests.push([r.url().slice(0, 150), r.failure()?.errorText])
  })
  page.on('response', r => {
    if (r.status() >= 400) problem(r.status() + ' ' + r.url().slice(0, 180))
  })
  page.on('console', message => {
    const text = message.text()
    if (logs.length < 350) logs.push(message.type() + ' ' + text.slice(0, 240000))
    if (message.type() === 'error' || /Flight materials must supply native WGSL|GPUCompilationError|must only be called from uniform|^line:\d+:/.test(text)) problem(text)
    if (message.type() === 'warning' && report.warnings.length < 40) report.warnings.push(text.slice(0, 500))
  })
  if (baseline) await page.addInitScript(() => {
    if (!navigator.gpu) return
    // Ask the browser for a real default device. Changing a JavaScript
    // limits property alone would leave the driver's validation unchanged.
    const request = GPUAdapter.prototype.requestDevice
    GPUAdapter.prototype.requestDevice = function (options) {
      return request.call(this, { ...options, requiredFeatures: [], requiredLimits: {} })
    }
  })
  await page.addInitScript(watchLayouts, Boolean(env.GRAVITY_LAYOUTS))
  await page.addInitScript(() => {
    const stats = window.gpuReport = {
      contexts: 0, devices: [], pipelines: 0, excess: [], errors: [], failures: [], modules: 0, submissions: 0, dispatches: 0,
    }
    function watch(proto, method, observe) {
      const native = proto[method]
      proto[method] = function (...args) {
        const value = native.apply(this, args)
        observe(value, ...args)
        return value
      }
    }
    for (const proto of [HTMLCanvasElement.prototype, OffscreenCanvas.prototype]) {
      watch(proto, 'getContext', (context, type) => {
        if (type === 'webgpu' && context) stats.contexts++
        if (type.includes('webgl')) stats.errors.push('Forbidden context ' + type)
      })
    }
    if (!navigator.gpu) return
    watch(GPUAdapter.prototype, 'requestDevice', promise => promise.then(device => {
      const info = device.adapterInfo
      stats.devices.push({
        vendor: info.vendor, architecture: info.architecture, software: info.isFallbackAdapter,
        features: [...device.features].sort(), samplers: device.limits.maxSamplersPerShaderStage,
        textures: device.limits.maxSampledTexturesPerShaderStage,
      })
      device.addEventListener('uncapturederror', e => {
        if (stats.errors.length < 16) stats.errors.push(e.error.message)
      })
      device.lost.then(info => {
        if (info.reason !== 'destroyed') stats.errors.push('Device lost ' + info.message)
      })
    }, e => stats.errors.push(String(e))))
    const inputs = new WeakMap()
    for (const method of ['createRenderPipeline', 'createRenderPipelineAsync']) {
      watch(GPUDevice.prototype, method, (_, { vertex, label }) => {
        stats.pipelines++
        const buffers = vertex.buffers ?? []
        if (buffers.length > 8 && stats.excess.length < 16) {
          stats.excess.push({ label, buffers, inputs: inputs.get(vertex.module) })
        }
      })
    }
    watch(GPUDevice.prototype, 'createShaderModule', (module, { code, label }) => {
      if (code.includes('@vertex')) inputs.set(module, code.match(/@location\(\d+\)\s+\w+/g))
      stats.modules++
      module.getCompilationInfo().then(({ messages }) => {
        const errors = messages.filter(m => m.type === 'error').map(m => [m.lineNum, m.linePos, m.message])
        if (errors.length && stats.failures.length < 6) stats.failures.push({ label, errors, code })
      })
    })
    watch(GPUQueue.prototype, 'submit', () => stats.submissions++)
    watch(GPUComputePassEncoder.prototype, 'dispatchWorkgroups', () => stats.dispatches++)
  })
  const start = performance.now()
  await page.goto(url, { waitUntil: 'domcontentloaded' })
  const state = () => page.evaluate(() => {
    const canvas = document.querySelector('#space') ?? document.querySelector('canvas[data-graphics]')
    const info = window.gpuReport
    const status = canvas?.dataset.state ?? canvas?.dataset.status
    return {
      status, canvas: { ...canvas?.dataset }, body: document.body.innerText.slice(0, 350),
      failed: info.errors.length > 0 || info.failures.length > 0,
      ready: status === 'ready',
      fault: document.querySelector('.fault')?.innerText,
    }
  })
  do {
    await page.waitForTimeout(500)
    report.state = await state()
    if (report.state.ready || report.state.fault || report.state.failed || report.errors.length) break
  } while (performance.now() - start < timeout)
  if (report.state.ready) report.readyMs = Math.round(performance.now() - start)
  await page.waitForTimeout(Number(env.GRAVITY_HOLD ?? 1400))
  report.state = await state()
  report.gpu = await page.evaluate(() => window.gpuReport)
  report.layouts = await page.evaluate(() => window.layoutReport)
  for (const issue of layoutIssues(report.layouts)) problem(issue)
  if (baseline) {
    const { granted, baseline: limits, exceedsBaseline } = report.layouts
    if (!granted.length || granted.some(device => Object.keys(limits).some(key => device[key] !== limits[key])))
      problem('Baseline device limits were not verified')
    if (exceedsBaseline.length) problem('Baseline layout exceeded: ' + exceedsBaseline.join(', '))
    if (report.gpu.devices.some(d => d.features.some(f => f !== 'core-features-and-limits')))
      problem('Unexpected optional features on the baseline device')
  }
  for (const [i, failure] of report.gpu.failures.entries()) {
    await writeFile(join(out, 'shader-' + i + '.wgsl'), failure.code)
    delete failure.code
  }
  if (!report.state.ready) problem(report.state.fault || 'No complete picture')
  if (!report.gpu.contexts || !report.gpu.submissions) problem('No WebGPU presentation')
  for (const err of report.gpu.errors) problem(err)
  for (const { label, errors } of report.gpu.failures) problem(label + ' ' + JSON.stringify(errors.slice(0, 4)))
  await page.screenshot({ path: join(out, 'screen.png'), timeout: 12000 })
  if (report.errors.length) process.exitCode = 1
  console.log(JSON.stringify({ readyMs: report.readyMs, state: report.state.status,
    gpu: report.gpu.devices, modules: report.gpu.modules, submissions: report.gpu.submissions,
    dispatches: report.gpu.dispatches, errors: report.errors.length,
    limits: report.layouts.peaks, aboveBaseline: report.layouts.exceedsBaseline }))
} catch (e) {
  report.errors.push(String(e))
  console.error(e)
  process.exitCode = 1
} finally {
  await writeFile(join(out, 'report.json'), JSON.stringify(report, null, 2))
  await writeFile(join(out, 'console.txt'), logs.join('\n'))
  await browser?.close()
  await server.close()
}
