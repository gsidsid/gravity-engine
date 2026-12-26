export type Quality = 'auto' | 'native' | 'performance'
export function readQuality(query: string): Quality {
  const quality = new URLSearchParams(query).get('quality')
  return quality === 'native' || quality === 'performance' ? quality : 'auto'
}

type Size = { width: number; height: number }

// Limit the number of distinct allocations. The final display, picking,
// overlays and camera aspect always use the original canvas rectangle.
const levels = [455000, 590000, 760000, 980000, 1270000, 1650000, 2150000, 2800000, Infinity]

export function frameBudget(quality: Quality) {
  const size = { width: 1, height: 1 }
  const light = { width: 1, height: 1 }
  const half = { width: 1, height: 1 }
  const quarter = { width: 1, height: 1 }
  const eighth = { width: 1, height: 1 }
  const window: number[] = []
  let level = quality === 'performance' ? 1 : 5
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
    if (ms <= 0 || ms > 240 || !Number.isFinite(ms)) {
      reset()
      return
    }
    if (cooldown > 0) {
      cooldown--
      return
    }
    window.push(ms)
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
        level = Math.max(min, level - (mean > 32 ? 2 : 1))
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

  function update(w: number, h: number, ms: number, dynamic: boolean) {
    const width = Math.max(1, Math.floor(w)), height = Math.max(1, Math.floor(h))
    const area = width * height
    // Keep at least two thirds of each dimension on ordinary displays.
    // On very dense panels cap that extra guarantee at 1.27 MP, while
    // retaining the existing proportional floor. The lower levels remain
    // available on explicit performance settings.
    const floor = quality === 'auto' ? Math.min(area * 4/9, 1270000) : 0
    const min = levels.findIndex((n) => n >= Math.max(area * .20, floor))
    const max = Math.max(min, levels.findIndex((n) =>
      n >= Math.min(area, quality === 'performance' ? 760000 : Infinity)))
    const demand = dynamic && quality !== 'native'
    if (last !== width || previous !== height) {
      last = width
      previous = height
      reset()
    }
    level = Math.max(min, Math.min(max, level))
    if (demand) feedback(ms, min, max)
    else reset()
    // Avoid a nearly 1:1 resample for a negligible (< 2%) saving.
    const scale = demand && levels[level] < .98 * area ? Math.sqrt(levels[level] / area) : 1
    const x = Math.max(1, Math.round(width * scale))
    const y = Math.max(1, Math.round(height * scale))
    if (x === size.width && y === size.height) return false
    size.width = x
    size.height = y
    down(light, quality === 'native' ? .667 : .5)
    down(half, .5)
    down(quarter, .25)
    down(eighth, .125)
    return true
  }
  return { size, light, half, quarter, eighth, reset, update }
}
