import assert from 'node:assert/strict'
import { before, test } from 'node:test'
import { packVessel, stockParts } from '../scripts/raysynapse-detail.mjs'
import { fingerprint } from '../src/raysynapse/detailStock.ts'
import { articulated } from '../src/sandbox/undercarriage/articulation.ts'
import { wheels } from '../src/sandbox/undercarriage/layout.ts'
import { resolveHull } from '../src/sandbox/vessel/shape.ts'
import { channels, vesselStock } from '../src/sandbox/vessel/stock.ts'

let models, asset, archive
before(async () => {
  models = Array.from(stockParts())
  const { data, ...metadata } = await packVessel(models)
  archive = Buffer.from(data, 'base64')
  asset = JSON.parse(JSON.stringify({ ...metadata, url: '/kestrel.bin' }))
})

function identical(actual, expected, name) {
  const bytes = a => Buffer.from(a.buffer, a.byteOffset, a.byteLength)
  assert(bytes(actual).equals(bytes(expected)), name)
}

async function prepared(t) {
  const request = t.mock.method(globalThis, 'fetch', async () => new Response(archive))
  const stock = vesselStock(asset)
  await Promise.all([stock.prepare(), stock.prepare()])
  assert.equal(request.mock.callCount(), 1)
  assert.equal(request.mock.calls[0].arguments[1].priority, 'low')
  return stock
}

test('the release reproduces stock triangle order, sky, surfaces, attachments and detail fingerprints', async t => {
  const stock = await prepared(t)
  assert.equal(models.length, 13)
  for (const { name, source, coarse = 0, closed = 0, motion, equipment } of models) {
    const part = stock.part(name.slice('Kestrel • '.length))
    assert(part, name)
    for (const key of Object.keys(channels)) identical(part[key], source[key], name + ' ' + key)
    identical(Uint32Array.from(part.indices), source.indices, name + ' indices')
    assert.equal(part.coarse, coarse)
    assert.equal(part.closed, closed)
    assert.deepEqual(part.motion, motion)
    if (!equipment) assert.equal(await fingerprint(part), await fingerprint(source))
    else if (source.position.length / 3 < 65536) assert(part.indices instanceof Uint16Array)
  }
})

test('workshop edits use the generator and a stock remount gets fresh writable geometry', async t => {
  const stock = await prepared(t), shape = resolveHull()
  const first = stock.part('flight chassis', shape)
  const reset = () => stock.part('flight chassis', resolveHull())
  const expected = await fingerprint(first)
  first.color.fill(0)
  structuredClone(first.indices, { transfer: [first.indices.buffer] })
  for (const edit of [{ span: 17 }, { manifold: false }, { crown: .9 }]) {
    const custom = resolveHull(edit)
    assert.equal(stock.part('flight chassis', custom), undefined)
    assert.equal(stock.part('survey', custom), undefined)
  }
  shape.sections[1].width += .001
  assert.equal(stock.part('flight chassis', shape), undefined)
  assert.equal(stock.group(['flight chassis', 'different control']), undefined)
  assert.equal(await fingerprint(reset()), expected)
})

test('landing trucks keep their exact bind pose and coarse and closed ranges through stroke reversals', async t => {
  const { truck } = await import('../src/sandbox/undercarriage/trucks.ts')
  const stock = await prepared(t)
  function rig(ready) {
    const state = {}
    const set = (key, data) => { state[key] = data }
    const move = articulated((shell, joint, trim) => {
      assert(!ready, 'A prepared truck must not rebuild the wheel cassettes')
      truck(shell, joint, trim, wheels)
    }, (_, coarse, closed) => {
      state.ranges = [coarse, closed]
      return { setVerticesData: set, updateVerticesData: set }
    }, ready)
    return { move, state }
  }
  const original = rig(), loaded = rig(stock.part('landing trucks'))
  assert.deepEqual(loaded.state.ranges, original.state.ranges)
  for (const stroke of [1, .95, .2, 0, .15, .84, .5, 1, 0]) {
    original.move(stroke)
    loaded.move(stroke)
    for (const field of ['position', 'normal']) identical(loaded.state[field], original.state[field], field + ' at ' + stroke)
  }
})

test('a fast GPU can finish the local decoder after the last byte arrives', async t => {
  const { promise: verifying, resolve: begin } = Promise.withResolvers()
  const { promise: wait, resolve: release } = Promise.withResolvers()
  t.mock.method(globalThis, 'fetch', async () => new Response(archive))
  const hash = crypto.subtle.digest.bind(crypto.subtle)
  t.mock.method(crypto.subtle, 'digest', async (...args) => {
    begin()
    await wait
    return hash(...args)
  })
  const stock = vesselStock(asset)
  const pending = stock.prepare()
  assert.equal(stock.finishLocal(), undefined)
  await verifying
  assert.equal(stock.finishLocal(), pending)
  release()
  await pending
  assert.equal(stock.finishLocal(), undefined)
  assert(stock.part('flight chassis'))
})

