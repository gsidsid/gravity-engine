// The sandbox with a reader's own settings: text at twice the size, more
// contrast, a forced palette, reduced motion and no sound.
import { readFileSync } from 'node:fs'
import { expect as base, test, type Page } from 'playwright/test'
import { bodyOf } from '../src/sandbox/simulation/body.ts'
import { faint, largeText, moving, unreachable } from './reader'
import { observeYardCamera } from './yard-camera.mjs'

const url = (process.env.GRAVITY_WEB_URL ?? 'http://127.0.0.1:5195') + '/sandbox.html'
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const center = async (page: Page, selector: string) => {
  const b = (await page.locator(selector).boundingBox())!
  return [b.x + b.width / 2, b.y + b.height / 2]
}

test.setTimeout(120000)
// A busy computer draws slowly, and a view then takes longer to arrive.
const expect = base.configure({ timeout: 20000 })

// Marks on the flight camera and on the charts. They keep their light colours, as the picture does.
const marks = '#maneuver-path, #node .arm svg, .origin, .edge-tip, .trace'

async function open(page: Page, flight = 'station') {
  await page.goto(url + '?flight=' + flight)
  await ready(page)
  await page.evaluate(() => document.fonts.ready)
  if (await button(page, 'Pause flight').count()) await button(page, 'Pause flight').click()
}
async function ready(page: Page) {
  await expect(page.locator('#space')).toHaveAttribute('data-state', 'ready', { timeout: 60000 })
  await expect(page.locator('.loading')).toHaveCount(0)
}

/** Visit every screen, starting from a paused flight. */
async function tour(page: Page, check: (screen: string) => Promise<void>) {
  const look = async (screen: string) => {
    await page.waitForTimeout(300) // for colours to finish changing
    await check(screen)
  }
  const main = page.locator('main')
  await look('flight')
  await button(page, 'Instruments').click()
  await expect(page.locator('.utilities')).toBeVisible()
  await look('instruments')
  await button(page, 'Instruments').click()
  await button(page, 'Cockpit').click()
  await expect(main).toHaveAttribute('data-navigation', '1.0000')
  await look('cockpit')
  await page.keyboard.press('v')
  await expect(page.locator('.path-sequence')).toBeVisible()
  await expect(main).toHaveAttribute('data-navigation', '0.0000')
  await expect(button(page, 'Execute Maneuver')).toBeEnabled({ timeout: 20000 })
  await look('path')
  await page.keyboard.press('m')
  await expect(main).toHaveAttribute('data-navigation', '4.0000')
  await button(page, 'Prograde positive').press('Enter')
  await expect(button(page, 'Execute burn')).toBeEnabled({ timeout: 20000 })
  await look('map')
  await page.keyboard.press('3')
  await expect(page.locator('.yard')).toBeVisible()
  await look('shipyard')
  await page.keyboard.press('4')
  await expect(page.locator('.record')).toBeVisible({ timeout: 60000 })
  await look('thermal lab')
  await button(page, 'World').click()
  await expect(page.getByLabel('Destination')).toBeVisible()
  await page.getByLabel('Destination').selectOption('forest')
  await expect(page.getByRole('heading',{name:'Forest clearing'})).toBeVisible()
  await look('world panel')
}

