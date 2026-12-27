import { finish } from '../view/slices.ts'
import type { Bake, Baked } from './bakery.ts'

/** Lists here, typed arrays on another thread. */
type Numbers = { readonly length: number; [i: number]: number }

// Project a few evenly spaced sky directions onto small software depth
// buffers once at assembly time. Visibility rides in the existing colour
// channel, so joints and recesses keep their depth when the vessel rotates.
// No per-frame render target, screen-space history or scene-wide postprocess.
export function bakeVisibility(...input: Parameters<typeof bakeSlices>) {
  return finish(bakeSlices(...input))
}

/** A worker owns only its output channel on a plain sky bake. */
export function bakeOrder({ id, pos, tri, norm, rgba, span, encoding }: Bake): Baked {
  const sky = new Float64Array(pos.length / 3)
  const light = bakeVisibility(pos, tri, norm, rgba, span, encoding, sky)
  return { id, sky, light }
}

/** The same work, with a pause after each direction. */
export function* bakeSlices(
  pos: Numbers,
  tri: Numbers,
  norm: Numbers,
  rgba: Numbers | undefined,
  span = 30,
  encoding?: 'linear' | 'srgb',
  sky?: Float64Array,
) {
  const output = sky ?? rgba
  if (!output || (encoding && !rgba)) throw Error('Missing bake colours')
  const n = pos.length / 3,
    count = 12
  const width = 320,
    scale = width / span
  // Only depths sampled by a vertex can affect this bake. A bit per pixel
  // skips empty spans on broad and narrow triangles alike.
  const stride = width >> 5
  const samples = new Int32Array(width * stride)
  const pixels = new Int32Array(n)
  const nextRow = new Uint16Array(width + 1)
  const xy = new Float32Array(pos.length)
  const buffer = new Float32Array(width * width)
  // Retain each visible blocker while rasterising hardware. During the
  // hemisphere integration it gives a diffuse albedo for a single bounce.
  // Only these compact per-vertex transfer terms survive assembly.
  const light = encoding
    ? {
        bent: new Float32Array(n * 3),
        transfer: new Float32Array(n * 3),
      }
    : undefined
  const blocker = light ? new Uint32Array(width * width) : undefined
  const weighted = new Float32Array(n)
  const blocked = new Float32Array(n)
  for (let view = 0; view < count; view++) {
    const t = view * 2.399963229728653
    const y = (2 * (view + 0.5)) / count - 1,
      r = Math.sqrt(1 - y * y),
      a = Math.cos(t),
      b = Math.sin(t)
    const x = a * r,
      z = b * r
    nextRow.fill(width)
    samples.fill(0)
    for (let i = 0; i < pos.length; i += 3) {
      const u = pos[i],
        v = pos[i + 1],
        w = pos[i + 2]
      xy[i] = (a * w - b * u) * scale + width / 2
      xy[i + 1] = (a * y * u - r * v + b * y * w) * scale + width / 2
      xy[i + 2] = u * x + v * y + w * z
    }
    for (let j = 0; j < n; j++) {
      const i = j * 3
      const u = norm[i],
        v = norm[i + 1],
        w = norm[i + 2]
      const d = x * u + y * v + z * w
      pixels[j] = -1
      if (d < 0.12) continue
      const h = Math.round(xy[i] + 0.95 * (a * w - b * u))
      const k = Math.round(xy[i + 1] + 0.95 * (a * y * u - r * v + b * y * w))
      const pixel = h + k * width
      // Samples outside the buffer face open sky and still carry weight.
      pixels[j] = pixel >= 0 && pixel < buffer.length ? pixel : buffer.length
      if (pixels[j] === buffer.length) continue
      samples[pixel >> 5] |= 1 << (pixel & 31)
      const row = Math.floor(pixel / width)
      nextRow[row] = row
      buffer[pixel] = -Infinity
    }
    // Link each scanline to the first sampled row at or below it.
    for (let j = width - 1; j >= 0; j--) {
      if (nextRow[j] === width) nextRow[j] = nextRow[j + 1]
    }
    for (let i = 0; i < tri.length; i += 3) {
      const k = tri[i] * 3,
        l = tri[i + 1] * 3,
        m = tri[i + 2] * 3
      const ax = xy[k],
        ay = xy[k + 1],
        bx = xy[l],
        by = xy[l + 1],
        cx = xy[m],
        cy = xy[m + 1]
      const dx = bx - ax,
        dy = by - ay,
        ex = cx - ax,
        ey = cy - ay
      const area = dx * ey - dy * ex
      if (area >= -0.001) continue
      const x0 = Math.max(0, Math.ceil(Math.min(ax, bx, cx))),
        x1 = Math.min(width - 1, Math.floor(Math.max(ax, bx, cx)))
      const y0 = Math.max(0, Math.ceil(Math.min(ay, by, cy))),
        y1 = Math.min(width - 1, Math.floor(Math.max(ay, by, cy)))
      if (x0 > x1 || y0 > y1) continue
      const u = (xy[l + 2] - xy[k + 2]) / area,
        v = (xy[m + 2] - xy[k + 2]) / area
      // Float32 coordinates in [32, 320] are multiples of 2^-18. The edge
      // functions fit exactly in doubles (288² × 2^36 < 2^53). Outside this
      // range retain the original sequence of additions up to each sample.
      const exact = Math.min(ax, ay, bx, by, cx, cy) >= 32 && Math.max(ax, ay, bx, by, cx, cy) <= width
      const first = x0 >> 5,
        last = x1 >> 5
      for (let j = nextRow[y0]; j <= y1; j = nextRow[j + 1]) {
        let h = x0
        let s = (x0 - ax) * ey - (j - ay) * ex,
          t = (j - ay) * dx - (x0 - ax) * dy
        for (let block = first; block <= last; block++) {
          let mask = samples[j * stride + block]
          if (!mask) continue
          if (block === first) mask &= -1 << (x0 & 31)
          if (block === last) mask &= -1 >>> (31 - (x1 & 31))
          // Visit marked columns from left to right, including bit 31.
          while (mask) {
            const sample = (block << 5) + (31 - Math.clz32(mask & -mask))
            mask &= mask - 1
            if (exact) {
              s += (sample - h) * ey
              t -= (sample - h) * dy
              h = sample
            } else {
              for (; h < sample; h++) {
                s += ey
                t -= dy
              }
            }
            if (s > 0 || t > 0 || s + t < area) continue
            const pixel = j * width + h
            const depth = xy[k + 2] + s * u + t * v
            if (depth > buffer[pixel]) {
              buffer[pixel] = depth
              if (blocker) blocker[pixel] = tri[i] * 4
            }
          }
        }
      }
    }
    yield
    for (let j = 0; j < n; j++) {
      const pixel = pixels[j]
      if (pixel < 0) continue
      const i = j * 3
      const d = x * norm[i] + y * norm[i + 1] + z * norm[i + 2]
      const delta = pixel === buffer.length ? 0 : (buffer[pixel] - xy[i + 2]) * (30 / span)
      const loss = delta > 0.114 ? d / (1 + delta * 0.13) : 0
      blocked[j] += loss
      weighted[j] += d
      if (light && blocker && rgba) {
        const open = d - loss
        light.bent[i] += x * open
        light.bent[i + 1] += y * open
        light.bent[i + 2] += z * open
        if (loss > 0) {
          const face = blocker[pixel]
          for (let c = 0; c < 3; c++) {
            const albedo = rgba[face + c]
            light.transfer[i + c] += loss * (encoding === 'srgb' ? albedo * albedo : albedo)
          }
        }
      }
    }
    yield
  }
  for (let i = 0; i < n; i++) {
    const ratio = blocked[i] / Math.max(0.001, weighted[i])
    output[sky ? i : i * 4 + 3] = Math.pow(1 - ratio * 0.85, 1.75)
    if (light) {
      // The geometric normal is a stabilising prior for narrow recesses.
      const a = i * 3,
        w = Math.max(0.001, weighted[i])
      for (let j = a; j < a + 3; j++) {
        light.bent[j] = norm[j] * 0.273 + light.bent[j] / w
        light.transfer[j] /= w
      }
      const inv = 1 / Math.max(0.0001, Math.hypot(light.bent[a], light.bent[a + 1], light.bent[a + 2]))
      for (let j = a; j < a + 3; j++) light.bent[j] *= inv
    }
  }
  return light
}
