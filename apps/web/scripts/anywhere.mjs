// Checks that a landing anywhere on a planet finds every layer of the ground.
//   node scripts/anywhere.mjs measure [places per theme] [seed] [theme]
// draws places evenly over the whole planet, asks the generator what is there,
// and prints which layers are missing and on how much of the planet. The rows go
// to artifacts/anywhere/places.json, with a mark on the places for pictures.
//   node scripts/anywhere.mjs pictures [WIDTHxHEIGHT] [first] [last]
// takes two pictures of each marked place, beside the ship and from 300 m.
// `green` takes 12 green places instead, from 2 m and from 60 m.
import { createServer } from 'vite'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

process.chdir(fileURLToPath(new URL('../', import.meta.url)))
const [task, ...args] = process.argv.slice(2)
const out = 'artifacts/anywhere/'
const themes = { alpine: 7, meadow: 26, marsh: 38, dune: 77, badlands: 39, ice: 50, globe: 2026 }
/** On the globe with every climate the theme is only a look. */
const look = (theme) => (theme === 'globe' ? 'meadow' : theme)
const world = (theme) => ({ theme: look(theme), seed: themes[theme], port: false, ...(theme === 'globe' ? { globe: true } : {}) })
/** Pictures of each theme. Seven of seven themes make 49 places. */
const shown = 7

if (!['measure', 'pictures', 'green'].includes(task)) throw Error('usage: anywhere.mjs measure|pictures|green')
mkdirSync(out, { recursive: true })
const server = await createServer({ server: { host: '127.0.0.1', port: 0, hmr: false }, logLevel: 'error' })
try {
  await server.listen()
  await (task === 'measure' ? measure(Number(args[0] ?? 40), Number(args[1] ?? 1), args[2]) : pictures(args[0], args[1], args[2], task === 'green'))
} finally {
  await server.close()
}