for (const [width, height] of [
  [1440, 900],
  [1280, 720],
] as const)
  test(`text at 200% keeps every control in reach at ${width} by ${height}`, () =>
    largeText({ width, height }, async (page) => {
      await open(page)
      const size = (selector: string) =>
        page.locator(selector).evaluate((el) => parseFloat(getComputedStyle(el).fontSize))
      expect(await size('.time')).toBe(24)
      expect(await size('.altimeter')).toBe(30)
      await tour(page, async (screen) => {
        // Grips that follow a point in the scene are where that point is, at any text size.
        const scope =
          screen === 'world panel'
            ? '.world-panel :is(header button, form button, form select, form input, .world-legend button)'
            : '.hud :is(button, input, [role=slider]):not(#bearing *, #node *, #maneuver-path *, .loft-plot *)'
        expect(await unreachable(page, scope), screen).toEqual([])
        if (screen === 'flight') {
          const fuel = (await page.locator('.flight-readout').boundingBox())!
          const systems = (await page.locator('.flight-actions').boundingBox())!
          expect(systems.x + systems.width, 'flight systems cover the fuel gauge').toBeLessThanOrEqual(fuel.x)
        }
        if (screen === 'cockpit') {
          // A compact HUD can stack switches. The painted overhead panel
          // always has six faces, and each one must still operate its own key.
          const controls = page.locator('main[data-overhead] .flight-bank>div')
          await expect(controls).toBeVisible()
          const faces = await controls.evaluate(el => {
            const r = el.getBoundingClientRect()
            return Array.from({ length: 6 }, (_, i) =>
              document.elementFromPoint(r.x + r.width * (i + .5) / 6, r.y + r.height / 2)
                ?.closest('button')?.dataset.contact)
          })
          expect(faces).toEqual(['level','hold','rcs','brake','down','lights'])
        }
        const cut = await page
          .locator('.hud :is(span, b, time, em, label, small, h3, .rows div)')
          .evaluateAll((nodes) =>
            nodes
              .filter((el) => {
                if (el.closest('#bearing, #node, .scrolls')) return false
                const b = el.getBoundingClientRect()
                return (
                  el.checkVisibility() &&
                  b.width > 0 &&
                  (b.left < -1 || b.top < -1 || b.right > innerWidth + 1 || b.bottom > innerHeight + 1)
                )
              })
              .map((el) => el.textContent),
          )
        expect(cut, screen).toEqual([])
      })
    }))

test('more contrast keeps every screen readable', async ({ page }) => {
  await page.emulateMedia({ contrast: 'more' })
  await open(page)
  await tour(page, async (screen) => {
    expect(await faint(page, 7, marks), screen).toEqual([])
  })
})

for (const colorScheme of ['light', 'dark'] as const)
  test(`a forced ${colorScheme} palette keeps text and pressed buttons clear`, async ({ page }) => {
    await page.emulateMedia({ forcedColors: 'active', colorScheme })
    await open(page)
    const back = (name: string) =>
      button(page, name).evaluate((el) => getComputedStyle(el).backgroundColor)
    expect(await back('Stabilization')).not.toBe(await back('Cockpit'))
    await button(page, 'Stabilization').click()
    expect(await back('Stabilization')).toBe(await back('Cockpit'))
    await tour(page, async (screen) => {
      expect(await faint(page, 4.5, marks), screen).toEqual([])
    })
  })

test('reduced motion stops transitions, gliding and coasting', async ({ page }) => {
  await page.addInitScript(observeYardCamera)
  await open(page)
  // Every position of the camera between two views.
  const travel = async (key: string, end: string) => {
    await page.evaluate(() => {
      const main = document.querySelector('main')!
      const seen: string[] = ((window as unknown as { seen: string[] }).seen = [])
      new MutationObserver(() => seen.push(main.dataset.navigation!)).observe(main, {
        attributeFilter: ['data-navigation'],
      })
    })
    await page.keyboard.press(key)
    await expect(page.locator('main')).toHaveAttribute('data-navigation', end)
    return page.evaluate(() => new Set((window as unknown as { seen: string[] }).seen).size)
  }
  expect(await travel('m', '4.0000')).toBeGreaterThan(10)
  // The setting may change while the page is open.
  await page.emulateMedia({ reducedMotion: 'reduce' })
  expect(await travel('m', '2.0000')).toBe(1)
  expect(await travel('v', '0.0000')).toBe(1)
  expect(await travel('m', '4.0000')).toBe(1)
  expect(await moving(page)).toEqual([])
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0)

  // Even a stationary shipyard has changing film grain. Check both the
  // visible result of the drag and the exact camera used to draw each frame.
  await page.keyboard.press('3')
  await expect(page.locator('.yard')).toBeVisible()
  await page.waitForTimeout(1500)
  const clip = { x: 100, y: 100, width: 600, height: 500 }
  type Camera = { pose: number[] | null; release: number; submitted: number; samples: number[][]; error?: string }
  const camera = () => page.evaluate(() => (window as unknown as { yardCamera: Camera }).yardCamera)
  const drag = async () => {
    const image = await page.screenshot({ clip })
    const start = await camera()
    expect(start.pose).not.toBeNull()
    await page.mouse.move(300, 300)
    await page.mouse.down()
    await page.mouse.move(420, 330, { steps: 6 })
    await page.mouse.up()
    // Allow 150 ms for the last pointer event, then observe 600 ms of
    // submitted frames. An idle or stalled renderer cannot count as still.
    await expect.poll(async () => {
      const { release, submitted, samples } = await camera()
      return release > start.release && submitted >= release + 750 ? samples.length : 0
    }).toBeGreaterThan(1)
    const { error, samples } = await camera()
    expect(error).toBeUndefined()
    expect(samples[0]).not.toEqual(start.pose)
    expect(image.equals(await page.screenshot({ clip }))).toBe(false)
    return samples.every(pose => pose.every((value, i) => value === samples[0][i]))
  }
  expect(await drag()).toBe(true)
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  expect(await drag()).toBe(false)
})

