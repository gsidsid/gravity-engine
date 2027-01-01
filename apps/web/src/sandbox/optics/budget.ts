type Size = { width: number; height: number }

// Limit the number of distinct allocations. The final display, picking,
// overlays and camera aspect always use the original canvas rectangle.
// Maintain at least a 720p surface on desktop and at least 60% per
// axis on high-DPI canvases. Hold small views at native resolution.
const levels = [921600, 1080000, 1270000, 1510000, 1810000, 2150000, 2800000, Infinity]

export function frameBudget() {
  const size = { width: 1, height: 1 }
  const light = { width: 1, height: 1 }
  const half = { width: 1, height: 1 }
  const quarter = { width: 1, height: 1 }
  const eighth = { width: 1, height: 1 }
  const window: number[] = []
  let level = 2
  let stable = 0
  let last = 0
  let previous = 0
  let pressure = 0
  let missed = 0
  let cooldown = 0
  let strained = false, adaptive = true

  function cooldownWindow() {
    window.length = 0
    stable = 0
    missed = 0
    cooldown = 6
  }

  function reset() {
    cooldownWindow()
    pressure = 0
  }

  // One slow survey, compilation or capture should not destroy detail.
  // Average the central samples of real presentation intervals. On a 60 Hz
  // panel 16/33/16 is 45 fps even though the median alone looks perfect.
  function feedback(ms: number, min: number, max: number) {
    if (ms <= 0 || !Number.isFinite(ms)) {
      reset()
      return
    }
    if (cooldown > 0) {
      cooldown--
      return
    }
    // A blocked presentation still consumed the display interval. Bound
    // its influence so occasional stalls are trimmed without restarting the
    // 25-frame window on every slow WebGPU submission.
    window.push(Math.min(ms, 100))
    if (window.length < 25) return
    // Do not lower detail at the end of a transient burst when the last
    // few presents have already recovered to the panel cadence.
    const recovered = window.slice(-6).every((sample) => sample < 18)
    window.sort((a, b) => a - b)
    let total = 0
    for (let i = 2; i < 23; i++) total += window[i]
    const mean = total / 21
    window.length = 0
    if (mean >= 18.5 && !recovered) {
      // At 60 Hz a missed present every fourth frame averages 48 FPS.
      // Trimming the two slowest samples can put that cadence below
      // 21 ms. Require a third window before reacting to lighter misses.
      missed++
      pressure = mean >= 21 ? pressure + 1 : 0
      stable = 0
      // A native 720p viewport can still saturate a GPU. Signal that
      // separately so a camera with true reconstruction can respond
      // without lowering the input floor of any spatial-only filter.
      if (mean >= 25 || pressure >= 2 || missed >= 3) strained = true
      if (level > min && strained) {
        level = Math.max(min, level - (mean > 36 ? 2 : 1))
        // The spatial budget can move several times without changing
        // the native viewport. The camera resets pressure on a real
        // grid change, so count consecutive misses through these steps.
        cooldownWindow()
      }
    } else {
      pressure = missed = 0
      if (mean < 17.4) stable++
      else stable = 0
      if (stable >= 5) strained = false
      if (stable >= 5 && level < max) {
        level++
        reset()
      }
    }
  }

  const down = (output: Size, ratio: number) => {
    output.width = Math.max(1, Math.round(size.width * ratio))
    output.height = Math.max(1, Math.round(size.height * ratio))
  }

  function update(w: number, h: number, ms: number, dynamic: boolean, stable = true) {
    const width = Math.max(1, Math.floor(w)), height = Math.max(1, Math.floor(h))
    const area = width * height
    const min = levels.findIndex((n) => n >= area * .36)
    const max = Math.max(min, levels.findIndex((n) => n >= area))
    const demand = adaptive = dynamic
    if (!adaptive) strained = false
    if (last !== width || previous !== height) {
      last = width
      previous = height
      strained = false
      reset()
    }
    level = Math.max(min, Math.min(max, level))
    if (demand && stable) feedback(ms, min, max)
    else reset()
    // Avoid a nearly 1:1 resample for a negligible (< 2%) saving.
    const scale = demand && levels[level] < .98 * area ? Math.sqrt(levels[level] / area) : 1
    const x = Math.max(1, Math.round(width * scale))
    const y = Math.max(1, Math.round(height * scale))
    if (x === size.width && y === size.height) return false
    size.width = x
    size.height = y
    down(light, .5)
    down(half, .5)
    down(quarter, .25)
    down(eighth, .125)
    return true
  }
  return { size, light, half, quarter, eighth, reset, update,
    get strained() { return strained },
    // Two consecutive trimmed windows below 48 fps on the *current*
    // grid. Unlike strained, this resets on the first normal window.
    get saturated() { return pressure >= 2 },
    get adaptive() { return adaptive },
  }
}
