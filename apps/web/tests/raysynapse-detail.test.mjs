// node --test tests/raysynapse-detail.test.mjs
import assert from 'node:assert/strict'
import test from 'node:test'
import { gzipSync } from 'node:zlib'
import { wingSpring } from '../src/sandbox/vessel/shape.ts'
import { crownSurvey, habits } from '../src/sandbox/genesis/far.ts'
import { baseBytes, sprigs } from '../src/sandbox/genesis/sprigs.ts'
import { flightSprigs } from '../src/sandbox/genesis/sprigStock.ts'
import { stockHabits, stockLevels, stockModels, stockSprigs } from '../scripts/raysynapse-detail.mjs'
import { errorScale, selectDetail } from '../src/raysynapse/detail.ts'
import { unpackDetail } from '../src/raysynapse/detailDecode.ts'
import { digest, fingerprint } from '../src/raysynapse/detailStock.ts'

test('packed leaves and needles match all generated layers and fall back on damaged or stalled transfers', async t => {
  const sheet = sprigs(), packed = await stockSprigs()
  const bytes = Buffer.from(packed.data, 'base64')
  const asset = { url: 'https://example.invalid/sprigs.bin', bytes: packed.bytes, payload: packed.payload }
  assert.equal(bytes.length, asset.bytes)
  assert(bytes.length < baseBytes / 3)
  let data = bytes, aborted = false
  const load = t.mock.method(globalThis, 'fetch', async (_, { signal }) => {
    if (data) return new Response(data)
    return new Promise((resolve, reject) => signal.addEventListener('abort', () => {
      aborted = true
      reject(signal.reason)
    }))
  })
  const matches = async () => assert.equal(Buffer.compare(await flightSprigs(asset), sheet), 0)
  await matches()
  assert.equal(load.mock.callCount(), 1)
  // Use an unmistakable empty field to prove that a valid archive is
  // really consumed. Every tile after the common layers is still drawn.
  data = gzipSync(new Uint8Array(baseBytes))
  const blank = await flightSprigs({ ...asset, bytes: data.length, payload: await digest(data) })
  assert(blank.subarray(0, baseBytes).every(b => b === 0))
  assert.equal(Buffer.compare(blank.subarray(baseBytes), sheet.subarray(baseBytes)), 0)
  data = Buffer.from(bytes)
  data[bytes.length >> 1] ^= 64
  await matches()
  data = undefined
  await matches()
  assert(aborted)
})

test('RaySynapse bounds screen error at the nearest depth for rigid, scaled and sheared parts', () => {
  const identity = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]
  const view = identity.slice(), world = identity.slice()
  const bounds = { center: { x: 0, y: 0, z: 0 }, radius: 10 }
  const scale = () => errorScale(view, world, bounds, 1280, 720)
  assert.equal(scale(), 640) // orthographic
  world[14] = 100
  view[11] = 1
  view[15] = 0
  assert.equal(scale(), 640 / 90)
  world[0] = -2
  assert.equal(scale(), 1280 / 80)
  world[4] = 2
  assert.equal(scale(), 1920 / 70)
  bounds.center.z = -70
  assert.equal(scale(), Infinity)
})

test('moving away requires spare error headroom, approaching and camera cuts refine immediately', () => {
  const levels = [{ error: .01 }, { error: .05 }]
  assert.equal(selectDetail(levels, 65, 0), 0)
  assert.equal(selectDetail(levels, 55, 0), 1)
  assert.equal(selectDetail(levels, 74, 1), 1)
  assert.equal(selectDetail(levels, 76, 1), 0)
  assert.equal(selectDetail(levels, 14, 1), 1)
  assert.equal(selectDetail(levels, 14), 2)
  assert.equal(selectDetail(levels, 10, 1), 2)
  assert.equal(selectDetail(levels, 16, 2), 1)
  for (const scale of [Infinity, NaN, 0, -1]) assert.equal(selectDetail(levels, scale, 2), 0)
  assert.equal(selectDetail(levels, 5, 2, 0), 0)
})

test('the stock forest worker survey matches a live measurement and never follows a different seed', () => {
  const stock = stockHabits()
  const measured = crownSurvey(4101)
  const decoded = crownSurvey(4101, stock)
  assert.deepEqual(decoded, measured)
  structuredClone(decoded, { transfer: [decoded.buffer] })
  assert.deepEqual(crownSurvey(4101, stock), measured)
  assert.deepEqual(crownSurvey(4102, stock), habits(4102))
})

