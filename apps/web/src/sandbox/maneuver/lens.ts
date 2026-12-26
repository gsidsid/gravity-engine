import { add, clamp, mag, scale, sub } from '../simulation/frames.ts'
import type { Track, Triple } from '../simulation/schema.ts'

export type Plane = 'horizontal' | 'front' | 'side'
export type Angle = { az: number; el: number }
export type Metric = Angle & { factor: number }
export type View = { x: number; y: number; w: number; h: number; right?: number; bottom?: number }
export const maxRange = 512_000
export const minRange = 12
const vertical = Math.PI / 2
// A linear depth keeps interpolated chart strokes in the same 0..1 range
// as camera traces. The origin is at 0.5, with smaller values nearer us.
export const depthScale = 16 * maxRange

/** The chart, input hit test and stroke guides all use this one basis. */
export function projector({ az, el, factor }: Metric, origin: Triple, rect: View) {
  const c = Math.cos(az),
    s = Math.sin(az),
    rise = Math.sin(el),
    down = Math.cos(el)
  const x0 = rect.x + rect.w * 0.5,
    y0 = rect.y + rect.h * 0.5
  return (p: Triple) => {
    const x = p[0] - origin[0],
      y = p[1] - origin[1],
      z = p[2] - origin[2]
    return {
      x: x0 + factor * (c * x - s * z),
      y: y0 + factor * (rise * (s * x + c * z) - down * y),
      z: 0.5 - (rise * y + down * (s * x + c * z)) / depthScale,
    }
  }
}

export function planeOf({ az, el }: Angle): Plane {
  if (Math.abs(Math.sin(el)) > 0.25) return 'horizontal'
  return Math.abs(Math.cos(az)) >= Math.abs(Math.sin(az)) ? 'front' : 'side'
}

// Solve for a point on the visible drag plane. Never divide by an
// edge-on plane. At grazing angles the grab switches to an elevation.
// Store the plane on pointerdown so it cannot change during the drag.
export function displace(view: Metric, dx: number, dy: number, plane = planeOf(view)): Triple {
  const { az, el, factor } = view
  const c = Math.cos(az),
    s = Math.sin(az),
    rise = Math.sin(el),
    down = Math.cos(el)
  const x = dx / factor,
    y = dy / factor
  const safe = (v: number) => Math.sign(v || 1) * Math.max(1e-5, Math.abs(v))
  if (plane === 'front') {
    const east = x / safe(c)
    return [east, (rise * s * east - y) / safe(down), 0]
  }
  if (plane === 'side') {
    const south = -x / safe(s)
    return [0, (rise * c * south - y) / safe(down), south]
  }
  return [c * x + (s * y) / safe(rise), 0, -s * x + (c * y) / safe(rise)]
}

export const presets = {
  oblique: { az: 0.32, el: 0.53 },
  plan: { az: 0, el: vertical },
  front: { az: 0, el: 0 },
  side: { az: vertical, el: 0 },
} as const
export type Preset = keyof typeof presets
export type Command = Preset | 'fit' | 'ship' | 'ground' | 'pan' | 'zoom' | 'level' | 'auto' | 'focus'
export type Readout = {
  tracking: boolean
  preset: Preset | 'free'
  plane: Plane
  range: number
  level: number
  low: number
  high: number
  pan: boolean
  measured: boolean
  grid: number
}
export type Scope = {
  command: (cmd: Command, value?: number) => void
  status: () => Readout
}
export function divisions(metres: number) {
  const power = 10 ** Math.floor(Math.log10(Math.max(0.01, metres)))
  const v = metres / power
  return (v < 1.5 ? 1 : v < 3.5 ? 2 : v < 7.5 ? 5 : 10) * power
}

// Keep departures at the optical centre. The instrument has no persistent
// pan offset. A temporary look-around gesture can inspect a corner, then
// returns to the live craft when the pointer is released.
export function fit(points: Triple[], ship: Triple, kind: Track['kind']) {
  const radius = Math.max(kind === 'station' ? 130 : 24, ...points.map(p => mag(sub(p, ship))))
  return { center: ship, range: clamp(1.16 * radius, minRange, maxRange) }
}

export function available(w: number, h: number, inspector?: Pick<DOMRect,'left'|'top'>): View {
  // Side clearance changes the safe zoom, never the optical centre.
  const side = inspector && inspector.left>w*.5
  return { x:0, y:0, w,h, right:side?w-inspector.left:0, bottom:inspector&&!side?h-inspector.top:0 }
}