test('development, unavailable or stale assets and late downloads never hold up assembly', async t => {
  const empty = vesselStock()
  assert.equal(empty.prepare(), undefined)
  assert.equal(empty.part('flight chassis'), undefined)
  const corrupt = Buffer.from(archive)
  corrupt[50] ^= 1
  const request = t.mock.method(globalThis, 'fetch')
  for (const response of [
    async () => { throw Error('offline') },
    async () => new Response(null, { status: 404 }),
    async () => new Response('<!doctype html>'),
    async () => new Response(corrupt),
  ]) {
    request.mock.mockImplementation(response)
    const stock = vesselStock(asset)
    await stock.prepare()
    assert.equal(stock.part('flight chassis'), undefined)
  }
  let release
  request.mock.mockImplementation(() => new Promise(resolve => { release = resolve }))
  const stock = vesselStock(asset)
  const pending = stock.prepare()
  assert.equal(stock.finishLocal(), undefined)
  assert.equal(stock.part('flight chassis'), undefined)
  assert(request.mock.calls.at(-1).arguments[1].signal.aborted)
  release(new Response(archive))
  await pending
  assert.equal(stock.part('flight chassis'), undefined)
  // Headers alone cannot qualify a slow body for local assembly.
  const body = Promise.withResolvers(), reading = Promise.withResolvers()
  request.mock.mockImplementation(async () => ({
    ok: true,
    arrayBuffer() { reading.resolve(); return body.promise },
  }))
  const streaming = vesselStock(asset)
  const download = streaming.prepare()
  await reading.promise
  assert.equal(streaming.finishLocal(), undefined)
  assert.equal(streaming.part('flight chassis'), undefined)
  assert(request.mock.calls.at(-1).arguments[1].signal.aborted)
  body.resolve(archive)
  await download
  assert.equal(streaming.part('flight chassis'), undefined)
})

// GRAVITY_BROWSER=chrome node tests/raysynapse-kestrel.test.mjs --production [dist]
const production = process.argv.indexOf('--production')
if (production >= 0) test('a release mounts the archive, refits and recovers, and can fly without it',
  { timeout: 240000 }, async t => {
    const { preview } = await import('vite'), { chromium } = await import('playwright')
    const { resolve } = await import('node:path')
    const { observeGPU, softwareWebGPU, webGPUArgs } = await import('../scripts/gpu-observer.mjs')
    const root = resolve(import.meta.dirname, '..')
    const server = await preview({
      root, configFile: false, logLevel: 'error',
      build: { outDir: resolve(process.argv[production + 1] ?? resolve(root, 'dist')) },
      preview: { host: '127.0.0.1', port: 0 },
    })
    t.after(() => server.close())
    const browser = await chromium.launch({
      channel: process.env.GRAVITY_BROWSER, headless: !process.env.GRAVITY_HEADED, args: webGPUArgs(),
    })
    t.after(() => browser.close())
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
    const errors = []
    page.on('pageerror', e => errors.push(e.message))
    page.on('console', e => { if (e.type() === 'error') errors.push(e.text()) })
    await page.addInitScript(observeGPU)
    const button = name => page.getByRole('button', { name, exact: true })
    const hull = source => page.waitForSelector('#space[data-kestrel=' + source + ']', { state: 'attached' })
    async function ready(source) {
      await page.waitForSelector('#space[data-renderer=raysynapse][data-state=ready]', { timeout: 120000 })
      await page.waitForSelector('.hud:not([inert])', { state: 'attached' })
      assert.equal(await page.locator('#space').getAttribute('data-kestrel'), source)
      if (!softwareWebGPU) assert.equal(await page.evaluate(() => window.gpuProbe.info().software), false)
    }
    async function recover(source) {
      await page.evaluate(() => window.gpuProbe.interrupt())
      await page.waitForSelector('#space[data-state=lost]')
      await page.evaluate(() => window.gpuProbe.resume())
      await ready(source)
    }
    await page.goto(new URL('/sandbox.html?flight=station', server.resolvedUrls.local[0]).href)
    await ready('stock')
    if (await page.locator('main').getAttribute('data-status') !== 'Paused') await button('Pause flight').click()
    await button('Shipyard').click()
    await button('Sensor array').click()
    await page.waitForSelector('main[data-pod=survey]')
    const span = page.locator('.loft-field[data-field=span]')
    const original = await span.getAttribute('aria-valuenow')
    await span.press('ArrowLeft')
    await hull('generated')
    const changed = await span.getAttribute('aria-valuenow')
    assert.notEqual(changed, original)
    await button('Undo airframe change').click()
    await hull('stock')
    await button('Redo airframe change').click()
    await hull('generated')
    await recover('generated')
    assert.equal(await span.getAttribute('aria-valuenow'), changed)
    await button('Reset airframe').click()
    await hull('stock')
    assert.equal(await span.getAttribute('aria-valuenow'), original)
    await page.keyboard.press('1')
    await page.waitForSelector('main[data-view=flight]')
    await recover('stock')

    // Start again with the archive held indefinitely. Flight must be able
    // to cancel the request and use the live geometry on the first mount.
    await page.addInitScript(() => {
      const request = window.fetch
      window.fetch = function (url, options) {
        if (!/\/kestrel-[^/]+\.bin$/.test(url)) return request.call(this, url, options)
        return new Promise((_, reject) => options.signal.addEventListener('abort', () => {
          window.kestrelAborted = true
          reject(options.signal.reason)
        }))
      }
    })
    await page.reload()
    await ready('generated')
    assert.equal(await page.evaluate(() => window.kestrelAborted), true)
    assert.deepEqual(errors, [])
  })
