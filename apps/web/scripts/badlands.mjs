// How long the badlands port takes on the way the sandbox check goes to it, and
// what it waits for.   node scripts/badlands.mjs DIST TIMES
import { resolve } from 'node:path'
const serveDir = resolve(process.argv[2])
const { runBrowser } = await import('./browser.mjs')
for (let turn = 0; turn < Number(process.argv[3]); turn++)
  await runBrowser(async ({ page, url }) => {
    page.setDefaultTimeout(45000)
    const click = (name) => page.getByRole('button', { name, exact: true }).click()
    const ready = (timeout = 240000) => page.waitForSelector('#space[data-state=ready]:not([data-scenery=loading])', { timeout })
    const launch = async (label, mission) => {
      const known = await page.evaluate(() => window.__parts?.length ?? 0)
      await click('Choose scenario')
      await click(label)
      await page.waitForFunction((m) => document.querySelector('main')?.dataset.mission === m, mission)
      const stop = await (await import('./hot.mjs')).hot(page, 'direct')
      const from = await page.evaluate(() => performance.now())
      let late = false
      await page.locator('.loading').waitFor({ state: 'detached', timeout: 240000 })
      const open = await page.evaluate(() => performance.now())
      await ready().catch(() => { late = true })
      const done = await page.evaluate(() => performance.now())
      await stop()
      console.log(`turn ${turn} ${label}: open ${Math.round(open - from)} ms, whole ${late ? 'never' : Math.round(done - from)} ms`)
      for (const [b, i, t, ...rest] of await page.evaluate((k) => (window.__parts ?? []).slice(k), known)) console.log('  ', Math.round(b - from), 'part', i, Math.round(t - from), JSON.stringify(rest))
    }
    await page.goto(url + '/sandbox.html', { waitUntil: 'domcontentloaded' })
    await ready()
    if (turn % 2 === 0) {
      await launch('Generate new Estuary', 'marsh')
      await page.reload({ waitUntil: 'domcontentloaded' })
      await ready()
    }
    await launch('Copper terminal', 'dustport')
  }, { built: true, serveDir }).catch((e) => console.log('FAILED', e.message.slice(0, 400)))
