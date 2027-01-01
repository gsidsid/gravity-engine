import { fuelFraction } from '../avionics/telemetry'
import { attitudeJets } from '../avionics/damage'
import '@fontsource/ibm-plex-mono/latin-500.css'
import { thermalMap } from './thermalMap'
import { airAt, pretty, type Tick, type Part } from '../simulation/schema'
import { navigation } from './navigation'
import { glass, pilotRegions as zones, rail, type PilotControls } from './regions'

const white = '#e0e0d6',
  cyan = '#b9d4d1',
  mint = '#b0d2bd',
  muted = '#b5bfbd',
  amber = '#e8ba78',
  red = '#ee8865'
const dim = '#66736e',
  rule = '#52605e'
const pct = (n: number) => Math.round(100 * Math.max(0, Math.min(1, n)))
const partNames = ['NOSE', 'CABIN', 'POD', 'DRIVE']
const heatColour = (p?: Part) => (!p ? dim : p.heat >= 0.8 ? red : p.heat >= 0.5 ? amber : cyan)
const healthColour = (p?: Part) =>
  !p ? dim : p.integrity < 0.5 ? red : p.integrity < 0.999 ? amber : mint
type Align = 'left' | 'center' | 'right'
type Point = [number, number]

class Display {
  constructor(
    readonly c: CanvasRenderingContext2D,
    readonly w: number,
    readonly h: number,
    readonly scale: number,
    readonly pixel: number,
  ) {}
  line(x: number, y: number, u: number, v: number, colour = rule, stroke = 1) {
    const { c, w, h } = this
    c.strokeStyle = colour
    c.lineWidth = stroke
    c.beginPath()
    c.moveTo(x * w, y * h)
    c.lineTo(u * w, v * h)
    c.stroke()
  }
  label(
    text: string,
    x: number,
    y: number,
    size: number,
    colour: string,
    align: Align = 'center',
    width = 0.1,
    number = false,
  ) {
    const { c, w, h } = this
    c.fillStyle = colour
    // Raster at the panel's own sampling density, then let the glass
    // filter it with the rest of the image as the lens moves.
    c.font = '500 ' + size * this.scale * (number ? 1.02 : 1.065) + 'px "IBM Plex Mono",monospace'
    c.textAlign = align
    c.textBaseline = 'middle'
    // At the design eyepoint each half of the atlas projects back onto
    // the viewport. Keep row and column anchors on that physical grid.
    const { pixel } = this
    c.fillText(text, Math.round(x * w / pixel) * pixel, Math.round(y * h / pixel) * pixel, width * w)
  }
  metric(
    text: string,
    x: number,
    y: number,
    size: number,
    colour = white,
    align: Align = 'center',
    width = 0.065,
  ) {
    this.label(text, x, y, size, colour, align, width, true)
  }
  shape(points: Point[], line: string, fill: string, stroke = 1) {
    const c = this.c
    c.beginPath()
    c.moveTo(...points[0])
    for (let i = 1; i < points.length; i++) c.lineTo(...points[i])
    c.closePath()
    c.fillStyle = fill
    c.fill()
    c.lineWidth = stroke
    c.strokeStyle = line
    c.stroke()
  }
}

function throttle(f: Display, controls: PilotControls) {
  const { left, top, width, height } = zones.throttle
  const x = left + rail * width
  const value = Math.max(0, Math.min(1, controls.throttle))
  const y = top + (1 - value) * height
  f.line(x, top, x, top + height, '#414944', 3)
  f.line(x, y, x, top + height, amber, 3)
  for (let i = 0; i <= 10; i++) {
    const v = top + (height * i) / 10
    f.line(x + 0.003, v, x + (i % 5 === 0 ? 0.008 : 0.0054), v, i % 5 ? muted : white, 0.8)
  }
  const a = x * f.w,
    b = y * f.h
  f.shape(
    [
      [a - 8, b - 4],
      [a - 8, b + 4],
      [a + 1, b],
    ],
    amber,
    amber,
  )
  f.metric(pct(value) + '%', left + width / 2, 0.962, 12, amber, 'center', 0.026)
  f.label('THROTTLE', 0.203, 0.963, 9.3, muted, 'left', 0.062)
}

