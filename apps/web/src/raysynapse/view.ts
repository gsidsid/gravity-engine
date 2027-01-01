import type { Lens } from './raster.ts'
import type { LightFrame } from '../sandbox/light/pipeline.ts'
import type { frameBudget } from '../sandbox/optics/budget.ts'

// RaySynapse meters EV100 = log2(8 * luminance) and uses 2^-EV / 1.2.
// At the bright end the authored daylight response is already correct.
// Open at most a little over one stop in shadow, tapering out at sunset.
const compensation = -.18
const maximum = compensation - Math.log2(1.2)
const latitude = Math.log2(2.1)
export const daylightExposure = { compensation, maximum, low: .1, high: .9, brighter: 4, darker: 2 }
export const daylightMinimum = (day: number) => maximum - latitude * day

/** The orbital sun and the colour of the atmosphere move every tick.
 * RaySynapse normally treats even a last-bit change as a new take.
 * Give it an explicit cut for discontinuities, including a new inspection
 * channel, and keep accumulating through a gradual dawn or orbital turn. */
export class LightingHistory {
  private x = 0
  private y = 0
  private z = 0
  private r = 0
  private g = 0
  private b = 0
  private view = -1

  changed({ sunward: { x, y, z }, sun: { r, g, b } }: Pick<LightFrame, 'sunward' | 'sun'>, view: number) {
    // A five-degree jump in one frame or a quarter of the peak channel.
    // Give dim light an absolute tolerance as it fades through zero.
    const cut = this.view !== view ||
      (this.x - x) ** 2 + (this.y - y) ** 2 + (this.z - z) ** 2 > .00761 ||
      Math.max(Math.abs(this.r - r), Math.abs(this.g - g), Math.abs(this.b - b)) >
        .25 * Math.max(.16, this.r, this.g, this.b, r, g, b)
    this.x = x
    this.y = y
    this.z = z
    this.r = r
    this.g = g
    this.b = b
    this.view = view
    return cut
  }
}

export type Scale = 'native' | 'percent67' | 'percent50'

function canReconstruct(w: number, h: number, preferRate: boolean) {
  return preferRate ? Math.min(w, h) >= 360 && w * h >= 640 * 360 :
    Math.min(w, h) >= 400 && w * h >= 800 * 450
}

/** The output, optical history, cockpit instruments and HUD always retain
 * their display resolution. Only reconstruct smaller desktop inputs after
 * repeated missed presents. Tiny windows stay on the original sample grid. */
export function selectScale(width: number, height: number, budget: number, previous: Scale,
                            strained = false, headroom = true, saturated = false, preferRate = false): Scale {
  // Match RaySynapse's temporalViewport rounding on each axis. A browser
  // toolbar can take the output just below 720p and still leave enough
  // input for reconstruction. Protect narrow windows in either orientation.
  const w = Math.ceil(width * 67 / 100), h = Math.ceil(height * 67 / 100)
  if (!canReconstruct(w, h, preferRate)) return 'native'
  // Try 67% first. Only allow the smaller 2x inputs at 720p when
  // requested, and only after repeated misses on this same display.
  // Promote one step at a time and keep probes local to each step.
  if (previous !== 'native') {
    const half = canReconstruct(Math.ceil(width / 2), Math.ceil(height / 2), preferRate)
    if (previous === 'percent50') return half && (strained || !headroom) ? 'percent50' : 'percent67'
    if (half && strained && saturated) return 'percent50'
  }
  if (strained || (previous === 'percent67' && !headroom)) return 'percent67'
  if (w * h < 1280 * 720) return 'native'
  return budget < width * (previous === 'native' ? .81 : .94) ? 'percent67' : 'native'
}

/** 60 Hz at the lower resolution says little about the cost of restoring
 * twice the pixels. Occasionally observe a queue completion without
 * waiting. This includes CPU and scheduling delays, so use it only to
 * veto a promotion. Never use it as a GPU timer or to lower resolution. */
export class Recovery {
  private samples = 0
  private frame = 0
  private pending = false
  private readonly dwell: number
  private readonly limit: number

  constructor(dwell = 0) {
    this.dwell = dwell
    // After a failed promotion, ask the smaller grid to fit within its
    // share of a 60 Hz frame (16.67 ms × .67² ≈ 7.5 ms).
    this.limit = dwell ? 7.5 : 10
  }

  get ready() { return this.frame >= this.dwell && !this.pending && this.samples >= 5 }