function surfaces({ station, source: v }) {
  const n = v.position.length / 3
  const signatures = [], preserve = []
  for (let i = 0; i < n; i++) {
    const u = v.uv[2 * i], t = v.uv[2 * i + 1]
    const tile = station ? Math.floor(u * 4) + 4 * Math.floor(t * 4)
      : u >= 0 ? Math.floor(t * 8) : u <= -2 ? -2 : -1
    signatures.push([tile, v.uv2[2 * i], v.uv2[2 * i + 1], v.plate?.[3 * i + 2],
      ...v.color.subarray(4 * i, 4 * i + 3)].join(','))
    const flex = !station && Math.abs(v.position[3 * i + 2]) > wingSpring
    preserve.push(flex || Math.abs(v.uv2[2 * i + 1]) > 2.5 || (station ? [4, 5, 6, 8, 10].includes(tile) : u >= 0))
  }
  return index => {
    const locked = []
    for (let i = 0; i < index.length; i += 3) {
      const a = index[i], b = index[i + 1], c = index[i + 2]
      assert.ok(a < n && b < n && c < n)
      assert.equal(signatures[a], signatures[b])
      assert.equal(signatures[b], signatures[c])
      if (!preserve[a] && !preserve[b] && !preserve[c]) continue
      // Cyclic reordering keeps winding, a reflection does not.
      const ids = a <= b && a <= c ? [a, b, c] : b <= c ? [b, c, a] : [c, a, b]
      locked.push(ids.join(','))
    }
    return locked.sort()
  }
}

test('stock geometry survives the release encoder, including wing flex, lettering, windows and lamps', async t => {
  let models = 0
  for (const model of stockModels()) {
    await t.test(model.name, async () => {
      const { source } = model, check = surfaces(model)
      const locked = check(source.indices)
      assert.ok(locked.length > 0)
      const asset = await stockLevels(model)
      assert.equal(await fingerprint(source), asset.source)
      const bytes = Uint8Array.from(Buffer.from(asset.data, 'base64'))
      const levels = await unpackDetail(asset, bytes)
      let count = source.indices.length, prior = 0
      assert.ok(levels.length >= 2)
      if (model.name.endsWith('flight chassis')) {
        // Chase and wide views on the stock hull. Keep sufficient detail
        // for baked shading while bounding both screen error and draw cost.
        assert.equal(selectDetail(levels, 65), 1)
        assert.ok(levels[0].index.length <= .62 * count)
        assert.ok(selectDetail(levels, 5) >= 2)
        assert.ok(levels[1].index.length <= .33 * count)
      }
      for (const { index, error } of levels) {
        assert.ok(index.length > 0 && index.length % 3 === 0 && index.length < count)
        assert.ok(Number.isFinite(error) && error >= prior)
        assert.deepEqual(check(index), locked)
        count = index.length
        prior = error
      }
      // A refit may leave the name and all vertex/index counts unchanged.
      const normal = source.normal[0]
      source.normal[0] += .001
      assert.notEqual(await fingerprint(source), asset.source)
      source.normal[0] = normal
      source.position[0] += 1
      assert.notEqual(await fingerprint(source), asset.source)
      bytes[10] ^= 1
      await assert.rejects(unpackDetail(asset, bytes), /payload/)
    })
    models++
  }
  assert.equal(models, 6)
})