function primary(f: Display, t: Tick, c: PilotControls, globe: HTMLCanvasElement) {
  const air = airAt(t)
  const { mode, heading, speed, vertical } = navigation(t)
  const thrust = c.power > 0 ? (air?.thrust_n ?? t.craft.thrust_n) / 1000 : 0
  f.label(mode.toUpperCase(), 0.179, 0.8, 10.8, cyan, 'left', 0.037)
  f.metric(heading, 0.2325, 0.8, 12.2, cyan, 'center', 0.024)
  f.metric(pretty(speed, air && speed < 300 ? 1 : 0), 0.298, 0.798, 19, white, 'right', 0.05)
  f.label('m/s', 0.321, 0.801, 11, muted, 'right', 0.02)
  f.line(0.178, 0.813, 0.321, 0.813)
  throttle(f, c)

  // Take the complete attitude sphere and its azimuth marks directly from
  // navball.ts. Its third-person external gauges are replaced by panel scales.
  const { left, top, width, height } = zones.stick
  const x = (left + width / 2) * f.w,
    y = (top + height / 2) * f.h
  const d = Math.min(width * f.w, height * f.h),
    r = d / 2,
    ctx = f.c
  if (globe.width > 0 && globe.height > 0) {
    ctx.save()
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.clip()
    ctx.drawImage(
      globe,
      (globe.width * 60) / 300,
      (globe.height * 26) / 228,
      globe.width * 0.6,
      (globe.height * 180) / 228,
      x - r,
      y - r,
      d,
      d,
    )
    ctx.restore()
  }

  const authority = t.pose.rcs_kg > 0 ? t.hardware?.rcs_fraction : 0
  const verticalLabel =
    (vertical < -0.05 ? '−' : vertical > 0.05 ? '+' : '') +
    pretty(Math.abs(vertical), Math.abs(vertical) < 100 ? 1 : 0)
  const cx = 0.298
  f.label('V/S m/s', cx, 0.83, 10.1, muted, 'center', 0.046)
  f.metric(verticalLabel, cx, 0.85, 14.7, white, 'center', 0.046)
  f.label('THR kN', cx, 0.878, 10.1, muted, 'center', 0.046)
  f.metric(
    pretty(thrust, thrust > 0 && thrust < 10 ? 1 : 0),
    cx,
    0.898,
    15,
    thrust > 0 ? amber : white,
    'center',
    0.046,
  )
  const jets = t.pose.rcs_kg
  const stock = jets > 0 && jets < 1 ? '<1' : pretty(jets)
  f.label('RCS ' + stock + ' kg', cx, 0.925, 9.8, muted, 'center', 0.05)
  // Cabin pressure can read 100% with an entire bank missing.
  const isolated = t.systems?.switches.rcs === false
  const ports = t.setup.vehicle === 'kestrel' && t.hardware?.parts ? attitudeJets(t.hardware) : undefined
  const partial = ports && ports.jets < ports.total && authority ? ports.jets + '/' + ports.total : undefined
  const reading = isolated ? 'OFF' : partial ?? (authority === undefined ? '—' : pct(authority) + '%')
  f.metric(
    reading,
    cx,
    0.945,
    14,
    isolated ? muted : authority === 0 || ports?.jets === 0 ? red :
      partial || authority !== undefined && authority < 1 ? amber : mint,
    'center',
    0.046,
  )
  const reserve = Math.max(0, Math.min(1, t.pose.rcs_kg / 100))
  f.line(0.278, 0.959, 0.318, 0.959, rule, 2)
  f.line(0.278, 0.959, 0.278 + 0.04 * reserve, 0.959, reserve < 0.1 ? amber : mint, 2)
}

function command(
  f: Display,
  key: 'engine' | 'assist' | 'align',
  name: string,
  on: boolean,
  available: boolean,
) {
  const { left, top, width, height } = zones[key]
  const ink = !available ? dim : key === 'engine' ? amber : on ? mint : white
  const y = top + height / 2
  f.line(left, top + 0.003, left + width, top + 0.003, on ? ink : rule, on ? 1.75 : 1)
  f.label(name, left + width * 0.58, y, 11.1, ink, 'center', width * 0.68)
  const ctx = f.c
  ctx.save()
  ctx.translate((left + 0.13 * width) * f.w, y * f.h)
  ctx.strokeStyle = ink
  ctx.lineWidth = 1.18
  ctx.lineCap = 'round'
  ctx.beginPath()
  if (key === 'engine') {
    ctx.moveTo(-4, 4)
    ctx.bezierCurveTo(-8, 0, 1, -2, -1, -7)
    ctx.bezierCurveTo(7, -1, 5, 4, 2, 5)
    ctx.bezierCurveTo(2, 2, 0, 0, 0, 0)
    ctx.lineTo(-1, 5)
    ctx.closePath()
  } else if (key === 'assist') {
    ctx.arc(0, 0, 4, 0, Math.PI * 2)
    for (let i = 0; i < 4; i++) {
      ctx.moveTo(0, 4)
      ctx.lineTo(0, 6)
      ctx.rotate(Math.PI / 2)
    }
  } else {
    ctx.moveTo(-4, 5)
    ctx.lineTo(0, -6)
    ctx.lineTo(4, 5)
    ctx.lineTo(0, 2)
    ctx.closePath()
  }
  ctx.stroke()
  ctx.restore()
}