/** Record every notice, since each one is only up for two seconds. */
const notices = (page: Page) =>
  page.evaluate(() => {
    const seen: string[] = ((window as unknown as { notices: string[] }).notices = [])
    new MutationObserver(() => {
      const text = document.querySelector('.notice')?.textContent
      if (text && seen.at(-1) !== text) seen.push(text)
    }).observe(document.querySelector('main')!, { subtree: true, childList: true, characterData: true })
  })
const noticed = (page: Page) =>
  expect.poll(() => page.evaluate(() => (window as unknown as { notices: string[] }).notices), {
    timeout: 60000,
  })

test('a planned burn shows in words what its sounds say', async ({ page }) => {
  await open(page, 'raise')
  await notices(page)
  await page.keyboard.press('m')
  await button(page, 'Prograde positive').press('Enter')
  await expect(button(page, 'Execute burn')).toBeEnabled({ timeout: 20000 })
  await button(page, 'Execute burn').click()
  await expect(page.locator('.guidance')).toBeVisible()
  // Time only runs faster once the ship points the right way.
  await expect(page.locator('.guidance')).toContainText('0.0°')
  for (const rate of ['2', '5', '10']) {
    await page.keyboard.press('Period')
    await expect(page.locator('main')).toHaveAttribute('data-rate', rate)
  }
  await noticed(page).toEqual(['Burn window', 'Maneuver complete'])
})

test('a burn that comes too soon warns before automatic execution', async ({ page }) => {
  await open(page, 'raise')
  await page.keyboard.press('m')
  await expect(page.locator('main')).toHaveAttribute('data-navigation', '4.0000')
  await button(page, 'Normal positive').press('Enter')
  const delay = page.getByLabel('Ignition delay in seconds')
  const fuel = await page.locator('main').getAttribute('data-fuel')
  await delay.fill('1')
  await delay.press('Enter')
  await expect(page.getByRole('region', { name: 'Orbital burn' }).getByRole('status'))
    .toHaveText(/Allow [2-3]\.\d+ s to turn/)
  await expect(button(page, 'Execute burn')).toBeDisabled()
  await expect(button(page, 'Load on navball')).toBeEnabled()
  await expect(page.locator('main')).toHaveAttribute('data-program', 'none')
  await expect(page.locator('main')).toHaveAttribute('data-fuel', fuel!)
  await delay.fill('8')
  await delay.press('Enter')
  await expect(button(page, 'Execute burn')).toBeEnabled()
  // This view is paused. A switch change alone must invalidate the
  // forecast and display the updated turn estimate without advancing time.
  const map = page.getByRole('region', { name: 'Orbital burn' })
  await page.keyboard.press('n')
  await expect(page.locator('main')).toHaveAttribute('data-jets', 'false')
  await expect(map.getByRole('status')).toHaveText('Switch on RCS (N) to turn')
  await expect(button(page, 'Execute burn')).toBeDisabled()
  await expect(button(page, 'Load on navball')).toBeEnabled()
  await page.keyboard.press('n')
  await expect(page.locator('main')).toHaveAttribute('data-jets', 'true')
  await expect(button(page, 'Execute burn')).toBeEnabled()
  await expect(page.locator('main')).toHaveAttribute('data-fuel', fuel!)
})