export type Lens = ReturnType<typeof lens>
export function lens() {
  let az = 0.32, el = 0.53, range = 200, pan = false
  let mode: Preset | 'free' = 'oblique'
  let slice:'auto'|'ship'|'ground'|'manual' = 'auto'
  let sheet = 0, factor = 1, grid = 1
  let max = 200, min = -200, measured = false
  let home: Triple = [0, 0, 0], offset: Triple = [0, 0, 0]
  let floor = 0, surface = false
  let fitNext = true, lockRange = false, priorRatio = 0, priorDock=0, focusNext = false
  const metric = () => ({ az, el, factor })
  function status(): Readout {
    return { tracking: !offset.some(Boolean), preset: mode, plane: planeOf({ az, el }), range,
      level: sheet, low: min, high: max, pan, measured, grid }
  }
  function angle(a: number, e: number) {
    az = a
    // Free look stays above the surface and on the horizontal drag
    // plane. The two explicit elevation views show a cut through the ship.
    el = clamp(e, surface ? 0.265 : -vertical, vertical)
    mode = 'free'
  }
  function move(delta: Triple) {
    offset = add(offset, delta)
    const size = mag(offset)
    if (size > maxRange) offset = scale(offset, maxRange / size)
  }
  function release() { offset = [0, 0, 0] }
  function setRange(distance: number) {
    range = clamp(distance, minRange, maxRange)
    lockRange = true
  }
  function command(cmd: Command, value = 0) {
    switch (cmd) {
      case 'fit':
      case 'focus':
        focusNext = cmd === 'focus'
        fitNext = true
        release()
        break
      case 'pan':
        pan = !pan
        break
      case 'zoom':
        setRange(range * value)
        break
      case 'ship':
      case 'ground':
      case 'level':
        slice = cmd === 'level' ? 'manual' : cmd
        sheet = clamp(cmd === 'ship' ? home[1] : cmd === 'ground' ? floor : value, min, max)
        if (cmd === 'ground') setRange(Math.max(range, 1.48 * Math.abs((home[1] - sheet) * Math.cos(el))))
        break
      case 'auto':
        slice = 'auto'
        break
      default:
        if (cmd in presets) {
          az = presets[cmd].az
          el = presets[cmd].el
          mode = cmd
          fitNext = true
        }
    }
  }
  function frame(
    rect: View, kind: Track['kind'], ship: Triple, ground: number,
    terrain: boolean, points: Triple[], target?: Triple, manipulating = false,
    floorAt?: (p: Triple) => number,
  ) {
    home = ship
    surface = kind === 'surface'
    if (surface && mode === 'free') el = Math.max(0.265, el)
    measured = terrain && Math.abs(ground - ship[1]) <= maxRange
    floor = measured ? ground : kind === 'station' ? 0 : ship[1]
    const ratio = rect.w / rect.h
    const extent = Math.min(rect.w, rect.h)
    const dock=rect.right??0
    const resize = !lockRange && (Math.abs(ratio - priorRatio) > 0.18||Math.abs(dock-priorDock)>10)
    if (fitNext && mode === 'oblique') {
      const d = sub(target ?? points.at(-1) ?? ship, ship)
      az = kind === 'station' ? -0.24 : Math.abs(d[0]) < 0.26 * Math.abs(d[2]) ? -0.86 : 0.32
      el = kind === 'surface' ? 0.57 : kind === 'inertial' ? 0.42 : 0.53
    }
    if (fitNext || resize || (!lockRange && !manipulating)) {
      const pointsToFit = focusNext && target ? [target] : points
      const fitView = fit(pointsToFit, ship, kind)
      const test = projector({ az, el, factor: 1 }, ship, { x: 0, y: 0, w: 0, h: 0 })
      const reach = pointsToFit.map(test)
      const hx = Math.max(12, ...reach.map(p => Math.abs(p.x)))
      const hy = Math.max(12, ...reach.map(p => Math.abs(p.y)))
      const right=Math.max(12,...reach.map(p=>p.x))
      const fill = Math.min(
        dock>0?Math.max(40, .5*rect.w-dock-54)/right:Infinity,
        Math.max(0.24 * rect.w, rect.w * .5 - Math.min(156, rect.w * .14)) / hx,
        Math.max(0.18 * rect.h, rect.h * .5 - (rect.h > 545 ? 152 : 110)) / hy,
        (0.816 * extent) / fitView.range,
      )
      const need = clamp(0.411 * extent / fill, minRange, maxRange)
      // No zoom pumping during a pass. Grow only when the route would
      // leave the working area. An explicit zoom always wins.
      if (fitNext || resize) {
        priorRatio = ratio;priorDock=dock
        range = need
        lockRange = focusNext
        fitNext = focusNext = false
      } else if (need > range) range = Math.min(need, Math.max(range * 1.08, need * .85))
    }
    const depth = clamp(Math.max(50, range), minRange, maxRange)
    const origin = add(ship, offset)
    const localFloor = surface && terrain && offset.some(Boolean) ? floorAt?.(origin) ?? floor : floor
    if (surface && terrain) origin[1] = Math.max(localFloor, origin[1])
    min = surface && measured
      ? Math.max(ship[1] - maxRange, localFloor)
      : Math.max(ship[1] - maxRange, Math.min(ship[1], floor) - depth)
    max = Math.min(ship[1] + maxRange, Math.max(ship[1], floor, min) + depth)
    sheet = clamp(slice === 'manual' ? sheet : slice === 'ship' ? ship[1] : floor, min, max)
    factor = (0.411 * extent) / range
    grid = divisions(100 / factor)
    const project = projector(metric(), origin, rect)
    return { ...metric(), project, origin, grid, level: sheet, span: range, plane: planeOf(metric()) }
  }
  function recenter() {
    fitNext = true
    focusNext = pan = lockRange = false
    slice = 'auto'
    release()
    mode = 'oblique'
    az = 0.32
    el = 0.53
  }
  return { status, command, frame, recenter, metric, angle, move, release, setRange }
}
