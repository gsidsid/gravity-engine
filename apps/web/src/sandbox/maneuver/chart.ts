import { chartPalette, type TerrainPalette } from '../avionics/terrainPalette.ts'
import { strokeRoute } from './trace.ts'
import type { Relief } from '../view/contours.ts'
import { displace, maxRange, type Plane, type Scope } from './lens.ts'
import { clamp, mag, sub } from '../simulation/frames.ts'
import { obstacleAt } from '../simulation/sites.ts'
import type { Stand } from '../berths/operations.ts'
import { apronDatum } from '../berths/operations.ts'
import { elevation, soundingAt, type Sounding } from '../simulation/relief.ts'
import { rangeLabel, pretty, type Triple } from '../simulation/schema.ts'
import type { Point } from '../view/gizmo.ts'
import { legible } from '../view/reader.ts'
import type { Path, Course } from './path.ts'
import { leg, type Waypoint } from './spline.ts'

export type Plot = {
  path: Path
  focus: number
  active?: Course
  current: boolean
}
export type Chart = {
  az: number
  el: number
  factor: number
  span: number
  ground: number
  support?: number
  pick?: (x: number, y: number) => Triple | undefined
  chart?: Sounding
  stand?: Stand
  plane?: Plane
  screen?: (p:Triple)=>Point
  scope?: Scope
  visible?: { x: number; y: number; w: number; h: number }
}

type Ground = Pick<Chart, 'chart' | 'ground' | 'stand' | 'support'>
export function height(q: Ground, p: Triple) {
  // Match the working deck. Its altitude can differ from the terrain
  // return by hundreds of metres inside a capital bay.
  const stand = q.stand
  if (stand && Math.hypot(p[0] - stand.x, p[2] - stand.z) < stand.radius) return apronDatum + stand.deck
  let h = q.chart ? soundingAt(q.chart, p[0], p[2]) : NaN
  if (!Number.isFinite(h) && q.chart?.regional) h = elevation(q.chart.regional, p[0], p[2])
  return Number.isFinite(h)
    ? Math.max(h, q.chart?.sea ?? -Infinity, obstacleAt(q.chart?.site, p[0], p[2]))
    : q.ground
}

// Invert the radar's actual orthographic projection. A separate lift grip
// keeps near and far unambiguous even when staring down a vertical approach.
export function movePoint(pt: Waypoint, lift: boolean, dx: number, dy: number, q: Chart): Waypoint {
  const change = displace(q, dx, dy, q.plane)
  // At the zenith the altitude grip acts as a ruler at the map scale.
  // A large vertical drag cannot throw a waypoint through the planet.
  const p: Triple = lift
    ? [pt.p[0], pt.p[1] - dy / (q.factor * Math.max(0.5, Math.cos(q.el))), pt.p[2]]
    : [pt.p[0] + change[0], pt.p[1] + change[1], pt.p[2] + change[2]]
  for (let j = 0; j < 3; j++) p[j] = clamp(p[j], -1_000_000, 1_000_000)
  if (pt.land && !lift) {
    // Follow the visible face, including on a bank where a horizontal
    // drag plane would slide the destination away from the cursor.
    const at = q.screen?.(pt.p)
    const hit = at && q.plane === 'horizontal' && q.pick?.(at.x+dx, at.y+dy)
    const target = hit || p
    target[1] = height(q, target)
    if (hit && at && q.screen) {
      // Snap to the survey triangle, then remove the remaining subpixel
      // depth error. Stop at discontinuities such as a roof or cliff.
      for (let n = 0; n < 3; n++) {
        const err = at.y + dy - q.screen(target).y
        if (Math.abs(err) < .08 || Math.abs(err) > 5) break
        const [x, , z] = displace(q, 0, err, 'horizontal')
        const next: Triple = [target[0]+x, target[1], target[2]+z]
        next[1] = height(q, next)
        if (Math.abs(at.y + dy - q.screen(next).y) >= Math.abs(err)) break
        target[0] = next[0]; target[1] = next[1]; target[2] = next[2]
      }
    }
    return { ...pt, p: target, land: true, speed: 0 }
  }
  if (q.chart || q.support !== undefined)
    p[1] = Math.max(p[1], height(q, p) + (q.support ?? 0))
  return { ...pt, p, land: false }
}

