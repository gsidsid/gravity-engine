import { frequency, whitecaps, type Sea } from './liquids.ts'
import { inverseTransform, tileSize as n } from './waves.ts'

// The wind sea between and below the solver's swells. Three periodic patches
// share one spectrum without overlap, and every wave in them travels at its own
// speed. Each patch keeps the foam its breaking crests leave on the water.

const tau = Math.PI * 2,
  size = n * n
/** Edge of each patch in metres, and the wave numbers it carries. */
export const patches = [
  { metres: 397, from: 0.06, to: 0.42 },
  { metres: 43.7, from: 0.42, to: 3.9 },
  { metres: 4.83, from: 3.9, to: 42 },
] as const
/** Byte values per unit of slope and per patch edge of height. */
export const slopeRange = 1.1,
  heightRange = 0.022

export type Cascade = {
  /** Slope east, slope south, height, foam. */
  pixels: Uint8Array
  /** Mean square slope along one axis. */
  variance: number
  reset(): void
  step(time: number, east: number, south: number, visible?: boolean): void
}

export function createCascade(sea: Sea, index: number): Cascade {
  const { metres, from, to } = patches[index]
  const pixels = new Uint8Array(size * 4)
  const spare = new Uint8Array(size * 4)
  const foam = new Float32Array(size),
    base = new Float32Array(size),
    phase = new Float32Array(size),
    omega = new Float32Array(size),
    number = new Float32Array(size),
    kx = new Float32Array(size),
    kz = new Float32Array(size),
    cr = new Float32Array(size),
    ci = new Float32Array(size),
    re = new Float32Array(size),
    im = new Float32Array(size),
    sr = new Float32Array(size),
    si = new Float32Array(size)
  // k = 2π / metres times the index radius, so higher rows are empty.
  const transform = inverseTransform(Math.floor((to * metres) / tau))
  // Most Fourier modes are outside the range of this patch. Compile its
  // active indices and opposite wave vectors once, in deterministic order.
  const modes: number[] = [],
    opposite: number[] = []
  let seed = 15731 + 7919 * index
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  for (let i = 1; i < size; i++) {
    let x = i % n,
      z = i >> 7
    if (x >= n / 2) x -= n
    if (z >= n / 2) z -= n
    const k = (tau / metres) * Math.hypot(x, z)
    // Draw for every mode so the band limits do not reorder the seeds.
    const a = Math.sqrt(-2 * Math.log(random())),
      p = tau * random()
    if (k < from || k >= to) continue
    modes.push(i)
    opposite.push(((n - z) % n) * n + ((n - x) % n))
    number[i] = k
    kx[i] = (tau / metres) * x
    kz[i] = (tau / metres) * z
    omega[i] = frequency(sea, k)
    phase[i] = p
    // Saturated range: about the same slope in every octave of length.
    base[i] = (a * (tau / metres)) / (k * k)
  }
  let last = NaN
  // A newly accepted flight is a seek even if its first tick is identical.
  // The normal seek path rebuilds both maps, including deferred slopes.
  const out: Cascade = { pixels, variance: 0, step, reset() { last = NaN } }
  // Keep the last pair of slope spectra while the patch is hidden. The
  // exact foam history still runs, and a turn back towards the water
  // doesn't have to redo phase, wind, height or crowding for either map.
  const held = new Map<Uint8Array, { x: Float32Array; z: Float32Array; crowd: Float32Array; pending: boolean }>()
  function slopes(target: Uint8Array, x: Float32Array, z: Float32Array, crowd: Float32Array) {
    transform(x, z)
    for (let i = 0; i < size; i++) {
      // Crests draw the surface together, troughs spread it.
      const pinch = 1 / Math.max(0.4, 1 - 1.9 * crowd[i])
      target[4 * i] = 128 + (x[i] * pinch * 127) / slopeRange
      target[4 * i + 1] = 128 + (z[i] * pinch * 127) / slopeRange
    }
  }
  function advance(target: Uint8Array | undefined, time: number, u: number, v: number, dt: number, visible = true) {
    const speed = Math.hypot(u, v),
      ux = speed > 0.01 ? u / speed : 0.8,
      uz = speed > 0.01 ? v / speed : 0.6
    let steep = 0
    for (let m = 0; m < modes.length; m++) {
      const i = modes[m]
      const k = number[i]
      const c = (kx[i] * ux + kz[i] * uz) / k
      // Long waves keep to the wind, ripples run nearly every way.
      const spread = c <= 0 ? 0.12 : 0.12 + 0.88 * c ** (1 + 1.6 / (0.35 + k))
      const a = base[i] * spread
      const angle = phase[i] - omega[i] * time
      cr[i] = Math.cos(angle) * a
      ci[i] = Math.sin(angle) * a
      steep += a * a * k * k
    }
    // Cox and Munk (1954), shared over ten octaves of wave length.
    const slope2 = (0.003 + 0.00512 * speed) * (Math.log2(to / from) / 10.5)
    // The solver's swells already hold most of the longest waves.
    const gain = Math.sqrt(slope2 / (0.5 * steep)) * (index ? 1 : 0.5)
    out.variance = 0.5 * slope2 * (index ? 1 : 0.25)
    // Two real fields per transform: height with crowding, then both slopes.
    re.fill(0)
    im.fill(0)
    if (target) {
      sr.fill(0)
      si.fill(0)
    }
    for (let m = 0; m < modes.length; m++) {
      const i = modes[m],
        j = opposite[m]
      const a = 0.5 * gain * (cr[i] + cr[j]),
        b = 0.5 * gain * (ci[i] - ci[j]),
        k = number[i]
      re[i] = a - k * b
      im[i] = b + k * a
      if (!target) continue
      // i(kx + i kz) h
      sr[i] = -kx[i] * b - kz[i] * a
      si[i] = kx[i] * a - kz[i] * b
    }
    transform(re, im)
    // Pre-roll needs only crowding to seed the foam, never a slope map.
    if (target) {
      let saved = held.get(target)
      if (visible) {
        if (saved) saved.pending = false
        slopes(target, sr, si, im)
      } else {
        if (!saved) {
          saved = { x: new Float32Array(size), z: new Float32Array(size), crowd: new Float32Array(size), pending: false }
          held.set(target, saved)
        }
        saved.x.set(sr)
        saved.z.set(si)
        saved.crowd.set(im)
        saved.pending = true
      }
    }
    // Crowding is a slope in every direction, so its spread is known.
    const sigma = Math.sqrt(slope2) * (index ? 1 : 0.5)
    const cover = whitecaps(sea, speed)
    const breaks = sigma * Math.sqrt(-2 * Math.log(Math.max(1e-7, Math.min(0.5, cover * 1.2))))
    const life = Math.max(0.05, sea.foams * [1.6, 1, 0.3][index])
    const keep = Math.exp(-dt / life)
    for (let i = 0; i < size; i++) {
      const crowd = im[i]
      foam[i] = Math.min(1, Math.max(foam[i] * keep, ((crowd - breaks) / sigma) * 5))
      if (!target) continue
      target[4 * i + 3] = 255 * foam[i]
      target[4 * i + 2] = 128 + (re[i] * 127) / (heightRange * metres)
    }
  }
  const hz = 16
  let now = new Uint8Array(size * 4),
    next = spare
  const packed = new Uint32Array(pixels.buffer),
    first = new Uint32Array(now.buffer),
    second = new Uint32Array(next.buffer)
  function step(time: number, u: number, v: number, visible = true) {
    // Patches take turns, so no frame has to renew all three.
    const at = time * hz + index / 3,
      tick = Math.floor(at)
    if (tick !== last) {
      const elapsed = tick - last
      if (elapsed === 1) {
        ;[now, next] = [next, now]
      } else if (elapsed > 1 && elapsed < 1.5 * hz) {
        // A slow frame is not a seek. The stored foam already reaches last + 1.
        // Keep that history, decay it across the gap and evaluate the actual
        // wave phase directly. At most two fresh maps per patch in flight.
        advance(now, (tick - index / 3) / hz, u, v, (elapsed - 1) / hz, visible)
      } else {
        // On first view, rewind or a large seek, reconstruct recent whitecaps.
        foam.fill(0)
        const age = index === 2 ? 0 : 14
        for (let i = age; i > 0; i--) advance(undefined, (tick - index / 3) / hz - i * 0.25, u, v, 0.25)
        advance(now, (tick - index / 3) / hz, u, v, 0.25, visible)
      }
      advance(next, (tick + 1 - index / 3) / hz, u, v, 1 / hz, visible)
      last = tick
    }
    if (!visible) return
    for (const [target, saved] of held) {
      if (!saved.pending) continue
      slopes(target, saved.x, saved.z, saved.crowd)
      saved.pending = false
    }
    const f = Math.round((at - tick) * 256)
    if (!f || f === 256) {
      pixels.set(f === 256 ? next : now)
      return
    }
    // Blend alternating bytes together. The weights sum to 256, so each
    // 16-bit lane tops out at 255 * 256 and cannot carry into its neighbour.
    // The high bytes give exactly floor((now * (256 - f) + next * f) / 256).
    const a = now.buffer === first.buffer ? first : second,
      b = a === first ? second : first,
      g = 256 - f,
      mask = 0x00ff00ff
    for (let i = 0; i < packed.length; i++) {
      const x = a[i], y = b[i]
      const low = Math.imul(x & mask, g) + Math.imul(y & mask, f)
      const high = Math.imul((x >>> 8) & mask, g) + Math.imul((y >>> 8) & mask, f)
      packed[i] = ((low >>> 8) & mask) | (high & 0xff00ff00)
    }
  }
  return out
}

/** Place of the chart origin in each patch, skewed for its triangular cells. */
export function packPatches(out: number[], offset: readonly [number, number]) {
  patches.forEach(({ metres }, i) => {
    const x = offset[0] / metres,
      z = offset[1] / metres,
      u = x - z / Math.sqrt(3),
      v = (z * 2) / Math.sqrt(3)
    out[4 * i] = u - Math.floor(u)
    out[4 * i + 1] = v - Math.floor(v)
    out[4 * i + 2] = ((Math.floor(u) % 4093) + 4093) % 4093
    out[4 * i + 3] = ((Math.floor(v) % 4093) + 4093) % 4093
  })
}
