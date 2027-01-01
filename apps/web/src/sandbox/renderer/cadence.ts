// Retain the intervals between completed draw submissions, even when scenery
// is late. No per-frame GPU queries, allocations, storage or uploads.
const capacity = 480
const clockWindow = 10_000
const submissionBudget = 1000 / 30
type Coverage = { covered: boolean; lensReady: boolean }

export function cadence() {
  const interval = new Float64Array(capacity)
  const work = new Float64Array(capacity)
  const layers = new Uint8Array(capacity)
  let next = 0, count = 0, previous = NaN
  let output = '', internal = '', renderer = ''
  const interrupt = () => { previous = NaN }
  function reset(gpu: string) {
    renderer = gpu
    next = count = 0
    internal = output = ''
    interrupt()
  }
  function submit(start: number, end: number, terrain?: Coverage, building = false) {
    const ms = end - previous
    previous = end
    if (!(ms > 0) || !Number.isFinite(ms) || !Number.isFinite(start) || start > end) return
    interval[next] = ms
    work[next] = end - start
    layers[next] = (terrain ? 1 | (terrain.covered ? 0 : 2) | (terrain.lensReady ? 0 : 4) : 0) | (building ? 8 : 0)
    next = (next + 1) % capacity
    count = Math.min(count + 1, capacity)
  }
  let width = 0, height = 0
  function resolution(w: number, h: number, size: string | undefined) {
    if (width !== w || height !== h || !output) {
      width = w
      height = h
      output = w + '×' + h
    }
    internal = size || ''
  }
  // The World dialog reads once, with the renderer paused. The latest
  // interval is included even when a single stall exceeds the window.
  function snapshot() {
    if (!count) return
    const times: number[] = [], loops: number[] = []
    let span = 0, sampled = 0, missing = 0, coarse = 0, pending = 0, slow = 0
    let timelyMs = 0, readyMs = 0
    for (let j = 1; j <= count && span < clockWindow; j++) {
      const i = (next + capacity - j) % capacity
      span += interval[i]
      times.push(interval[i])
      loops.push(work[i])
      // Count elapsed time, so one long stall costs its full duration.
      // At a submission, require the scene and the active camera tile.
      // Orbit has no local tile. The tiny epsilon only covers roundoff
      // when subtracting two large timestamps at exactly 30 Hz.
      if (Math.max(interval[i], work[i]) <= submissionBudget + 1e-6) {
        timelyMs += interval[i]
        if (!(layers[i] & (2 | 4 | 8))) readyMs += interval[i]
      }
      if (interval[i] >= 100) slow++
      if (layers[i] & 1) sampled++
      if (layers[i] & 2) missing++
      if (layers[i] & 4) coarse++
      if (layers[i] & 8) pending++
    }
    times.sort((a,b) => a-b)
    loops.sort((a,b) => a-b)
    const n = times.length
    // Use the same slowest one percent as the release flight comparison.
    const tail = Math.ceil(n * .01)
    let total = 0
    for (let i = n - tail; i < n; i++) total += times[i]
    return {
      span, intervals: n, rate: 1000 * n / span, low1Fps: 1000 * tail / total, slow, timelyMs, readyMs,
      median: times[Math.ceil(n * .5) - 1], p95: times[Math.ceil(n * .95) - 1],
      worst: times[n - 1], loop: loops[Math.ceil(n * .5) - 1],
      sampled, missing, coarse, pending, renderer, output, internal: internal.replace('x','×') || output,
    }
  }
  return { reset, submit, interrupt, snapshot, resolution }
}

export const flightCadence = cadence()