async function measure(count, seed, only) {
  const load = (path) => server.ssrLoadModule('/src/sandbox/' + path)
  const engine = await server.ssrLoadModule('/src/pkg/gravity.js')
  engine.initSync({ module: readFileSync('src/pkg/gravity_bg.wasm') })
  const { random, grid, elevation } = await load('land/field.ts')
  const { decode, woodland } = await load('land/tile.ts')
  const { unpackRubble, row } = await load('land/rubble.ts')
  const { unpack } = await load('simulation/survey.ts')
  const { scatter } = await load('land/scatter.ts')
  const { habitat } = await load('genesis/lawn.ts')
  const { sow, strew, span, steps, channels } = await load('genesis/pasture.ts')
  const rows = []
  for (const [theme, own] of Object.entries(themes)) {
    if (only && theme !== only) continue
    const next = random(seed * 1009 + own)
    for (let i = 0; i < count; i++) {
      // Equal areas: the sine of latitude is even, not latitude itself.
      const place = [(Math.asin(2 * next() - 1) * 180) / Math.PI, 360 * next() - 180].map((v) => Math.round(v * 1e6))
      const key = JSON.stringify({ ...world(theme), place })
      const plan = world(theme)
      const n = 65
      const tile = decode(engine.ground_tile(key, 0, 0, 0), { level: 0, x: 0, z: 0 }, woodland(plan))
      // The tile as a small survey, for whoever plants from one.
      const survey = {
        ...plan,
        axis: Float64Array.from({ length: n }, (_, k) => k * 8),
        vertices: Float32Array.from({ length: 4 * n * n }, (_, k) => {
          const [v, c] = [k >> 2, k & 3]
          return c === 0 ? tile.position[3 * v + 1] : c === 3 ? 200 + tile.climate[4 * v + 2] / 2 : tile.climate[4 * v + c - 1] / 255
        }),
        biomes: Float32Array.from({ length: 8 * n * n }, (_, k) => (k & 4 ? tile.arid : tile.pasture)[4 * (k >> 3) + (k & 3)] / 255),
      }
      const mean = (f) => {
        let sum = 0
        for (let v = 0; v < n * n; v++) sum += f(v)
        return sum / (n * n)
      }
      const cover = Array.from({ length: 8 }, (_, c) => mean((v) => survey.biomes[8 * v + c]))
      const height = mean((v) => survey.vertices[4 * v])
      const slope = mean((v) => (Math.acos(Math.min(1, tile.normal[4 * v + 1] / 127)) * 180) / Math.PI)
      const kelvin = mean((v) => survey.vertices[4 * v + 3])
      const moist = mean((v) => survey.vertices[4 * v + 1])
      const rock = mean((v) => survey.vertices[4 * v + 2])
      const kinds = new Set()
      let stones = 0
      for (const [level, x, z] of [[0, 20, 20], [0, 40, 40], [2, 3, 3]]) {
        const t = unpackRubble(engine.ground_stones(key, level, x, z))
        stones += t.ranges.length / 2
        for (let s = 0; s < t.stones.length; s += row) kinds.add(t.stones[s + 10])
      }
      const at = habitat(survey, grid(survey).climate, (x, z) => elevation(survey, x, z))
      let blades = 0,
        litter = 0
      for (const [a, b] of [[40, 40], [64, 64], [80, 30], [30, 90]]) {
        const ground = new Float32Array((steps + 1) ** 2 * channels)
        for (let q = 0; q <= steps; q++)
          for (let p = 0; p <= steps; p++) at((a + p / steps) * span, (b + q / steps) * span, ground, (q * (steps + 1) + p) * channels)
        blades += sow({ id: 0, world: own, i: a, j: b, level: 0, ground }).count
        litter += strew({ id: 0, world: own, i: a, j: b, ground }).indices.length / 3
      }
      const whole = unpack(engine.landscape(key, false, 0, 0))
      const data = { ...plan, axis: whole.east, vertices: whole.vertices, biomes: whole.biomes, soils: whole.soils }
      const { patches } = scatter(data, grid(data).climate)
      let plants = 0,
        trees = 0
      const kindsOfPlant = new Set()
      for (const p of patches)
        for (let k = 0; k < p.trees.length; k += 8)
          if (Math.hypot(p.trees[k], p.trees[k + 2]) < 500) {
            plants++
            if (p.trees[k + 3] > 4.5) trees++
            kindsOfPlant.add(p.trees[k + 7])
          }
      const { ground } = JSON.parse(engine.outlook(JSON.stringify({ world: JSON.parse(key), position_m: [6373000, 0, 0], time_s: 0, reach_m: 1000, sun_w_m2: 500 })))
      const r = (v, d = 2) => Number(v.toFixed(d))
      rows.push({
        theme, at: place.map((v) => v / 1e6), height: r(height, 0), slope: r(slope, 1), kelvin: r(kelvin, 1), moist: r(moist), rock: r(rock),
        water: whole.waves.length > 0 && height < whole.sea, cover: cover.map((c) => r(c)),
        stones, kinds: kinds.size, blades, litter, plants, trees, species: kindsOfPlant.size, ground,
      })
    }
    console.error(theme, 'measured')
  }
  mark(rows, shown)
  writeFileSync(out + 'places.json', JSON.stringify(rows, null, 1))
}

/** Marks places that differ as much as possible, so that no kind of land is
 * left out, however little there is of it. */
function mark(rows, count) {
  const scale = { height: 900, slope: 12, kelvin: 14, moist: 0.2, rock: 0.3 }
  const far = (a, b) => Object.entries(scale).reduce((sum, [k, v]) => sum + ((a[k] - b[k]) / v) ** 2, 0)
  for (const theme of Object.keys(themes)) {
    const all = rows.filter((r) => r.theme === theme)
    const taken = all.slice(0, 1)
    while (taken.length < Math.min(count, all.length))
      taken.push(all.reduce((a, b) => (least(b) > least(a) ? b : a)))
    function least(r) {
      return Math.min(...taken.map((t) => far(r, t)))
    }
    for (const r of taken) r.picture = true
  }
  // Green places over all planets, as different from each other as possible.
  const lush = rows.filter((r) => !r.water && r.slope < 30 && r.cover[0] + r.cover[1] + r.cover[2] + r.cover[3] / 2 > 0.45)
  const taken = lush.slice(0, 1)
  const least = (r) => Math.min(...taken.map((t) => far(r, t) + (r.theme === t.theme ? 0 : 1)))
  while (taken.length < Math.min(12, lush.length)) taken.push(lush.reduce((a, b) => (least(b) > least(a) ? b : a)))
  for (const r of taken) r.green = true
}

