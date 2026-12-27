import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { cityLanes, cityPackages } from '../scripts/prepareCities.ts'
import { developmentRoads, releaseRoads } from '../scripts/releaseRoads.ts'
import { worldFor, siteFor } from '../src/sandbox/simulation/worlds.ts'

test('direct Vite and local npm use the same package policy, respecting CI and embedded servers', () => {
  for (const command of ['/a/node_modules/.bin/vite', '/a/vite/bin/vite.js', 'vite']) {
    assert.equal(cityPackages({}, command), true)
    assert.equal(cityPackages({ npm_lifecycle_event: 'npx' }, command), true)
    assert.equal(cityPackages({ npm_lifecycle_event: 'visual' }, command), false)
    assert.equal(cityPackages({ CI: 'true' }, command), false)
    assert.equal(cityPackages({ GRAVITY_PACKAGE_ROADS: '0' }, command), false)
  }
  assert.equal(cityPackages({ npm_lifecycle_event: 'dev' }, 'loader'), true)
  assert.equal(cityPackages({ npm_lifecycle_event: 'build' }, 'loader'), true)
  assert.equal(cityPackages({ npm_lifecycle_event: 'test' }, 'scripts/views.mjs'), false)
  assert.equal(cityPackages({ CI: 'true', GRAVITY_PACKAGE_ROADS: '1' }, 'fixture'), true)
  assert.equal(cityLanes(12, 12 * 1024 ** 3), 3)
  assert.equal(cityLanes(4, 12 * 1024 ** 3), 2)
  assert.equal(cityLanes(12, 1024 ** 3), 1)
  assert.equal(cityLanes(1, 0), 1)
})

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'gravity-prepare-'))
  const pkg = join(root, 'src/pkg')
  const script = join(root, 'scripts')
  const source = join(root, 'src/sandbox/simulation')
  const calls = join(pkg, 'calls')
  for (const dir of [pkg, script, source]) mkdirSync(dir, { recursive: true })
  writeFileSync(join(root, 'package.json'), '{"type":"module"}')
  writeFileSync(join(script, 'preparePort.mjs'), 'import ' + JSON.stringify(new URL('../scripts/preparePort.mjs', import.meta.url)))
  writeFileSync(join(source, 'roadEncoding.ts'), 'first')
  writeFileSync(join(pkg, 'gravity_bg.wasm'), 'first')
  writeFileSync(join(pkg, 'gravity.js'), `
    import { appendFileSync } from 'node:fs'
    export function initSync() {}
    export function planned_roads() { return Float64Array.of(0, -0, 21, 34, 9, 12, 22, 8, 2) }
    export function planned_city(key) {
      appendFileSync(new URL('./calls', import.meta.url), JSON.parse(key).theme+'\\n')
      return new TextEncoder().encode(key)
    }
  `)
  const logs = []
  let handle
  const server = {
    httpServer: new EventEmitter(),
    config: { root, logger: { info: line => logs.push(line), warn: line => logs.push(line) } },
    middlewares: { use: fn => { handle = fn } },
  }
  const previous = process.env.GRAVITY_PACKAGE_ROADS
  process.env.GRAVITY_PACKAGE_ROADS = '1'
  t.after(() => {
    server.httpServer.emit('close')
    if (previous === undefined) delete process.env.GRAVITY_PACKAGE_ROADS
    else process.env.GRAVITY_PACKAGE_ROADS = previous
    rmSync(root, { recursive: true, force: true })
  })
  const plugin = developmentRoads()
  plugin.configureServer(server)
  const id = join(source, 'releasePlans.ts')
  const plans = () => JSON.parse(plugin.load(id).slice('export default '.length))
  const request = (url, method = 'GET') => new Promise((done, fail) => {
    const res = {
      status: 200,
      setHeader() {},
      writeHead(status) { this.status = status; return this },
      end(body) { done(new Response(body, { status: this.status })) },
    }
    handle({ url, method }, res, () => fail(Error('Unknown flight endpoint'))).catch(fail)
  })
  return { root, id, calls, plans, request, server, logs }
}

test('a missing flight worker explains setup and keeps asset and compatibility pages available', t => {
  const { root, server, logs } = fixture(t)
  rmSync(join(root, 'src/pkg/gravity_bg.wasm'))
  developmentRoads().configureServer(server)
  assert.match(logs.join(' '), /\.\/gravity sandbox --dev/)
  assert.equal(existsSync(join(root, 'artifacts')), false)
})

