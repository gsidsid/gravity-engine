import { chartPalette, type TerrainPalette } from '../avionics/terrainPalette.ts'
import { contourInterval, renderSurvey, unproject, type Survey } from '../avionics/terrain.ts'
import { depthScale, maxRange, type Metric } from '../maneuver/lens.ts'
import type { Triple } from '../simulation/schema.ts'
import type { Sounding } from '../simulation/relief.ts'
import { pretty } from '../simulation/schema.ts'
import { legible } from './reader.ts'
import type { Point } from './gizmo.ts'

type Screen = (p: Triple) => Point
type Label = { x: number; y: number; h: number }
export type Relief = {
  interval: number
  hidden: (p: Point) => boolean
  pick: (x: number, y: number) => Triple | undefined
}

// Pin a few elevations to well-separated major contours. Reuse the same
// depth used for occultation so no label belongs to a hidden slope.
function labels(q: Survey, depth: Float32Array) {
  const result: Label[] = []
  const step = 5 * q.interval
  if (q.el < 0.001) return result
  const down = Math.cos(q.el),
    rise = Math.sin(q.el)
  const sx = Math.max(200, q.width / 5),
    sy = Math.max(135, q.height / 4)
  for (let y = 0; y < q.height; y += sy) {
    for (let x = 0; x < q.width; x += sx) {
      let quality = Infinity,
        best: Label | undefined
      for (let j = Math.floor(y + 0.14 * sy); j < Math.min(y + 0.86 * sy, q.height); j += 3) {
        for (let i = Math.floor(x + 0.1 * sx); i < Math.min(x + 0.9 * sx, q.width); i += 3) {
          const k = i + j * q.width
          if (!Number.isFinite(depth[k])) continue
          const h = q.origin[1] - (down * (j + 0.5 - q.y)) / q.factor + rise * depth[k]
          const value = Math.round(h / step) * step
          if (Math.abs(value - h) > 0.012 * step) continue
          const slope = (depth[k + 1] - depth[k]) * rise
          const gradient = (depth[k + q.width] - depth[k]) * rise - down / q.factor
          const grade = Math.hypot(slope, gradient) * q.factor
          if (grade < 0.04 || grade > 1.65) continue
          const score = ((i - x) / sx - 0.5) ** 2 + ((j - y) / sy - 0.5) ** 2
          if (score >= quality) continue
          if (
            result.some((p) =>
              p.h === value
                ? Math.hypot(p.x - i, p.y - j) < q.width * 0.38
                : Math.abs(p.x - i) < 196 && Math.abs(p.y - j) < 136,
            )
          )
            continue
          quality = score
          best = { x: i, y: j, h: value }
        }
      }
      if (best) result.push(best)
    }
  }
  return result
}

type Plate = {
  map: Sounding
  detail: Sounding['detail']
  regional: Sounding['regional']
  view: Survey
  depth: Float32Array
  levels: Label[]
  interactive: boolean
}

