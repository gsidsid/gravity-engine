import { type V, X, Y, Z } from '../../vessel/geometry'
import { type Use, type District, left, rear } from './station'
import { front } from './panels'
import { cover } from './roof'

// A course owns its own four plumb faces. Exposed roof equipment lives
// inside the two narrow end returns. Intermediate levels are solid seats
// for a smaller course with a matching horizontal sill at exactly top.
export function course(
  b: District, use: Use, bottom: number, top: number,
  l: number, r: number, k: number, z: number, exposed = false,
) {
  const q = Math.min((r - l) * 0.044, (z - k) * 0.093, b.ice ? 1.127 : b.dry ? 1.428 : 1.261)
  const ring = (y: number): V[] => [
    [l + q, y, z], [r - q, y, z], [r, y, z - q], [r, y, k + q],
    [r - q, y, k], [l + q, y, k], [l, y, k + q], [l, y, z - q],
  ]
  const floor = ring(bottom), head = ring(top)
  const normal = [Z, X, rear, left]
  for (let i = 0; i < 8; i += 2) {
    front(b, use, [head[i], head[i + 1], floor[i + 1], floor[i]], normal[i / 2], i === 0)
    const j = i + 1, n = (i + 2) % 8
    const outward: V = [head[j][2] - head[n][2], 0, head[n][0] - head[j][0]]
    b.t.face([floor[j], head[j], head[n], floor[n]], b.ice ? b.concrete : b.p.rib, outward)
  }
  if (!exposed) {
    b.t.face(head, b.bearing, Y)
    return
  }
  b.t.face([head[1], head[2], head[3], head[4]], b.bearing, Y)
  b.t.face([head[5], head[6], head[7], head[0]], b.bearing, Y)
  cover(b, [head[5], head[4], head[1], head[0]], true, use)
}
