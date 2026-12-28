import type { Tick } from '../simulation/schema.ts'
import type { Vector3 } from '@babylonjs/core/Maths/math.vector'

/** East/up/south. Lengths in metres, angles in radians. */
export type OceanFrame = {
  tick?: Tick
  time: number
  offset: readonly [number, number]
  clearance: number
  power: number
  /** Temperature of the air at the ship, kelvin. */
  air_k?: number
  /** Share of the sea under ice at the origin of the chart, how much that grows
   * per metre east and south, and its thickness, in place of the weather. */
  ice?: readonly [number, number, number, number]
  wind: readonly [number, number, number]
  sun: Vector3
  contact?: { time: number; speed: number }
  /** Direction east and south, amplitude, wavelength, initial phase. */
  waves: readonly (readonly [number, number, number, number, number])[]
}

const tau = Math.PI * 2
export const swellCount = 16

// Fold time and the moving origin into phase before converting to GPU floats.
// Preserve the solver's directions exactly, including nonunit input vectors.
export function packWaves(out: number[], frame: Pick<OceanFrame, 'time' | 'offset' | 'waves'>) {
  let height = 0
  for (let i = 0; i < swellCount; i++) {
    const wave = frame.waves[i]
    const base = i * 4
    if (!wave || !(wave[3] > 0)) {
      out.fill(0, base, base + 4)
      continue
    }
    const [east, south, amplitude, length, angle] = wave
    const k = tau / length
    const phase =
      (k * (east * frame.offset[0] + south * frame.offset[1]) -
        Math.sqrt(9.81 * k) * frame.time +
        angle) %
      tau
    out[base] = east * k
    out[base + 1] = south * k
    out[base + 2] = amplitude
    out[base + 3] = phase
    height += amplitude * Math.sin(phase)
  }
  return height
}

export const tileSize = 128
export const tileMetres = 43
const n = tileSize
const size = n * n

function swap(re: Float32Array, im: Float32Array, a: number, b: number) {
  const x = re[a], y = im[a]
  re[a] = re[b]
  im[a] = im[b]
  re[b] = x
  im[b] = y
}

function butterfly(re: Float32Array, im: Float32Array, a: number, b: number, c: number, s: number) {
  const real = re[a], imag = im[a]
  const x = c * re[b] - s * im[b],
    y = c * im[b] + s * re[b]
  re[b] = real - x
  im[b] = imag - y
  re[a] = real + x
  im[a] = imag + y
}

/** Unnormalized separable inverse transform. Each pass runs in-place. */
export function inverseTransform(rowLimit = n / 2) {
  const reversal = new Uint16Array(n)
  const swaps = new Uint16Array(n)
  let swapEnd = 0
  const cosine = new Float32Array(n / 2)
  const sine = new Float32Array(n / 2)
  for (let i = 0; i < n; i++) {
    reversal[i] = (reversal[i >> 1] >> 1) | (i & 1 ? n / 2 : 0)
    if (i < reversal[i]) {
      swaps[swapEnd++] = i
      swaps[swapEnd++] = reversal[i]
    }
    if (i < n / 2) {
      cosine[i] = Math.cos((tau * i) / n)
      sine[i] = Math.sin((tau * i) / n)
    }
  }
  // Both axes use the same n/2 butterflies per stage. Record the two
  // indices and the rotation for each one in execution order.
  const plan = new Uint16Array(3 * (n / 2) * Math.log2(n))
  let at = 0
  for (let half = 1; half < n; half <<= 1) {
    const stride = n / (half * 2)
    for (let group = 0; group < n; group += half * 2) {
      for (let j = 0; j < half; j++) {
        plan[at++] = group + j
        plan[at++] = group + j + half
        plan[at++] = j * stride
      }
    }
  }
  // Positive and negative frequency rows, with an empty band between
  // them. Count the Nyquist row only once for full-width transforms.
  const edge = rowLimit < n / 2 ? Math.floor(rowLimit) : n / 2
  return (re: Float32Array, im: Float32Array) => {
    // Apply each rotation across independent live rows before looking up
    // the next one. Each row still sees the same Float32 stores in order.
    for (let band = 0; band < 2; band++) {
      const start = band ? (n - edge) * n : 0
      const end = band ? size : Math.min(n / 2, edge + 1) * n
      if (start >= end) continue
      for (let j = 0; j < swapEnd; j += 2) {
        const a = swaps[j], b = swaps[j + 1]
        for (let i = start; i < end; i += n) swap(re, im, i + a, i + b)
      }
      for (let j = 0; j < plan.length; j += 3) {
        const a = plan[j], b = plan[j + 1]
        const angle = plan[j + 2], c = cosine[angle], s = sine[angle]
        for (let i = start; i < end; i += n) butterfly(re, im, i + a, i + b, c, s)
      }
    }
    // In the vertical pass all columns use the same swaps and rotations.
    // Traverse each pair of rows contiguously. Within a column the stages
    // and Float32 stores stay in exactly the same order.
    for (let j = 0; j < swapEnd; j += 2) {
      const top = swaps[j] * n, bottom = swaps[j + 1] * n
      for (let i = 0; i < n; i++) swap(re, im, top + i, bottom + i)
    }
    for (let j = 0; j < plan.length; j += 3) {
      const top = plan[j] * n, bottom = plan[j + 1] * n
      const angle = plan[j + 2], c = cosine[angle], s = sine[angle]
      for (let i = 0; i < n; i++) butterfly(re, im, top + i, bottom + i, c, s)
    }
  }
}

