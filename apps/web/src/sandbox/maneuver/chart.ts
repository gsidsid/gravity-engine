import { clamp, mag, sub } from '../simulation/frames.ts'
import { soundingAt, type Sounding } from '../simulation/relief.ts'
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
  chart?: Sounding
}

export function height(q: Chart, p: Triple) {
  const h = q.chart ? soundingAt(q.chart, p[0], p[2]) : NaN
  return Number.isFinite(h) ? Math.max(h, q.chart?.sea ?? -Infinity) : q.ground
}

// Invert the radar's actual orthographic projection. A separate lift grip
// keeps near and far unambiguous even when staring down a vertical approach.
export function movePoint(pt: Waypoint, lift: boolean, dx: number, dy: number, q: Chart): Waypoint {
  const { az, el, factor } = q
  const v = Math.sin(el),
    s = Math.sin(az),
    c = Math.cos(az)
  const rise = Math.sign(v || 1) * Math.max(0.15, Math.abs(v))
  const u = dx / factor,
    w = dy / (factor * rise)
  const [x, y, z] = pt.p
  const p: Triple = lift
    ? [x, y - dy / (factor * Math.max(0.14, Math.cos(el))), z]
    : [x + c * u + s * w, y, z - s * u + c * w]
  for (let j = 0; j < 3; j++) p[j] = clamp(p[j], -500000, 500000)
  if (pt.land && !lift) {
    p[1] = height(q, p)
    return { p, land: true, speed: 0 }
  }
  return { p, speed: pt.speed }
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
) {
  const root = editing && document.getElementById('maneuver-path')
  const focus = editing?.focus ?? -1
  const ice = '#baf8fb',
    green = '#74efd2',
    gold = '#ffdba5'
  c.save()
  c.font = legible(12) + 'px "IBM Plex Mono", monospace'
  c.textAlign = 'left'
  c.textBaseline = 'middle'
  c.lineCap = 'round'
  for (let i = 0; i < course.points.length; i++) {
    const node = course.nodes[i + 1],
      from = course.nodes[i],
      p = project(node.p)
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
      if (selected) place('height', p.x, p.y - 38)
      const a = project(from.p)
      const crowded = Math.min(Math.hypot(p.x - b.x, p.y - b.y), Math.hypot(b.x - a.x, b.y - a.y)) < 29
      place('insert', b.x, b.y, crowded)
    }
    if (!editing && node.time < now - 0.15) continue
    const r = large ? (selected ? 9 : 6) : 2.8
    const foot = project([node.p[0], base, node.p[2]])
    c.strokeStyle = selected ? '#a5eddf9c' : '#a5eddf44'
    c.lineWidth = 1
    c.setLineDash([2.5, 5])
    c.beginPath()
    c.moveTo(foot.x, foot.y)
    c.lineTo(p.x, p.y)
    c.stroke()
    c.setLineDash([])
    if (large) {
      c.beginPath()
      c.ellipse(foot.x, foot.y, 6, 2.1, 0, 0, Math.PI * 2)
      c.stroke()
    }
    c.save()
    c.translate(p.x, p.y)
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
      // Keep the readout on the side with more room. Suppress secondary
      // annotations in a crowded approach. All knots stay selectable.
      const right =
        course.anchor.kind === 'station' &&
        Math.hypot(p.x - project([0, 0, 0]).x, p.y - project([0, 0, 0]).y) < 230
          ? p.x > project([0, 0, 0]).x
          : p.x < c.canvas.clientWidth * 0.76
      c.textAlign = right ? 'left' : 'right'
      const x = right ? 19 : -19
      const speed = tip.speed === 0 ? '0.0' : pretty(tip.speed, 1)
      c.shadowColor = '#001217'
      c.shadowBlur = 5
      if (selected || Math.abs(p.x - b.x) > 105 || Math.abs(p.y - b.y) > 61)
        c.fillText(`${String(i + 1).padStart(2, '0')}  ${speed} m/s`, x, -7 - legible(16))
      if (selected) {
        c.fillStyle = ice
        c.fillText(
          `+${pretty(Math.max(0, node.time - now), 1)} s   ${rangeLabel(mag(sub(node.p, from.p)))}`,
          x,
          -7,
        )
      }
    }
    c.restore()
  }
  c.restore()
}
