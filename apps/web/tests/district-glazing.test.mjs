import assert from 'node:assert/strict'
import test from 'node:test'
import { markReturns } from '../src/sandbox/districts/materials/returns.ts'
import { frontage, reflectorLimit } from '../src/sandbox/districts/materials/frontage.ts'
import { makeSwatch, swatchSize } from '../src/sandbox/districts/materials/plates.ts'

test('the shared relief has neutral signed normals, directional runoff and grain at both axes', () => {
  const pixels = makeSwatch()
  assert.deepEqual(makeSwatch(), pixels)
  const n = swatchSize
  assert.equal(pixels.length, n * n * 4)
  const at = (u, v, c) => pixels[((v % n) * n + (u % n)) * 4 + c]
  for (let c = 0; c < 4; c++) {
    let sum = 0,
      x = 0,
      y = 0
    for (let v = 0; v < n; v++)
      for (let u = 0; u < n; u++) {
        const a = at(u, v, c)
        sum += a
        x += Math.abs(a - at(u + 1, v, c))
        y += Math.abs(a - at(u, v + 1, c))
      }
    if (c < 2) assert.ok(Math.abs(sum / (n * n) - 127.5) < 1, 'unbiased normal derivative')
    if (c === 2) assert.ok(x > 6 * y, 'streaks run down the wall')
    else assert.ok(Math.min(x, y) > 8 * n * n, 'relief survives either axis')
  }
})

test('rigid panel edge distances follow Shell winding and preserve every other UV', () => {
  const panels = [
    [0, 1, 2, 0, 2, 3], // painted planar shell
    [0, 2, 1, 0, 3, 2], // opposite winding
    [0, 1, 2, 0, 2, 3], // existing decal
    [0, 1, 2, 0, 2, 3], // smooth cylinder section
    [0, 1, 2, 0, 2, 3], // window
    [0, 1, 2, 0, 2, 3, 0, 3, 4], // five-sided panel
  ]
  const kinds = [24, 21, 21, 21, 20, 21]
  const count = panels.length * 4 + 1
  let uv = new Float32Array(2 * count).fill(-1)
  uv.set([0, 0, 1, 0, 1, 1, 0, 1], 16)
  const normal = new Float32Array(3 * count)
  const uv2 = new Float32Array(2 * count)
  for (let i = 0; i < count; i++) {
    uv2[2 * i + 1] = kinds[Math.floor(i / 4)] ?? 21
    normal[3 * i + 2] = -1
  }
  normal[3 * 13] = 0.12
  const original = uv.slice()
  let uploads = 0
  const mesh = {
    getIndices: () => panels.flatMap((panel, i) => panel.map((index) => index + 4 * i)),
    getVerticesData: (name) => ({ uv, normal, uv2 })[name],
    setVerticesData(name, data) {
      assert.equal(name, 'uv')
      uploads++
      uv = data
    },
  }
  markReturns(mesh)
  markReturns(mesh)
  assert.equal(uploads, 1)
  assert.deepEqual(uv.slice(0, 8), new Float32Array([-2, 0, -3, 0, -3, 1, -2, 1]))
  assert.deepEqual(uv.slice(8, 16), uv.slice(0, 8))
  assert.deepEqual(uv.slice(16), original.slice(16))
})

