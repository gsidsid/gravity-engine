import { inverseTransform, tileSize } from './waves.ts'

// One periodic picture, made once: how foam tears into cells as it thins, and
// how ripples gather sunlight on the bed.

export const patternSize = 256
const wrap = (i: number) => i & (patternSize - 1)

/** Distance between the two nearest cell centres, 0 on the wall between them. */
function cells(count: number, random: () => number) {
  const sites = Array.from({ length: count * count }, () => [random(), random()])
  const out = new Float32Array(patternSize * patternSize)
  for (let y = 0; y < patternSize; y++)
    for (let x = 0; x < patternSize; x++) {
      const u = (x / patternSize) * count,
        v = (y / patternSize) * count,
        i = Math.floor(u),
        j = Math.floor(v)
      let a = 9,
        b = 9
      for (let dj = -1; dj <= 1; dj++)
        for (let di = -1; di <= 1; di++) {
          const s = sites[((j + dj + count) % count) * count + ((i + di + count) % count)]
          const d = Math.hypot(i + di + s[0] - u, j + dj + s[1] - v)
          if (d < a) {
            b = a
            a = d
          } else if (d < b) b = d
        }
      out[y * patternSize + x] = b - a
    }
  return out
}

/** Red: how much foam a place needs before it is covered. Green: small bubbles.
 * Blue: light on the bed, 1/4 for an even surface. Alpha: thickness of foam. */
export function createPattern() {
  let seed = 90127
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const N = patternSize,
    out = new Uint8Array(N * N * 4)
  const large = cells(9, random),
    medium = cells(23, random),
    small = cells(61, random)
  // Bend the cells so that their walls curve and stretch.
  const waves = Array.from({ length: 10 }, (_, i) => {
    const f = 1 + (i % 5)
    return [
      Math.round((random() - 0.5) * 2 * f),
      Math.round((random() - 0.5) * 2 * f),
      random() * 6.283,
      5 / (1 + f),
    ]
  })
  const bend = (x: number, y: number, from: number) => {
    let s = 0
    for (let i = from; i < from + 5; i++) {
      const [a, b, p, w] = waves[i]
      s += w * Math.sin(((a * x + b * y) / N) * 6.2831853 + p)
    }
    return s * 3
  }
  const caustic = gather(random)
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const bx = bend(x, y, 0),
        by = bend(x, y, 5)
      const read = (f: Float32Array, k: number) =>
        f[wrap(Math.round(y + by * k)) * N + wrap(Math.round(x + bx * k))]
      const a = read(large, 1),
        b = read(medium, 0.8),
        c = read(small, 0.5)
      // Foam stays longest on the walls between cells.
      const need = Math.min(
        1,
        0.58 * Math.min(1, a * 1.7) + 0.3 * Math.min(1, b * 1.6) + 0.14 * Math.min(1, c * 1.5),
      )
      const k = 4 * (y * N + x)
      out[k] = 255 * need
      out[k + 1] = 255 * Math.min(1, c * 1.4)
      out[k + 2] = Math.min(255, caustic[y * N + x] * 64)
      out[k + 3] = 255 * (1 - need) * (0.7 + 0.3 * Math.min(1, b * 2))
    }
  return out
}

/** Send a grid of rays through a rippled, periodic surface and count where
 * they land. */
function gather(random: () => number) {
  const n = tileSize,
    N = patternSize
  const re = new Float32Array(n * n),
    im = new Float32Array(n * n)
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const x = i < n / 2 ? i : i - n,
        y = j < n / 2 ? j : j - n,
        k = Math.hypot(x, y)
      if (k < 2 || k > 15) continue
      const a = (Math.sqrt(-2 * Math.log(random())) * Math.exp(-(((k - 5) / 5) ** 2))) / k,
        p = random() * 6.283
      re[j * n + i] = a * Math.cos(p)
      im[j * n + i] = a * Math.sin(p)
    }
  inverseTransform()(re, im)
  const at = (x: number, y: number) => {
    const i = Math.floor(x),
      j = Math.floor(y),
      f = x - i,
      g = y - j,
      q = (a: number, b: number) => re[(b & (n - 1)) * n + (a & (n - 1))]
    return (
      (q(i, j) * (1 - f) + q(i + 1, j) * f) * (1 - g) +
      (q(i, j + 1) * (1 - f) + q(i + 1, j + 1) * f) * g
    )
  }
  const out = new Float32Array(N * N),
    per = 3,
    M = N * per
  let spread = 0
  for (let i = 0; i < n * n; i += 7) spread += (re[i] - re[i + 1 < n * n ? i + 1 : 0]) ** 2
  const focus = 5.2 / Math.sqrt(spread / ((n * n) / 7))
  for (let y = 0; y < M; y++)
    for (let x = 0; x < M; x++) {
      const u = (x / M) * n,
        v = (y / M) * n
      const px = x / per + focus * (at(u + 0.5, v) - at(u - 0.5, v)),
        py = y / per + focus * (at(u, v + 0.5) - at(u, v - 0.5))
      const i = Math.floor(px),
        j = Math.floor(py),
        f = px - i,
        g = py - j
      out[wrap(j) * N + wrap(i)] += (1 - f) * (1 - g)
      out[wrap(j) * N + wrap(i + 1)] += f * (1 - g)
      out[wrap(j + 1) * N + wrap(i)] += (1 - f) * g
      out[wrap(j + 1) * N + wrap(i + 1)] += f * g
    }
  for (let i = 0; i < out.length; i++) out[i] /= per * per
  return out
}
