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
function labels(q: Survey, data: ImageData, depth: Float32Array) {
  const result: Label[] = []
  const step = 5 * q.interval
  if (q.el < .001) return result
  const down = Math.cos(q.el), rise = Math.sin(q.el)
  const sx = Math.max(200, q.width / 5), sy = Math.max(135, q.height / 4)
  for (let y = 0; y < q.height; y += sy) {
    for (let x = 0; x < q.width; x += sx) {
      let quality = Infinity, best: Label | undefined
      for (let j = Math.floor(y + .14 * sy); j < Math.min(y + .86 * sy, q.height); j += 3) {
        for (let i = Math.floor(x + .1 * sx); i < Math.min(x + .9 * sx, q.width); i += 3) {
          const k = i + j * q.width
          if (data.data[k*4] < 82) continue
          const h = q.origin[1] - down * (j + .5 - q.y) / q.factor + rise * depth[k]
          const value = Math.round(h / step) * step
          if (Math.abs(value - h) > .025 * step) continue
          const score = ((i - x) / sx - .5)**2 + ((j - y) / sy - .5)**2
          if (score >= quality) continue
          if (result.some(p => Math.abs(p.x-i)<145 && Math.abs(p.y-j)<125)) continue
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

export function contours() {
  const plate = document.createElement('canvas')
  const ctx = plate.getContext('2d')!
  let cache: Plate | undefined
  function draw(
    c: CanvasRenderingContext2D, map: Sounding, project: Screen, origin: Triple, metric: Metric,
    radius: number, large: boolean, strength: number, observer?: Triple, interactive = false,
  ): Relief {
    const transform = c.getTransform()
    const w = c.canvas.width / transform.a, h = c.canvas.height / transform.d
    const full = radius === maxRange
    const { az, el, factor } = metric
    const interval = contourInterval(factor)
    // Full detail returns on release. During a free-look gesture bound the
    // amount of work per frame independently of the panel's device scale.
    const budget = full ? interactive ? 180_000 : 1_150_000 : large ? 240_000 : 68_000
    const d = Math.min(1.25, Math.sqrt(budget / Math.max(w * h, 1)))
    const pad = full && !interactive ? 1.14 : 1
    const width = Math.round(w * d * pad), height = Math.round(h * d * pad)
    function current(record: Plate) {
      const q = record.view
      if (map !== record.map || map.detail !== record.detail || map.regional !== record.regional ||
          width !== q.width || height !== q.height || q.interval !== interval ||
          az !== q.az || el !== q.el || interactive !== record.interactive) return false
      // A translating or zooming orthographic chart needs only a 2D
      // translation and uniform scale until the cached overscan runs out.
      const anchor = project(q.origin), scale = factor / q.factor
      const left = anchor.x - q.x * scale, top = anchor.y - q.y * scale
      const slack = full ? .5 : 4
      if (Math.abs(d * scale - 1) > .08 || Math.abs(radius / q.radius - 1) > .02 ||
          left > slack || top > slack || left + width * scale < w-slack || top + height * scale < h-slack) return false
      if (el === 0 && (origin[0] !== q.origin[0] || origin[2] !== q.origin[2])) return false
      if (!full && Math.hypot(origin[0]-q.origin[0], origin[2]-q.origin[2]) * factor > slack) return false
      return true
    }
    if (!cache || !current(cache)) {
      if (plate.width !== width || plate.height !== height) {
        plate.width = width
        plate.height = height
      }
      const anchor = project(origin)
      const view: Survey = {
        origin, x: anchor.x * d + .5 * (width - w*d), y: anchor.y * d + .5 * (height - h*d),
        az, el, factor: factor * d, width, height, radius, interval, observer,
      }
      const depth = cache?.depth.length === width * height ? cache.depth : new Float32Array(width * height)
      const image = ctx.createImageData(width, height)
      renderSurvey(view, map, image.data, depth)
      ctx.putImageData(image, 0, 0)
      const levels = full && !interactive && w > 660 && h > 420 ? labels(view, image, depth) : []
      cache = { map, detail: map.detail, regional: map.regional, view, levels, depth, interactive }
    }

    const { view: q, depth, levels } = cache
    const anchor = project(q.origin), scale = factor / q.factor
    const left = anchor.x - q.x * scale, top = anchor.y - q.y * scale
    const sample = (x: number, y: number) => {
      const i = Math.floor((x - left) / scale), j = Math.floor((y - top) / scale)
      return i < 0 || j < 0 || i >= width || j >= height ? -Infinity : depth[i + j*width]
    }
    const relief: Relief = {
      interval,
      hidden(p) {
        return sample(p.x, p.y) > (anchor.z - p.z) * depthScale + 1.65 / q.factor
      },
      pick(x, y) {
        const d = sample(x, y)
        if (!Number.isFinite(d) || el === 0) return
        return unproject(q, (x - left) / scale, (y - top) / scale, d)
      },
    }

    c.save()
    c.globalAlpha = strength
    c.drawImage(plate, left, top, width*scale, height*scale)
    if (levels.length) {
      c.font = legible(10) + 'px "IBM Plex Mono",monospace'
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.lineWidth = 3.5
      c.strokeStyle = '#0a2029ce'
      c.fillStyle = '#aed5c5'
      for (const level of levels) {
        const x = left + level.x * scale, y = top + level.y * scale
        if (x < 32 || x > w-32 || y < 116 || y > h-92 || Math.hypot(x-w*.5,y-h*.5) < 106) continue
        const label = pretty(level.h) + ' m'
        c.strokeText(label, x, y)
        c.fillText(label, x, y)
      }
    }
    if (map.range) {
      // The original apron and both rows of approach lights are measured
      // fittings. Draw visible edges only, including over a high foreground.
      c.lineWidth = large ? 1.2 : .8
      for (const r of [44.3, 40]) {
        let joined = false
        c.beginPath()
        for (let i = 0; i <= 96; i++) {
          const a = i * Math.PI / 48
          const p = project([Math.cos(a)*r, r === 40 ? 0 : 1.14, Math.sin(a)*r])
          if (relief.hidden(p)) { joined = false; continue }
          if (joined) c.lineTo(p.x, p.y)
          else c.moveTo(p.x, p.y)
          joined = true
        }
        c.strokeStyle = r === 40 ? '#edca8bce' : '#9bdec5ad'
        c.stroke()
      }
      c.fillStyle = '#dfd785cc'
      for (const side of [-1, 1]) for (const row of [-1, 1]) for (let i = 0; i < 19; i++) {
        const x = side * 17.36, z = row * (78 + i * 30)
        if (Math.hypot(x-origin[0], z-origin[2]) > radius) continue
        const p = project([x, 1.7, z])
        if (!relief.hidden(p)) c.fillRect(p.x-1.3, p.y-.65, 2.6, 1.3)
      }
    }
    c.restore()
    return relief
  }
  return {
    draw,
    dispose() { plate.width = plate.height = 0; cache = undefined },
  }
}
