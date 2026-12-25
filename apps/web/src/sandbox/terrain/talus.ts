import { stoneShape } from '../land/stone'
import { elevation, landingRange } from '../simulation/relief'
import { noise } from './height'

type BasaltAnchor = [
  x: number,
  h: number,
  z: number,
  radius: number,
  c: number,
  s: number,
  ratio: number,
]
export const span = 2304
// The limited shadow frustum only covers the apron. Deposit soft contact
// occlusion in basin coordinates so distant outcrops sit on the survey
// without a second shadow caster, draw or flat shadow cards.
export function occlusion(anchors: BasaltAnchor[]) {
  const n = 1024,
    scale = n / span
  const pixels = new Uint8Array(n * n * 4).fill(255)
  for (const [x, , z, r, c, s, ratio] of anchors) {
    const a = (x - r * 0.315) * scale + n * 0.5 - 0.5,
      b = (z + r * 0.263) * scale + n * 0.5 - 0.5
    const w = 1.031 + r * 2.01 * scale,
      d = 0.869 + r * 1.78 * ratio * scale
    for (let j = Math.ceil(b - w); j <= b + w; j++)
      for (let i = Math.ceil(a - w); i <= a + w; i++) {
        const u = ((i - a) * c + (j - b) * s) / w,
          v = ((j - b) * c - (i - a) * s) / d
        const intensity = 1 - u * u - v * v
        if (intensity <= 0) continue
        const offset = (j * n + i) * 4,
          light = Math.min(pixels[offset], 255 - 182 * intensity ** 1.36)
        pixels[offset] = pixels[offset + 1] = pixels[offset + 2] = light
      }
  }
  return { pixels, n }
}

// Eroded blocks emerge from the same triangles as the contact solver.
// Groups follow local fractures without intruding on the approach lights.
export function scatterBasalt() {
  const field = landingRange().base
  const positions: number[] = [],
    indices: number[] = [],
    colors: number[] = [],
    normals: number[] = []
  const rough = stoneShape(1),
    close = stoneShape(2)
  const anchors: BasaltAnchor[] = []
  for (let k = 0; k < 165; k++) {
    const x = (noise(k, 184) - 0.5) * 1930,
      z = (noise(k, 31) - 0.5) * 1803
    const r = 0.91 + 5.56 * noise(k, 712) ** 3
    const phi = noise(k, 401) * 6.2832,
      c = Math.cos(phi),
      s = Math.sin(phi)
    for (let j = 0; j < 2 + 5 * noise(k, 144); j++) {
      const t = (1.31 * j + 3.414 * (noise(k + 23, j) - 0.5)) * r,
        cross = (noise(j + 337, k) - 0.5) * r * (4.06 + j),
        a = x + t * c - cross * s,
        b = z + t * s + cross * c
      if (Math.abs(a) < 38 || Math.hypot(a, b) < 202) continue
      const h = Math.max(0, elevation(field, a, b))
      const size = (r * (0.61 + noise(k + j, 47) * 0.63)) / (1 + 0.346 * j)
      const ratio = 0.63 + 0.414 * noise(k, j)
      const shade = 0.83 + 0.368 * noise(j, k + 4)
      const shape = size > 4.21 && !j ? close : rough
      anchors.push([a, h, b, size, c, s, ratio])
      const base = positions.length / 3
      for (let n = 0; n < shape.positions.length; n += 3) {
        const u = shape.positions[n],
          v = shape.positions[n + 1],
          w = shape.positions[n + 2]
        const slope = 0.32 * noise(k, 421) - 0.17
        const length = (1 + 0.283 * (1 - u ** 4 - v ** 4 - w ** 4) + noise(n + j, k) * 0.198) * size
        const north = u * 1.29,
          side = w * ratio
        positions.push(
          a + length * (north * c - side * s),
          h + length * (v * 0.684 + slope * u - 0.167),
          b + length * (north * s + side * c),
        )
        const px = u * 0.79 - slope * v,
          py = v / 0.684,
          pz = w / ratio
        const scale = 1 / Math.hypot(px, py, pz)
        normals.push(scale * (px * c - pz * s), scale * py, scale * (px * s + pz * c))
        const v0 = shade * (0.762 + 0.224 * v)
        colors.push(v0 * 0.689, v0 * 0.512, v0 * 0.397, 1)
      }
      for (const i of shape.indices) indices.push(i + base)
    }
  }
  return { positions, normals, indices, colors, anchors }
}
