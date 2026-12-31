import type { Lens } from './raster.ts'
import type { LightFrame } from '../sandbox/light/pipeline.ts'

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

export type Scale = 'native' | 'percent67'

/** The output, optical history, cockpit instruments and HUD always retain
 * their display resolution. Only reconstruct smaller desktop inputs after
 * repeated missed presents. Tiny windows stay on the original sample grid. */
export function selectScale(width: number, height: number, budget: number, previous: Scale,
                            strained = false, headroom = true): Scale {
  if (width * height < 1280 * 720) return 'native'
  if (strained || (previous === 'percent67' && !headroom)) return 'percent67'
  if (width * height * .67 * .67 < 1280 * 720) return 'native'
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

  get ready() { return this.samples >= 5 }

  probe(queue: GPUQueue) {
    if (++this.frame % 15 || this.pending) return
    const start = performance.now()
    this.pending = true
    void queue.onSubmittedWorkDone().then(
      () => {
        this.samples = performance.now() - start < 10 ? Math.min(5, this.samples + 1) : Math.max(0, this.samples - 2)
        this.pending = false
      },
      () => { this.pending = false; this.samples = 0 },
    )
  }
}

// Layout of engine/device/shaders/constants.slang at db56dccc. The caller
// lends its upload for this call only. Never keep a view into growing Wasm
// memory. In particular the two axes have opposite signs on Babylon RTTs.
export function readLens(lens: Lens, bytes: Uint8Array, offset: number, size: number) {
  if (size !== 1024) throw Error('Unexpected RaySynapse frame layout')
  const f = new Float32Array(bytes.buffer, bytes.byteOffset + offset, 120)
  const width = f[88], height = f[89], jx = f[108], jy = -f[109]
  if (!(width >= 1 && height >= 1 && Number.isInteger(width) && Number.isInteger(height) &&
      f[100] >= 0 && f[100] < 1 && Number.isInteger(f[101]) && f[101] >= 0 && f[101] < 1024 &&
      Math.abs(width * jx) <= .501 && Math.abs(height * jy) <= .501 && f[119] > 0 && Number.isFinite(f[119])))
    throw Error('Invalid RaySynapse camera constants')
  lens.width = width
  lens.height = height
  lens.jx = jx
  lens.jy = jy
  lens.feedback = f[100]
  lens.phase = f[101]
  lens.preExposure = f[119]
}
