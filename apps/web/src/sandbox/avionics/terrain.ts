import { chartPalette, type TerrainPalette } from './terrainPalette.ts'
import { clamp } from '../simulation/frames.ts'
import { elevation, soundingAt, type Elevations, type Sounding } from '../simulation/relief.ts'
import type { Triple } from '../simulation/schema.ts'
import { obstacleAt, structures } from '../simulation/sites.ts'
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
type Face = 'terrain' | 'sea' | 'deck' | 'roof' | 'wall'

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
 * This uses the existing 2D canvas, requiring no additional WebGL context.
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

  function project(east: number, h: number, south: number): Vertex {
    const x = east - cx,
      y = h - cy,
      z = south - cz
    const forward = s * x + c * z
    return {
      x: view.x + factor * (c * x - s * z),
      y: view.y + factor * (rise * forward - down * y),
      d: down * forward + rise * y,
      h,
      inside: (east - sx) ** 2 + (south - sz) ** 2 < 0.88 * radiusSquared,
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
    const base = wet
      ? colors.water
      : face === 'wall'
        ? colors.wall
        : face === 'deck'
          ? colors.deck
          : face === 'roof'
            ? colors.rooftop
            : colors.shadow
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
    const local = !east && !south && inside && constant && (wet || face === 'deck' || land)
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
        const u = (x + 0.5 - view.x) * metres,
          along = rise * v + down * d
        const range = inside ? 0 : (u + shiftX) ** 2 + (along + shiftZ) ** 2
        if (range > radiusSquared) continue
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
        const h = heightAtZero + rise * d
        let ink = 0
        if (land && slope > 0.000001) {
          const n = h / interval,
            closest = Math.round(n),
            bold = closest % 5 === 0
          const away = Math.abs(n - closest) * spacing
          ink = bold ? major * clamp(1.26 - away) : minor * 0.73 * clamp(0.99 - away)
          if (sea > -Infinity) ink = Math.max(ink, clamp(1.45 - Math.abs(h - sea) / slope))
        }
        const light = 0.55 + 0.45 * clamp(fade)
        const taper = clamp(9 * (1 - range / radiusSquared))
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
    const extents = bounds(source)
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
    let k = 0
    for (const group of rows) {
      const z0 = south[group[0]],
        z1 = south[group[group.length - 1]]
      const v = (z1 - z0) * 0.5,
        z = z0 + v - cz
      for (const cols of columns) {
        const low = extents[k++],
          high = extents[k++]
        const x0 = east[cols[0]],
          x1 = east[cols[cols.length - 1]]
        const u = (x1 - x0) * 0.5,
          x = x0 + u - cx
        if (Math.abs(x + cx - sx) > radius + u || Math.abs(z + cz - sz) > radius + v) continue
        const left = view.x + factor * (c * x - s * z)
        const half = factor * (Math.abs(c) * u + Math.abs(s) * v)
        if (left < -half || left > width + half) continue
        const top = view.y + factor * (rise * (s * x + c * z) - down * ((low + high) * 0.5 - cy))
        const pad = factor * (rise * (Math.abs(s) * u + Math.abs(c) * v) + down * (high - low) * 0.5)
        if (top < -pad - 2 || top > height + pad + 2) continue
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
          const line = cols.map((i) => {
            const h = vertices[4 * (i + east.length * row)]
            return project(east[i], map.range ? Math.max(0, h) : h, z)
          })
          if (previous) {
            const dz = z - south[group[j - 1]]
            for (let i = 1; i < line.length; i++) {
              const a = previous[i - 1],
                b = previous[i],
                q = line[i - 1],
                r = line[i]
              const dx = east[cols[i]] - east[cols[i - 1]]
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

  function slab(
    x: number,
    z: number,
    base: number,
    top: number,
    u: number,
    v: number,
    bevel: number,
    face: Face,
    cos = 1,
    sin = 0,
  ) {
    if (Math.abs(x - sx) > radius + u + v || Math.abs(z - sz) > radius + v + u) return
    const outline = bevel
      ? [
          [-u + bevel, -v],
          [u - bevel, -v],
          [u, -v + bevel],
          [u, v - bevel],
          [u - bevel, v],
          [-u + bevel, v],
          [-u, v - bevel],
          [-u, -v + bevel],
        ]
      : [
          [-u, -v],
          [u, -v],
          [u, v],
          [-u, v],
        ]
    const corners = (height: number) =>
      outline.map(([i, j]) => project(x + i * cos + j * sin, height, z + j * cos - i * sin))
    const roof = corners(top)
    for (let i = 1; i + 1 < roof.length; i++) triangle(roof[0], roof[i], roof[i + 1], face)
    if (top === base) return
    const feet = corners(base)
    for (let i = 0; i < roof.length; i++) {
      const j = (i + 1) % roof.length
      triangle(feet[i], feet[j], roof[i], 'wall')
      triangle(roof[i], feet[j], roof[j], 'wall')
    }
  }
  if (map.sea !== undefined) slab(sx, sz, sea, sea, radius, radius, 0, 'sea')
  if (map.site) {
    for (const [x, z, u, v, bevel, rise] of map.site.terraces ?? [])
      slab(x, z, map.site.base, map.site.base + rise, u, v, bevel, 'deck')
    // Use oriented equipment from the blueprint. Its axis-aligned
    // envelope would incorrectly block a landing beside a diagonal cart.
    for (const [x, z, u, v, y, h, cos, sin] of map.site.services ?? [])
      slab(x, z, map.site.base + y, map.site.base + y + h, u, v, 0, 'roof', cos, sin)
    for (const {
      base,
      block: [x, z, u, v, h],
    } of structures({ ...map.site, services: undefined },{x:sx,z:sz,radius}))
      slab(x, z, base, base + h, u, v, 0, 'roof')
  }
}
