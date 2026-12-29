// Takes pictures from fixed cameras, each under weather of its own.
//   node scripts/views.mjs scripts/views/weather.json [group]
// A file holds groups. Each opens the sandbox once: its page query, then its
// views. `eye` and `at` are metres in the axes of the site, or of the parked
// shuttle with `on: "shuttle"`. `jet` fires an engine straight down: where it
// is, its thrust in newtons, and the height of the ground. `sun` points at the
// sun, east, up and south. With `pair` a view is taken twice, first without the
// light of lamps in the air. Pictures land in artifacts/views.
import { createServer } from 'vite'
import { chromium } from 'playwright'
import { mkdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'

const [file, only] = process.argv.slice(2)
if (!file) throw Error('usage: views.mjs FILE [GROUP]')
const groups = JSON.parse(readFileSync(resolve(file), 'utf8'))
if (only && !groups[only]) throw Error('No such group: ' + only)
process.chdir(fileURLToPath(new URL('../', import.meta.url)))
const out = 'artifacts/views/'
mkdirSync(out, { recursive: true })

const server = await createServer({ server: { host: '127.0.0.1', port: 0, hmr: false }, logLevel: 'error' })
let browser
let failed = 0
try {
  await server.listen()
  const url = 'http://127.0.0.1:' + server.httpServer.address().port
  browser = await chromium.launch({
    channel: process.env.GRAVITY_BROWSER ?? 'chrome', headless: !process.env.GRAVITY_HEADED,
    args: process.env.GRAVITY_SOFTWARE
      ? ['--enable-unsafe-webgpu', '--use-vulkan=swiftshader', '--enable-unsafe-swiftshader']
      : ['--enable-gpu'],
  })
  for (const [name, group] of Object.entries(groups)) {
    if (only && name !== only) continue
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
    page.setDefaultTimeout(180000)
    page.on('pageerror', (e) => (failed++, console.error('page: ' + e.message.slice(0, 800))))
    page.on('console', (m) => {
      // Device validation can reject a draw without raising a JS exception.
      const refused = /GPUValidationError|invalid (bind group|render pipeline)|error while parsing WGSL|shader compilation failed/i.test(m.text())
      if (refused) failed++
      if (refused || m.type() === 'error') console.error('console: ' + m.text().slice(0, 800))
    })
    await page.goto(`${url}/sandbox.html?${group.query}`)
    await page.waitForSelector('#space[data-state=ready]')
    console.log(
      name,
      await page.evaluate(() => {
        const engine = __scene.getEngine()
        if (!engine.isWebGPU) throw Error('Expected WebGPU flight')
        const device = engine._device
        device.addEventListener('uncapturederror', event => console.error('GPUValidationError', event.error.message))
        const info = device.adapterInfo
        return info.description || [info.vendor, info.architecture].join(' ')
      }),
    )
    await page.keyboard.press('h')
    await page.waitForFunction(() => __light.mapped)
    const takes = group.views.flatMap((v) => (v.pair ? [{ ...v, name: v.name + '-0', lamps: false }, { ...v, name: v.name + '-1' }] : [v]))
    for (const view of takes) {
      await page.evaluate(async (view) => {
        const { frame } = __light
        const Vector = frame.sunward.constructor
        const parked = () => {
          // The shuttle turns on its table, so its cameras turn with it.
          const mesh = __scene.meshes.find((m) => m.name.startsWith('Frost • coolant shuttle'))
          const world = mesh.computeWorldMatrix(true)
          return world.constructor.FromArray(mesh._thinInstanceDataStorage.matrixData, 16).multiply(world)
        }
        const axes = view.on === 'shuttle' ? parked() : frame.site.getWorldMatrix()
        const place = (p) => Vector.TransformCoordinates(new Vector(...p), axes).asArray()
        window.__lens = { ...view, eye: place(view.eye), at: place(view.at) }
        window.__weather = view.weather
        window.__air = view.air
        window.__sun = view.sun
        if (__light.haze) __light.haze.on = view.lamps !== false
        // 1 to 6 shows what the light works with: 1 colour, 2 normal, 6 roughness, metal and hollows.
        __light.view = view.show ?? 0
        __light.cut()
      }, view)
      await page.evaluate(async (jet) => {
        window.__jet?.()
        window.__jet = undefined
        if (!jet) return
        const { airflowOf } = await import('/src/sandbox/particles/airflow.ts')
        const air = airflowOf(__scene)
        const { frame } = __light
        const Vector = frame.sunward.constructor
        // It joins the engines that the scene reports itself.
        const own = air.update
        window.__jet = () => (air.update = own)
        air.update = (state) => {
          // The flight stands still here, but the ground has to feel the wash go on.
          window.__weather.time = (window.__weather.time ?? state.time_s) + 0.2
          const site = frame.site.getWorldMatrix()
          const place = (y) => Vector.TransformCoordinates(new Vector(jet.at[0], y, jet.at[2]), site)
          own.call(air, {
            ...state,
            density_kg_m3: 1.2,
            jets: [
              ...state.jets,
              {
                at: place(jet.at[1]).asArray(),
                along: [0, -1, 0],
                thrust_n: jet.thrust_n,
                speed_m_s: 2500,
                radius_m: 0.8,
                ground_m: place(jet.ground).y,
              },
            ],
          })
        }
      }, view.jet)
      // Light gathers over frames, and a hosted machine draws few per second.
      await page.waitForTimeout((view.wait ?? 1.5) * 1000)
      await page.evaluate(
        (frames) =>
          new Promise((done) => {
            const next = () => (frames-- ? requestAnimationFrame(next) : done())
            requestAnimationFrame(next)
          }),
        view.frames ?? 32,
      )
      await page.screenshot({ path: `${out}${name}-${view.name}.jpg`, type: 'jpeg', quality: 90 })
      console.log('  ' + view.name)
    }
    await page.close()
  }
} finally {
  await browser?.close()
  await server.close()
}
if (failed) process.exitCode = 1
