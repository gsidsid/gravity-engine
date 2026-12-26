export type Survey = {
  position: Float32Array
  normal: Float32Array
  uv: Float32Array
  climate: Float32Array
  pasture: Float32Array
  arid: Float32Array
  indices: Uint32Array
  planted?: Uint8Array
}

export const channels = ['position', 'normal', 'uv', 'climate', 'pasture', 'arid'] as const
export const widths = [4, 3, 2, 4, 4, 4]
export const stride = 21
const pageSize = 8
const maxCorrection = 32
const sq = (x: number) => x * x

// One midpoint per sufficiently long, uneven edge. Adjacent triangles ask
// for exactly the same edge index. Curvature is bounded by the slopes at
// each end. The original diagonal, position and contact plane stay intact
// while the camera is close. Optional heights live in position.w only.
export function reconstruct(source: Survey) {
  const { position: p, normal, uv, indices } = source
  const n = Math.round(0.5 / uv[0])
  const vertices = p.length / 3,
    lattice = n * n
  if (
    !Number.isInteger(n) ||
    !Number.isInteger(vertices) ||
    n < 3 ||
    n > 320 ||
    vertices < lattice ||
    vertices > lattice * 1.4 ||
    indices.length > 8 * lattice ||
    indices.length % 3 ||
    normal.length !== p.length ||
    uv.length !== 2 * vertices ||
    source.arid.length !== 4 * vertices ||
    source.pasture.length !== 4 * vertices ||
    source.climate.length !== 4 * vertices ||
    (source.planted && source.planted.length !== lattice)
  )
    return
  for (let i = 1; i < n; i++) if (!(p[3 * i] > p[3 * (i - 1)]) || p[3 * n * i + 2] !== p[3 * i]) return

  const ranks = new Uint32Array(lattice * 3)
  const heights = new Float32Array(lattice * 3)
  const fixed = source.planted?.slice() ?? new Uint8Array(lattice)
  const shifts = new Float32Array(lattice)
  const strength = new Float32Array(lattice)
  const quarters = new Uint32Array(3 * lattice)
  // A second difference weighted by actual spacing vanishes on a plane.
  // Anchor flat grades and planting sites. Suppress the correction where
  // the sparse axis meets a dense one. Adding a midpoint to a 16 x 120 m
  // cell otherwise emphasizes a narrow stripe across the shaded slope.
  function curve(i: number, dir: number, u: number) {
    const c = 3 * i
    const left = p[c + u] - p[c + u - dir * 3],
      right = p[c + u + dir * 3] - p[c + u]
    if (left < 4 || right < 4) return 0
    const a = p[c + 1 - dir * 3] - p[c + 1]
    const b = p[c + 1 + dir * 3] - p[c + 1]
    return ((a * right + b * left) * 2) / (left + right)
  }
  for (let i = 0; i < lattice; i++) {
    const c = 3 * i,
      h = p[c + 1]
    const x = i % n,
      z = Math.floor(i / n)
    if (
      fixed[i] ||
      p[c] ** 2 + p[c + 2] ** 2 < 2200 ** 2 ||
      h === p[c - 2] ||
      h === p[c + 4] ||
      h === p[c - 3 * n + 1] ||
      h === p[c + 3 * n + 1]
    ) {
      fixed[i] = 1
      continue
    }
    const dx = x && x < n - 1 ? curve(i, 1, 0) : 0
    const dz = z && z < n - 1 ? curve(i, n, 2) : 0
    const sx = Math.abs(p[c + 3 * (x < n - 1 ? 1 : -1)] - p[c])
    const sz = Math.abs(p[c + 3 * (z < n - 1 ? n : -n) + 2] - p[c + 2])
    const guard = Math.max(0, Math.min(1, (Math.min(sx, sz) - 52) / 96))
    const limit = Math.min(28, 0.112 * Math.max(sx, sz))
    strength[i] = guard * guard * (3 - 2 * guard)
    shifts[i] = strength[i] * limit * Math.tanh((0.114 * (dx + dz)) / limit)
  }
  let size = vertices
  let extra = 0
  // Orient all three edge types by ascending survey index.
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const a = i + n * j
      if (i + 1 < n) measure(a, a + 1, 3 * a)
      if (j + 1 < n) measure(a, a + n, 3 * a + 1)
      if (i > 0 && j + 1 < n) measure(a, a + n - 1, 3 * a + 2)
    }
  function measure(a: number, b: number, k: number) {
    const x = p[b * 3] - p[a * 3],
      z = p[b * 3 + 2] - p[a * 3 + 2]
    const span = Math.max(Math.abs(x), Math.abs(z))
    const weight = Math.min(strength[a], strength[b])
    if (span < 84 || weight < 0.021 || fixed[a] || fixed[b]) return
    const h0 = p[a * 3 + 1],
      h1 = p[b * 3 + 1],
      y0 = normal[a * 3 + 1],
      y1 = normal[b * 3 + 1]
    if (
      y0 + y1 > 1.996 &&
      Math.abs(h1 - h0) < 0.04 * span &&
      Math.abs(shifts[a]) + Math.abs(shifts[b]) < 2
    )
      return
    // Damped cubic Hermite midpoint relative to the old linear edge. On
    // the diagonal, account for the other two corners of the saddle too.
    const d0 = -(normal[a * 3] * x + normal[a * 3 + 2] * z) / Math.max(0.35, y0)
    const d1 = -(normal[b * 3] * x + normal[b * 3 + 2] * z) / Math.max(0.35, y1)
    let d = 0.5 * (shifts[a] + shifts[b]) + (d0 - d1) * 0.066
    if (k % 3 === 2) {
      const u = a - 1,
        v = b + 1
      const saddle = (p[u * 3 + 1] + p[v * 3 + 1] - h0 - h1) * 0.25
      const s0 = -(normal[u * 3] * -x + normal[u * 3 + 2] * z) / Math.max(0.35, normal[u * 3 + 1])
      const s1 = -(normal[v * 3] * -x + normal[v * 3 + 2] * z) / Math.max(0.35, normal[v * 3 + 1])
      d =
        saddle * 0.76 +
        (d0 - d1 + s0 - s1) * 0.033 +
        0.25 * (shifts[u] + shifts[v] + shifts[a] + shifts[b])
    }
    if (!Number.isFinite(d)) return
    const amplitude = Math.min(28, span * 0.101)
    heights[k] = weight * amplitude * Math.tanh(d / amplitude)
    ranks[k] = size++
    if (span >= 172 && Math.max(h0, h1) > 755 && weight > 0.35) {
      quarters[k] = size
      size += 2
      extra += 12
    }
  }
  if (size === vertices) return
  const ends = new Uint32Array(size - vertices)
  const points = new Float32Array(size * stride)
  let offset = 0
  channels.forEach((channel, c) => {
    const data = source[channel],
      width = c ? widths[c] : 3
    for (let v = 0; v < vertices; v++) {
      const start = v * stride + offset
      for (let j = 0; j < width; j++) points[start + j] = data[v * width + j]
      if (!c) points[start + 3] = 1 + (shifts[v] || 0)
    }
    offset += widths[c]
  })
  for (let k = 0; k < ranks.length; k++) {
    if (!ranks[k]) continue
    const a = Math.floor(k / 3),
      b = a + (k % 3 === 0 ? 1 : k % 3 === 1 ? n : n - 1)
    const m = ranks[k] * stride
    for (let j = 0; j < stride; j++)
      points[m + j] = 0.5 * (points[a * stride + j] + points[b * stride + j])
    points[m + 3] = 1 + heights[k]
    // Quarter the longest exposed edges again. Stable variation in metres
    // breaks up straight runs without depending on an integer noise tile,
    // the camera direction, or which side of the edge is drawn.
    if (quarters[k]) {
      ends[ranks[k] - vertices] = k + 1
      const span = Math.max(Math.abs(p[3 * a] - p[3 * b]), Math.abs(p[3 * a + 2] - p[3 * b + 2]))
      for (let which = 0; which < 2; which++) {
        const endpoint = which ? b : a,
          at = (quarters[k] + which) * stride
        for (let j = 0; j < stride; j++)
          points[at + j] = 0.5 * (points[endpoint * stride + j] + points[m + j])
        let hash = Math.imul(k + 1, 0x9e3779b1) ^ Math.imul(which + 3, 0x85ebca6b)
        hash = Math.imul(hash ^ (hash >>> 15), 0x1b873593)
        const fill =
          (hash / 2147483648) * Math.min(4.8, 0.013 * span) * Math.min(strength[a], strength[b])
        const offset =
          0.5 * shifts[endpoint] +
          0.5 * heights[k] +
          0.25 * (heights[k] - 0.5 * (shifts[a] + shifts[b]))
        points[at + 3] = 1 + Math.max(-maxCorrection, Math.min(maxCorrection, offset + fill))
      }
    }
  }
  // Spatially contiguous pages let the camera omit distant geometry
  // behind it. Include both extrema of the shader height correction.
  const side = Math.ceil(n / pageSize),
    num = side * side
  const bounds = new Float32Array(num * 6),
    starts = new Uint32Array(num + 1)
  for (let t = 0; t < num; t++) {
    bounds.fill(Infinity, t * 6, t * 6 + 3)
    bounds.fill(-Infinity, t * 6 + 3, t * 6 + 6)
  }
  function edge(a: number, b: number) {
    if (b < a) {
      const q = a
      a = b
      b = q
    }
    if (b >= lattice) return 0
    const d = b - a
    return d === 1 ? ranks[3 * a] : d === n ? ranks[3 * a + 1] : d === n - 1 ? ranks[3 * a + 2] : 0
  }
  const pages = new Uint16Array(indices.length / 3)
  const sides = new Uint32Array(indices.length)
  const local = new Uint32Array(num)
  for (let j = 0; j < indices.length; j += 3) {
    const a = indices[j],
      b = indices[j + 1],
      c = indices[j + 2]
    if (a >= vertices || b >= vertices || c >= vertices) return
    if (!(uv[2 * a] >= 0 && uv[2 * a] <= 1 && uv[2 * a + 1] >= 0 && uv[2 * a + 1] <= 1)) return
    const page =
      Math.min(side - 1, Math.floor((uv[2 * a] * n) / pageSize)) +
      side * Math.min(side - 1, Math.floor((uv[2 * a + 1] * n) / pageSize))
    pages[j / 3] = page
    const u = (sides[j] = edge(a, b)),
      v = (sides[j + 1] = edge(b, c)),
      w = (sides[j + 2] = edge(c, a))
    local[page] += 3 * (1 + Number(!!u) + Number(!!v) + Number(!!w))
    const t = page * 6
    for (let f = j; f < j + 3; f++) {
      const q = indices[f] * 3
      for (let d = 0; d < 3; d++) {
        bounds[t + d] = Math.min(bounds[t + d], p[q + d])
        bounds[t + 3 + d] = Math.max(bounds[t + 3 + d], p[q + d])
      }
    }
  }
  for (let t = 0; t < num; t++) {
    starts[t + 1] = starts[t] + local[t]
    local[t] = starts[t]
    bounds[6 * t + 1] -= maxCorrection + 1
    bounds[6 * t + 4] += maxCorrection + 1
  }
  let faces = new Uint32Array(starts[num])
  let next = 0
  function emit(a: number, b: number, c: number) {
    faces[next++] = a
    faces[next++] = b
    faces[next++] = c
  }
  // One split on AB, or two on AB and BC. Choose the shorter diagonal
  // of the leftover quadrilateral so an elongated cell produces no spikes.
  function fan(a: number, b: number, c: number, u: number, v: number) {
    if (!v) {
      emit(a, u, c)
      emit(u, b, c)
      return
    }
    emit(u, b, v)
    const av =
      sq(points[a * stride] - points[v * stride]) + sq(points[a * stride + 2] - points[v * stride + 2])
    const uc =
      sq(points[u * stride] - points[c * stride]) + sq(points[u * stride + 2] - points[c * stride + 2])
    if (av < uc) {
      emit(a, u, v)
      emit(a, v, c)
    } else {
      emit(a, u, c)
      emit(u, v, c)
    }
  }
  for (let j = 0; j < indices.length; j += 3) {
    const a = indices[j],
      b = indices[j + 1],
      c = indices[j + 2]
    const u = sides[j],
      v = sides[j + 1],
      w = sides[j + 2]
    const page = pages[j / 3]
    next = local[page]
    split(a, b, c, u, v, w)
    local[page] = next
  }
  function split(a: number, b: number, c: number, u: number, v: number, w: number) {
    if (!u && !v && !w) emit(a, b, c)
    else if (u && v && w) {
      emit(a, u, w)
      emit(u, b, v)
      emit(w, v, c)
      emit(u, v, w)
    } else if (u && !w) fan(a, b, c, u, v)
    else if (v && !u) fan(b, c, a, v, w)
    else fan(c, a, b, w, u)
  }
  function quarter(a: number, b: number) {
    if (b < a) {
      const t = a
      a = b
      b = t
    }
    if (a >= lattice || b < vertices) return 0
    const k = ends[b - vertices] - 1
    if (k < 0) return 0
    const start = Math.floor(k / 3),
      end = start + (k % 3 === 0 ? 1 : k % 3 === 1 ? n : n - 1)
    return a === start ? quarters[k] : a === end ? quarters[k] + 1 : 0
  }
  if (extra) {
    const original = faces
    faces = new Uint32Array(original.length + extra)
    next = 0
    for (let page = 0; page < num; page++) {
      const from = starts[page],
        to = starts[page + 1]
      starts[page] = next
      for (let j = from; j < to; j += 3) {
        const a = original[j],
          b = original[j + 1],
          c = original[j + 2]
        split(a, b, c, quarter(a, b), quarter(b, c), quarter(c, a))
      }
    }
    if (next > faces.length) return
    starts[num] = next
    faces = faces.subarray(0, next)
  }
  return { points, faces, starts, bounds }
}
