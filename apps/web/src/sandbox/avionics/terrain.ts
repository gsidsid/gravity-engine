import { chartPalette, type TerrainPalette } from './terrainPalette.ts'
import { clamp } from '../simulation/frames.ts'
import { elevation, soundingAt, type Elevations, type Sounding } from '../simulation/relief.ts'
import type { Triple } from '../simulation/schema.ts'
import { obstacleAt, structures, type SitePlan, type UrbanLot } from '../simulation/sites.ts'
import { address, building, capitalBoxes, type Address, type Capital, type Ward } from '../urban/chart.ts'
import { divisions, maxRange, type Metric } from '../maneuver/lens.ts'

export type Survey = Metric & {
  // Origin and range are metres. Texture coordinates are pixel centres.
  origin: Triple
  x: number
  y: number
  width: number
  height: number
  radius: number
  interval: number
  observer?: Triple
}

export function contourInterval(factor: number) {
  return divisions(Math.max(0.2, 4.5 / factor))
}

// Inverse of the horizontal chart projection, including the dimension
// lost in a 2D pointer. Depth is measured towards the observer, in metres.
export function unproject(view: Survey, x: number, y: number, depth: number): Triple {
  const u = (x - view.x) / view.factor,
    v = (y - view.y) / view.factor
  const a = Math.sin(view.az),
    b = Math.cos(view.az)
  const rise = Math.sin(view.el),
    down = Math.cos(view.el)
  const along = rise * v + down * depth
  return [
    view.origin[0] + b * u + a * along,
    view.origin[1] + rise * depth - down * v,
    view.origin[2] - a * u + b * along,
  ]
}

type Vertex = { x: number; y: number; d: number; h: number; inside: boolean }
type Face = 'terrain' | 'sea' | 'deck'

// City addresses have range-dependent silhouettes, but a port's central
// facilities and outlying stations never change. Keep the two static runs
// on the same sides of the capital in the depth pass as in structures().
function envelopes(plan: SitePlan) {
  const values: number[] = []
  for (const { base, block: [x, z, u, v, h] } of structures(plan))
    values.push(x, z, base, base + h, u, v)
  return Float64Array.from(values)
}
const returns = new WeakMap<SitePlan, { before: Float64Array; after: Float64Array }>()
function echoes(plan: SitePlan) {
  const cached = returns.get(plan)
  if (cached) return cached
  const { version, theme, base, central, districts, halls } = plan
  const center: SitePlan = { version, theme, base, central: [], districts: [], roads: [] }
  const result = {
    before: envelopes({ ...center, central, districts, halls }),
    after: envelopes({ ...plan, ...center, services: undefined, halls: undefined, capital: undefined }),
  }
  returns.set(plan, result)
  return result
}

// Retain just the ordinary wards visited by the previous scan. A turn or
// a crossing of the 5 km skyline band can replace that set immediately.
const streets = new WeakMap<Capital, Map<Ward, Float64Array>>()
function houses(city: Capital, ward: Ward) {
  const first = ward[8], count = ward[9]
  const data = new Float64Array(6 * count)
  const row: Address = [0, 0, 0, 0, 0, 0, 0, 0]
  const lot: UrbanLot = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]
  for (let i = 0; i < count; i++) {
    const box = building(ward, address(city, first + i, row), lot)
    const c = Math.abs(box[6]), s = Math.abs(box[7]), k = i * 6
    data[k] = box[0]
    data[k + 1] = box[1]
    data[k + 2] = box[4]
    data[k + 3] = box[4] + box[5]
    data[k + 4] = c * box[2] + s * box[3]
    data[k + 5] = s * box[2] + c * box[3]
  }
  return data
}

// Reject complete tiles in world space before projecting vertices. The
// incoming survey buffers are immutable, so compute height bounds once.
const block = 16
const limits = new WeakMap<Elevations, Float32Array>()
function bounds(source: Elevations) {
  const ready = limits.get(source)
  if (ready) return ready
  const w = source.east.length,
    h = source.south.length
  const result = new Float32Array(2 * Math.ceil((w - 1) / block) * Math.ceil((h - 1) / block))
  let k = 0
  for (let z = 0; z < h - 1; z += block) {
    for (let x = 0; x < w - 1; x += block) {
      let low = Infinity,
        high = -Infinity
      for (let row = z; row <= z + block && row < h; row++)
        for (let col = x; col <= x + block && col < w; col++) {
          const value = source.vertices[4 * (col + row * w)]
          low = Math.min(low, value)
          high = Math.max(high, value)
        }
      result[k++] = low
      result[k++] = high
    }
  }
  limits.set(source, result)
  return result
}

