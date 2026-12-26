// From apps/web, against an existing production build. Observes real draw calls
// and saves screenshots. Uniform reads make this unsuitable for timing runs.
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { chromium } from 'playwright'
import { preview } from 'vite'

const flights = {
  station: 'station',
  landing: 'landing',
  dune: 'dune&at=23.5386,-115.8810,12',
  ice: 'ice&at=67.3176,21.7878,12',
  badlands: 'badlands&at=26.9726,130.3362,12',
  ocean: 'ocean&at=0,0,12',
  snowport: 'snowport&stand=F1',
  dustport: 'dustport&stand=C4',
}
const param = { type: 'string' }
const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    dist: param,
    out: param,
    width: param,
    height: param,
    help: { type: 'boolean' },
  },
})
if (values.help) {
  console.log(
    'node scripts/propulsion-response.mjs [--dist dist] [--out artifacts/propulsion] [--width 1440] [--height 900] [' +
      Object.keys(flights).join(' ') +
      ']',
  )
  process.exit(0)
}
const selected = positionals.length ? positionals : ['station', 'landing', 'dune', 'ice', 'ocean']
for (const id of selected) assert(Object.hasOwn(flights, id), 'Unknown scenario ' + id)
const out = resolve(values.out ?? 'artifacts/propulsion')
const width = Number(values.width ?? 1440),
  height = Number(values.height ?? 900)
for (const n of [width, height]) assert(Number.isSafeInteger(n) && n > 0)
mkdirSync(out, { recursive: true })

// Separate flight-specific shaders by their own varyings, independent of the
// generated program names. A compiled material alone is insufficient evidence.
function observe() {
  const draws = (window.particleDraws = {})
  const shader = new WeakMap(),
    program = new WeakMap(),
    current = new WeakMap()
  const gl = WebGL2RenderingContext.prototype
  function listen(key, read) {
    const original = gl[key]
    gl[key] = function (...args) {
      const result = original.apply(this, args)
      read(this, ...args)
      return result
    }
  }
  listen('shaderSource', (_, handle, source) => {
    const kind =
      source.includes('vRun') && source.includes('hullReveal')
        ? 'plume'
        : source.includes('vanes') && source.includes('reach') && source.includes('power')
          ? 'lift'
          : source.includes('bodyAt') && source.includes('flameLight')
            ? 'cloud'
            : source.includes('vLong') && source.includes('vShow')
              ? 'grit'
              : source.includes('launch.w') && source.includes('mist') && source.includes('opacity')
                ? 'spray'
                : undefined
    if (kind) shader.set(handle, kind)
  })
  listen('attachShader', (_, p, h) => {
    if (shader.has(h)) program.set(p, { p, kind: shader.get(h) })
  })
  listen('useProgram', (ctx, p) => current.set(ctx, program.get(p)))
  function inspect(ctx) {
    const item = current.get(ctx)
    if (!item || item.done || ctx.canvas.id !== 'space') return
    const { p, kind } = item
    function uniform(name) {
      const loc = ctx.getUniformLocation(p, name)
      if (!loc) throw Error('Missing ' + kind + ' uniform ' + name)
      const value = ctx.getUniform(p, loc)
      return typeof value === 'number' ? value : Array.from(value)
    }
    let key = kind
    const sample = {}
    if (kind === 'plume') {
      key = uniform('small') > 0.5 ? 'rcs' : 'drive'
      if (draws[key]) return
      sample.box = uniform('box')
      sample.gas = uniform('gas')
      sample.air = uniform('air')
      if (!(uniform('hullReveal') > 0 && sample.box[2] > 0.001)) return
      if (key === 'rcs') {
        sample.command = uniform('command')
        if (!sample.command.some((x) => Math.abs(x) > 0.001)) return
      }
    } else if (kind === 'lift') {
      sample.power = uniform('power')
      if (!(sample.power > 0.001 && uniform('hullReveal') > 0)) return
      sample.vanes = uniform('vanes')
    } else if (kind === 'cloud') {
      sample.flame = uniform('flameLight')
      if (!sample.flame.some((x) => x > 0)) return
    }
    // The drive and RCS can share the same linked shader program.
    item.done = kind !== 'plume' || Boolean(draws[key === 'rcs' ? 'drive' : 'rcs'])
    const { clock, clearance, burn, lift } = document.querySelector('main').dataset
    draws[key] ??= { clock, clearance, burn, lift, ...sample }
  }
  for (const fn of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced'])
    listen(fn, inspect)
}

const report = []
const server = await preview({
  configFile: false,
  logLevel: 'error',
  build: { outDir: resolve(values.dist ?? 'dist') },
  preview: { host: '127.0.0.1', port: 0 },
})
const url = 'http://127.0.0.1:' + server.httpServer.address().port + '/sandbox.html?flight='
let browser
async function run(id) {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 })
  const result = { id, query: flights[id], errors: [], images: [] }
  report.push(result)
  page.setDefaultTimeout(180000)
  const fault = (e) => {
    if (result.errors.length < 8) result.errors.push(String(e).slice(0, 900))
  }
  page.on('pageerror', fault)
  page.on('console', (msg) => {
    if (msg.type() === 'error' || /INVALID_|feedback loop|CONTEXT_LOST_WEBGL/i.test(msg.text()))
      fault(msg.text())
  })
  async function capture(label, ...required) {
    await page.waitForFunction((keys) => keys.every((k) => window.particleDraws[k]), required)
    const image = id + '-' + label + '.png'
    await page.screenshot({ path: join(out, image) })
    result.images.push(image)
  }
  try {
    await page.addInitScript(observe)
    await page.goto(url + flights[id], { waitUntil: 'domcontentloaded' })
    await page.waitForSelector('#space[data-state=ready]')
    if (id === 'station' || id === 'landing') {
      if (id === 'station') {
        await page.keyboard.down('w')
        await capture('attitude', 'rcs')
        await page.keyboard.up('w')
      }
      await page.keyboard.press('z')
      await page.keyboard.down('Space')
      await capture('thrust', 'drive')
      await page.keyboard.up('Space')
      const { gas, air, box } = await page.evaluate(() => window.particleDraws.drive)
      assert([...gas, ...box, ...air].every(Number.isFinite))
      if (id === 'station') assert(gas[3] > 0.995 && air[3] === 0, 'Expected free expansion in vacuum')
      else assert(gas[1] > 0 && gas[3] < 0.005 && air[3] > 0, 'Expected confined shock cells in air')
    } else {
      await page.waitForSelector('#space[data-scenery=whole]')
      if (flights[id].includes('stand='))
        await page.getByRole('button', { name: 'Auto-land', exact: true }).click()
      else await page.keyboard.press('p')
      await page.waitForFunction(() => Number(document.querySelector('main').dataset.clock) > 0.6)
      if (id === 'ocean') await capture('water', 'lift', 'spray')
      else await capture('wash', 'lift', 'cloud', 'grit')
    }
  } catch (e) {
    fault(e)
  } finally {
    result.draws = await page.evaluate(() => window.particleDraws).catch(() => null)
    if (result.errors.length) process.exitCode = 1
    console.log(JSON.stringify(result))
    writeFileSync(join(out, 'draws.json'), JSON.stringify(report, null, 2) + '\n')
    await page.close()
  }
}
try {
  browser = await chromium.launch({
    channel: process.env.GRAVITY_BROWSER ?? 'chrome',
    args: ['--mute-audio'],
  })
  for (const id of selected) await run(id)
} finally {
  await browser?.close()
  await server.close()
}
