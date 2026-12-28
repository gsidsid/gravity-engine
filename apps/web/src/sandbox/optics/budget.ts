type Size = { width: number; height: number }

// Limit the number of distinct allocations. The final display, picking,
// overlays and camera aspect always use the original canvas rectangle.
// Maintain at least a 720p surface on desktop and at least 60% per
// axis on high-DPI canvases. Hold small views at native resolution.
const levels = [921600, 1080000, 1270000, 1510000, 1810000, 2150000, 2800000, Infinity]

// A playtest may cap the whole 3D picture, including reconstruction and
// glare. Leave the CSS viewport and DOM overlay layout alone.
export function flightPixelRatio(width: number, height: number, dpr: number, requested: string | null) {
  const pixels = Number(requested)
  const cap = Number.isInteger(pixels) && pixels >= levels[0] && pixels <= 3340000 ? pixels : 3340000
  return Math.min(2, dpr || 1, Math.sqrt(cap / Math.max(1, width * height)))
}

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
  let cooldown = 0

  function reset() {
    window.length = 0
    stable = 0
    pressure = 0
    cooldown = 6
  }

  // One slow survey, compilation or capture should not destroy detail.
  // Average the central samples of real presentation intervals. On a 60 Hz
  // panel 16/33/16 is 45 fps even though the median alone looks perfect.
  function feedback(ms: number, min: number, max: number) {
    // A sustained 4 fps is a real overload. Keep those samples in the
    // trimmed window, but discard long interruptions such as tab switches.
    if (ms <= 0 || ms > 1000 || !Number.isFinite(ms)) {
      reset()
      return
    }
    if (cooldown > 0) {
      cooldown--
      return
    }
    window.push(Math.min(ms, 240))
    if (window.length < 25) return
    // Do not lower detail at the end of a transient burst when the last
    // few presents have already recovered to the panel cadence.
    const recovered = window.slice(-6).every((sample) => sample < 18)
    window.sort((a, b) => a - b)
    let mean = 0
    for (let i = 2; i < 23; i++) mean += window[i] / 21
    window.length = 0
    if (mean > 21 && !recovered) {
      pressure++
      stable = 0
      if (level > min && (mean > 25 || pressure >= 2)) {
        level = Math.max(min, level - (mean > 36 ? 2 : 1))
        reset()
      }
    } else {
      pressure = 0
      if (mean < 17.4) stable++
      else stable = 0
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
    const demand = dynamic
    if (last !== width || previous !== height) {
      last = width
      previous = height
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
  return { size, light, half, quarter, eighth, reset, update }
}