// Omit subpixel samples only. Adjacent tiles always share their edges.
function tiles(axis: Float64Array, pitch: number) {
  const result: number[][] = []
  for (let i = 0; i < axis.length - 1; i += block) {
    const group = [i]
    const end = Math.min(axis.length - 1, i + block)
    for (let j = i + 1; j < end; j++)
      if (axis[j] - axis[group[group.length - 1]] > pitch && axis[end] - axis[j] > pitch * 0.5)
        group.push(j)
    group.push(end)
    result.push(group)
  }
  return result
}

/**
 * Rasterize the survey's actual, nonuniform triangles. One depth value per
 * pixel serves all three consumers: hidden contours, the predicted path and
 * the landing picker. A cached plate in view/contours.ts absorbs translation.
 * This uses the existing 2D canvas, requiring no additional GPU surface.
 */
export function renderSurvey(
  view: Survey,
  map: Sounding,
  image: Uint8ClampedArray,
  depth: Float32Array,
  colors: TerrainPalette = chartPalette,
) {
  const {
    width,
    height,
    interval,
    factor,
    radius,
    origin: [cx, cy, cz],
  } = view
  const c = Math.cos(view.az),
    s = Math.sin(view.az)
  const absC = Math.abs(c),
    absS = Math.abs(s)
  const rise = Math.sin(view.el),
    down = Math.cos(view.el)
  const sea = map.sea ?? -Infinity
  const [rLine, gLine, bLine] = colors.contour
  const metres = 1 / factor
  const extent = Math.min(width, height) * metres * 0.44
  const radiusSquared = radius * radius
  const [sx, , sz] = view.observer ?? view.origin
  const shiftX = c * (cx - sx) - s * (cz - sz),
    shiftZ = s * (cx - sx) + c * (cz - sz)
  image.fill(0)
  depth.fill(-Infinity)

  // In a true side elevation, distant mountains would mask the entire
  // flight. Draw the terrain section through the ship on the selected axis.
  if (rise < 0.001) {
    for (let x = 0; x < width; x++) {
      const u = (x + 0.5 - view.x) * metres
      if ((u + shiftX) ** 2 + shiftZ ** 2 > radiusSquared) continue
      const east = cx + c * u,
        south = cz - s * u
      let h = soundingAt(map, east, south)
      if (!Number.isFinite(h) && map.regional) h = elevation(map.regional, east, south)
      if (!Number.isFinite(h)) continue
      const top = Math.max(h, sea, obstacleAt(map.site, east, south))
      const y0 = Math.round(view.y - factor * (top - cy))
      const [r, g, b] = top === sea ? colors.water : colors.section
      for (let y = Math.max(0, y0); y < height; y++) {
        const k = y * width + x
        const z = (cy - (y + 0.5 - view.y) * metres) / interval
        const line = y - y0 < 2 ? 1 : Math.abs(z - Math.round(z)) * factor * interval < 0.6 ? 0.2 : 0
        depth[k] = 0
        image[4 * k] = r + (rLine - r) * line
        image[4 * k + 1] = g + (gLine - g) * line
        image[4 * k + 2] = b + (bLine - b) * line
        image[4 * k + 3] = 206 + 49 * line
      }
    }
    return
  }

  const vertex = (): Vertex => ({ x: 0, y: 0, d: 0, h: 0, inside: false })
  function project(east: number, h: number, south: number, out: Vertex) {
    const x = east - cx,
      y = h - cy,
      z = south - cz
    const forward = s * x + c * z
    out.x = view.x + factor * (c * x - s * z)
    out.y = view.y + factor * (rise * forward - down * y)
    out.d = down * forward + rise * y
    out.h = h
    out.inside = (east - sx) ** 2 + (south - sz) ** 2 < 0.88 * radiusSquared
  }

  // The same half-open spans and depth interpolation as terrain. Roofs and
  // walls never carry contours or a survey cut, so keep their many tiny
  // triangles out of the slope and coastline calculations.
  function structure(a: Vertex, b: Vertex, q: Vertex, color: TerrainPalette['wall']) {
    if ((a.x < 0 && b.x < 0 && q.x < 0) || (a.x > width && b.x > width && q.x > width)) return
    const first = Math.max(0, Math.ceil(Math.min(a.y, b.y, q.y) - 0.5))
    const end = Math.min(height, Math.ceil(Math.max(a.y, b.y, q.y) - 0.5))
    if (first >= end) return
    const ax = b.x - a.x,
      ay = b.y - a.y,
      bx = q.x - a.x,
      by = q.y - a.y
    const area = ax * by - bx * ay
    if (Math.abs(area) < 0.00001) return
    const ddx = ((b.d - a.d) * by - (q.d - a.d) * ay) / area
    const ddy = ((q.d - a.d) * ax - (b.d - a.d) * bx) / area
    const dx = ax / ay,
      ex = bx / by,
      fx = (q.x - b.x) / (q.y - b.y)
    const inside = a.inside && b.inside && q.inside
    const lightStep = (0.42 * ddx) / extent
    for (let row = first; row < end; row++) {
      const y = row + 0.5
      const ab = a.y > y !== b.y > y,
        aq = a.y > y !== q.y > y
      const x1 = ab ? a.x + dx * (y - a.y) : b.x + fx * (y - b.y)
      const x2 = aq ? a.x + ex * (y - a.y) : b.x + fx * (y - b.y)
      const start = Math.max(0, Math.ceil(Math.min(x1, x2) - 0.5))
      const stop = Math.min(width, Math.ceil(Math.max(x1, x2) - 0.5))
      if (start >= stop) continue
      const v = (y - view.y) * metres
      let d = a.d + ddy * (y - a.y) + ddx * (start + 0.5 - a.x)
      let fade = 0.8 + (0.42 * d) / extent
      for (let x = start, k = start + row * width; x < stop; x++, k++, d += ddx, fade += lightStep) {
        if (d <= depth[k]) continue
        let alpha = 202
        if (!inside) {
          const u = (x + 0.5 - view.x) * metres,
            along = rise * v + down * d
          const range = (u + shiftX) ** 2 + (along + shiftZ) ** 2
          if (range > radiusSquared) continue
          alpha *= clamp(9 * (1 - range / radiusSquared))
        }
        const light = 0.55 + 0.45 * clamp(fade)
        depth[k] = d
        const j = 4 * k
        image[j] = color[0] * light
        image[j + 1] = color[1] * light
        image[j + 2] = color[2] * light
        image[j + 3] = alpha
      }
    }
  }
  let cut: Elevations | undefined
  function triangle(a: Vertex, b: Vertex, q: Vertex, face: Face, grade = 0, light = 0, surveyed = 0) {
    if ((a.x < 0 && b.x < 0 && q.x < 0) || (a.x > width && b.x > width && q.x > width)) return
    const first = Math.max(0, Math.ceil(Math.min(a.y, b.y, q.y) - 0.5))
    const end = Math.min(height, Math.ceil(Math.max(a.y, b.y, q.y) - 0.5))
    if (first >= end) return
    const ax = b.x - a.x,
      ay = b.y - a.y,
      bx = q.x - a.x,
      by = q.y - a.y
    const area = ax * by - bx * ay
    if (Math.abs(area) < 0.00001 || (area < 0 && face === 'terrain')) return
    const ddx = ((b.d - a.d) * by - (q.d - a.d) * ay) / area
    const ddy = ((q.d - a.d) * ax - (b.d - a.d) * bx) / area
    // Derivatives in screen space keep the lines roughly a pixel wide.
    // Minor intervals disappear on steep, nearly edge-on facets first.
    const slope = Math.sqrt((rise * ddx) ** 2 + (rise * ddy - down * metres) ** 2)
    const spacing = interval / Math.max(0.000001, slope)
    const minor = clamp((spacing - 2) / 5),
      major = clamp((spacing * 5 - 2) / 6)
    const land = face === 'terrain',
      wet = face === 'sea'
    // Green is a slope hint, not clearance. Avoid suggesting landing sites
    // on water, rooftops or the coarse regional survey.
    const flat = land ? surveyed * clamp((0.15 - grade) * 14) : 0
    const base = wet ? colors.water : face === 'deck' ? colors.deck : colors.shadow
    const lit = land ? clamp(0.42 + 0.58 * light) * (1 - flat) : 0
    const red = base[0] + (colors.sunlit[0] - base[0]) * lit + (colors.gentle[0] - base[0]) * flat
    const green = base[1] + (colors.sunlit[1] - base[1]) * lit + (colors.gentle[1] - base[1]) * flat
    const blue = base[2] + (colors.sunlit[2] - base[2]) * lit + (colors.gentle[2] - base[2]) * flat
    const dx = ax / ay,
      ex = bx / by,
      fx = (q.x - b.x) / (q.y - b.y)
    const east = cut?.east,
      south = cut?.south
    const inside = a.inside && b.inside && q.inside
    const constant = slope < 0.000001
    const local = !cut && inside && constant
    const coast = sea > -Infinity && land && slope > 0.000001
    const contours = land && slope > 0.000001 && (major > 0 || minor > 0)
    const lightStep = (0.42 * ddx) / extent
    for (let row = first; row < end; row++) {
      // Half-open intersections make the shared diagonal cover each
      // pixel once, including horizontal edges and rays through a vertex.
      const y = row + 0.5
      const ab = a.y > y !== b.y > y,
        aq = a.y > y !== q.y > y
      const x1 = ab ? a.x + dx * (y - a.y) : b.x + fx * (y - b.y)
      const x2 = aq ? a.x + ex * (y - a.y) : b.x + fx * (y - b.y)
      const start = Math.max(0, Math.ceil(Math.min(x1, x2) - 0.5))
      const stop = Math.min(width, Math.ceil(Math.max(x1, x2) - 0.5))
      if (start >= stop) continue
      const v = (y - view.y) * metres,
        heightAtZero = cy - down * v
      let d = a.d + ddy * (y - a.y) + ddx * (start + 0.5 - a.x)
      if (local) {
        // Level flats, decks and open water cover entire rows. The depth
        // and tint are constant across a horizontal row of such a face.
        const light = 0.55 + 0.45 * clamp(0.8 + (0.42 * d) / extent)
        const r = red * light,
          g = green * light,
          b = blue * light
        for (let x = start, k = start + row * width; x < stop; x++, k++) {
          if (d <= depth[k]) continue
          depth[k] = d
          const j = 4 * k
          image[j] = r
          image[j + 1] = g
          image[j + 2] = b
          image[j + 3] = 202
        }
        continue
      }
      let fade = 0.8 + (0.42 * d) / extent
      for (let x = start, k = start + row * width; x < stop; x++, k++, d += ddx, fade += lightStep) {
        if (d <= depth[k]) continue
        let taper = 1
        if (!inside || cut) {
          const u = (x + 0.5 - view.x) * metres,
            along = rise * v + down * d
          if (!inside) {
            const range = (u + shiftX) ** 2 + (along + shiftZ) ** 2
            if (range > radiusSquared) continue
            taper = clamp(9 * (1 - range / radiusSquared))
          }
          if (east && south) {
            const e = cx + c * u + s * along,
              z = cz - s * u + c * along
            if (
              e >= east[0] &&
              e <= east[east.length - 1] &&
              z >= south[0] &&
              z <= south[south.length - 1]
            )
              continue
          }
        }
        let ink = 0
        if (contours || coast) {
          const h = heightAtZero + rise * d
          if (contours) {
            const n = h / interval,
              closest = Math.round(n)
            const away = Math.abs(n - closest) * spacing
            if (away < 1.26)
              ink = closest % 5 === 0 ? major * clamp(1.26 - away) : minor * 0.73 * clamp(0.99 - away)
          }
          if (coast) ink = Math.max(ink, clamp(1.45 - Math.abs(h - sea) / slope))
        }
        const light = 0.55 + 0.45 * clamp(fade)
        depth[k] = d
        const j = 4 * k
        image[j] = (red + (rLine - red) * ink) * light
        image[j + 1] = (green + (gLine - green) * ink) * light
        image[j + 2] = (blue + (bLine - blue) * ink) * light
        image[j + 3] = (202 + 53 * ink) * taper
      }
    }
  }

  function layer(source: Elevations, finer?: Elevations) {
    const { east, south, vertices } = source
    if (!east.length || !south.length) return
    const pitch = (width < 640 ? 3 : 2.25) * metres
    const columns = tiles(east, pitch)
    const rows = tiles(south, pitch)
    // A new landing patch can arrive on every scan. Its 257² samples
    // collapse to a handful of knots on a flight display. Project those
    // directly instead of reading the whole patch just to reject rows.
    const extents = source === map.detail ? undefined : bounds(source)
    function soil(a: Vertex, b: Vertex, q: Vertex, dx: number, dz: number) {
      if (
        (a.x < 0 && b.x < 0 && q.x < 0) ||
        (a.x > width && b.x > width && q.x > width) ||
        (a.y < 0 && b.y < 0 && q.y < 0) ||
        (a.y > height && b.y > height && q.y > height)
      )
        return
      const gx = (b.h - a.h) / dx,
        gz = (q.h - a.h) / dz
      const grade = Math.sqrt(gx * gx + gz * gz)
      // Fixed north-west illumination makes ridges readable as the
      // instrument turns. No vertical exaggeration of shape or flight.
      const light = clamp(
        2 * ((0.7 + 0.57 * gx + 0.4 * gz) / Math.sqrt(1 + grade * grade) - 0.5),
        -0.68,
        1,
      )
      triangle(
        a,
        b,
        q,
        'terrain',
        grade,
        light,
        source === map.regional ? 0 : clamp((200 - Math.max(Math.abs(dx), Math.abs(dz))) / 110),
      )
    }
    // Keep the preceding strip only until both triangles of the next
    // strip have read its corners.
    const lines = [Array.from({ length: block + 1 }, vertex), Array.from({ length: block + 1 }, vertex)]
    let k = -2
    for (const group of rows) {
      const z0 = south[group[0]],
        z1 = south[group[group.length - 1]]
      const v = (z1 - z0) * 0.5,
        z = z0 + v - cz
      for (const cols of columns) {
        k += 2
        const x0 = east[cols[0]],
          x1 = east[cols[cols.length - 1]]
        const u = (x1 - x0) * 0.5,
          x = x0 + u - cx
        // Clamp the observer to the nearest point in this axis-aligned
        // block. Reject whole corners of the square outside the scan.
        const ex = Math.max(0, Math.abs(x + cx - sx) - u)
        const ez = Math.max(0, Math.abs(z + cz - sz) - v)
        if (ex * ex + ez * ez > (radius + 1) ** 2) continue
        const left = view.x + factor * (c * x - s * z)
        const half = factor * (absC * u + absS * v)
        if (left < -half || left > width + half) continue
        if (half < .5 && Math.ceil(left - half - .500001) + .5 > left + half + .000001) continue
        if (extents) {
          const low = extents[k], high = extents[k + 1]
          const top = view.y + factor * (rise * (s * x + c * z) - down * ((low + high) * 0.5 - cy))
          const pad = factor * (rise * (absS * u + absC * v) + down * (high - low) * 0.5)
          if (top < -pad - 2 || top > height + pad + 2) continue
        }
        cut = undefined
        if (finer) {
          const maxX = finer.east[finer.east.length - 1],
            maxZ = finer.south[finer.south.length - 1]
          if (x0 >= finer.east[0] && x1 <= maxX && z0 >= finer.south[0] && z1 <= maxZ) continue
          if (x1 >= finer.east[0] && x0 <= maxX && z1 >= finer.south[0] && z0 <= maxZ) cut = finer
        }
        let previous: Vertex[] | undefined
        for (let j = 0; j < group.length; j++) {
          const row = group[j],
            z = south[row]
          const line = lines[j & 1]
          for (let jx = 0; jx < cols.length; jx++) {
            const i = cols[jx]
            const h = vertices[4 * (i + east.length * row)]
            project(east[i], map.range ? Math.max(0, h) : h, z, line[jx])
          }
          if (previous) {
            const dz = z - south[group[j - 1]]
            for (let i = 1; i < cols.length; i++) {
              const a = previous[i - 1],
                b = previous[i],
                q = line[i - 1],
                r = line[i]
              const dx = east[cols[i]] - east[cols[i - 1]]
              if (!a.inside && !r.inside) {
                const nearX = Math.max(0, east[cols[i - 1]] - sx, sx - east[cols[i]])
                const nearZ = Math.max(0, south[group[j - 1]] - sz, sz - z)
                if (nearX * nearX + nearZ * nearZ > (radius + 1) ** 2) continue
              }
              soil(a, b, q, dx, dz)
              soil(r, q, b, -dx, -dz)
            }
          }
          previous = line
        }
      }
    }
  }
  if (map.regional && radius === maxRange) layer(map.regional, map.base)
  layer(map.base, map.detail)
  if (map.detail) layer(map.detail)
  cut = undefined

  const roof = Array.from({ length: 8 }, vertex),
    feet = Array.from({ length: 8 }, vertex)
  // A tiny upright return still has a roof and two visible walls. At
  // each sample column, intersect the east and south intervals with
  // the bearing. Elevation splits that chord into a roof and a wall.
  // Keep the general scan converter for clipped, grazing and edge ties.
  const chords = new Float64Array(4 * 8)
  const highlight = 0.42 / extent
  function prism(first: number, end: number, middle: number, along: number,
    base: number, top: number, u: number, v: number) {
    const y = view.y + factor * (rise * along - down * (top - cy)) - .5
    const tall = factor * down * (top - base)
    const pitch = rise * factor
    const east = u / absS, south = v / absC
    for (let x = first, k = 0; x < end; x++, k += 4) {
      const lateral = (x + .5 - middle) * metres
      const a = -c * lateral / s, b = s * lateral / c
      const near = Math.max(a - east, b - south), far = Math.min(a + east, b + south)
      if (far - near < .00001) return false
      const back = y + pitch * near, seam = y + pitch * far, front = seam + tall
      if (Math.abs(back - Math.round(back)) < 1e-6 ||
        Math.abs(seam - Math.round(seam)) < 1e-6 || Math.abs(front - Math.round(front)) < 1e-6) return false
      chords[k] = Math.max(0, Math.ceil(back))
      chords[k + 1] = Math.ceil(seam)
      chords[k + 2] = Math.min(height, Math.ceil(front))
      chords[k + 3] = along + far
    }
    for (let x = first, k = 0; x < end; x++, k += 4) {
      const seam = chords[k + 1], limit = chords[k + 2]
      for (let row = chords[k], i = row * width + x; row < limit; row++, i += width) {
        const y = (row + .5 - view.y) * metres, roof = row < seam
        const d = roof ? (top - cy + down * y) / rise : (chords[k + 3] - rise * y) / down
        if (d <= depth[i]) continue
        depth[i] = d
        const color = roof ? colors.rooftop : colors.wall
        const light = .55 + .45 * clamp(.8 + d * highlight)
        image[i * 4] = color[0] * light
        image[i * 4 + 1] = color[1] * light
        image[i * 4 + 2] = color[2] * light
        image[i * 4 + 3] = 202
      }
    }
    return true
  }

  function slab(
    x: number,
    z: number,
    base: number,
    top: number,
    u: number,
    v: number,
    bevel: number,
    face: 'sea' | 'deck' | 'roof',
    cos = 1,
    sin = 0,
  ) {
    if (Math.abs(x - sx) > radius + u + v || Math.abs(z - sz) > radius + v + u) return
    if (!bevel && cos === 1 && sin === 0 && face === 'roof') {
      // A narrow return can fall entirely between two pixel centres.
      // Leave a small rounding margin on both sides of the interval.
      const middle = view.x + factor * (c * (x - cx) - s * (z - cz))
      const half = factor * (absC * u + absS * v) + 1e-6
      const start = Math.max(0, Math.ceil(middle - half - 0.5))
      if (start >= width || start + 0.5 > middle + half) return
      const dx = Math.max(0, Math.abs(x - sx) - u)
      const dz = Math.max(0, Math.abs(z - sz) - v)
      if (dx * dx + dz * dz > (radius + 1) ** 2) return
      const vertical =
        view.y + factor * (rise * (s * (x - cx) + c * (z - cz)) - down * ((top + base) * 0.5 - cy))
      const pad =
        factor * (Math.abs(rise) * (absS * u + absC * v) + Math.abs(down * (top - base)) * 0.5) + 1e-6
      const first = Math.max(0, Math.ceil(vertical - pad - 0.5))
      if (first >= height || first + 0.5 > vertical + pad) return
      const stop = Math.min(width, Math.ceil(middle + half - .5))
      if (stop - start <= 8 && down > .01 && rise > .01 && Math.min(absS, absC) > .01 &&
        4 * u * v * rise * factor ** 2 > .00002 &&
        2 * Math.min(u * absC, v * absS) * (top - base) * down * factor ** 2 > .00002 &&
        (Math.abs(x - sx) + u) ** 2 + (Math.abs(z - sz) + v) ** 2 < .88 * radiusSquared &&
        prism(start, stop, middle, s * (x - cx) + c * (z - cz), base, top, u, v)) return
    }
    // Reuse the same corners for the thousands of rectangular returns
    // a fast approach brings into view. A bevel adds a vertex on each side.
    const count = bevel ? 8 : 4
    function corner(k: number, i: number, j: number) {
      const east = x + i * cos + j * sin,
        south = z + j * cos - i * sin
      const dx = east - cx,
        dz = south - cz
      const forward = s * dx + c * dz
      const upper = roof[k],
        lower = feet[k]
      upper.x = lower.x = view.x + factor * (c * dx - s * dz)
      upper.inside = lower.inside = (east - sx) ** 2 + (south - sz) ** 2 < 0.88 * radiusSquared
      upper.y = view.y + factor * (rise * forward - down * (top - cy))
      upper.d = down * forward + rise * (top - cy)
      if (top !== base) {
        lower.y = view.y + factor * (rise * forward - down * (base - cy))
        lower.d = down * forward + rise * (base - cy)
      }
    }
    if (bevel) {
      corner(0, -u + bevel, -v)
      corner(1, u - bevel, -v)
      corner(2, u, -v + bevel)
      corner(3, u, v - bevel)
      corner(4, u - bevel, v)
      corner(5, -u + bevel, v)
      corner(6, -u, v - bevel)
      corner(7, -u, -v + bevel)
    } else {
      corner(0, -u, -v)
      corner(1, u, -v)
      corner(2, u, v)
      corner(3, -u, v)
    }
    for (let i = 1; i + 1 < count; i++) {
      if (face === 'roof') structure(roof[0], roof[i], roof[i + 1], colors.rooftop)
      else triangle(roof[0], roof[i], roof[i + 1], face)
    }
    if (top === base) return
    // In an intact convex return, the roof and nearer walls hide every
    // rear wall. Keep the back when the scanner cuts the prism open or a
    // very thin face might be rejected by the triangle area guard.
    const closed = face === 'roof' && !bevel && top > base &&
      roof[0].inside && roof[1].inside && roof[2].inside && roof[3].inside &&
      4 * u * v * rise * factor * factor > .00002 &&
      Math.min(Math.abs(roof[1].x - roof[0].x), Math.abs(roof[2].x - roof[1].x)) *
        (top - base) * down * factor > .00002
    for (let i = 0; i < count; i++) {
      const j = (i + 1) % count
      // A vertical edge projects to a single x. Both triangles of this
      // wall therefore span the very same columns.
      const left = roof[i].x,
        right = roof[j].x
      if (closed && left < right) continue
      if (Math.ceil(Math.min(left, right) - 0.500001) + 0.5 > Math.max(left, right) + 1e-6) continue
      structure(feet[i], feet[j], roof[i], colors.wall)
      structure(roof[i], feet[j], roof[j], colors.wall)
    }
  }
  if (map.sea !== undefined) slab(sx, sz, sea, sea, radius, radius, 0, 'sea')
  if (map.site) chart(map.site)
  function chart(site: SitePlan) {
    for (const [x, z, u, v, bevel, rise] of site.terraces ?? [])
      slab(x, z, site.base, site.base + rise, u, v, bevel, 'deck')
    // Use oriented equipment from the blueprint. Its axis-aligned
    // envelope would incorrectly block a landing beside a diagonal cart.
    for (const [x, z, u, v, y, h, cos, sin] of site.services ?? [])
      slab(x, z, site.base + y, site.base + y + h, u, v, 0, 'roof', cos, sin)
    function fixed(rows: Float64Array) {
      for (let k = 0; k < rows.length; k += 6)
        slab(rows[k], rows[k + 1], rows[k + 2], rows[k + 3], rows[k + 4], rows[k + 5], 0, 'roof')
    }
    const { before, after } = echoes(site)
    fixed(before)
    if (site.capital) {
      const city = site.capital, prior = streets.get(city)
      const current = new Map<Ward, Float64Array>()
      for (const { box, ward } of capitalBoxes(city, false, { x: sx, z: sz, radius }, 'radar')) {
        // Identical axis-aligned envelope to structures(), kept between
        // the district halls and the outlying station lots.
        const c = Math.abs(box[6]),
          s = Math.abs(box[7])
        const u = c * box[2] + s * box[3],
          v = s * box[2] + c * box[3]
        slab(box[0], box[1], box[4], box[4] + box[5], u, v, 0, 'roof')
        if (ward && ward[9]) {
          const rows = prior?.get(ward) ?? houses(city, ward)
          current.set(ward, rows)
          fixed(rows)
        }
      }
      streets.set(city, current)
    }
    fixed(after)
  }
}
