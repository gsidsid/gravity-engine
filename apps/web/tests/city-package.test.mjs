import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { registerHooks } from 'node:module'
import { test } from 'node:test'
import { gzipSync } from 'node:zlib'

const raw = Uint8Array.of(0, 0, 15, 7, 1, 31, 198, 255)
const bytes = gzipSync(raw)
const digest = v => createHash('sha256').update(v).digest('base64')
const manifest = {
  port: { city: { digest: digest(bytes), url: '/port.bin' } },
  corrupt: { city: { digest: digest(raw), url: '/bad.bin' } },
  roads: { url: '/roads.bin' },
}
const hooks = registerHooks({
  load(url, context, next) {
    if (url.endsWith('/simulation/releasePlans.ts'))
      return { format: 'module', shortCircuit: true, source: 'export default ' + JSON.stringify(manifest) }
    return next(url, context)
  },
})
const { releasedCity } = await import('../src/sandbox/simulation/releasedRoads.ts')
hooks.deregister()

test('only an active packaged port requests a city, in parallel with WASM startup', async (t) => {
  const urls = []
  t.mock.method(globalThis, 'fetch', async (url) => {
    urls.push(url)
    return new Response(bytes)
  })
  const { resolve, promise } = Promise.withResolvers()
  assert.equal(await releasedCity('unknown', promise), undefined)
  assert.equal(await releasedCity('roads', promise), undefined)
  const reading = releasedCity('port', promise)
  assert.deepEqual(urls, ['/port.bin'])
  resolve()
  assert.deepEqual(await reading, raw)
})

test('an interrupted, stale or incomplete release leaves the procedural planner available', async (t) => {
  const ready = Promise.resolve()
  const send = t.mock.method(globalThis, 'fetch', async () => new Response(bytes))
  assert.equal(await releasedCity('corrupt', ready), undefined)
  send.mock.mockImplementation(async () => new Response(raw))
  assert.equal(await releasedCity('corrupt', ready), undefined)
  send.mock.mockImplementation(async () => new Response(null, { status: 404 }))
  assert.equal(await releasedCity('port', ready), undefined)
  send.mock.mockImplementation(async () => { throw new Error('offline') })
  assert.equal(await releasedCity('port', ready), undefined)
})
