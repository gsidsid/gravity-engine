import assert from 'node:assert/strict'
import { build } from 'vite'
import {
  cpSync,
  mkdtempSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { basename, join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { digest, compileCatalog } from './content/catalog.mjs'
import { runBrowser, contextRecovery } from './browser.mjs'
import fixture from '../content/presentation.json' with { type: 'json' }

const started = performance.now()
const sources = () =>
  digest(
    JSON.stringify(
      [
        'content/presentation.json',
        'content/assets.schema.json',
        'package-lock.json',
        'tsconfig.json',
        'scripts/presentation.mjs',
        'scripts/assets.mjs',
        'scripts/browser.mjs',
        'public/relay.glb',
        '../../examples/surface/landing-terrain-v1.json',
        '../../examples/assets/relay.json',
        '../../examples/workshop/shipyard.json',
        ...['scripts/content', 'src/presentation', 'tests/presentation'].flatMap((dir) =>
          readdirSync(dir)
            .sort()
            .filter((n) => /\.(mjs|ts)$/.test(n))
            .map((n) => join(dir, n)),
        ),
      ].map((f) => [f, digest(readFileSync(f))]),
    ),
  )
const revision = sources()
const temp = mkdtempSync(join(tmpdir(), 'gravity-glb-'))
const artifacts = resolve('artifacts', 'presentation')
mkdirSync(artifacts, { recursive: true })
const output = mkdtempSync(join(artifacts, revision.slice(0, 12) + '-'))
const results = {
  command: 'npm run presentation --prefix apps/web',
  revision,
  fixture,
  assertions: [],
  node: process.version,
  platform: process.platform,
  arch: process.arch,
}
const checked = (v, message) => {
  assert(v, message)
  results.assertions.push(message)
}
const difference = (a, b) => Math.hypot(...a.map((x, i) => x - b[i]))

try {
  const pack = await compileCatalog({ file: 'examples/assets/relay.json', out: join(temp, 'catalog') })
  const [primary, replacement] = pack.imports
  const manifest = basename(pack.manifests.public.path)
  results.assets = { revision: pack.revision, manifest, bindings: pack.bindings, model: primary.model }
  checked(primary.model.sha256 === fixture.sha256, 'pinned fixture revision')
  const dir = join(temp, 'www')
  const before = performance.now()
  await build({
    configFile: false,
    publicDir: false,
    logLevel: 'error',
    build: {
      target: 'es2022',
      outDir: dir,
      emptyOutDir: true,
      rolldownOptions: {
        input: {
          probe: resolve('tests/presentation/probe.ts'),
          first: resolve('tests/presentation/first.ts'),
        },
        output: { entryFileNames: '[name].js' },
      },
    },
  })
  cpSync(join(temp, 'catalog', 'public'), join(dir, 'public'), { recursive: true })
  cpSync('../../examples/surface/landing-terrain-v1.json', join(dir, 'landing.json'))
  // Publish an empty negative fixture. Never serve the compiler's restricted folder.
  const denied = JSON.stringify({ format: 1, scope: 'restricted', entries: {} })
  const deniedName = digest(denied) + '.manifest.json'
  writeFileSync(join(dir, deniedName), denied)
  const [cw, ch] = fixture.canvas
  writeFileSync(
    join(dir, 'index.html'),
    '<!doctype html><meta charset=utf-8>' +
      '<meta name="assets" content="/public/' +
      manifest +
      '"><meta name="denied" content="/' +
      deniedName +
      '">' +
      '<link rel="icon" href="data:,"><style>body{margin:0} canvas{display:block;width:' +
      cw +
      'px;height:' +
      ch +
      'px}</style>' +
      '<canvas width="' +
      cw +
      '" height="' +
      ch +
      '" tabindex="0"></canvas>' +
      '<input aria-label="Draft"><output></output><script type=module src="/probe.js"></script>',
  )
  writeFileSync(
    join(dir, 'native.html'),
    readFileSync(join(dir, 'index.html'), 'utf8').replace('/probe.js', '/first.js'),
  )
  results.build_ms = performance.now() - before
  const [width, height] = fixture.viewport
  await runBrowser(
    async ({ page, url, context, browser, start }) => {
      results.browser = browser.version()
      const external = []
      await context.route('**/*', async (route) => {
        const u = new URL(route.request().url())
        if (u.origin !== url) {
          external.push(u.origin)
          return route.abort()
        }
        const attempt = /^\/(missing|corrupt)\//.exec(u.pathname)
        if (!attempt) return route.continue()
        if (u.pathname.endsWith(primary.model.location)) {
          if (attempt[1] === 'missing') return route.fulfill({ status: 204 })
          const bytes = readFileSync('public/relay.glb')
          bytes[bytes.length - 1] ^= 1
          return route.fulfill({ status: 200, body: bytes })
        }
        u.pathname = u.pathname.replace(attempt[0], '/public/')
        return route.continue({ url: u.href })
      })
      await page.goto(url)
      const canvas = page.locator('canvas')
      const call = async (key, ...args) => {
        let timeout
        try {
          return await Promise.race([
            page.evaluate(([k, a]) => window.probe[k](...a), [key, args]),
            new Promise((_, reject) => {
              timeout = setTimeout(() => reject(Error('Timed out waiting for ' + key)), 15000)
            }),
          ])
        } finally {
          clearTimeout(timeout)
        }
      }
      await page.waitForSelector('canvas[data-status=ready]', { timeout: 30000 })
      await page.evaluate(() => document.fonts.ready)
      await page.waitForFunction(() => Number(document.querySelector('canvas').dataset.frame) >= 4)
      results.ready_ms = performance.now() - start
      results.backend = await call('info')
      const initial = (results.initial = await call('anchor'))
      checked(
        results.backend.canvasReplaced &&
          results.backend.failure.includes('fixture backend failure') &&
          results.backend.webgl.startsWith('WebGL 2'),
        'failed backend, fresh canvas and real WebGL 2',
      )
      checked(initial.width === cw && initial.height === ch, 'drawing buffer dimensions')
      checked(
        initial.picked === fixture.entity && difference(initial.xyz.slice(0, 2), [cw / 2, ch / 2]) < 1,
        'projected landmark',
      )
      checked(difference(initial.forward, fixture.expected_forward) < 1e-5, 'right-handed positive yaw')
      checked(
        difference(initial.socket, fixture.expected_socket_m) < 0.001,
        'loaded off-center port within 1 mm',
      )
      checked(initial.telemetry.includes('290.5 K'), 'typed field migration and independent inspector')
      const capture = await canvas.screenshot({ path: join(output, 'frame.png') })
      results.capture_sha256 = digest(capture)
      const click = () => canvas.click({ position: { x: initial.xyz[0], y: initial.xyz[1] } })
      await click()
      checked(
        (await call('anchor')).selected === fixture.entity,
        'real pointer pick resolves the stable id',
      )
      const precision = (results.precision = await call('precision'))
      checked(
        precision.unmoved && precision.picks === fixture.rebases && Math.max(...precision.drift) < 1,
        'astronomical origin shifts below one CSS pixel',
      )
      checked(
        precision.points === precision.vertices && precision.vertices > 32,
        'two complete adaptive revolutions use Babylon lines',
      )
      checked(
        precision.scales.every((s) => s.id === fixture.entity && s.scale === 0.5),
        'physical, map and backdrop picks',
      )
      const reduced = (results.reduced = await call('reduced', true))
      checked(
        reduced.width < cw * 0.7 &&
          reduced.height < ch * 0.7 &&
          reduced.picked === fixture.entity &&
          reduced.telemetry === initial.telemetry,
        'reduced resolution preserves selection and instruments',
      )
      await call('reduced', false)
      const cycles = await call('cycles')
      results.lifecycle = {
        before: cycles.before,
        shared: cycles.shared,
        suspended: cycles.suspended,
        count: cycles.trials.length,
        after: cycles.after,
      }
      assert.deepEqual(cycles.before, cycles.after)
      for (const c of cycles.trials) assert.deepEqual(c, cycles.shared)
      checked(
        cycles.shared.models === 1 && cycles.shared.consumers === 2 && cycles.suspended.observers === 1,
        'shared container and stable view disposal',
      )
      await page.waitForFunction(() => window.probe.counts().meshes > 0)
      const terrain = (results.terrain = await call('terrain'))
      checked(
        terrain.vertices === 1089 &&
          terrain.triangles === 2048 &&
          terrain.seams === 65 &&
          terrain.max_error_m < 1e-6 &&
          terrain.drift_px < 1 &&
          terrain.spin_error_m < 1e-6 &&
          terrain.tile.join(',') === '0,0',
        'shared kernel tile vertices, exact cuts, rotating surface and mesh pick',
      )
      checked(
        terrain.rejected &&
          terrain.pinned &&
          terrain.promoted &&
          terrain.staleRejected &&
          terrain.oldDisposed &&
          terrain.newDisposed,
        'pin while streaming, reject malformed and obsolete terrain',
      )
      const gpu = (results.gpu = await call('nativeGPU'))
      checked(
        gpu.native ? gpu.ready && gpu.placed : !!gpu.failure,
        'WebGPU capability probe and verified fallback',
      )
      const failed = (results.failures = await call('failures'))
      checked(
        /outside/.test(failed.outside) &&
          /same-origin/.test(failed.remote) &&
          /public manifest/.test(failed.restricted),
        'deny remote, private and unobserved assets',
      )
      checked(
        /budget/.test(failed.budget) &&
          /node budget/.test(failed.nodes) &&
          /AbortError/.test(failed.superseded) &&
          !failed.abandoned.models &&
          !failed.abandoned.bytes,
        'residency limit and cancelled load',
      )
      checked(
        failed.fallback.length === 2 &&
          failed.fallback.every(
            (f) =>
              f.loaded === replacement.id &&
              f.socket &&
              f.sha256 === replacement.model.sha256 &&
              f.failures.length === 1,
          ) &&
          failed.fallback[1].failures[0].includes('digest mismatch'),
        'verified fallback after unavailable and corrupt models',
      )

      await canvas.focus()
      await page.keyboard.down('w')
      await page.keyboard.down('w')
      await page.getByLabel('Draft').focus()
      await page.keyboard.up('w')
      await page.getByLabel('Draft').fill('w')
      await page.keyboard.press('w')
      await canvas.focus()
      await page.keyboard.down('Space')
      await page.keyboard.down('Space')
      await page.keyboard.up('Space')
      await call('analog', 0.23)
      await call('analog', 0.625)
      await page.evaluate(() => window.dispatchEvent(new Event('gamepaddisconnected')))
      const blocked = await call('analog', 0.625)
      await call('analog', 0)
      await page.keyboard.down('w')
      await page.evaluate(() => window.dispatchEvent(new Event('blur')))
      await page.keyboard.up('w')
      await page.keyboard.down('w')
      await page.evaluate(() => window.dispatchEvent(new PointerEvent('pointercancel')))
      await page.keyboard.up('w')
      await page.keyboard.down('w')
      // Foreground headless Chromium may ignore setWebLifecycleState.
      // Inject the DOM lifecycle event explicitly and label its scope.
      await page.evaluate(() => {
        document.dispatchEvent(new Event('freeze'))
        document.dispatchEvent(new Event('resume'))
      })
      const afterThaw = await call('actions')
      checked(afterThaw.at(-1).value === 0, 'injected DOM freeze neutralizes held input before keyup')
      await page.keyboard.up('w')
      const actions = (results.actions = await call('actions'))
      assert.deepEqual(
        actions.map((a) => [a.action, a.value]),
        [
          ['throttle', 1],
          ['throttle', 0],
          ['toggle', 1],
          ['roll', 0.5],
          ['roll', 0],
          ['throttle', 1],
          ['throttle', 0],
          ['throttle', 1],
          ['throttle', 0],
          ['throttle', 1],
          ['throttle', 0],
        ],
      )
      checked(
        !blocked,
        'priorities, edge and hold semantics, dead zone, focus and neutral on device loss',
      )
      await contextRecovery(page, async () => {
        checked(
          (await call('lostUpdate')).includes('302.0 K'),
          'DOM receives new observations during context loss',
        )
      })
      const restored = (results.restored = await call('anchor'))
      checked(
        restored.telemetry.includes('302.0 K') && restored.picked === fixture.entity,
        'restored graphics use the latest snapshot',
      )
      checked((await call('expire')).endsWith('stale'), 'explicit validity expiry')
      const final = (results.final = await call('finish'))
      checked(
        !final.final.models &&
          !final.final.consumers &&
          !final.final.observers &&
          !final.final.meshes &&
          !final.bindings &&
          !final.held &&
          !final.faults.length,
        'all view resources and input released',
      )
      checked(
        final.flashes.length === 1 && final.refreshes === 1,
        'one confirmed effect and one graphics refresh',
      )
      results.native_after_standard = await call('nativeOrigin')
      await page.goto(url + '/native.html')
      await page.waitForFunction(() => window.gravityOrigin)
      results.native_first = await page.evaluate(() => window.gravityOrigin)
      checked(
        results.native_first.enabled &&
          results.native_first.max_drift_px < 1 &&
          results.native_first.picks === fixture.rebases,
        'Babylon native origin evaluated in a fresh realm',
      )
      checked(!external.length, 'no requests off loopback')
      checked(sources() === revision, 'source revision remained current')
    },
    { width, height, built: true, serveDir: dir, failureDir: output },
  )
  results.elapsed_ms = performance.now() - started
  writeFileSync(join(output, 'report.json'), JSON.stringify(results, null, 2) + '\n')
  console.log(
    JSON.stringify({
      output,
      revision,
      elapsed_ms: results.elapsed_ms,
      assertions: results.assertions,
    }),
  )
} catch (error) {
  writeFileSync(
    join(output, 'failed.json'),
    JSON.stringify({ ...results, error: error.message }, null, 2),
  )
  console.error(output)
  throw error
} finally {
  rmSync(temp, { force: true, recursive: true })
}