function systems(f: Display, t: Tick, c: PilotControls) {
  const h = t.hardware
  const fuel = fuelFraction(t)
  f.label('Δv', 0.68, 0.8, 12.2, cyan, 'left', 0.018)
  f.metric(pretty(t.craft.delta_v_m_s), 0.738, 0.798, 16.5, white, 'right', 0.042)
  f.label('m/s', 0.758, 0.8, 9.5, muted, 'right', 0.018)
  f.label('FUEL', 0.771, 0.8, 9.8, muted, 'left', 0.024)
  f.metric(pct(fuel) + '%', 0.821, 0.799, 12.5, fuel <= 0.15 ? amber : mint, 'right', 0.027)
  f.line(0.679, 0.813, 0.821, 0.813)
  f.line(
    0.77,
    0.813,
    0.77 + 0.051 * Math.min(1, Math.max(0, fuel)),
    0.813,
    fuel <= 0.15 ? amber : mint,
    2,
  )
  const parts = [h?.nose, h?.cabin, h?.pod, h?.drive]
  // heat is the consumed fraction of the allowable temperature rise,
  // supplied by hardware.rs. Ambient equipment starts at zero percent.
  const heat = parts.map(heatColour),
    hull = parts.map(healthColour)
  thermalMap(
    f.c,
    0.701 * f.w,
    0.872 * f.h,
    Math.min((0.049 * f.w) / 20, (0.098 * f.h) / 24),
    t.setup.pod,
    parts,
    heat,
    hull,
  )
  f.label('HEAT %', 0.776, 0.829, 9.6, muted, 'center', 0.029)
  f.label('HULL %', 0.809, 0.829, 9.6, muted, 'center', 0.029)
  f.line(0.732, 0.838, 0.821, 0.838, rule, 0.8)
  for (let i = 0; i < 4; i++) {
    const y = 0.85 + 0.021 * i,
      part = parts[i]
    f.label(partNames[i], 0.731, y, 9.8, muted, 'left', 0.026)
    f.metric(part ? String(pct(part.heat)) : '—', 0.776, y, 13.3, heat[i], 'center', 0.027)
    f.metric(part ? String(pct(part.integrity)) : '—', 0.809, y, 13.3, hull[i], 'center', 0.027)
  }
  const live = !t.craft.impact && !t.air?.landed && !t.air?.crashed && !t.air?.failed && !h?.failed
  command(f, 'engine', 'THRUST', c.power > 0, live && fuel > 0 && !!h?.thrust_fraction)
  command(f, 'assist', 'SAS', c.assist, live)
  command(f, 'align', 'ALIGN', c.steering, live && c.align)
}

export function paintInstruments(
  canvas: HTMLCanvasElement,
  source: HTMLCanvasElement,
  t: Tick,
  ctrl: PilotControls,
  aspect: number,
  pixels: number,
) {
  const c = canvas.getContext('2d')!,
    w = 900 * aspect,
    h = 900
  // Leave room under the 0.021-height telemetry row pitch. Text on the
  // oblique side panels needs a larger minimum even on a Retina canvas.
  const height = Math.max(1, pixels)
  const panel = new Display(c, w, h, Math.min(1.34, Math.max(1.16, 0.70 + 446 / height)), h / height)
  const sx = canvas.width / (2 * glass.width * w),
    sy = canvas.height / (glass.height * h)
  c.setTransform(1, 0, 0, 1, 0, 0)
  c.fillStyle = '#060809'
  c.fillRect(0, 0, canvas.width, canvas.height)
  c.imageSmoothingEnabled = true
  c.imageSmoothingQuality = 'high'
  for (const side of [0, 1]) {
    const x = side * 0.5 + 0.25
    c.setTransform(
      sx,
      0,
      0,
      sy,
      side * 0.5 * canvas.width - (x - glass.width * 0.5) * w * sx,
      -glass.top * h * sy,
    )
    if (side === 0) primary(panel, t, ctrl, source)
    else systems(panel, t, ctrl)
  }
  c.setTransform(1, 0, 0, 1, 0, 0)
}
