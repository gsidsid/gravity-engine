import { quads, reach, receivers, type Direction, type Atlas, type Tile } from './atlas.ts'

export type Caster = {
  pos: ArrayLike<number>
  idx: ArrayLike<number>
  matrix: Float32Array
}

// Chart coordinates change only when the world changes, as does the
// reference direction in a surface flight. Project the shared structural
// triangles once per light direction. A viaduct or a projecting roof can
// shade its neighbour without an imaginary solid prism under the span.
function draw(grid: Float32Array, size: number, points: Float32Array, indices: ArrayLike<number>) {
  for (let i = 0; i < indices.length; i += 3) {
    let a = indices[i] * 3,
      b = indices[i + 1] * 3,
      c = indices[i + 2] * 3
    if (points[b + 1] < points[a + 1]) {
      const s = a
      a = b
      b = s
    }
    if (points[c + 1] < points[b + 1]) {
      const s = b
      b = c
      c = s
    }
    if (points[b + 1] < points[a + 1]) {
      const s = a
      a = b
      b = s
    }

    const ax = points[a],
      ay = points[a + 1],
      az = points[a + 2]
    const dx = points[c] - ax,
      dy = points[c + 1] - ay,
      dz = points[c + 2] - az
    const bx = points[b],
      by = points[b + 1],
      bz = points[b + 2]
    const area = (bx - ax) * dy - (by - ay) * dx
    if (Math.abs(area) < 0.0001) continue
    const sx = dx / dy,
      sz = dz / dy
    const gradient = ((bz - az) * dy - (by - ay) * dz) / area
    const first = Math.max(0, Math.ceil(ay)),
      last = Math.min(size - 1, Math.floor(points[c + 1]))
    const above = by > ay ? (bx - ax) / (by - ay) : 0
    const below = points[c + 1] > by ? (points[c] - bx) / (points[c + 1] - by) : 0
    for (let y = first; y <= last; y++) {
      const x0 = ax + sx * (y - ay)
      const x1 = y < by || by === points[c + 1] ? ax + above * (y - ay) : bx + below * (y - by)
      const left = Math.max(0, Math.ceil(Math.min(x0, x1)))
      const right = Math.min(size - 1, Math.floor(Math.max(x0, x1)))
      let depth = az + sz * (y - ay) + gradient * (left - x0)
      for (let k = left + y * size, end = right + y * size; k <= end; k++, depth += gradient)
        if (depth > grid[k]) grid[k] = depth
    }
  }
}

// At ground level integrate the visible hemisphere over eight directions.
// The angular height of a neighbour removes more incident skylight in a
// narrow gap than the same roof does across a street. The second channel
// is the approximate distance from the projected footprint in metres.
function exposure(grid: Float32Array, size: number, stepX: number, stepZ: number) {
  const field = new Float32Array(size * size).fill(94.5)
  const diagonal = Math.hypot(stepX, stepZ)
  // Do not treat the first sample on the next row as a neighbour.
  for (let i = 0; i < field.length; i++) if (grid[i] > 1.4) field[i] = 0
  for (const direction of [1, -1]) {
    let i = direction === 1 ? 0 : size * size - 1
    for (let j = 0; j < size; j++)
      for (let x = 0; x < size; x++, i += direction) {
        if (x > 0) field[i] = Math.min(field[i], field[i - direction] + stepX)
        if (j > 0) {
          const k = i - size * direction
          field[i] = Math.min(field[i], field[k] + stepZ)
          if (x > 0) field[i] = Math.min(field[i], field[k - direction] + diagonal)
          if (x < size - 1) field[i] = Math.min(field[i], field[k + direction] + diagonal)
        }
      }
  }
  const horizon = new Float32Array(size * size)
  for (const dx of [-1, 0, 1])
    for (const dz of [-1, 0, 1]) {
      if (!dx && !dz) continue
      const step = dx + size * dz
      const d2 = (dx * stepX) ** 2 + (dz * stepZ) ** 2
      for (let y = 0; y < size; y++)
        for (let x = 0; x < size; x++) {
          const k = y * size + x
          const stopX = dx ? (dx > 0 ? size - 1 - x : x) : size
          const stopZ = dz ? (dz > 0 ? size - 1 - y : y) : size
          const last = Math.min(stopX, stopZ, 31)
          let sky = 0
          for (let p = 1; p <= last; p = p * 2 + 1) {
            const h = grid[k + p * step]
            sky = Math.max(sky, (h * h) / (h * h + p * p * d2))
          }
          horizon[k] += sky * 0.125
        }
    }
  for (let k = 0; k < field.length; k++) {
    const edge = Math.round(field[k] / 1.5)
    field[k] = edge * 64 + Math.round(63 * Math.min(1, horizon[k]))
  }
  return field
}

