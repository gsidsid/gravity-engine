import { gather, type Soup } from '../light/coarse'

type Form = Soup & { place: Uint32Array }

/** One bake per building prototype. Test each face on its broadest elevation,
 * where foreshortening is smallest. A triangle that wins coverage retains its
 * authored winding and all three material samples. Keep large folded surfaces
 * even behind another facade, for grazing views down a street. */
export function skyline(
  position: ArrayLike<number>,
  indices: ArrayLike<number>,
  cell: number,
  form?: Form,
): Form | undefined {
  if (form && form.index.length < 96 * 3) return form
  const p = form ? gather(position, 3, form.place) : position
  const index = form?.index ?? indices
  const side = form ? 16 : 40, pixels = side * side
  const low = [Infinity, Infinity, Infinity], high = [-Infinity, -Infinity, -Infinity]
  for (let i = 0; i < p.length; i++) {
    low[i % 3] = Math.min(low[i % 3], p[i])
    high[i % 3] = Math.max(high[i % 3], p[i])
  }
  if (low.some((x, i) => !(high[i] > x))) return
  const scale = low.map((x, i) => side / (high[i] - x))
  // The squared cross product measures four times the squared area.
  // Keep smaller folds on densely tessellated roofs.
  const minimum = cell ** 4 * (index.length > 2 * pixels ? 0.25 : 1)
  const nearest = new Float32Array(6 * pixels).fill(-Infinity)
  const winner = new Int32Array(6 * pixels).fill(-1)
  const keep = new Uint8Array(index.length / 3)
  for (let i = 0; i < index.length; i += 3) {
    const a = 3 * index[i], b = 3 * index[i + 1], c = 3 * index[i + 2]
    const x = p[b] - p[a], y = p[b + 1] - p[a + 1], z = p[b + 2] - p[a + 2]
    const u = p[c] - p[a], v = p[c + 1] - p[a + 1], w = p[c + 2] - p[a + 2]
    const nx = Math.abs(y * w - z * v), ny = Math.abs(z * u - x * w), nz = Math.abs(x * v - y * u)
    if (!form && nx * nx + ny * ny + nz * nz < minimum) continue
    const k = nx > ny ? (nx > nz ? 0 : 2) : (ny > nz ? 1 : 2)
    const h = (k + 1) % 3, j = (k + 2) % 3
    const dx = (p[b + h] - p[a + h]) * scale[h], dy = (p[b + j] - p[a + j]) * scale[j]
    const ex = (p[c + h] - p[a + h]) * scale[h], ey = (p[c + j] - p[a + j]) * scale[j]
    const area = dx * ey - dy * ex
    if (Math.abs(area) < 1e-6) continue
    if (Math.abs(area) >= pixels / 24) keep[i / 3] = 1
    const sign = area < 0 ? 1 : -1, offset = pixels * (2 * k + (area < 0 ? 1 : 0))
    const ox = (p[a + h] - low[h]) * scale[h] - 0.5, oy = (p[a + j] - low[j]) * scale[j] - 0.5
    const endX = ox + Math.max(0, dx, ex), endY = oy + Math.max(0, dy, ey)
    for (let row = Math.ceil(oy + Math.min(0, dy, ey)); row <= endY; row++) {
      for (let col = Math.ceil(ox + Math.min(0, dx, ex)); col <= endX; col++) {
        const r = ((col - ox) * ey - (row - oy) * ex) / area
        const s = ((row - oy) * dx - (col - ox) * dy) / area
        if (r < 0 || s < 0 || r + s > 1) continue
        const at = offset + row * side + col
        const depth = sign * ((1 - r - s) * p[a + k] + r * p[b + k] + s * p[c + k])
        if (depth > nearest[at]) {
          nearest[at] = depth
          winner[at] = i / 3
        }
      }
    }
  }
  for (const t of winner) if (t >= 0) keep[t] = 1
  const out: number[] = [], source: number[] = [], place: number[] = []
  const map = new Int32Array(p.length / 3).fill(-1)
  for (let i = 0; i < index.length; i++) {
    if (!keep[Math.floor(i / 3)]) continue
    const v = index[i]
    if (map[v] < 0) {
      map[v] = source.length
      source.push(form?.source[v] ?? v)
      place.push(form?.place[v] ?? v)
    }
    out.push(map[v])
  }
  if (!out.length) return
  return { index: Uint32Array.from(out), source: Uint32Array.from(source), place: Uint32Array.from(place) }
}