export function onChart(
  c: CanvasRenderingContext2D,
  project: (p: Triple) => Point,
  course: Course,
  now: number,
  base: number,
  large: boolean,
  editing: Plot | undefined,
  left: number,
  top: number,
  limit = c.canvas.clientWidth,
  { ground, relief, palette = chartPalette }: { ground?: Ground; relief?: Relief; palette?: TerrainPalette } = {},
) {
  const root = editing && document.getElementById('maneuver-path')
  const focus = editing?.focus ?? -1
  const ice = palette.approach, green = palette.path, gold = palette.selection
  c.save()
  c.font = legible(12) + 'px "IBM Plex Mono", monospace'
  c.textAlign = 'left'
  c.textBaseline = 'middle'
  c.lineCap = 'round'
  for (let i = 0; i < course.points.length; i++) {
    const node = course.nodes[i + 1],
      from = course.nodes[i],
      p = project(course.points[i].orbit || course.points[i].land ? course.points[i].p : node.p)
    const tip = course.points[i]
    const selected = focus === i
    const split = leg(from, node, (node.time + from.time) / 2),
      b = project(split.p)
    if (root) {
      const place = (slot: string, x: number, y: number, hide = false) => {
        const child = root.querySelector<HTMLElement>('[data-grip="' + slot + '-' + i + '"]')
        if (!child) return
        child.hidden = hide
        const next = `translate3d(${(x + left).toFixed(2)}px,${(y + top).toFixed(2)}px,0)`
        if (child.style.transform !== next) child.style.transform = next
      }
      place('point', p.x, p.y)
      if (selected) place('height', p.x, p.y - 48)
      const a = project(from.p)
      const crowded = !!tip.orbit || Math.min(Math.hypot(p.x - b.x, p.y - b.y), Math.hypot(b.x - a.x, b.y - a.y)) < 29
      place('insert', b.x, b.y, crowded)
    }
    if (!editing && node.time < now - 0.15) continue
    const r = large ? (selected ? 11 : 7) : 2.8
    const surface = ground?.chart && course.anchor.kind === 'surface'
    const floor = surface ? height(ground, tip.p) : base
    const foot = project([tip.p[0], floor, tip.p[2]])
    c.strokeStyle = selected ? '#a5eddf9c' : '#a5eddf44'
    c.lineWidth = 1
    strokeRoute(c, [foot, p], maxRange, relief, c.strokeStyle, 1, [2.5, 5])
    if (large && !relief?.hidden(foot)) {
      c.beginPath()
      c.ellipse(foot.x, foot.y, 6, 2.1, 0, 0, Math.PI * 2)
      c.stroke()
    }
    c.save()
    c.translate(p.x, p.y)
    const obscured = !!relief?.hidden(p)
    if (obscured && !selected) c.globalAlpha *= .5
    c.strokeStyle = selected ? gold : ice
    c.fillStyle = '#051d26'
    c.lineWidth = selected ? 1.81 : 1.16
    c.beginPath()
    if (tip.speed === 0) c.arc(0, 0, r, 0, Math.PI * 2)
    else {
      c.moveTo(-r, 0)
      c.lineTo(0, r)
      c.lineTo(r, 0)
      c.lineTo(0, -r)
      c.closePath()
    }
    c.fill()
    c.stroke()
    c.fillStyle = selected ? gold : green
    c.fillRect(-1.55, -1.55, 3.1, 3.1)
    if (large && tip.speed === 0) {
      c.beginPath()
      c.arc(0, 0, r + 3.6, 0, Math.PI * 2)
      c.lineWidth = 1
      c.stroke()
    }
    if (large && editing) {
      if (selected) {
        c.lineWidth = 1
        c.beginPath()
        c.moveTo(0, -r - 6)
        c.lineTo(0, -39)
        c.stroke()
        for (const k of [-1, 1]) {
          c.beginPath()
          c.moveTo(0, -40)
          c.lineTo(4 * k, -34.5)
          c.stroke()
        }
      }
      if (selected || Math.abs(p.x - b.x) > 105 || Math.abs(p.y - b.y) > 61) {
        const speed = tip.speed === 0 ? '0.0' : pretty(tip.speed, 1)
        const label = (course.points.length>1?String(i + 1).padStart(2, '0')+'  ':'')+(tip.orbit?'ORBIT · '+rangeLabel(tip.orbit.radius):tip.land?'TOUCHDOWN':tip.speed===0?course.anchor.kind==='station'?'MATCH':'STOP':speed+' m/s')
        const distance =
          '+' + pretty(Math.max(0, node.time - now), 1) + ' s   ' + rangeLabel(mag(sub(node.p, from.p))) +
          (obscured ? '  ·  HIDDEN' : surface && !tip.land ? '  ·  ' + rangeLabel(Math.max(0, tip.p[1] - floor - (ground?.support ?? 0))) + ' AGL' : '')
        const gap = legible(16)
        const width = Math.max(c.measureText(label).width, selected ? c.measureText(distance).width : 0)
        // Select a free corner around the knob, testing the actual adjacent
        // Hermite legs. A two-line label must not erase the next tangent.
        const occupied: Point[] = []
        if (selected) {
          const next = course.nodes[i + 2]
          for (let step = 1; step <= 16; step++) {
            const u = step / 16
            occupied.push(project(leg(from, node, from.time + (node.time - from.time) * u).p))
            if (next) occupied.push(project(leg(node, next, node.time + (next.time - node.time) * u).p))
          }
        }
        const station = course.anchor.kind === 'station' ? project([0, 0, 0]) : undefined
        let score = Infinity,
          x = 19,
          y = -9 - gap
        for (const side of [1, -1])
          for (const above of [true, false]) {
            const left = side === 1 ? p.x + 23 : p.x - 23 - width
            const top = above ? p.y - 9 - gap * 1.5 : p.y + 9
            const bottom = top + gap * (selected ? 2 : 1)
            const right = left + width
            let rank = above ? 0 : 1
            if (left < 6 || right > limit - 6 || top < 5 || bottom > c.canvas.clientHeight) rank += 600
            if (station) {
              const clearance = Math.hypot(station.x-clamp(station.x,left,right),station.y-clamp(station.y,top,bottom))
              rank+=Math.max(0, 83-clearance)*2
            }
            for (const f of occupied)
              if (f.x >= left - 6 && f.x <= right + 6 && f.y >= top - 3 && f.y <= bottom + 3) rank += 4
            if (rank < score) {
              score = rank
              x = side * 23
              y = top - p.y + gap * 0.5
            }
          }
        c.textAlign = x > 0 ? 'left' : 'right'
        c.shadowColor = '#001217'
        c.shadowBlur = 5
        c.fillText(label, x, y)
        if (selected) {
          c.fillStyle = ice
          c.fillText(distance, x, y + gap)
        }
      }
    }
    c.restore()
  }
  c.restore()
}