export function bake(
  sheet: Atlas,
  tile: Tile,
  list: Caster[],
  sun: Direction,
  sky: boolean,
  detail = false,
) {
  const { district: d, height, frame, sky: m } = tile
  const n = detail ? Math.min(sheet.detail, tile.edge * 4) : tile.edge
  const { pixels } = sheet
  const horizontal = Math.hypot(sun.x, sun.z)
  const ux = horizontal ? sun.z / horizontal : 1,
    uz = horizontal ? -sun.x / horizontal : 0
  const vx = uz * sun.y,
    vy = horizontal,
    vz = -ux * sun.y
  // Fit each light axis to the union of occupied volumes. Cutting away
  // unused ground greatly improves resolution on irregular parcels and
  // small service clusters. The guard also covers the embedded footings.
  function axis(x: number, y: number, z: number, range: number, centre: number) {
    let low = Infinity,
      high = -Infinity
    for (const [cx, cz, hx, hz, h] of d.blocks) {
      const mid = x * (cx - d.x) + z * (cz - d.z) + y * (h - 4) * 0.5
      const span = Math.abs(x) * hx + Math.abs(z) * hz + Math.abs(y) * (h + 4) * 0.5
      low = Math.min(low, mid - span)
      high = Math.max(high, mid + span)
    }
    const scale = range / (high - low + 1)
    return [x * scale, y * scale, z * scale, centre - (high + low) * 0.5 * scale]
  }
  const tx = (m - 3) / (2 * d.halfX + 192),
    tz = (m - 3) / (2 * d.halfZ + 192)
  const solarStart = detail ? sheet.end : frame + 6,
    skyStart = frame + 6 + tile.edge ** 2 / 8
  pixels.set(
    [
      d.x,
      d.base,
      d.z,
      reach,
      ...axis(ux, 0, uz, n - 3, (n - 1) * 0.5),
      ...axis(vx, vy, vz, n - 3, (n - 1) * 0.5),
      ...axis(sun.x, sun.y, sun.z, 4080, 2048),
      solarStart,
      n,
      skyStart,
      m,
      tx,
      tz,
      height,
      0,
    ],
    4 * frame,
  )
  const rows = pixels.subarray(4 * frame + 4, 4 * frame + 16)
  const shadows = new Float32Array(n * n)
  const roofs = sky ? new Float32Array(m * m) : undefined
  let capacity = 0
  for (const caster of list) capacity = Math.max(capacity, caster.pos.length)
  const sunView = new Float32Array(capacity)
  const topView = roofs && new Float32Array(capacity)
  for (const { pos, idx, matrix: a } of list) {
    for (let i = 0; i < pos.length; i += 3) {
      const x = pos[i] * a[0] + pos[i + 2] * a[8] + a[12] - d.x
      const y = pos[i + 1] * a[5] + a[13] - d.base
      const z = pos[i] * a[2] + pos[i + 2] * a[10] + a[14] - d.z
      sunView[i] = rows[0] * x + rows[2] * z + rows[3]
      sunView[i + 1] = rows[4] * x + rows[5] * y + rows[6] * z + rows[7]
      sunView[i + 2] = rows[8] * x + rows[9] * y + rows[10] * z + rows[11]
      if (topView) {
        topView[i] = x * tx + (m - 1) * 0.5
        topView[i + 1] = z * tz + (m - 1) * 0.5
        topView[i + 2] = y + 4
      }
    }
    draw(shadows, n, sunView, idx)
    if (roofs && topView) draw(roofs, m, topView, idx)
  }
  for (let i = 0; i < shadows.length; i++) shadows[i] = Math.min(4095, shadows[i])
  quads(pixels, solarStart, n, shadows)
  if (roofs) quads(pixels, skyStart, m, exposure(roofs, m, 1 / tx, 1 / tz))
}

export function lightSurvey(sheet: Atlas, geometry: Caster[][], direction: Direction, sky = true) {
  const len = Math.hypot(direction.x, direction.y, direction.z)
  if (!Number.isFinite(len) || !(len > 0)) throw new RangeError('Invalid light direction')
  const sun = { x: direction.x / len, y: direction.y / len, z: direction.z / len }
  for (const tile of sheet.tiles) bake(sheet, tile, geometry[tile.index], sun, sky)
  receivers(sheet, sun)
  return sun
}
