import type { Parts } from './workshop'
import type { Venue } from './pavilion'
export type Layer = Pick<Parts, 'pos' | 'idx'>
export type Cast = { venue: Venue; staffed: boolean; dx: number; dz: number }
export type LightPage = { request: Cast; pixels: Uint8Array }
export const size = 512
const span = 28

// A local sun projection and a separate near-ground contact field share
// one small RGBA page at the nearest terrace. Render again only if the sun
// moves appreciably or the visitor moves to a different garden.
export function project(layers: Layer[], dx: number, dz: number, porch: boolean) {
  const raw = new Uint8Array(size * size * 4)
  const depth = new Float32Array(size * size)
  const near = new Float32Array(size * size)
  const low = new Float32Array(size * size)
  const scale = size / span
  for (const layer of layers) {
    const { pos, idx } = layer
    const p = new Float32Array(pos.length)
    for (const contact of [false, true]) {
      for (let i = 0; i < pos.length; i += 3) {
        p[i] = size * 0.5 + (pos[i] - (contact ? 0 : dx * pos[i + 1])) * scale - 0.5
        p[i + 1] = size * 0.5 + (pos[i + 2] - (contact ? 0 : dz * pos[i + 1])) * scale - 0.5
        p[i + 2] = pos[i + 1]
      }
      for (let f = 0; f < idx.length; f += 3) {
        const a = idx[f] * 3,
          b = idx[f + 1] * 3,
          c = idx[f + 2] * 3
        if (contact && Math.min(p[a + 2], p[b + 2], p[c + 2]) > 1.93) continue
        const ax = p[a],
          ay = p[a + 1],
          bx = p[b],
          by = p[b + 1],
          cx = p[c],
          cy = p[c + 1]
        const u = bx - ax,
          v = by - ay,
          w = cx - ax,
          t = cy - ay
        const area = u * t - w * v
        if (Math.abs(area) < 0.003) continue
        const x0 = Math.max(0, Math.ceil(Math.min(ax, bx, cx))),
          x1 = Math.min(size - 1, Math.floor(Math.max(ax, bx, cx)))
        const y0 = Math.max(0, Math.ceil(Math.min(ay, by, cy))),
          y1 = Math.min(size - 1, Math.floor(Math.max(ay, by, cy)))
        if (x0 > x1 || y0 > y1) continue
        const h = p[a + 2],
          hu = p[b + 2] - h,
          hv = p[c + 2] - h
        for (let j = y0; j <= y1; j++) {
          let q = ((x0 - ax) * t - (j - ay) * w) / area,
            r = ((j - ay) * u - (x0 - ax) * v) / area
          for (let i = x0; i <= x1; i++, q += t / area, r -= v / area) {
            if (q < 0 || r < 0 || q + r > 1) continue
            const id = j * size + i,
              height = h + q * hu + r * hv
            if (contact) {
              const onDeck =
                Math.abs(i / scale - span / 2 + (porch ? 3.804 : 6.183)) < (porch ? 2.66 : 3.55) &&
                Math.abs(j / scale - span / 2) < (porch ? 2.19 : 4.25)
              const above = height - (onDeck ? (porch ? 0.114 : 0.158) : 0)
              if (above > 0.001) near[id] = Math.max(near[id], 1 / (1 + above * 2.679))
            } else depth[id] = Math.max(depth[id], height)
          }
        }
      }
    }
  }
  for (let i = size * 6; i < depth.length - size * 6; i++) {
    let sum = 0
    for (let j = -5; j <= 5; j++) sum += near[i + j] * (6 - Math.abs(j))
    low[i] = sum / 36
  }
  for (let i = size * 6; i < depth.length - size * 6; i++) {
    let sum = 0
    for (let j = -5; j <= 5; j++) sum += low[i + j * size] * (6 - Math.abs(j))
    const level = Math.min(65535, Math.round(depth[i] * 8192))
    raw[i * 4] = level >> 8
    raw[i * 4 + 1] = level & 255
    raw[i * 4 + 2] = Math.min(255, Math.round(((sum / 36) * 0.76 + 0.24 * near[i]) * 255))
    raw[i * 4 + 3] = 255
  }
  return raw
}