async function pictures(size = '960x540', first = 0, last = Infinity, green = false) {
  const { chromium } = await import('playwright')
  const [width, height] = size.split('x').map(Number)
  const url = 'http://127.0.0.1:' + server.httpServer.address().port
  const soft = ['--enable-unsafe-webgpu', '--use-vulkan=swiftshader', '--enable-unsafe-swiftshader']
  // GRAVITY_CHROME names a browser for machines without a graphics card.
  const own = process.env.GRAVITY_CHROME
  const software = own || process.env.GRAVITY_SOFTWARE
  const browser = await chromium.launch({
    ...(own ? { executablePath: own } : { channel: process.env.GRAVITY_BROWSER ?? 'chrome' }),
    args: software ? soft : ['--enable-gpu'],
  })
  const patience = software ? 400000 : 90000
  const places = JSON.parse(readFileSync(out + 'places.json', 'utf8')).filter((p) => (green ? p.green : p.picture))
  for (const [i, place] of places.entries()) {
    if (i < first || i > last) continue
    const name = `${String(i).padStart(2, '0')}-${place.theme}`
    // Software drawing loads several times faster into a tiny picture.
    const page = await browser.newPage({ viewport: own ? { width: 160, height: 90 } : { width, height } })
    page.on('pageerror', (e) => console.error(name, e.message.slice(0, 400)))
    page.on('console', (m) => m.type() === 'error' && console.error(name, m.text().slice(0, 400)))
    const start = Date.now()
    try {
      await page.goto(`${url}/sandbox.html?flight=${look(place.theme)}${place.theme === 'globe' ? '&globe=1' : ''}&at=${place.at},0.3`, { waitUntil: 'commit' })
      await page.waitForSelector('#space[data-state=ready][data-scenery=whole]', { timeout: patience })
      await page.keyboard.press('h')
      for (const view of green ? ['low', 'over'] : ['beside', 'above']) {
        // Small frames while the ground comes in, then one of full size.
        if (own) await page.setViewportSize({ width: 160, height: 90 })
        await page.evaluate((view) => {
          const land = window.__scene.transformNodes.find((n) => n.name.startsWith('Basin • '))
          const from = (x, y, z) => [x + land.position.x, y + land.position.y, z + land.position.z]
          const floor = (x, z) => window.__ground?.(x, z) ?? -land.position.y
          Object.defineProperty(window, '__lens', {
            configurable: true,
            get: () =>
              // The camera sits 2.4 m under the point it is given.
              view === 'low'
                ? { eye: from(-30, floor(-30, 24) + 4.4, 24), at: from(-90, floor(-90, -40) + 1.5, -40), fov: 0.95 }
                : view === 'over'
                ? { eye: from(-30, floor(-30, 24) + 62.4, 24), at: from(-190, floor(-190, -140), -140), fov: 0.95 }
                : view === 'above'
                ? { eye: from(-190, floor(-190, 150) + 300, 150), at: from(330, floor(0, 0), -260), fov: 0.9 }
                : { eye: from(-15, floor(-15, 13) + 4.2, 13), at: from(40, floor(-15, 13) + 1.5, -36), fov: 0.95 },
          })
          window.__light?.cut()
        }, view)
        await page
          .waitForFunction(
            () => {
              const t = window.__tiles?.(),
                r = window.__stones?.(),
                l = window.__lawn?.stats
              const done =
                (!t || !(t.stale || t.waiting || t.wanted)) && !r?.waiting && !r?.wanted && (!l || l.whole)
              window.__calm = done ? (window.__calm ?? 0) + 1 : 0
              return window.__calm > 3
            },
            null,
            { timeout: patience, polling: 400 },
          )
          .catch(() => console.error(name, view, 'still waits for ground'))
        if (own) await page.setViewportSize({ width, height })
        await page.evaluate(
          (frames) =>
            new Promise((done) => {
              const next = () => (frames-- ? requestAnimationFrame(next) : done())
              requestAnimationFrame(next)
            }),
          own ? 6 : 40,
        )
        await page.screenshot({ path: `${out}${name}-${view}.jpg`, type: 'jpeg', quality: 88, timeout: patience })
      }
      console.log(name, place.at.join(','), ((Date.now() - start) / 1000).toFixed(0) + ' s')
    } catch (e) {
      console.error(name, 'FAILED', e.message.slice(0, 300))
      process.exitCode = 1
    }
    await page.close()
  }
  await browser.close()
}
