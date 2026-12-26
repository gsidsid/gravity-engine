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
  step(time: number, east: number, south: number): void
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
  const transform = inverseTransform()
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
    number[i] = k
    kx[i] = (tau / metres) * x
    kz[i] = (tau / metres) * z
    omega[i] = frequency(sea, k)
    phase[i] = p
    // Saturated range: about the same slope in every octave of length.
    base[i] = (a * (tau / metres)) / (k * k)
  }
  const out: Cascade = { pixels, variance: 0, step }
  let last = NaN
  function advance(target: Uint8Array, time: number, u: number, v: number, dt: number) {
    const speed = Math.hypot(u, v),
      ux = speed > 0.01 ? u / speed : 0.8,
      uz = speed > 0.01 ? v / speed : 0.6
    let steep = 0
    for (let i = 1; i < size; i++) {
      const k = number[i]
      if (!k) continue
      const c = (kx[i] * ux + kz[i] * uz) / k
      // Long waves keep to the wind, ripples run nearly every way.
      const spread = 0.12 + 0.88 * Math.max(0, c) ** (1 + 1.6 / (0.35 + k))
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
    for (let i = 0; i < size; i++) {
      const j = ((n - (i >> 7)) % n) * n + ((n - (i % n)) % n)
      const a = 0.5 * gain * (cr[i] + cr[j]),
        b = 0.5 * gain * (ci[i] - ci[j]),
        k = number[i]
      re[i] = a - k * b
      im[i] = b + k * a
      // i(kx + i kz) h
      sr[i] = -kx[i] * b - kz[i] * a
      si[i] = kx[i] * a - kz[i] * b
    }
    transform(re, im)
    transform(sr, si)
    // Crowding is a slope in every direction, so its spread is known.
    const sigma = Math.sqrt(slope2) * (index ? 1 : 0.5)
    const cover = whitecaps(sea, speed)
    const breaks = sigma * Math.sqrt(-2 * Math.log(Math.max(1e-7, Math.min(0.5, cover * 1.2))))
    const life = Math.max(0.05, sea.foams * [1.6, 1, 0.3][index])
    const keep = Math.exp(-dt / life)
    for (let i = 0; i < size; i++) {
      const crowd = im[i]
      // Crests draw the surface together, troughs spread it.
      const pinch = 1 / Math.max(0.4, 1 - 1.9 * crowd)
      foam[i] = Math.min(1, Math.max(foam[i] * keep, ((crowd - breaks) / sigma) * 5))
      target[4 * i] = 128 + (sr[i] * pinch * 127) / slopeRange
      target[4 * i + 1] = 128 + (si[i] * pinch * 127) / slopeRange
      target[4 * i + 2] = 128 + (re[i] * 127) / (heightRange * metres)
      target[4 * i + 3] = 255 * foam[i]
    }
  }
  const hz = 16
  let now = new Uint8Array(size * 4),
    next = spare
  function step(time: number, u: number, v: number) {
    // Patches take turns, so no frame has to renew all three.
    const at = time * hz + index / 3,
      tick = Math.floor(at)
    if (tick !== last) {
      if (tick === last + 1) {
        ;[now, next] = [next, now]
        advance(next, (tick + 1 - index / 3) / hz, u, v, 1 / hz)
      } else if (tick > last && tick - last <= 2 * hz) {
        // A slow frame skips a few states. Making up for them all would keep
        // every frame after it slow too.
        advance(now, (tick - index / 3) / hz, u, v, (tick - last - 1) / hz)
        advance(next, (tick + 1 - index / 3) / hz, u, v, 1 / hz)
      } else {
        // After a jump, lay down the foam of the last seconds again.
        foam.fill(0)
        const age = index === 2 ? 0 : 14
        for (let i = age; i > 0; i--) advance(now, (tick - index / 3) / hz - i * 0.25, u, v, 0.25)
        advance(now, (tick - index / 3) / hz, u, v, 0.25)
        advance(next, (tick + 1 - index / 3) / hz, u, v, 1 / hz)
      }
      last = tick
    }
    const f = Math.round((at - tick) * 256)
    for (let i = 0; i < pixels.length; i++) pixels[i] = now[i] + (((next[i] - now[i]) * f) >> 8)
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