/** A short, wind-aligned Phillips spectrum supplements the collision swells.
 * Pack derivatives, height and compression in a periodic RGBA texture.
 * The real part combines the two directions of each travelling wave. */
export function createSpectrum() {
  const re = new Float32Array(size),
    im = new Float32Array(size)
  const amplitude = new Float32Array(size),
    phase = new Float32Array(size)
  const frequency = new Float32Array(size)
  const east = new Float32Array(size),
    south = new Float32Array(size)
  const transform = inverseTransform()
  let seed = 15731
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  for (let i = 1; i < size; i++) {
    let x = i % n,
      z = Math.floor(i / n)
    if (x >= n / 2) x -= n
    if (z >= n / 2) z -= n
    const len = Math.hypot(x, z)
    const k = (tau * len) / tileMetres
    const k2 = k * k
    frequency[i] = Math.sqrt(9.81 * k)
    phase[i] = tau * random()
    east[i] = x / len
    south[i] = z / len
    amplitude[i] = (Math.sqrt(-2 * Math.log(random())) * Math.exp(-1.12 / k2 - 0.003 * k2)) / k2
  }
  const dx = tileMetres / n
  const clamp = (x: number) => Math.min(255, Math.max(0, 128 + Math.round(x)))
  return (target: Uint8Array, time: number, u: number, v: number) => {
    const speed = Math.hypot(u, v)
    const x = speed > 0.01 ? u / speed : 0.8
    const z = speed > 0.01 ? v / speed : 0.6
    const rms = 0.018 + Math.min(speed, 22) * 0.0033
    let energy = 0
    for (let i = 0; i < size; i++) {
      const angle = phase[i] - frequency[i] * time
      const direction = east[i] * x + south[i] * z
      const a = amplitude[i] * (0.22 + 0.78 * Math.max(0, direction))
      re[i] = Math.cos(angle) * a
      im[i] = Math.sin(angle) * a
      energy += a * a
    }
    transform(re, im)
    const scale = rms / Math.sqrt(0.5 * energy)
    const slope = (348 * scale) / (2 * dx)
    const curvature = 1330 * scale
    for (let j = 0; j < size; j++) {
      const row = j & ~(n - 1)
      const left = re[row + ((j - 1) & (n - 1))],
        right = re[row + ((j + 1) & (n - 1))]
      const top = re[(j - n) & (size - 1)],
        bottom = re[(j + n) & (size - 1)]
      target[4 * j] = clamp((right - left) * slope)
      target[4 * j + 1] = clamp((bottom - top) * slope)
      target[4 * j + 2] = clamp(re[j] * scale * 416)
      target[4 * j + 3] = clamp((4 * re[j] - left - right - top - bottom) * curvature)
    }
  }
}

// Reserve the wind spectrum for ripples at its native scale and finer.
// Stretching this 43 m tile across a kilometre while running its clock
// at full speed made the long patterns move almost five times too fast.
export const bands = [
  [1.07183, 0.0131],
  [2.86491, 0.0253],
] as const
export const ripples = [
  [7.63125, 0.0411],
  [20.3821, 0.0643],
] as const

const scales = [...bands, ...ripples]

type RippleFrame = Pick<OceanFrame, 'offset' | 'wind' | 'time' | 'tick'>

// Old recordings lack the simulation's prevailing-wind integral. Accumulate
// motion over each interval so a new gust cannot move an hour of history.
export function rippleCurrent() {
  const local = [0, 0, 0]
  let last = NaN
  return (state: RippleFrame) => {
    const travel = state.tick?.air?.environment?.transport_m
    const dt = state.time - last
    last = state.time
    if (travel) return travel
    if (!(dt >= 0 && dt < 1.5)) local.fill(0)
    else {
      local[0] += state.wind[0] * dt
      local[2] += state.wind[2] * dt
    }
    return local
  }
}

// Decompose each skew patch coordinate on the CPU, in doubles. The shader
// only sees fractions and bounded cell identifiers, even at remote sites.
export function packBands(
  out: number[],
  state: RippleFrame,
  travel: readonly number[] = state.tick?.air?.environment?.transport_m ?? [0, 0, 0],
) {
  const { offset } = state
  const [east, , south] = travel
  for (let i = 0; i < scales.length; i++) {
    const [scale, current] = scales[i]
    const x = ((offset[0] - east * current) * scale) / tileMetres
    const z = ((offset[1] - south * current) * scale) / tileMetres
    // The last vec4 holds the direct periodic coordinates of both fine bands.
    if (i >= bands.length) {
      const base = 4 * bands.length + 2 * (i - bands.length)
      out[base] = x - Math.floor(x)
      out[base + 1] = z - Math.floor(z)
      continue
    }
    const u = x - z / Math.sqrt(3),
      v = (z * 2) / Math.sqrt(3)
    out[4 * i] = u - Math.floor(u)
    out[4 * i + 1] = v - Math.floor(v)
    out[4 * i + 2] = Math.floor(u) % 4093
    out[4 * i + 3] = Math.floor(v) % 4093
  }
}