// GRAVITY_BROWSER=chrome node tests/raysynapse-detail.test.mjs --production [dist]
// Observe actual draw counts on a release build without exposing the scene.
function observeDetail(full) {
  const jobs = window.detailJobs = [], history = window.chassisHistory = []
  const post = Worker.prototype.postMessage
  Worker.prototype.postMessage = function (...args) {
    const data = args[0]
    if (data?.source?.indices && 'station' in data) {
      const job = { count: data.source.indices.length, launch: document.querySelector('#space').dataset.launch }
      jobs.push(job)
      const received = ({ data: reply }) => {
        if (reply.id !== data.id) return
        job.packaged = reply.packaged
        job.levels = reply.levels?.map(l => l.index.length)
        this.removeEventListener('message', received)
      }
      this.addEventListener('message', received)
    }
    return post.apply(this, args)
  }
  const labels = new WeakMap(), set = GPURenderPassEncoder.prototype.setIndexBuffer
  const draw = GPURenderPassEncoder.prototype.drawIndexed
  GPURenderPassEncoder.prototype.setIndexBuffer = function (...args) {
    labels.set(this, args[0].label)
    return set.apply(this, args)
  }
  let indices
  GPURenderPassEncoder.prototype.drawIndexed = function (...args) {
    if (labels.get(this)?.includes('RaySynapse • Kestrel • flight chassis level')) indices = args[0]
    else if (args[0] === full) indices ??= full
    return draw.apply(this, args)
  }
  window.__recordUploads = (_, state) => {
    if (state === 'ready') history.push(indices)
    indices = undefined
  }
}

const production = process.argv.indexOf('--production')
if (production >= 0) test('flight uses stock indices, restores the full chassis up close and holds a distant level', {
  timeout: 180000,
}, async t => {
  const { preview } = await import('vite'), { chromium } = await import('playwright')
  const { readdir } = await import('node:fs/promises')
  const { resolve } = await import('node:path')
  const { observeCanvas, observeGPU, webGPUArgs, softwareWebGPU } = await import('../scripts/gpu-observer.mjs')
  const root = resolve(import.meta.dirname, '..')
  const outDir = resolve(process.argv[production + 1] ?? resolve(root, 'dist'))
  const server = await preview({
    root, configFile: false, logLevel: 'error',
    build: { outDir },
    preview: { host: '127.0.0.1', port: 0 },
  })
  t.after(() => server.close())
  const browser = await chromium.launch({
    channel: process.env.GRAVITY_BROWSER, headless: !process.env.GRAVITY_HEADED, args: webGPUArgs(),
  })
  t.after(() => browser.close())
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  const errors = []
  const sheets = []
  page.on('response', response => {
    if (/\/sprigs-[^/]+\.bin$/.test(response.url())) sheets.push(response.status())
  })
  page.on('console', entry => {
    if (entry.type() === 'error' || /RaySynapse (kept|will keep)/.test(entry.text())) errors.push(entry.text())
  })
  page.on('pageerror', error => errors.push(error.message))
  const full = stockModels().next().value.source.indices.length
  await page.addInitScript(observeGPU)
  await page.addInitScript(observeCanvas)
  await page.addInitScript(observeDetail, full)
  await page.goto(new URL('/sandbox.html?flight=station', server.resolvedUrls.local[0]).href)
  await page.waitForSelector('#space[data-renderer=raysynapse][data-state=ready]', { timeout: 120000 })
  await page.waitForSelector('.hud:not([inert])', { state: 'attached' })
  if (!softwareWebGPU) assert.equal(await page.evaluate(() => window.gpuProbe.info().software), false)
  await page.waitForFunction(n => window.detailJobs.find(j => j.count === n)?.levels, full)
  const body = await page.evaluate(n => window.detailJobs.find(j => j.count === n), full)
  assert.equal(body.packaged, true)
  const hold = async count => {
    await page.waitForFunction(n => {
      const last = window.chassisHistory.slice(-8)
      return last.length === 8 && last.every(actual => actual === n)
    }, count, { timeout: 10000 })
  }
  const zoom = async amount => {
    await page.mouse.move(500, 410)
    for (let i = 0; i < 10; i++) {
      await page.mouse.wheel(0, amount / 10)
      await page.waitForTimeout(25)
    }
  }
  await hold(body.levels[0])
  // Stop at the close exterior lens. Continuing into the cockpit
  // intentionally hides the chassis, so there is no index count to hold.
  await zoom(-360)
  await hold(full)
  await zoom(1740)
  await hold(body.levels[1])
  await page.evaluate(() => window.gpuProbe.complete())
  const jobs = await page.evaluate(() => window.detailJobs)
  assert.equal(jobs.filter(j => j.count === full).length, 1)
  assert.ok(jobs.every(j => j.launch !== 'preparing' && j.packaged && j.count >= 4096 * 3))
  await t.test('the station skips the leaf archive and the forest worker reconstructs it on demand', async () => {
    assert.deepEqual(sheets, [])
    const files = await readdir(resolve(outDir, 'assets'))
    const script = files.find(file => /^sprigs\.worker-.*\.js$/.test(file))
    assert.ok(script)
    const hash = await page.evaluate(url => new Promise((resolve, reject) => {
      const worker = new Worker(url, { type: 'module' })
      worker.onmessage = async ({ data }) => {
        worker.terminate()
        const bytes = await crypto.subtle.digest('SHA-256', data)
        resolve(Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2, '0')).join(''))
      }
      worker.onerror = error => { worker.terminate(); reject(Error(error.message)) }
      worker.postMessage(0)
    }), '/assets/' + script)
    assert.deepEqual(sheets, [200])
    assert.equal(hash, await digest(sprigs()))
  })
  assert.deepEqual(errors, [])
})