test('one actual dev worker prepares only the active port and a second launch uses exact release bytes', async t => {
  const { root, id, calls, plans, request } = fixture(t)
  const start = plans()
  const setup = { mission: 'dustport', ...siteFor('dustport') }
  const key = JSON.stringify(worldFor(setup))
  const selected = start[key]
  assert.ok(selected.prepare)
  assert.equal((await request(selected.prepare, 'POST')).status, 404)
  assert.equal((await request(selected.prepare + 'stale')).status, 404)
  const hooks = registerHooks({
    load(url, context, next) {
      if (url.endsWith('/simulation/releasePlans.ts'))
        return { format: 'module', shortCircuit: true, source: 'export default ' + JSON.stringify(start) }
      return next(url, context)
    },
  })
  const { arrivalRoads } = await import('../src/sandbox/simulation/arrivalRoads.ts')
  hooks.deregister()
  const work = arrivalRoads(Promise.resolve())
  assert.equal(work.take({ mission: 'meadow', ...siteFor('meadow') }), undefined)
  assert.equal(existsSync(calls), false)
  const get = t.mock.method(globalThis, 'fetch', async url => {
    if (url === selected.prepare) return request(url)
    return new Response(readFileSync(join(root, url.split('?')[0])))
  })
  const [packet, second] = await Promise.all([work.take({ ...setup, day: 78 }), request(selected.prepare)])
  assert.equal(second.status, 200)
  assert.equal(packet.key, JSON.stringify(worldFor({ ...setup, day: 78 })))
  assert.equal(new TextDecoder().decode(packet.city), key)
  assert.deepEqual(packet.roads, Float64Array.of(0, -0, 21, 34, 9, 12, 22, 8, 2))
  assert.equal(get.mock.callCount(), 3)
  assert.equal(readFileSync(calls, 'utf8'), 'badlands\n')
  get.mock.mockImplementation((url, { signal }) => new Promise((_, reject) => {
    signal.addEventListener('abort', () => reject(signal.reason), { once: true })
  }))
  const interrupted = work.take({ mission: 'snowport', ...siteFor('snowport') })
  work.reset()
  await assert.rejects(interrupted, { name: 'AbortError' })
  assert.equal(get.mock.callCount(), 4)
  const warm = plans()
  assert.equal(warm[key].prepare, undefined)
  assert.equal(Object.values(warm).filter(plan => plan.prepare).length, 2)
  const district = join(root, selected.city.url.split('?')[0])
  writeFileSync(district, 'truncated')
  assert.deepEqual(plans(), start)
  assert.equal((await request(selected.prepare)).status, 200)
  assert.deepEqual(plans(), warm)
  assert.equal(readFileSync(calls, 'utf8'), 'badlands\nbadlands\n')
  const emitted = new Map()
  await releaseRoads().load.call({ emitFile: ({ name, source }) => emitted.set(name, source).size }, id)
  assert.equal(emitted.size, 6)
  assert.deepEqual(readFileSync(district), emitted.get('districts-badlands.bin'))
  assert.deepEqual(readFileSync(join(root, selected.url.split('?')[0])), emitted.get('roads-badlands.bin'))
  writeFileSync(join(root, 'src/pkg/gravity_bg.wasm'), 'next')
  assert.equal((await request(selected.prepare)).status, 404)
  assert.notEqual(plans()[key].prepare, selected.prepare)
})

test('an invalid preparation response cannot authorize even a syntactically complete archive', async t => {
  const { prepareRelease } = await import('../src/sandbox/simulation/releasedRoads.ts')
  const entry = { prepare: '/prepare', revision: 'current', url: '/roads', city: { url: '/city' } }
  const request = t.mock.method(globalThis, 'fetch')
  const hash = 'x'.repeat(43) + '='
  const signal = new AbortController().signal
  for (const reply of [{ revision: 'old', city: hash, roads: hash }, { revision: 'current', city: hash, roads: 'bad' }]) {
    request.mock.mockImplementation(async () => Response.json(reply))
    assert.equal(await prepareRelease(entry, signal), undefined)
  }
  request.mock.mockImplementation(async () => new Response(null, { status: 503 }))
  assert.equal(await prepareRelease(entry, signal), undefined)
})

test('a silent development server eventually yields to local planning without cancelling the flight', async t => {
  const { prepareRelease } = await import('../src/sandbox/simulation/releasedRoads.ts')
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const flight = new AbortController()
  let interrupted = false
  t.mock.method(globalThis, 'fetch', (url, { signal }) => new Promise((_, reject) => {
    signal.addEventListener('abort', () => {
      interrupted = true
      reject(signal.reason)
    }, { once: true })
  }))
  const waiting = prepareRelease({ prepare: '/prepare' }, flight.signal)
  t.mock.timers.tick(119_999)
  assert.equal(interrupted, false)
  t.mock.timers.tick(1)
  assert.equal(interrupted, true)
  assert.equal(await waiting, undefined)
  assert.equal(flight.signal.aborted, false)
})
