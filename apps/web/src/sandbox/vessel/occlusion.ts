import { finish } from '../view/slices.ts'

/** Lists here, typed arrays on another thread. */
type Numbers = { readonly length: number; [i: number]: number }

// Project a few evenly spaced sky directions onto small software depth
// buffers once at assembly time. Visibility rides in the existing colour
// channel, so joints and recesses keep their depth when the vessel rotates.
// No per-frame render target, screen-space history or scene-wide postprocess.
export function bakeVisibility(...input: Parameters<typeof bakeSlices>) {
  return finish(bakeSlices(...input))
}
/** The same work, with a pause after each direction. */
export function* bakeSlices(
  pos: Numbers,
  tri: Numbers,
  norm: Numbers,
  rgba: Numbers,
  span = 30,
  encoding?: 'linear' | 'srgb',
) {
  const n = pos.length / 3,
    count = 12
  const width = 320,
    scale = width / span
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
    buffer.fill(-Infinity)
    for (let i = 0; i < pos.length; i += 3) {
      const u = pos[i],
        v = pos[i + 1],
        w = pos[i + 2]
      xy[i] = (a * w - b * u) * scale + width / 2
      xy[i + 1] = (a * y * u - r * v + b * y * w) * scale + width / 2
      xy[i + 2] = u * x + v * y + w * z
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
      if (y0 > y1) continue
      const u = (xy[l + 2] - xy[k + 2]) / area,
        v = (xy[m + 2] - xy[k + 2]) / area
      for (let j = y0; j <= y1; j++) {
        let s = (x0 - ax) * ey - (j - ay) * ex,
          t = (j - ay) * dx - (x0 - ax) * dy
        for (let h = x0; h <= x1; h++, s += ey, t -= dy) {
          if (s > 0 || t > 0 || s + t < area) continue
          const pixel = j * width + h
          const z = xy[k + 2] + s * u + t * v
          if (z > buffer[pixel]) {
            buffer[pixel] = z
            if (blocker) blocker[pixel] = tri[i] * 4
          }
        }
      }
    }
    yield
    for (let j = 0; j < n; j++) {
      const i = j * 3
      const u = norm[i],
        v = norm[i + 1],
        w = norm[i + 2]
      const d = x * u + y * v + z * w
      if (d < 0.12) continue
      const h = Math.round(xy[i] + 0.95 * (a * w - b * u))
      const k = Math.round(xy[i + 1] + 0.95 * (a * y * u - r * v + b * y * w))
      const pixel = h + k * width
      const delta = (buffer[pixel] - xy[i + 2]) * (30 / span)
      const loss = delta > 0.114 ? d / (1 + delta * 0.13) : 0
      blocked[j] += loss
      weighted[j] += d
      if (light && blocker) {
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
    rgba[i * 4 + 3] = Math.pow(1 - ratio * 0.85, 1.75)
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
