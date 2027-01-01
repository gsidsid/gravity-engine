// From apps/web, against a flight-proof production build. Observes real draw calls
// and saves screenshots. Uniform reads make this unsuitable for timing runs.
import { webGPUArgs } from './gpu-observer.mjs'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { chromium } from 'playwright'
import { tmpdir } from 'node:os'
import { build, preview } from 'vite'
import { observeGPU } from './flight-controls.mjs'
import { flightObserver } from './flight-response.mjs'
import { siteFor } from '../src/sandbox/simulation/worlds.ts'

// Keep contact tests on the same coastlines and dry ground as the game.
// Hard-coded coordinates from an older planet put the dune probe over the sea.
function hover(mission) {
  const { place } = siteFor(mission)
  return mission + '&at=' + place.map(n => n / 1e6).join(',') + ',12'
}

const flights = {
  station: 'station',
  landing: 'landing',
  dune: hover('dune'),
  ice: hover('ice'),
  badlands: hover('badlands'),
  ocean: 'ocean&globe=0&at=0,0,12',
  marsh: hover('marsh'),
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
    timeout: param,
    pixels: { type: 'boolean' },
    early: { type: 'boolean' },
    help: { type: 'boolean' },
  },
})
if (values.help) {
  console.log(
    'node scripts/propulsion-response.mjs [--dist dist] [--out artifacts/propulsion] [--width 1440] [--height 900] [--timeout 180000] [--pixels] [--early] [' +
      Object.keys(flights).join(' ') +
      ']',
  )
  console.log(
    '--pixels checks RGB contributions in multiple frames and exports normalized effect maps.',
  )
  console.log('--early starts at the first playable surface while the remaining detail arrives.')
  process.exit(0)
}
const selected = positionals.length ? positionals : ['station', 'landing', 'dune', 'ice', 'ocean']
for (const id of selected) assert(Object.hasOwn(flights, id), 'Unknown scenario ' + id)
const out = resolve(values.out ?? 'artifacts/propulsion')
const width = Number(values.width ?? 1440),
  height = Number(values.height ?? 900),
  timeout = Number(values.timeout ?? 180000)
for (const n of [width, height, timeout]) assert(Number.isSafeInteger(n) && n > 0)
mkdirSync(out, { recursive: true })

const report = []
const temporary = values.dist ? undefined : mkdtempSync(join(tmpdir(), 'gravity-proof-'))
const dist = resolve(values.dist ?? temporary)
if (temporary) {
  process.on('exit', () => rmSync(temporary, { recursive: true, force: true }))
  await build({ mode: 'flight-proof', build: { outDir: temporary, emptyOutDir: true } })
}
const server = await preview({
  configFile: false,
  logLevel: 'error',
  build: { outDir: dist },
  preview: { host: '127.0.0.1', port: 0 },
})
const url = 'http://127.0.0.1:' + server.httpServer.address().port + '/sandbox.html?flight='
let browser
async function run(id) {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 })
  const result = { id, query: flights[id], errors: [], images: [] }
  const stage = () =>
    page.evaluate(() => {
      const { state, surface, scenery, detail, terrain } = document.getElementById('space').dataset
      const { clock, status, clearance, lift } = document.querySelector('main').dataset
      return { state, surface, scenery, detail, terrain, clock, status, clearance, lift }
    })
  report.push(result)
  page.setDefaultTimeout(timeout)
  const fault = (e) => {
    if (result.errors.length < 8) result.errors.push(String(e).slice(0, 900))
  }
  page.on('pageerror', fault)
  page.on('console', (msg) => {
    if (msg.type() === 'error' || /GPUValidationError|device lost|shader module is invalid/i.test(msg.text()))
      fault(msg.text())
  })
  async function capture(label, ...required) {
    if (values.pixels) {
      await page.evaluate((keys) => window.inspectFlight(keys), required)
      await page.waitForFunction(() => window.measured())
      const proof = await page.evaluate(() => window.flightProof)
      for (const key of required)
        assert.equal(
          proof[key]?.samples.length,
          2,
          key +
            ' did not change the visible RGB image over two frames. ' +
            JSON.stringify(proof[key]),
        )
    } else
      await page.waitForFunction((keys) => keys.every((k) => window.particleDraws[k]), required)
    const image = id + '-' + label + '.png'
    await page.screenshot({ path: join(out, image) })
    result.images.push(image)
  }
  try {
    await page.addInitScript(observeGPU)
    await page.addInitScript(flightObserver(values.pixels))
    await page.goto(url + flights[id], { waitUntil: 'domcontentloaded' })
    await page.waitForSelector('#space[data-state=ready]')
    assert(await page.evaluate(() => !!window.__scene), 'Use vite build --mode flight-proof or omit --dist')
    await page.waitForFunction(() => window.flightObserverReady === true)
    console.log(id, 'ready')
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
      if (id === 'station')
        assert(gas[3] > 0.995 && air[3] === 0, 'Expected free expansion in vacuum')
      else
        assert(gas[1] > 0 && gas[3] < 0.005 && air[3] > 0, 'Expected confined shock cells in air')
    } else {
      if (!values.early) await page.waitForSelector('#space[data-scenery=whole]')
      result.start = await stage()
      console.log(id, 'starting', JSON.stringify(result.start))
      if (flights[id].includes('stand='))
        await page.getByRole('button', { name: 'Auto-land', exact: true }).click()
      else await page.keyboard.press('p')
      await page.waitForFunction(() => Number(document.querySelector('main').dataset.clock) > 0.6)
      // A stand approach starts hundreds of metres above its deck. Only
      // probe surface response once downwash can actually reach the ground.
      if (flights[id].includes('stand='))
        await page.waitForFunction(() => {
          const clearance = Number(document.querySelector('main').dataset.clearance)
          return clearance >= 0 && clearance <= 12
        })
      if (id === 'ocean') await capture('water', 'lift', 'spray')
      else await capture('wash', 'lift', 'cloud', 'grit')
    }
  } catch (e) {
    fault(e)
    const image = id + '-failed.png'
    await page.screenshot({ path: join(out, image), timeout: 5000 })
      .then(() => result.images.push(image)).catch(fault)
  } finally {
    result.gpu = await page.evaluate(() => window.__flightGPU).catch(() => null)
    for (const error of result.gpu?.errors ?? []) fault(error)
    for (const loss of result.gpu?.losses ?? []) fault('WebGPU device lost ' + loss.message)
    result.end = await stage().catch(() => null)
    result.draws = await page.evaluate(() => window.particleDraws).catch(() => null)
    if (values.pixels) {
      result.proof = await page.evaluate(() => window.flightProof).catch(() => null)
      result.currents = await page.evaluate(() => window.airCurrents).catch(() => null)
      const maps = await page.evaluate(() => window.flightMaps).catch(() => null)
      for (const [key, images] of Object.entries(maps ?? {}))
        images.forEach((image, i) => {
          const name = id + '-' + key + '-' + i + '.png'
          writeFileSync(join(out, name), Buffer.from(image, 'base64'))
          result.images.push(name)
        })
    }
    if (result.errors.length) process.exitCode = 1
    console.log(JSON.stringify(result))
    writeFileSync(join(out, 'draws.json'), JSON.stringify(report, null, 2) + '\n')
    await page.close()
  }
}
try {
  browser = await chromium.launch({
    channel: process.env.GRAVITY_BROWSER ?? 'chrome',
    args: ['--mute-audio', ...webGPUArgs()],
  })
  for (const id of selected) await run(id)
} finally {
  await browser?.close()
  await server.close()
}