test('only nearby, raised structures enter the bounded reflection list', () => {
  const distant = {
    x: 2277,
    z: 140,
    base: 221,
    halfX: 72,
    halfZ: 57,
    blocks: [[2277, 140, 62, 34, 118]],
    kind: 'plant',
    seed: 48,
  }
  const n = reflectorLimit + 6
  const blocks = Array.from({ length: n }, (_, i) => [(n - i) * 16, 0, 5, 7, 60])
  blocks.push([0, 0, 6, 7, 5], [0, 0, 6, 7, 93])
  const court = {
    x: 168,
    z: 0,
    base: 33,
    halfX: 175,
    halfZ: 27,
    kind: 'habitat',
    openGround: true,
    blocks,
    uses: blocks.map((_, i) => (i === n + 1 ? 'array' : 'habitat')),
    seed: 9442,
  }
  const front = frontage([distant, court])
  assert.equal(front.update([0, 47, 0]), true)
  assert.equal(front.count, reflectorLimit)
  assert.equal(front.lower.length, 4 * reflectorLimit)
  const original = front.lower.slice()
  for (let i = 0; i < front.count; i++) {
    assert.equal(front.lower[i * 4 + 1], 30)
    assert.equal(front.upper[i * 4 + 1], 90)
    assert.equal((front.lower[i * 4] + front.upper[i * 4]) * 0.5, 16 * (i + 1))
    assert.equal(front.lower[i * 4 + 3], 1)
  }
  assert.equal(front.update([0.3, 47, 0]), false)
  assert.equal(front.update([2277, 226, 140]), true)
  assert.equal(front.count, 1)
  assert.equal(front.lower[3], 0)
  front.update([2277, 2000, 140])
  assert.equal(front.count, 0)
  front.update([0, 47, 0])
  assert.deepEqual(front.lower, original)
})

