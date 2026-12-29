// Pictures of a recorded fight between ships, drawn from what one pilot was told.
//   cargo run --release -p gravity-universe --features physical --example skirmish -- DIRECTORY
//   node apps/web/scripts/fleet.mjs DIRECTORY
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build, preview } from 'vite'
import { chromium } from 'playwright'
import sharp from 'sharp'

const web = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const record = resolve(process.argv[2] ?? 'record')
const root = join(web, 'tests/fleet')
const artifacts = join(web, 'artifacts/fleet')
mkdirSync(artifacts, { recursive: true })
const outDir = mkdtempSync(join(tmpdir(), 'gravity-fleet-'))
const config = { root, configFile: false, logLevel: 'error' }

// When, from where, toward what. Metres in the scene, whose zero is where the fight begins.
const shots = JSON.parse(readFileSync(join(root, 'shots.json')))
let server, browser
try {
  await build({ ...config, build: { outDir, target: 'es2022', emptyOutDir: true } })
  server = await preview({ ...config, build: { outDir }, preview: { host: '127.0.0.1', port: 0 } })
  browser = await chromium.launch({
    channel: process.env.GRAVITY_BROWSER || 'chrome',
    args: process.env.GRAVITY_SOFTWARE
      ? ['--enable-unsafe-webgpu', '--use-vulkan=swiftshader', '--enable-unsafe-swiftshader']
      : ['--enable-gpu'],
  })
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 })
  page.setDefaultTimeout(120_000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  await page.route('**/record/*', (route) =>
    route.fulfill({ path: join(record, new URL(route.request().url()).pathname.split('/').pop()) }),
  )
  await page.goto(server.resolvedUrls.local[0])
  await page.waitForSelector('canvas[data-status=ready]').catch((e) => {
    throw Error(`${e.message}\n${errors.join('\n')}`)
  })
  async function picture(name) {
    const shot = await page.screenshot({ path: join(artifacts, name + '.png') })
    assert.deepEqual(errors, [], name)
    const { channels } = await sharp(shot).stats()
    assert(channels.slice(0, 3).some(c => c.min < c.max), name + ': empty WebGPU presentation')
  }
  const seen = {}
  for (const t of [0, 4, 8, 12, 16, 20, 24])
    seen[t] = (await page.evaluate((t) => window.fleet.places(t), t)).map(
      (b) => `${b.design} ${b.key.split('.')[0]} ${b.place.map((x) => x.toFixed(1)).join(' ')}`,
    )
  writeFileSync(join(artifacts, 'places.json'), JSON.stringify(seen, null, 1))
  for (const { name, t, from, at, near, fov } of shots) {
    await page.evaluate(
      async ([t, from, at, near, fov]) => {
        let [eye, goal] = [from, at]
        if (near) {
          // Follow the body of this design that is nearest to `at`.
          const away = (b) => Math.hypot(...b.place.map((x, i) => x - at[i]))
          const body = window.fleet
            .places(t)
            .filter((b) => b.design === near)
            .sort((a, b) => away(a) - away(b))[0]
          goal = body.place
          eye = from.map((x, i) => x + goal[i])
        }
        await window.fleet.show(t, eye, goal, fov)
      },
      [t, from, at, near, fov],
    )
    await picture(name)
  }
  for (const [name, char] of [
    ['grades-damage', false],
    ['grades-char', true],
  ]) {
    await page.evaluate((c) => window.fleet.grades(1, c, [34, 62, 0], [0, 0, 0], 14.5), char)
    await picture(name)
  }
  console.log('told anew in', await page.evaluate(() => window.fleet.cost(16)), 'ms')
} finally {
  await browser?.close()
  await server?.close()
  rmSync(outDir, { recursive: true, force: true })
}
