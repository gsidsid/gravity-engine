import { Vector3 as V, type Quaternion } from '@babylonjs/core/Maths/math.vector'
import { add, body, clamp, local, mag, scale, sub, unit } from '../simulation/frames'
import type { Forecast, Tick, Triple } from '../simulation/schema'
import { relativeFrame } from '../simulation/neighborhood'
import { fitCanvas, type Point } from './gizmo'
import type { dolly } from './dolly'
import { smooth } from './navigation'
import { corridor, ribbons } from '../maneuver/flightpath'
import { atTime, trace, windows } from '../maneuver/trace'
import { legible } from './reader'
import { retainedPaint } from './panel-paint'

export type Cue = {
  trial?: Forecast
  aim: Triple
  started: boolean
  local: boolean
  draft: boolean
  at: number
}
type Lens = ReturnType<typeof dolly>
const tau = Math.PI * 2
const aqua = '#88f8f1',
  amber = '#ffcc82'

// Local tracks use the same moving reference as the console. Recenter at the
// *present* vehicle without extrapolating a moving target in screen pixels.
// Station and surface paths are projected into the current flight horizon.
export function trajectory(canvas: HTMLCanvasElement) {
  let drawn = false
  const held = retainedPaint(canvas)
  function draw(
    t: Tick,
    cue: Cue | undefined,
    project: (v: V) => Point,
    world: (v: Triple) => Point,
    lens: Lens,
    flight: boolean,
    turn?: Quaternion,
  ) {
    const wide = smooth(780, 4100, lens.range) * (1 - lens.orbit)
    const seat = lens.seat * (1 - smooth(0, 0.49, lens.panel))
    const visible = flight && !!(cue || seat || wide)
    if (!visible && !drawn) return
    // Without a projected route or distant ship marker, the sight and
    // pitch ladder use only the flight attitude and the lens.
    if (!visible || cue || wide) held.reset()
    else if (held.same(t, seat, lens.fov, turn?.x, turn?.y, canvas.clientWidth, canvas.clientHeight, devicePixelRatio, legible(1))) return
    const { c, w, h } = fitCanvas(canvas)
    drawn = visible
    canvas.dataset.indication = cue ? (cue.local ? 'maneuver' : 'burn') : 'none'
    if (!visible || !w || !h) return
    // A glance moves the collimated aircraft sight across the lens.
    // Its centre still denotes the ship's forward direction.
    const inverse = turn?.conjugate()
    const centre = inverse && new V(0,0,-1).applyRotationQuaternion(inverse)
    const focal = h / (2 * Math.tan(lens.fov / 2))
    const mx = w / 2 - (centre ? focal * centre.x / centre.z : 0)
    const my = h / 2 + (centre ? focal * centre.y / centre.z : 0)
    const here = project(V.Zero())
    const sky = local(t.craft.state.position_m)
    const normal = (v: Triple) => new V(...sky.project(v))
    function line(a: number, b: number, x: number, y: number) {
      c.beginPath()
      c.moveTo(a, b)
      c.lineTo(x, y)
      c.stroke()
    }
    function diamond(x: number, y: number, r: number) {
      c.beginPath()
      c.moveTo(x - r, y)
      c.lineTo(x, y - r)
      c.lineTo(x + r, y)
      c.lineTo(x, y + r)
      c.closePath()
      c.stroke()
    }
    function safe(p: Point) {
      return p.z > 0 && p.z < 1 && Number.isFinite(p.x + p.y)
    }
    function arc(x: number, y: number, r: number, a = 0, b = tau) {
      c.beginPath()
      c.arc(x, y, r, a, b)
      c.stroke()
    }
    c.lineWidth = 1.2
    c.lineJoin = 'round'
    c.shadowColor = '#041f26'
    c.shadowBlur = 4
    if (wide && safe(here)) {
      c.globalAlpha = wide * 0.88
      c.strokeStyle = '#ddfeff'
      c.save()
      c.translate(here.x, here.y)
      for (let i = 0; i < 4; i++) {
        arc(0, 0, 9, 0.15, 0.86)
        c.rotate(Math.PI / 2)
      }
      c.fillStyle = aqua
      c.fillRect(-1.3, -1.3, 2.6, 2.6)
      c.restore()
    }
    if (seat > 0) {
      // Collimated boresight and the actual attitude relative to the local
      // horizontal. These stay registered to the eye through the dolly.
      c.save()
      c.shadowColor = '#031319'
      c.shadowBlur = 2.6
      c.strokeStyle = aqua
      c.globalAlpha = 0.84 * seat
      for (const d of [-1, 1]) {
        line(mx + d * 5, my, mx + d * 12, my)
        line(mx, my + d * 3, mx, my + d * 6)
      }
      const vehicle = body(t.pose)
      const pitch = Math.asin(clamp(sky.project(vehicle.nose)[1], -1, 1))
      const bank = Math.atan2(sky.project(vehicle.right)[1], sky.project(vehicle.roof)[1])
      c.save()
      c.translate(mx, my)
      c.rotate(bank)
      const a = Math.round((pitch * 18) / Math.PI)
      c.font = legible(11) + 'px "IBM Plex Mono",monospace'
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      for (let i = a - 1; i <= a + 1; i++) {
        if (i < -9 || i > 9) continue
        const y = (Math.tan(pitch - (i * Math.PI) / 18) * h) / (2 * Math.tan(lens.fov / 2))
        c.globalAlpha = 0.76 * seat * (1 - smooth(0.09, 0.205, Math.abs(y / h)))
        c.fillStyle = aqua
        for (const sign of [-1, 1]) {
          const x = sign * h * 0.125
          if (i < 0) c.setLineDash([4, 3])
          line(x, y, x + sign * 26, y)
          c.setLineDash([])
          line(x + sign * 26, y, x + sign * 26, y + (i < 0 ? 4 : -4))
          if (sign < 0) c.fillText(String(i * 10), x + sign * (26 + legible(16)), y)
        }
      }
      c.restore()
      c.restore()
    }
    if (!cue) return
    const f = cue.trial,
      m = f?.maneuver
    const tint = cue.local ? aqua : amber
    c.strokeStyle = tint
    c.fillStyle = tint
    const mode = cue.draft ? 0.75 : 1
    const fog = (1 - smooth(0.04, 0.66, lens.panel)) * (1 - lens.orbit)
    c.globalAlpha = mode * fog
    const route = (path: Point[], dashed: boolean, brightness: number) => {
      c.globalAlpha = mode * fog * brightness
      c.lineWidth = dashed ? 1.27 : 1.05
      c.beginPath()
      c.setLineDash(dashed ? [7, 6] : [])
      let drawing = false
      for (const p of path) {
        if (!safe(p)) {
          drawing = false
          continue
        }
        if (drawing) c.lineTo(p.x, p.y)
        else c.moveTo(p.x, p.y)
        drawing = true
      }
      c.stroke()
      c.setLineDash([])
    }
    // Collimate the local transfer on the front pane, clear of the deck
    // and the two compression seals. The pane follows cockpit/frame.ts in
    // eye coordinates and uses the same virtual 16:9 width as the cockpit.
    c.save()
    if (cue.local && seat > 0.5) {
      const edge = (side: number, y: number) => {
        const z = 0.995 - 0.831 * y
        const x = 0.39 + 0.132 * (y + 0.319)
        const pane = new V(side*x*w/h*(9/16),y,-z)
        if (inverse) pane.applyRotationQuaternionInPlace(inverse)
        c.lineTo(w/2 - focal*pane.x/pane.z,h/2 + focal*pane.y/pane.z)
      }
      c.beginPath()
      edge(-1, 0.307)
      edge(1, 0.307)
      edge(1, -0.232)
      edge(-1, -0.232)
      c.closePath()
      c.clip()
    }
    let pivot: Point | undefined
    if (cue.local && f?.track) {
      const frame = relativeFrame(t, m?.course?.anchor)
      const track = f.track,
        ship = frame.position(t)
      const basis = frame.basis(t)
      const transform = (p: Triple) => {
        const [x, y, z] = sub(p, ship)
        const eci = add(scale(basis.east, x), add(scale(basis.up, y), scale(basis.north, -z)))
        return project(normal(eci).scaleInPlace(lens.factor))
      }
      // The live program can arm a fraction of a second after the trial.
      // Express the eye's clock in that trial before clipping the first leg.
      const current = t.craft.state.time_s - (m?.course ? cue.at - m.at : 0)
      const firings = windows(m, track)
      const coast = track.coast.filter((k) => k.time <= cue.at + 0.02)
      if (!cue.started && cue.at > current) {
        route([here, ...trace(coast, transform, current)], false, 0.41 + seat * 0.08)
        pivot = transform(track.node)
      }
      if (track.desired && (!m?.enough || (m.evaluation?.worstError ?? 0) > 1.5)) {
        route(trace(track.desired, transform, current), true, 0.26 + seat * 0.1)
      }
      const alpha = mode * fog * seat
      if (alpha > 0.01 && m?.course) {
        c.save()
        c.lineCap = 'round'
        c.shadowBlur = 5
        for (const gate of corridor(track.planned, current, ship, transform, firings)) {
          const { p, size, corners } = gate
          if (!safe(p) || !(size > 2.4 && size < h * 0.31) || p.x < 0 || p.x > w || p.y < 0 || p.y > h)
            continue
          c.globalAlpha = alpha * smooth(2.4, 9, size) * (1 - smooth(h * 0.16, h * 0.31, size)) * 0.48
          c.shadowColor = c.strokeStyle = gate.brake ? amber : aqua
          c.lineWidth = 1.06
          c.beginPath()
          for (const [a, b, d] of corners) {
            if (!safe(a) || !safe(b) || !safe(d)) continue
            c.moveTo(a.x, a.y)
            c.lineTo(b.x, b.y)
            c.lineTo(d.x, d.y)
          }
          c.stroke()
        }
        c.restore()
      }
      c.save()
      c.lineCap = 'round'
      c.shadowBlur = 5
      for (const strip of ribbons(track.planned, current, transform, firings)) {
        c.shadowColor = c.strokeStyle = strip.drive < 0 ? amber : strip.drive > 0 ? '#80ffe3' : aqua
        route(strip.points, strip.drive === 0 && !!m?.course, 0.56 + seat * 0.18)
      }
      c.restore()
      // A burn sequence is still meaningful when it lies directly ahead
      // (foreshortened into a single pixel) or entirely behind the seat.
      if (firings.length && track.planned.length > 1) {
        const next = firings.find((b) => b.to >= current && b.to - b.from >= 0.15)
        if (next) {
          const firing = next.from <= current + 0.035
          const at = firing ? next.to : next.from
          const q = transform(atTime(track.planned, at).p)
          const ink = next.phase === 'brake' ? amber : '#97ffe4'
          c.save()
          c.fillStyle = c.strokeStyle = ink
          c.globalAlpha = mode * fog * 0.8
          if (safe(q) && Math.hypot(q.x - mx, q.y - my) > 24) {
            arc(q.x, q.y, 4.5)
            for (const side of [-1, 1]) line(q.x + side * 7, q.y, q.x + side * 11, q.y)
          }
          if (alpha > 0.01) {
            const action = firing ? 'END' : 'IN'
            const label =
              next.phase.toUpperCase() +
              '  ' +
              action +
              '  ' +
              Math.max(0, at - current).toFixed(1) +
              ' s'
            c.font = legible(11) + 'px "IBM Plex Mono",monospace'
            c.textAlign = 'center'
            c.textBaseline = 'middle'
            c.globalAlpha = alpha * 0.83
            // Leave the lower centre for the active program's countdown.
            c.shadowColor = '#05191f'
            c.shadowBlur = 3
            c.fillText(label, mx, my - Math.min(h * 0.136, 101))
          }
          c.restore()
        }
      }
      const meet = track.closest
      if (meet && meet.time > current && meet.time >= cue.at) {
        const p = transform(meet.p)
        if (safe(p)) {
          c.globalAlpha *= 0.8
          arc(p.x, p.y, 3)
        }
      }
    } else if (m) {
      pivot = world(m.point.position_m)
    }
    if (pivot && safe(pivot)) {
      c.globalAlpha = mode * fog * 0.85
      diamond(pivot.x, pivot.y, 5)
    }
    c.restore()
    // A direction indicator remains useful even with ignition or a target
    // behind the canopy. The chase view only gets the projected path.
    if (seat > 0.01 && mag(cue.aim) > 1e-8) {
      const aim = normal(unit(cue.aim))
      const p = project(lens.view.eye.add(aim.scale(60)))
      const rear = !safe(p)
      const a = Math.atan2((p.y - my) * (rear ? -1 : 1), (p.x - mx) * (rear ? -1 : 1))
      const r = rear ? h * 0.22 : Math.min(h * 0.22, Math.hypot(p.x - mx, p.y - my))
      c.globalAlpha = mode * fog * seat
      c.lineWidth = 1.4
      const x = mx + r * Math.cos(a),
        y = my + r * Math.sin(a)
      c.save()
      c.translate(x, y)
      c.rotate(a)
      if (r >= h * 0.219) {
        line(-5, -6, 2, 0)
        line(-5, 6, 2, 0)
      } else {
        diamond(0, 0, 9)
        arc(0, 0, 13, -0.61, 0.61)
        arc(0, 0, 13, Math.PI - 0.61, Math.PI + 0.61)
      }
      c.restore()
    }
  }
  return { draw, dispose: held.dispose }
}