export function contours(colors: TerrainPalette = chartPalette) {
  const plate = document.createElement('canvas')
  const ctx = plate.getContext('2d')!
  let cache: Plate | undefined
  function draw(
    c: CanvasRenderingContext2D,
    map: Sounding,
    project: Screen,
    origin: Triple,
    metric: Metric,
    radius: number,
    large: boolean,
    strength: number,
    observer?: Triple,
    interactive = false,
  ): Relief {
    const transform = c.getTransform()
    const w = c.canvas.width / transform.a,
      h = c.canvas.height / transform.d
    const full = radius === maxRange
    const { az, el, factor } = metric
    const interval = contourInterval(factor)
    // Full detail returns on release. During a free-look gesture bound the
    // amount of work per frame independently of the panel's device scale.
    const budget = full ? (interactive ? 180_000 : 1_150_000) : large ? 240_000 : 68_000
    const d = Math.min(1.25, Math.sqrt(budget / Math.max(w * h, 1)))
    const pad = full && !interactive ? 1.14 : 1
    const width = Math.round(w * d * pad),
      height = Math.round(h * d * pad)
    function current(record: Plate) {
      const q = record.view
      if (
        map !== record.map ||
        map.detail !== record.detail ||
        (full && map.regional !== record.regional) ||
        width !== q.width ||
        height !== q.height ||
        q.interval !== interval ||
        az !== q.az ||
        interactive !== record.interactive
      )
        return false
      if (el !== q.el && (full || Math.abs(el - q.el) * radius * factor > 0.33)) return false
      // A translating or zooming orthographic chart needs only a 2D
      // translation and uniform scale until the cached overscan runs out.
      const anchor = project(q.origin),
        scale = factor / q.factor
      const left = anchor.x - q.x * scale,
        top = anchor.y - q.y * scale
      const slack = full ? Math.max(0.5, 0.5 / d) : 4
      if (
        Math.abs(d * scale - 1) > 0.08 ||
        Math.abs(radius / q.radius - 1) > 0.02 ||
        left > slack ||
        top > slack ||
        left + width * scale < w - slack ||
        top + height * scale < h - slack
      )
        return false
      if (el === 0 && (origin[0] !== q.origin[0] || origin[2] !== q.origin[2])) return false
      // Near the scanner boundary the crop follows the aircraft, even
      // while a temporary pan keeps the same hill on screen.
      if (
        observer &&
        q.observer &&
        Math.hypot(observer[0] - origin[0], observer[2] - origin[2]) + Math.hypot(w, h) / factor >
          radius &&
        Math.hypot(observer[0] - q.observer[0], observer[2] - q.observer[2]) * factor > 1
      )
        return false
      if (!full && Math.hypot(origin[0] - q.origin[0], origin[2] - q.origin[2]) * factor > slack)
        return false
      return true
    }
    if (!cache || !current(cache)) {
      if (plate.width !== width || plate.height !== height) {
        plate.width = width
        plate.height = height
      }
      const anchor = project(origin)
      const view: Survey = {
        origin,
        x: anchor.x * d + 0.5 * (width - w * d),
        y: anchor.y * d + 0.5 * (height - h * d),
        az,
        el,
        factor: factor * d,
        width,
        height,
        radius,
        interval,
        observer,
      }
      const depth =
        cache?.depth.length === width * height ? cache.depth : new Float32Array(width * height)
      const image = ctx.createImageData(width, height)
      renderSurvey(view, map, image.data, depth, colors)
      ctx.putImageData(image, 0, 0)
      const levels =
        full && !interactive && w > 660 && h > 420 && map.base.east.length ? labels(view, depth) : []
      cache = { map, detail: map.detail, regional: map.regional, view, levels, depth, interactive }
    }

    const { view: q, depth, levels } = cache
    const anchor = project(q.origin),
      scale = factor / q.factor
    const left = anchor.x - q.x * scale,
      top = anchor.y - q.y * scale
    const sample = (x: number, y: number) => {
      const i = Math.floor((x - left) / scale),
        j = Math.floor((y - top) / scale)
      return i < 0 || j < 0 || i >= width || j >= height ? -Infinity : depth[i + j * width]
    }
    const relief: Relief = {
      interval,
      hidden(p) {
        return sample(p.x, p.y) > (anchor.z - p.z) * depthScale + 1.65 / q.factor
      },
      pick(x, y) {
        let d = sample(x, y)
        if (!Number.isFinite(d) || el === 0) return
        const u = (x - left) / scale,
          v = (y - top) / scale
        const i = Math.floor(u - 0.5),
          j = Math.floor(v - 0.5)
        // Interpolate within a face, never between a wall and the valley
        // beyond. This keeps oblique picks stable at fractional DPI.
        if (i >= 0 && i + 1 < width && j >= 0 && j + 1 < height) {
          const k = i + j * width,
            a = depth[k],
            b = depth[k + 1],
            c = depth[k + width],
            r = depth[k + width + 1]
          if (Math.max(a, b, c, r) - Math.min(a, b, c, r) < 9 / q.factor) {
            const f = u - 0.5 - i,
              g = v - 0.5 - j
            d = (1 - g) * (a * (1 - f) + b * f) + g * (c * (1 - f) + r * f)
          }
        }
        return unproject(q, u, v, d)
      },
    }

    c.save()
    c.globalAlpha = strength
    c.drawImage(plate, left, top, width * scale, height * scale)
    if (levels.length) {
      c.font = legible(10) + 'px "IBM Plex Mono",monospace'
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.lineWidth = 3.5
      c.strokeStyle = colors.elevationHalo
      c.fillStyle = colors.elevation
      for (const level of levels) {
        const x = left + level.x * scale,
          y = top + level.y * scale
        if (x < 32 || x > w - 32 || y < 116 || y > h - 92 || Math.hypot(x - w * 0.5, y - h * 0.5) < 106)
          continue
        const label = pretty(level.h) + ' m'
        c.strokeText(label, x, y)
        c.fillText(label, x, y)
      }
    }
    if (map.range) {
      // The original apron and both rows of approach lights are measured
      // fittings. Draw visible edges only, including over a high foreground.
      c.lineWidth = large ? 1.2 : 0.8
      const [east, , south] = observer ?? origin
      for (const r of [44.3, 40]) {
        let joined = false
        c.beginPath()
        for (let i = 0; i <= 96; i++) {
          const a = (i * Math.PI) / 48
          const x = Math.cos(a) * r,
            z = Math.sin(a) * r
          if (Math.hypot(x - east, z - south) > radius) {
            joined = false
            continue
          }
          const p = project([x, r === 40 ? 0 : 1.14, z])
          if (relief.hidden(p)) {
            joined = false
            continue
          }
          if (joined) c.lineTo(p.x, p.y)
          else c.moveTo(p.x, p.y)
          joined = true
        }
        c.strokeStyle = r === 40 ? colors.pad : colors.apron
        c.stroke()
      }
      c.fillStyle = colors.lamps
      for (const side of [-1, 1])
        for (const row of [-1, 1])
          for (let i = 0; i < 19; i++) {
            const x = side * 17.36,
              z = row * (78 + i * 30)
            if (Math.hypot(x - east, z - south) > radius) continue
            const p = project([x, 1.7, z])
            if (!relief.hidden(p)) c.fillRect(p.x - 1.3, p.y - 0.65, 2.6, 1.3)
          }
    }
    c.restore()
    return relief
  }
  return {
    draw,
    dispose() {
      plate.width = plate.height = 0
      cache = undefined
    },
  }
}
