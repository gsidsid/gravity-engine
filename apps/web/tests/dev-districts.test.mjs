import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { gzipSync } from 'node:zlib'
import { ports } from '../src/sandbox/simulation/home.ts'
import { seatOf } from '../src/sandbox/simulation/stations.ts'

const plan = { local: true, overview: 'all', sites: ports.map((_, i) => 'site/' + i) }
const modules = new Map([
  ['@babylonjs/core/Engines/constants', 'export const Constants = {}'],
  ['@babylonjs/core/Materials/Textures/rawTexture2DArray', `
    export class RawTexture2DArray {
      constructor(data, size, height, layers, format, scene) {
        this.value = data[0]
        scene.push(this)
      }
      dispose() { this.disposed = true }
    }
  `],
])
const hooks = registerHooks({
  resolve(name, context, next) {
    if (!modules.has(name)) return next(name, context)
    return { shortCircuit: true, url: 'data:text/javascript,' + encodeURIComponent(modules.get(name)) }
  },
  load(url, context, next) {
    if (url.endsWith('/aloft/districtPlans.ts')) return {
      shortCircuit: true, format: 'module-typescript',
      source: String(next(url, context).source).replace(
        'districts: Plan | undefined = undefined',
        'districts: Plan | undefined = ' + JSON.stringify(plan),
      ),
    }
    return next(url, context)
  },
})
const { settlements } = await import('../src/sandbox/aloft/settlements.ts')
const { districtOverview, districtSize } = await import('../src/sandbox/aloft/districtPlans.ts')
hooks.deregister()

test('the previous overview stays live through ascents and abandoned close approaches', async t => {
  const pending = new Map(), created = []
  const request = t.mock.method(globalThis, 'fetch', (url, { signal }) => {
    const wait = Promise.withResolvers()
    pending.set(url, { ...wait, signal })
    return wait.promise
  })
  const cities = settlements(created)
  const near = (i, altitude = 10) => {
    cities.update(true, true, performance.now() / 1000 + 2, seatOf(ports[i].place).up, altitude, 6e6, .0008)
    const state = {}
    cities.bind({
      setTexture: (key, texture) => { state[key] = texture },
      setFloat3: (key, ...factors) => { state[key] = factors },
    })
    return state
  }
  async function deliver(url, value) {
    const detail = url.startsWith('site/')
    const size = detail ? districtSize : districtOverview
    const data = Buffer.alloc(size * size * 2 * (detail ? 1 : ports.length))
    data[0] = value
    pending.get(url).resolve(new Response(gzipSync(data)))
    await t.waitFor(() => assert.ok(created.some(item => item.value === value)))
  }
  near(0)
  assert.deepEqual([...pending.keys()], ['all/0', 'site/0'])
  await deliver('site/0', 1)
  assert.deepEqual(near(0, 900_000).districtShare, [0, 0, 1])
  await deliver('all/0', 2)
  const high = near(0, 900_000)
  assert.deepEqual(high.districtShare, [1, -1, 0])
  assert.equal(high.districts.value, 2)
  assert.equal(near(1).districts, high.districts)
  const fresh = near(2)
  assert.equal(pending.get('all/1').signal.aborted, true)
  assert.equal(pending.get('site/1').signal.aborted, true)
  assert.equal(fresh.districts, high.districts)
  pending.get('all/1').resolve(new Response(null, {status: 503}))
  pending.get('site/1').resolve(new Response(null, {status: 503}))
  await deliver('site/2', 3)
  assert.deepEqual(near(2, 900_000).districtShare, [1, 2, 1])
  assert.equal(high.districts.disposed, undefined)
  await deliver('all/2', 4)
  assert.equal(high.districts.disposed, true)
  assert.equal(near(2, 900_000).districts.value, 4)
  assert.deepEqual(near(2, 900_000).districtShare, [1, -1, 0])
  assert.equal(request.mock.callCount(), 6)
  cities.dispose()
  assert.ok(created.every(map => map.disposed))
})