test('launch, hidden and damaged hulls keep complete indices and only the flight pass can bind a level', async t => {
  const { NullEngine } = await import('@babylonjs/core/Engines/nullEngine.js')
  const { Scene } = await import('@babylonjs/core/scene.js')
  const { Mesh } = await import('@babylonjs/core/Meshes/mesh.js')
  const { Material } = await import('@babylonjs/core/Materials/material.js')
  const { Matrix, Vector3 } = await import('@babylonjs/core/Maths/math.vector.js')
  const { pipelines } = await import('../src/sandbox/light/pipelineRegistry.ts')
  const { DetailMesh } = await import('../src/raysynapse/detailMesh.ts')
  const engine = new NullEngine(), scene = new Scene(engine)
  const dataset = { launch: 'preparing' }
  t.mock.method(engine, 'getRenderingCanvas', () => ({ dataset }))
  const lens = { presented: true, opaquePixels: 100, cutSerial: 1 }
  pipelines.set(scene, lens)
  scene.setTransformMatrix(Matrix.Identity(), Matrix.PerspectiveFovLH(.72, 1, .5, 1e4))
  const { FreeCamera } = await import('@babylonjs/core/Cameras/freeCamera.js')
  scene.activeCamera = new FreeCamera('test', Vector3.Zero(), scene)
  const mesh = new DetailMesh('test', scene)
  mesh.setVerticesData('position', new Float32Array([-2, -1, 0, 2, -1, 0, 0, 2, 0]))
  for (const [name, width] of [['normal', 3], ['color', 4], ['uv', 2], ['uv2', 2]])
    mesh.setVerticesData(name, new Float32Array(width * 3))
  const full = Uint16Array.from({ length: 12288 }, (_, i) => i % 3)
  mesh.setIndices(full)
  mesh.position.z = 100
  mesh.computeWorldMatrix(true)
  const previous = globalThis.Worker, jobs = []
  globalThis.Worker = class {
    postMessage({ id }) { jobs.push({ worker: this, id }) }
    terminate() {}
  }
  t.after(() => {
    if (previous === undefined) delete globalThis.Worker
    else globalThis.Worker = previous
    scene.dispose()
    engine.dispose()
  })
  let intact = true, original
  mesh.prepareDetail(true, () => intact)
  const part = mesh.subMeshes[0], mode = Material.TriangleFillMode
  t.mock.method(Mesh.prototype, '_bindDirect', (_, buffer) => { original = buffer === mesh.geometry.getIndexBuffer() })
  t.mock.method(Mesh.prototype, '_draw', part => part.indexCount)
  function draw(count) {
    mesh._bind(part, {}, mode)
    assert.equal(mesh._draw(part, mode), count)
    assert.equal(original, count === full.length)
    assert.equal(part.indexCount, full.length)
    assert.equal(mesh.getIndices(), full)
    engine.onEndFrameObservable.notifyObservers(engine)
  }
  draw(full.length)
  delete dataset.launch
  intact = false
  draw(full.length)
  intact = true
  lens.opaquePixels = 0
  draw(full.length)
  assert.equal(jobs.length, 0)
  lens.opaquePixels = 100
  draw(full.length)
  assert.equal(jobs.length, 1)
  const { worker, id } = jobs[0]
  worker.onmessage({ data: { id, levels: [{ index: full.slice(0, 3000), error: .01 }], packaged: true } })
  draw(3000)
  lens.opaquePixels = 0
  draw(full.length)
  lens.opaquePixels = 100
  intact = false
  draw(full.length)
  assert.equal(jobs.length, 1)
})
