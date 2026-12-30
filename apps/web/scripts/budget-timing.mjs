// Camera input follows the player's wheel path. One large delta is clamped
// before reaching a detent. Cross exactly one band with each burst.
export const flightWheel = [
  [1.5, -11], // exterior to cockpit
  [3.75, 6], // cockpit to exterior
  [5.5, 24], // traverse the full exterior zoom and open the orbital map
  [10.5, -13], // beyond the orbit detent, back to the exterior
]

const round = value => Number(value.toFixed(2))
function spread(gaps, limit) {
  if (!gaps.length || gaps.some(g => !Number.isFinite(g) || g < 0)) throw Error('Invalid timing intervals')
  const sorted = gaps.toSorted((a, b) => a - b)
  const at = q => round(sorted[Math.ceil(q * sorted.length) - 1])
  return { p50: at(.5), p95: at(.95), p99: at(.99), max: at(1), late: gaps.filter(g => g > limit).length }
}

// Keep startup and the tail inside the elapsed time even if no picture
// arrived there. Percentiles use only intervals between completed events.
function cadence({start, end}, stamps, limit) {
  if (!(end > start) || !Number.isFinite(end - start) || !Array.isArray(stamps) || stamps.length < 2 ||
      stamps.some(t => !Number.isFinite(t) || t < start || t > end))
    throw Error('Insufficient pictures in the measurement window')
  return {
    elapsed_ms: round(end - start),
    ...spread(stamps.slice(1).map((t, i) => t - stamps[i]), limit),
  }
}

export function submissionTiming(sample, orbit, limit) {
  const { pictures, callbacks, views } = sample
  const traces = new Set(pictures.map(p => p.view).filter(Boolean))
  for (const route of [new Set(views), traces]) {
    const flown = orbit ? route.size > 60 : ['1.0000', '4.0000'].every(level => route.has(level))
    if (!flown) throw Error('Camera path incomplete in observed and submitted views')
  }
  return {
    ...cadence(sample, pictures.map(p => p.t), limit),
    frames: pictures.length,
    mean_fps: round(1000 * pictures.length / (sample.end - sample.start)),
    animation: { callbacks: callbacks.length, ...spread(callbacks, limit) },
  }
}

export function chartTiming(sample, limit) {
  const { completed, submitted, interrupted } = sample
  if (interrupted || submitted !== 0) throw Error('Expected the direct maneuver chart alone')
  return {
    ...cadence(sample, completed, limit),
    submitted, redraws: completed.length,
    hz: round(1000 * completed.length / (sample.end - sample.start)),
  }
}

// As in the flight matrix, count completed radar paints only while the
// maneuver chart owns the display. Entry and exit still render in 3D.
function plotWindow(ms) {
  const host = document.querySelector('#space').parentElement
  const radar = document.querySelector('#radar')
  const active = () => host.hasAttribute('data-direct-plot') && radar.isConnected &&
    radar.hasAttribute('data-focus') && radar.width && radar.height
  const completed = []
  let interrupted = !active()
  const observer = new MutationObserver(records => {
    if (!active() || records.some(r => r.attributeName !== 'data-relief')) interrupted = true
    else completed.push(performance.now())
  })
  observer.observe(host, { attributeFilter: ['data-direct-plot'] })
  observer.observe(radar, { attributeFilter: ['data-focus', 'data-relief'] })
  const before = window.__canvasFrames.length
  const start = performance.now()
  return new Promise(resolve => setTimeout(() => {
    observer.disconnect()
    resolve({ start, end: performance.now(), completed, interrupted: interrupted || !active(),
      submitted: window.__canvasFrames.length - before })
  }, ms))
}

export async function checkChart(page, limit) {
  await page.keyboard.press('v')
  await page.waitForSelector('main[data-direct-plot][data-navigation="0.0000"] #radar[data-focus]')
  const sample = await page.evaluate(plotWindow, 2000)
  const plot = chartTiming(sample, limit)
  const before = await page.evaluate(() => window.__canvasFrames.length)
  await page.keyboard.press('v')
  await page.waitForFunction(n => window.__canvasFrames.length > n &&
    window.__canvasFrames.at(-1).view === '1.0000' && !document.querySelector('main[data-direct-plot]'), before)
  return plot
}

// Retain the animation callback gate. The full-window mean also catches a
// long stall before the first submitted frame or after the final one.
export function missesCadence(run, limit) {
  return run.p95 > limit || run.animation.p95 > limit || run.elapsed_ms / run.frames > limit ||
    !!run.chart && (run.chart.p95 > limit || run.chart.elapsed_ms / run.chart.redraws > limit)
}