  probe(queue: GPUQueue) {
    if (++this.frame % 15 || this.pending) return
    const start = performance.now()
    this.pending = true
    void queue.onSubmittedWorkDone().then(
      () => {
        this.samples = performance.now() - start < this.limit ? Math.min(5, this.samples + 1) : Math.max(0, this.samples - 2)
        this.pending = false
      },
      () => { this.pending = false; this.samples = 0 },
    )
  }
}

/** A fast reduced frame can still miss the deadline at the next size. If
 * promotion fails within five timing windows, wait 5, 10, then 20
 * seconds at 60 Hz between attempts. A sustained faster run clears the
 * penalty. Each grid gets its own probes, including after a resize. */
export class AdaptiveScale {
  private width = 0
  private height = 0
  private preferRate = false
  private trial = 0
  private dwell = 0
  private recovery?: Recovery
  private scale: Scale = 'native'

  get current() { return this.scale }

  select(width: number, height: number, budget: ReturnType<typeof frameBudget>, preferRate = false): Scale {
    const resized = width !== this.width || height !== this.height || preferRate !== this.preferRate
    if (resized || !budget.adaptive) {
      if (preferRate !== this.preferRate) budget.reset()
      this.preferRate = preferRate
      this.width = width
      this.height = height
      this.trial = this.dwell = 0
      if (!budget.adaptive) this.scale = 'native'
      // A small resize cannot prove that native will now fit. Keep the
      // current scale where possible but discard old queue completions.
      this.recovery = this.scale !== 'native' ? new Recovery() : undefined
    }
    if (!budget.adaptive) return this.scale
    const next = selectScale(width, height, budget.size.width, this.scale, budget.strained,
      this.recovery?.ready, budget.saturated, preferRate)
    if (next !== this.scale) {
      const promotion = next === 'native' || this.scale === 'percent50'
      if (promotion) {
        this.trial = resized ? 0 : 125
      } else {
        if (this.trial) this.dwell = Math.min(1200, Math.max(300, this.dwell * 2))
        this.trial = 0
      }
      // Never spend pressure accumulated at native size on the next
      // reduction. Preserve the normal 720p controller's timing.
      if (next === 'percent67' && canReconstruct(Math.ceil(width / 2), Math.ceil(height / 2), preferRate)) budget.reset()
      this.recovery = next === 'native' ? undefined : new Recovery(promotion ? 0 : this.dwell)
      this.scale = next
    }
    return next
  }

  submitted(queue: GPUQueue) {
    this.recovery?.probe(queue)
    if (this.trial && --this.trial === 0) this.dwell = 0
  }
}

// Layout of engine/device/shaders/constants.slang at db56dccc. The caller
// lends its upload for this call only. Never keep a view into growing Wasm
// memory. In particular the two axes have opposite signs on Babylon RTTs.
export function readLens(lens: Lens, bytes: Uint8Array, offset: number, size: number) {
  if (size !== 1024) throw Error('Unexpected RaySynapse frame layout')
  const f = new Float32Array(bytes.buffer, bytes.byteOffset + offset, 144)
  const width = f[88], height = f[89], jx = f[108], jy = -f[109]
  // configurePhotometry writes gain and attachment scale to reserved[1].
  // Match transport.slang for all custom surfaces. Resolve removes scale
  // before the histogram and display passes divide out the pre-exposure.
  const gain = f[116], scale = f[119]
  const preExposure = Math.fround(gain * scale)
  if (!(width >= 1 && height >= 1 && Number.isInteger(width) && Number.isInteger(height) &&
      f[100] >= 0 && f[100] < 1 && Number.isInteger(f[101]) && f[101] >= 0 && f[101] < 1024 &&
      Math.abs(width * jx) <= .501 && Math.abs(height * jy) <= .501 &&
      gain > 0 && scale > 0 && preExposure > 0 && Number.isFinite(preExposure)))
    throw Error('Invalid RaySynapse camera constants')
  lens.width = width
  lens.height = height
  lens.jx = jx
  lens.jy = jy
  lens.feedback = f[100]
  lens.phase = f[101]
  lens.preExposure = preExposure
  // Use the native upload, not the requested quality or canvas size.
  // Match psResolve's frame.finishBloom.w, optics.y and optics.w tests.
  if (f[141] === 0 && f[143] <= 1.5) return f[135] >= 4 ? 2 : 1
  return 0
}
