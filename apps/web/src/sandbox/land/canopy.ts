import { clamp, random } from './field.ts'
import { branchSystem, breadth, type Point } from './morphology.ts'

// Atlas pixels store premultiplied brightness, leaf coverage, lateral
// illumination and opacity. All silhouettes are grown from local data.
type Mark = (
  x: number,
  y: number,
  u: number,
  v: number,
  width: number,
  light: number,
  leaf: boolean,
) => void
function painter(output: Uint8Array, stride: number, offset: number, w: number, h: number): Mark {
  return (x, y, u, v, width, light, leaf) => {
    const dx = (u - x) * w,
      dy = (v - y) * h
    const cap = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy))))
    const r = Math.max(0.59, width * w)
    for (let j = 0; j <= cap; j++) {
      const t = j / cap
      const px = x * w + dx * t,
        py = y * h + dy * t
      const radius = leaf
        ? Math.max(0.56, r * (0.11 + 0.89 * Math.sin(Math.PI * t)))
        : r * (1 - 0.247 * t)
      for (
        let row = Math.max(1, Math.ceil(py - radius));
        row <= Math.min(h - 2, Math.floor(py + radius));
        row++
      )
        for (
          let col = Math.max(1, Math.ceil(px - radius));
          col <= Math.min(w - 2, Math.floor(px + radius));
          col++
        ) {
          const a = (col - px) / radius,
            b = (row - py) / radius
          const value = 1 - a * a - b * b
          if (value < 0) continue
          const at = 4 * (offset + row * stride + col)
          output[at] = 255 * clamp(light * (0.79 + 0.237 * value + 0.21 * t))
          output[at + 1] = leaf ? 255 : 0
          output[at + 2] = 255 * clamp(0.5 + 0.44 * a + 0.17 * b)
          output[at + 3] = 255
        }
    }
  }
}

function grass(stroke: Mark, rand: () => number, reed: boolean) {
  for (let i = 0; i < 115; i++) {
    const base = 0.5 + (rand() - 0.5) * 0.481
    const slope = (rand() - 0.5) * 0.673,
      lean = (rand() - 0.5) * 0.264
    const tall = 0.26 + 0.713 * rand(),
      light = 0.284 + 0.581 * rand()
    // Group stems at the waterline. Independent roots fill a solid rectangle
    // across each card. Let each tuft fan back into the original upper blades.
    const root = reed ? 0.5 + Math.round((base - 0.5) * 15) / 15 + slope * 0.013 : base
    let x = root,
      y = 0
    for (let k = 1; k <= 17; k++) {
      const t = k / 17
      const fan = Math.min(1, t * 2.3)
      const u = base + lean * t + slope * t * t + (root - base) * (1 - fan * fan * (3 - 2 * fan)),
        v = tall * t
      stroke(x, y, u, v, 0.012 * (1 - t * t), light * (0.41 + 0.69 * t), true)
      if (reed && t > 0.853 && i % 8 === 1) stroke(x, y, u, v, 0.016, 0.817, true)
      x = u
      y = v
    }
  }
}
function* crown(stroke: Mark, kind: number, variation: number, rand: () => number) {
  const { limbs, sprays } = branchSystem(kind, variation)
  const width = breadth(kind)
  const x = (p: Point) => 0.5 + p[0] / width,
    y = (p: Point) => 0.023 + p[1] * 0.958
  for (const l of limbs) {
    stroke(x(l.base), y(l.base), x(l.tip), y(l.tip), l.radius / width, l.tone, false)
  }
  const broad = kind >= 3
  sprays.sort((a, b) => a.tip[2] - b.tip[2])
  let batch = 0
  for (const s of sprays) {
    if (++batch % 32 === 0) yield
    const a = x(s.base),
      b = y(s.base),
      u = x(s.tip),
      v = y(s.tip)
    const reach = s.width / width
    const brightness = s.tone * (0.79 + 0.34 * s.tip[2])
    stroke(a, b, u, v, 0.003, brightness * 0.81, true)
    const count = broad ? 16 : 11
    for (let i = 0; i < count; i++) {
      const t = rand()
      const spread = reach * (0.461 + 0.734 * rand()) * (1 - 0.457 * t)
      const angle = rand() * Math.PI * 2
      const p = a + (u - a) * t,
        q = b + (v - b) * t
      const dx = Math.cos(angle) * spread,
        dy = Math.sin(angle) * spread * width
      stroke(
        p,
        q,
        p + dx,
        q + dy,
        Math.max(0.0021, reach * (broad ? 0.223 : 0.098)),
        brightness * (0.651 + 0.63 * rand()),
        true,
      )
    }
  }
}
export function* canopy(size: number) {
  const w = size / 8,
    h = size / 4
  const out = new Uint8Array(size * size * 4)
  for (let kind = 0; kind < 8; kind++)
    for (let variation = 0; variation < 4; variation++) {
      const rand = random((kind + 7) * 381 + (variation + 16) * 17993)
      const offset = kind * w + variation * h * size
      const mark = painter(out, size, offset, w, h)
      if (kind === 5 || kind === 7) grass(mark, rand, kind === 7)
      else yield* crown(mark, kind, variation, rand)
      yield
    }
  return out
}

// Individual sprays for folded three-dimensional twigs. Needles have
// paired lateral axes, the aspen and sage masks have separate petioles.
export function* shootMap(size: number) {
  const out = new Uint8Array(size * size * 8),
    rand = random(772)
  for (let kind = 0; kind < 2; kind++) {
    const mark = painter(out, size, kind * size * size, size, size)
    mark(0.5, 0, 0.5, 0.987, 0.006, 0.332, false)
    const rows = kind ? 19 : 41
    for (let j = 0; j < rows; j++) {
      if (j % 8 === 0) yield
      const s = (j + rand() * 0.73) / rows
      const z = 0.042 + 0.893 * s
      const sign = j % 2 ? 1 : -1
      const x = 0.5 + sign * (0.247 + 0.217 * rand()) * Math.sin(Math.PI * s) ** 0.653
      const v = z + (0.116 + 0.191 * rand()) * (1 - z)
      mark(0.5, z, x, v, 0.004, 0.361, false)
      if (kind) {
        const count = 4 + Math.floor(4 * rand())
        for (let i = 0; i < count; i++) {
          const t = 0.16 + (0.84 * i) / count
          const a = 0.5 + (x - 0.5) * t,
            b = z + (v - z) * t
          const dx = sign * (0.036 + 0.087 * rand()),
            dy = (i % 2 ? 1 : -1) * (0.025 + 0.083 * rand())
          const light = 0.464 + 0.479 * rand()
          mark(a, b, a + dx, b + dy, 0.017 + 0.024 * rand(), light, true)
          mark(a, b, a + dx, b + dy, 0.0026, light * 1.33, true)
        }
      } else {
        for (let k = 0; k < 28; k++) {
          const t = k / 28,
            a = 0.5 + (x - 0.5) * t,
            b = z + (v - z) * t
          const dx = sign * (0.014 + 0.074 * rand())
          const dy = (k % 2 === 0 ? 1 : -1) * (0.019 + 0.051 * rand())
          mark(a, b, a + dx, b + dy, 0.002 + 0.0026 * rand(), 0.38 + 0.57 * rand(), true)
        }
      }
    }
  }
  return out
}
