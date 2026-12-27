import { row, stride, type RubbleData } from './rubble.ts'

// A clipped underside and a ridge can share several extreme points.
// Close the actual convex hull so those coincidences never fold a face
// back on itself. Sixteen-bit coordinates keep the orientation test exact.
function shell(points: Int16Array, picks: Uint32Array, first: number, end: number) {
  const side = (i: number, j: number, k: number, l: number) => {
    const a = picks[first + i] * (stride / 2), b = picks[first + j] * (stride / 2)
    const c = picks[first + k] * (stride / 2), d = picks[first + l] * (stride / 2)
    const u = points[b] - points[a], v = points[b + 1] - points[a + 1], w = points[b + 2] - points[a + 2]
    const x = points[c] - points[a], y = points[c + 1] - points[a + 1], z = points[c + 2] - points[a + 2]
    return (v * z - w * y) * (points[d] - points[a]) +
      (w * x - u * z) * (points[d + 1] - points[a + 1]) +
      (u * y - v * x) * (points[d + 2] - points[a + 2])
  }
  const n = end - first
  let c = 2, d = 3
  for (; c < n; c++) {
    d = c + 1
    while (d < n && !side(0, 1, c, d)) d++
    if (d < n) break
  }
  if (c >= n) return []
  const a = side(0, 1, c, d) > 0 ? 1 : 0, b = 1 - a
  const faces = [a, b, c, b, a, d, c, b, d, a, c, d], rim: number[] = []
  const edge = (i: number, j: number) => {
    const reverse = rim.indexOf(j * 16 + i)
    if (reverse < 0) rim.push(i * 16 + j)
    else rim.splice(reverse, 1)
  }
  for (let p = 2; p < n; p++) {
    if (p === c || p === d) continue
    rim.length = 0
    // Replace the faces seen by the new point with a fan on their rim.
    for (let j = faces.length - 3; j >= 0; j -= 3) {
      const x = faces[j], y = faces[j + 1], z = faces[j + 2]
      if (side(x, y, z, p) <= 0) continue
      edge(x, y)
      edge(y, z)
      edge(z, x)
      faces.splice(j, 3)
    }
    for (const pair of rim) faces.push(pair >> 4, pair & 15, p)
  }
  return faces
}

/** Run on the survey worker after the road and foundation filter. Keep
 * the original support vertices, including their paint and normals.
 * Binary copies avoid changing a stone's footprint between the two forms. */
export function farStones(data: RubbleData): RubbleData {
  const { indices, vertices, stones, ranges } = data
  if (!indices.length || data.far) return data
  const n = stones.length / row
  const points = new Int16Array(vertices.buffer, vertices.byteOffset, vertices.length / 2)
  const far = new Uint32Array(n + 1)
  // 14 support directions give at most 2 * 14 - 4 triangular faces.
  const picks = new Uint32Array(n * 14), triangles = new Uint32Array(n * 24 * 3)
  const extent = new Int32Array(14), chosen = new Uint32Array(14)
  let used = 0, start = triangles.length, casters = 0
  const take = (k: number, value: number, i: number) => {
    if (value <= extent[k]) return
    extent[k] = value
    chosen[k] = i
  }
  for (let k = 0; k < n; k++) {
    const first = ranges[2 * k], end = first + ranges[2 * k + 1]
    if (first === end) {
      far[k + 1] = far[k]
      continue
    }
    if (first < data.casting) casters = k + 1
    // Coordinates are already normalized to this rock's oriented box.
    // A narrow tower and a flat plate therefore get equal treatment.
    extent.fill(-100_000)
    for (let j = first; j < end; j++) {
      const i = indices[j], p = (i * stride) / 2
      const x = points[p], y = points[p + 1], z = points[p + 2]
      take(0, -x - y - z, i)
      take(1, x - y - z, i)
      take(2, -x + y - z, i)
      take(3, x + y - z, i)
      take(4, -x - y + z, i)
      take(5, x - y + z, i)
      take(6, -x + y + z, i)
      take(7, x + y + z, i)
      take(8, -x, i)
      take(9, x, i)
      take(10, -y, i)
      take(11, y, i)
      take(12, -z, i)
      take(13, z, i)
    }
    // A broad facet can be outermost in several directions.
    const begin = used
    for (let j = 0; j < chosen.length; j++) {
      let i = begin
      while (i < used && picks[i] !== chosen[j]) i++
      if (i === used) picks[used++] = chosen[j]
    }
    const faces = shell(points, picks, begin, used)
    start -= faces.length
    for (let j = 0; j < faces.length; j++) triangles[start + j] = vertices.length / stride + begin + faces[j]
    far[k + 1] = triangles.length - start
    // Keep the whole packet in its original single-form layout if a
    // damaged or degenerate stone cannot produce even one facet.
    if (far[k + 1] === far[k]) return data
  }

  // Transfer one exact-size geometry allocation. The shared face cache
  // still addresses only original triangles, now shifted by the prefix.
  const bytes = vertices.length + used * stride
  const packed = new ArrayBuffer(stones.byteLength + bytes + (far[n] + indices.length) * 4)
  const table = new Float32Array(packed, 0, stones.length)
  const shape = new Uint8Array(packed, stones.byteLength, bytes)
  const list = new Uint32Array(packed, stones.byteLength + bytes)
  table.set(stones)
  shape.set(vertices)
  for (let j = 0; j < used; j++) {
    const p = picks[j] * stride, at = vertices.length + j * stride
    shape.set(vertices.subarray(p, p + stride), at)
    shape[at + 11] |= 128 // chart's high bit selects the distant form
  }
  list.set(triangles.subarray(start))
  list.set(indices, far[n])
  const shifted = ranges.slice()
  for (let i = 0; i < shifted.length; i += 2) if (shifted[i + 1]) shifted[i] += far[n]
  return { ...data, stones: table, vertices: shape, indices: list, ranges: shifted, far, casters }
}