// GRAVITY_GLAZING_CHECK=1 node --test tests/district-glazing.test.mjs
// A measured aperture inside the production district draw. Use a known
// radiance field to separate room parallax from reflected camera motion.
if (process.env.GRAVITY_GLAZING_CHECK === '1')
  test(
    'WebGL glazing follows the public probe, changes with viewpoint and survives a chart rebase',
    { timeout: 120000 },
    async (t) => {
      const { createServer } = await import('vite')
      const { chromium } = await import('playwright')
      const { fileURLToPath } = await import('node:url')
      const server = await createServer({
        root: fileURLToPath(new URL('../', import.meta.url)),
        configFile: false,
        logLevel: 'error',
        cacheDir: fileURLToPath(new URL('../../../.local/glazier/check-vite', import.meta.url)),
        server: { host: '127.0.0.1', port: 0, hmr: false },
        optimizeDeps: { noDiscovery: true },
      })
      let browser
      t.after(async () => {
        await browser?.close()
        await server.close()
      })
      await server.listen()
      browser = await chromium.launch({ channel: process.env.GRAVITY_BROWSER ?? 'chrome' })
      const page = await browser.newPage()
      const errors = []
      page.on('pageerror', (e) => errors.push(e.message))
      page.on('console', (m) => {
        if (m.type() === 'error') errors.push(m.text().slice(0, 300))
      })
      await page.route('**/glass.html', (route) =>
        route.fulfill({
          contentType: 'text/html',
          body: '<!DOCTYPE html><link rel="icon" href="data:,"><canvas width="320" height="320"></canvas>',
        }),
      )
      await page.goto('http://127.0.0.1:' + server.httpServer.address().port + '/glass.html')
      const result = await page.evaluate(async () => {
        const [
          { Engine },
          { Scene },
          { FreeCamera },
          { Vector3, Matrix },
          { RawCubeTexture },
          { Shell },
          { uploadShell },
          { createDistricts },
          { enamel, decalColumns, decalRows, decalWidth, decalHeight },
        ] = await Promise.all([
          import('/node_modules/@babylonjs/core/Engines/engine.js'),
          import('/node_modules/@babylonjs/core/scene.js'),
          import('/node_modules/@babylonjs/core/Cameras/freeCamera.js'),
          import('/node_modules/@babylonjs/core/Maths/math.vector.js'),
          import('/node_modules/@babylonjs/core/Materials/Textures/rawCubeTexture.js'),
          import('/src/sandbox/vessel/geometry.ts'),
          import('/src/sandbox/vessel/upload.ts'),
          import('/src/sandbox/districts/index.ts'),
          import('/src/sandbox/districts/materials/plates.ts'),
        ])
        // Thin labels need blank gutters or the mip chain will pull ink
        // from the next item into their exposed edges at steep angles.
        const coverage = Array(decalColumns * decalRows).fill(0)
        const mask = enamel()
        let bleed = 0
        for (let y = 0; y < decalHeight; y++)
          for (let x = 0; x < decalWidth; x++) {
            if (!mask[x + y * decalWidth]) continue
            const u = x % 512
            const v = y % 256
            if (u < 2 || u > 509 || v < 2 || v > 253) bleed++
            coverage[Math.floor(x / 512) + decalColumns * Math.floor(y / 256)]++
          }
        const engine = new Engine(document.querySelector('canvas'), false, {
          preserveDrawingBuffer: true,
        })
        const scene = new Scene(engine)
        scene.useRightHandedSystem = true
        const camera = new FreeCamera('observer', new Vector3(0, 0, -3.74), scene)
        camera.minZ = 0.08
        camera.maxZ = 400
        camera.fov = 0.57
        const plan = [
          {
            x: 1700,
            z: 0,
            base: 30,
            halfX: 55,
            halfZ: 55,
            seed: 7,
            kind: 'habitat',
            blocks: [[1700, 0, 46, 46, 91]],
            openGround: true,
          },
        ]
        const district = createDistricts(scene, { seed: 7, theme: 'alpine', port: true }, plan)
        const meshes = district.root.getChildMeshes()
        const excluded = meshes.every((m) => m.metadata?.skipRadiance)
        const material = meshes[0].material
        const shell = new Shell(true)
        shell.face(
          [
            [-1.31, -1.085, -0.044],
            [1.31, -1.085, -0.044],
            [1.31, 1.305, -0.044],
            [-1.31, 1.305, -0.044],
          ],
          [0x203039, 0.115, 20],
          [0, 0, -1],
        )
        const mesh = uploadShell(shell, 'bay', district.root, scene, material)
        mesh.metadata = { skipRadiance: true }
        mesh.thinInstanceSetBuffer('matrix', new Float32Array(Matrix.Identity().m), 16, true)
        mesh.thinInstanceSetBuffer('stamp', new Float32Array([0, 0, 0.832, -4]), 4, true)
        const cube = new RawCubeTexture(
          scene,
          Array.from({ length: 6 }, () => new Uint8Array([251, 37, 11, 255])),
          1,
          5,
          0,
          false,
          false,
          1,
        )
        scene.metadata = { gravityRadiance: cube, gravityRadianceTarget: 'none' }
        async function render(x = 0, rebase = 0) {
          district.root.position.x = rebase
          camera.position.set(x + rebase, 0, -3.74)
          camera.setTarget(new Vector3(rebase, 0, 0))
          district.update(17, [x, 0, -3.74])
          await scene.whenReadyAsync()
          scene.render()
          return new Uint8Array(await engine.readPixels(42, 42, 236, 236))
        }
        const bare = await render()
        scene.metadata.gravityRadianceTarget = 'vessel'
        const measured = await render()
        const moved = await render(1.16)
        const replay = await render(0, 8192)
        scene.metadata.gravityRadianceTarget = 'none'
        const fallback = await render()
        function delta(a, b, channel) {
          let sum = 0
          for (let i = channel; i < a.length; i += 4) sum += Math.abs(a[i] - b[i])
          return (4 * sum) / a.length
        }
        const red = delta(measured, bare, 0),
          parallax = delta(moved, measured, 1)
        const rewind = delta(replay, measured, 1),
          disabled = delta(fallback, bare, 0)
        district.dispose()
        const sharedAlive = cube.isReady() && scene.textures.includes(cube)
        const leaked = scene.textures.some(
          (t) => t.name === 'Alloy relief and runoff' || t.name === 'District enamel masks',
        )
        cube.dispose()
        scene.dispose()
        engine.dispose()
        return {
          red,
          parallax,
          rewind,
          disabled,
          sharedAlive,
          leaked,
          excluded,
          bleed,
          minInk: Math.min(...coverage),
        }
      })
      t.diagnostic(JSON.stringify(result))
      assert.deepEqual(errors, [])
      assert.equal(result.bleed, 0, 'each printed plate retains a blank gutter')
      assert.ok(result.minInk > 500, 'each occupied atlas slot produces a legible print')
      assert.ok(result.excluded && result.sharedAlive && !result.leaked)
      assert.ok(result.red > 15, 'measured cube changes reflection')
      assert.ok(result.parallax > 4, 'room visible from another angle')
      assert.ok(result.rewind < 0.45, 'camera-relative chart rebase keeps the finish fixed')
      assert.ok(result.disabled < 0.45, 'inactive cube is never reused')
    },
  )