type Saved = {
  complete: boolean
  mission: string
  globe?: true
  craft: { position_m: number[]; velocity_m_s: number[] }
  station: { position_m: number[]; velocity_m_s: number[] }
}
/** Put a changed checkpoint of the running flight into the browser and restore it. */
async function resume(page: Page, change: (save: Saved) => void) {
  const key = 'gravity.sandbox.kestrel.v1'
  await button(page, 'Instruments').click()
  await button(page, 'Save checkpoint').click()
  const save = JSON.parse((await page.evaluate((k) => localStorage.getItem(k), key))!) as Saved
  change(save)
  await page.evaluate(([k, v]) => localStorage.setItem(k, v), [key, JSON.stringify(save)])
  await page.reload()
  await ready(page)
  await notices(page)
  await button(page, 'Instruments').click()
  await button(page, 'Restore checkpoint').click()
  await ready(page)
}

test('reaching the goal shows as well as sounds', async ({ page }) => {
  await open(page)
  await resume(page, ({ craft, station }) => {
    craft.velocity_m_s = [...station.velocity_m_s]
    craft.position_m = station.position_m.map((v, i) => v + (i === 2 ? 200 : 0))
  })
  await noticed(page).toEqual(['Goal reached'])
})

test('entering the atmosphere shows as well as sounds', async ({ page }) => {
  await open(page, 'entry')
  await resume(page, (save) => {
    const { craft } = save
    const r = Math.hypot(...craft.position_m)
    // Keep the entry velocity and start 2 km above this planet's atmosphere.
    const start = bodyOf(save).radius_m + 122_000
    craft.position_m = craft.position_m.map((v) => (v * start) / r)
  })
  await button(page, 'Resume flight').click()
  await noticed(page).toEqual(['Atmosphere'])
})

test('an impact shows as well as sounds', async ({ page }) => {
  await open(page, 'landing')
  // The Kestrel normally arrests the descent with its ventral jets.
  const main = page.locator('main')
  await expect(main).toHaveAttribute('data-flight', 'active')
  await expect(main).toHaveAttribute('data-hold', 'true')
  await page.keyboard.press('j')
  await expect(main).toHaveAttribute('data-flight', 'off')
  await button(page, 'Resume flight').click()
  await expect(page.getByRole('status', { name: 'Impact' })).toBeVisible({ timeout: 60000 })
})

test('no setting changes what is simulated', async ({ page }) => {
  const result = async () => {
    await open(page, 'landing')
    const save = async (name: string) => {
      const file = page.waitForEvent('download')
      await button(page, name).click()
      return readFileSync(await (await file).path(), 'utf8')
    }
    await button(page, 'Instruments').click()
    const start = await save('Download checkpoint')
    await page.keyboard.press('Escape')
    await page.keyboard.press('4')
    await expect(page.locator('.record')).toBeVisible({ timeout: 60000 })
    return start + (await save('Export atmospheric report'))
  }
  const plain = await result()
  expect(plain.length).toBeGreaterThan(5000)
  await page.emulateMedia({ contrast: 'more', forcedColors: 'active', reducedMotion: 'reduce' })
  expect(await result()).toBe(plain)
})

test('a phone-sized window keeps the readings apart', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await open(page, 'landing')
  const parts = ['.dock', '.instruments', '.altimeter', '.controls', '.stick', '#radar']
  const boxes = await Promise.all(parts.map(async (p) => (await page.locator(p).boundingBox())!))
  for (const [i, a] of boxes.entries()) {
    expect(a.x, parts[i]).toBeGreaterThanOrEqual(0)
    expect(a.x + a.width, parts[i]).toBeLessThanOrEqual(390)
    for (const [k, b] of boxes.slice(0, i).entries())
      expect(
        a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height,
        parts[i] + ' over ' + parts[k],
      ).toBe(false)
  }
})

test('a waypoint is grabbed where it is drawn', async ({ page }) => {
  await open(page)
  await page.keyboard.press('v')
  await expect(page.locator('main')).toHaveAttribute('data-navigation', '0.0000')
  for (const name of ['point-0', 'height-0', 'insert-0']) {
    const grip = `[data-grip="${name}"]`
    const drawn = await page.locator(grip).evaluate((el) => {
      const m = new DOMMatrix(getComputedStyle(el).transform)
      return [m.e, m.f]
    })
    const [x, y] = await center(page, grip)
    expect(Math.hypot(x - drawn[0], y - drawn[1]), name).toBeLessThan(1)
  }
})
