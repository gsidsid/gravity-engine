// A block can span a kilometre. Its builder already knows which solid
// fittings are separate, so there is no coordinate welding or vertex
// scan. Keep the structural run in original order. Round area UP and
// stagger identical posts across a short band to avoid a whole row
// changing at once. Prefix sizes are in indices, never fractions of a part.
const density = 32
export function orderFittings(
  vertices: number,
  indices: ArrayLike<number>,
  fittings: { first: number; end: number; area: number }[],
) {
  const lengths: number[] = []
  const group = new Uint16Array(fittings.length)
  for (let i = 0; i < fittings.length; i++) {
    const f = fittings[i]
    const k = Math.ceil(f.area * density * (1 + ((i * 13) % 31) / 124))
    group[i] = k
    lengths[k] = (lengths[k] ?? 0) + f.end - f.first
  }
  let retained = indices.length
  const bands: number[] = []
  for (let i = 0; i < lengths.length; i++) {
    retained -= lengths[i] ?? 0
    bands[i] = retained
  }
  if (!retained) return
  const at = bands.slice()
  const ordered = vertices > 65535 ? new Uint32Array(indices.length) : new Uint16Array(indices.length)
  let from = 0, to = 0
  for (let i = 0; i < fittings.length; i++) {
    const { first, end } = fittings[i]
    while (from < first) ordered[to++] = indices[from++]
    let offset = at[group[i]]
    while (from < end) ordered[offset++] = indices[from++]
    at[group[i]] = offset
  }
  while (from < indices.length) ordered[to++] = indices[from++]
  return { ordered, bands }
}

export function fittingCount(bands: number[], minimum: number) {
  return bands[Math.max(0, Math.min(bands.length, Math.ceil(minimum * density)) - 1)]
}

// The port factory uploads many disconnected parts as one indexed prototype.
// Its flat shading splits vertices even on adjacent faces. Weld *only for
// connectivity* so an entire fitting drops out at once, never a triangle on
// a still-visible panel. Neither the vertex data nor any UV is rewritten.
export function orderParts(
  positions: ArrayLike<number>,
  indices: ArrayLike<number>,
  uv: ArrayLike<number>,
) {
  const n = positions.length / 3
  if (!Number.isInteger(n) || !n || n > 262144 || uv.length !== n * 2 || indices.length % 3) return
  const Index = n > 65535 ? Uint32Array : Uint16Array
  const parent = new Index(n)
  const points = new Map<number, number>()
  let radius2 = 0
  function root(i: number) {
    while (parent[i] !== i) {
      parent[i] = parent[parent[i]]
      i = parent[i]
    }
    return i
  }
  for (let i = 0; i < n; i++) {
    const x = positions[i * 3],
      y = positions[i * 3 + 1],
      z = positions[i * 3 + 2]
    radius2 = Math.max(radius2, x * x + y * y + z * z)
    // Only compact, local prototypes. A 17-bit signed coordinate covers
    // ±64 m at 1/1024 m, so the packed key is an exact JavaScript integer.
    if (!(radius2 < 63 * 63)) return
    const key = Math.round(1024 * x) + 131072 * (Math.round(1024 * y) + 131072 * Math.round(1024 * z))
    const other = points.get(key)
    parent[i] = other ?? i
    if (other === undefined) points.set(key, i)
  }
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i],
      b = indices[i + 1],
      c = indices[i + 2]
    if (a !== a >>> 0 || b !== b >>> 0 || c !== c >>> 0 || a >= n || b >= n || c >= n) return
    const id = root(a)
    parent[root(b)] = id
    parent[root(c)] = id
  }
  const areas = new Float32Array(n)
  const counts = new Uint32Array(n)
  const ids: number[] = []
  for (let i = 0; i < indices.length; i += 3) {
    const id = root(indices[i])
    const a = indices[i] * 3,
      b = indices[i + 1] * 3,
      c = indices[i + 2] * 3
    const x = positions[b] - positions[a],
      y = positions[b + 1] - positions[a + 1],
      z = positions[b + 2] - positions[a + 2]
    const u = positions[c] - positions[a],
      v = positions[c + 1] - positions[a + 1],
      w = positions[c + 2] - positions[a + 2]
    const p = y * w - z * v,
      q = z * u - x * w,
      r = x * v - y * u
    // Half the surface area bounds a closed convex part's projected area.
    areas[id] += 0.25 * Math.sqrt(p * p + q * q + r * r)
    if (counts[id] === 0) ids.push(id)
    counts[id] += 3
  }
  let largest = 0
  for (let i = 0; i < n; i++) {
    if (areas[i] > areas[largest]) largest = i
  }
  if (!areas[largest]) return
  areas[largest] = Infinity
  for (let i = 0; i < n; i++) {
    const id = root(i)
    parent[i] = id
    // Keep long narrow trims and strips at distances where their area
    // alone could hide a line several pixels long.
    const x = positions[i * 3] - positions[id * 3],
      y = positions[i * 3 + 1] - positions[id * 3 + 1],
      z = positions[i * 3 + 2] - positions[id * 3 + 2]
    areas[id] = Math.max(areas[id], (x * x + y * y + z * z) / 9)
    // Preserve motorpool lamp bands and light, orange and ice cells of the port atlas.
    const v = uv[2 * i + 1]
    const u = uv[2 * i]
    if (
      (v <= -12 && v > -23.5) ||
      (v >= 0.375 && v < 0.5 && u >= 0 && u < 0.25) ||
      (v >= 0.875 && u > 0.5)
    )
      areas[id] = Infinity
  }
  // Sort only the connected parts.
  // Build one prefix for each coverage cutoff, preserving triangle order
  // inside each part. The same index buffer serves every camera distance.
  ids.sort((a, b) => areas[b] - areas[a])
  const ordered = new Index(indices.length)
  const coverage = new Float32Array(ids.length)
  const end = new Uint32Array(ids.length + 1)
  for (let j = 0; j < ids.length; j++) {
    const id = ids[j]
    coverage[j] = areas[id]
    end[j + 1] = end[j] + counts[id]
    counts[id] = end[j]
  }
  for (let i = 0; i < indices.length; i += 3) {
    const id = parent[indices[i]]
    const offset = counts[id]
    ordered[offset] = indices[i]
    ordered[offset + 1] = indices[i + 1]
    ordered[offset + 2] = indices[i + 2]
    counts[id] += 3
  }
  return {
    ordered,
    radius: Math.sqrt(radius2),
    count(minimum: number) {
      let l = 0,
        h = coverage.length
      while (l < h) {
        const m = (l + h) >>> 1
        if (coverage[m] >= minimum) l = m + 1
        else h = m
      }
      return end[l]
    },
  }
}
