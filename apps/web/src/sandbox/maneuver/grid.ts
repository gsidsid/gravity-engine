import type { Triple } from '../simulation/schema'
import { pretty, rangeLabel } from '../simulation/schema'
import { clamp } from '../simulation/frames'
import type { View } from './lens'
import type { Screen } from './trace'

const tau = 2 * Math.PI

export function surveyGrid(
  c: CanvasRenderingContext2D,
  w: number,
  h: number,
  project: Screen,
  scale: number,
  origin: Triple,
  level: number,
  grid: number,
) {
  const [x, , z] = origin
  const y = level
  const middle = project([x, y, z])
  const east = project([x + grid, y, z])
  const north = project([x, y, z - grid])
  const dx = east.x - middle.x,
    dy = east.y - middle.y
  const nx = north.x - middle.x,
    ny = north.y - middle.y
  const el = Math.abs(nx * dy - ny * dx) / (scale * grid) ** 2
  c.save()
  const wash = c.createRadialGradient(w * 0.41, h * 0.54, 0, w * 0.41, h * 0.54, Math.max(w, h) * 0.8)
  wash.addColorStop(0, '#0d2630')
  wash.addColorStop(0.55, '#091920')
  wash.addColorStop(1, '#050d13')
  c.fillStyle = wash
  c.fillRect(0, 0, w, h)
  c.translate(middle.x, middle.y)
  if (el < 0.035) {
    // In elevation the whole horizontal sheet collapses to a line.
    // Give the face a plumb scale and show the datum only once.
    const pitch = grid * scale
    c.strokeStyle = '#8cbec333'
    c.beginPath()
    for (let k = -Math.ceil(h / pitch); k <= Math.ceil(h / pitch); k++) {
      const y = k * pitch
      c.moveTo(-w, y)
      c.lineTo(w, y)
    }
    c.stroke()
    c.fillStyle = '#83eedd77'
    c.fillRect(-w, -0.5, w * 2, 1)
  } else {
    const pitch = scale * grid
    const n = Math.min(110, Math.ceil((1.15 * Math.hypot(w, h)) / (pitch * el)))
    const u = Math.round(x / grid) - x / grid,
      v = Math.round(-z / grid) + z / grid
    c.translate(dx * u + nx * v, dy * u + ny * v)
    c.strokeStyle = '#91d2df1f'
    c.lineWidth = 0.8
    c.beginPath()
    for (let i = -n; i <= n; i++) {
      c.moveTo(dx * i - n * nx, dy * i - n * ny)
      c.lineTo(dx * i + n * nx, dy * i + n * ny)
      c.moveTo(i * nx - n * dx, i * ny - n * dy)
      c.lineTo(i * nx + n * dx, i * ny + n * dy)
    }
    c.stroke()
    c.fillStyle = '#9feaff5b'
    const c1 = Math.min(34, n),
      m = c1 * 2
    if (el > 0.19) {
      for (let i = -m; i <= m; i++) {
        for (let j = -m; j <= m; j++) {
          const a = (i * dx + j * nx) / 2,
            b = (i * dy + j * ny) / 2
          if (
            a + middle.x < -pitch ||
            a + middle.x > w + pitch ||
            b + middle.y < -pitch ||
            b + middle.y > h + pitch
          )
            continue
          const cross = i % 2 === 0 && j % 2 === 0
          c.fillRect(a - 0.5, b - 0.5, cross ? 1.58 : 0.94, cross ? 1.58 : 0.94)
        }
      }
    }
  }
  c.restore()
}

export function scaleAndAxes(
  c: CanvasRenderingContext2D,
  rect: View,
  az: number,
  el: number,
  grid: number,
  factor: number,
  level: number,
  size: number,
  offset = 0,
) {
  const compact = rect.w < 555 || rect.h < 270
  c.save()
  const L = compact ? 17 : 26
  const center = rect.x + L + (compact ? 15 : 22)
  const y = rect.y + rect.h - L - (compact ? 14 : 20) - offset
  c.translate(center, y)
  c.font = '500 ' + size + 'px "IBM Plex Mono",monospace'
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.shadowColor = '#041013'
  c.shadowBlur = 3
  const axes: [string, number, number, string][] = [
    ['E', Math.cos(az), Math.sin(az) * Math.sin(el), '#98e7cd'],
    ['N', Math.sin(az), -Math.cos(az) * Math.sin(el), '#ffd196'],
    ['U', 0, -Math.cos(el), '#8ad9f3'],
  ]
  c.lineWidth = 1.3
  for (const [label, x, y, color] of axes) {
    if (Math.hypot(x, y) < 0.19) continue
    c.strokeStyle = color
    c.beginPath()
    c.moveTo(0, 0)
    c.lineTo(x * L, y * L)
    c.stroke()
    c.fillStyle = color
    c.beginPath()
    c.arc(x * L, y * L, 1.6, 0, tau)
    c.fill()
    if (label === 'N' && Math.abs(x) < 0.28 && Math.cos(az) * Math.sin(el) > 0 && Math.cos(el) > 0.19) {
      c.fillText(label, -12, (L + 7) * y)
    } else c.fillText(label, x * (L + 10), y * (L + 10))
  }
  const length = grid * factor
  const start = compact ? L + 20 : L + 39
  c.translate(start, 4)
  c.lineWidth = 1
  c.strokeStyle = '#adddec9e'
  c.beginPath()
  c.moveTo(0, 0)
  c.lineTo(length, 0)
  for (let i = 0; i <= 4; i++) {
    c.moveTo(length * i * 0.25, 0)
    c.lineTo(length * i * 0.25, i % 4 ? 3 : 5)
  }
  c.stroke()
  c.fillStyle = '#cbe3eb'
  c.textAlign = 'left'
  c.fillText(rangeLabel(grid), 0, -12)
  if (!compact) {
    c.fillStyle = '#80bfc9'
    c.fillText('DATUM ' + pretty(level, 1) + ' m', length + 20, -1)
  }
  c.restore()
}

export function dimensionGrid(
  c: CanvasRenderingContext2D,
  project: Screen,
  at: Triple,
  point: Triple,
  grid: number,
  factor: number,
  size: number,
) {
  // Keep depth legible while orbiting. These three orthogonal legs are the
  // actual signed displacement from the preceding waypoint.
  c.save()
  c.font = size + 'px "IBM Plex Mono",monospace'
  c.textBaseline = 'middle'
  c.textAlign = 'center'
  c.shadowColor = '#031317'
  c.shadowBlur = 4
  const nodes: Triple[] = [at, [point[0], at[1], at[2]], [point[0], at[1], point[2]], point]
  const axes = [0, 2, 1],
    colors = ['#98e7cd', '#ffd196', '#8ad9f3']
  const letters = ['E', 'N', 'U']
  const path = nodes.map(project)
  c.setLineDash([2, 4])
  c.lineWidth = 1
  for (let i = 0; i < 3; i++) {
    const a = path[i],
      b = path[i + 1],
      axis = axes[i]
    const dx = b.x - a.x,
      dy = b.y - a.y,
      len = Math.hypot(dx, dy)
    const value = (point[axis] - at[axis]) * (axis === 2 ? -1 : 1)
    if (len < 3 || Math.abs(value) < 0.01) continue
    c.strokeStyle = colors[i] + '9a'
    c.beginPath()
    c.moveTo(a.x, a.y)
    c.lineTo(b.x, b.y)
    c.stroke()
    c.fillStyle = colors[i]
    if (i < 2) c.fillRect(b.x - 1.5, b.y - 1.5, 3, 3)
    if (len > Math.max(108, grid * factor) && Math.abs(value) > 0.15) {
      const lift = clamp(len * 0.12, 12, 18)
      c.fillText(
        letters[i] + ' ' + (value > 0 ? '+' : '') + pretty(value, 1),
        0.5 * (a.x + b.x) + (lift * dy) / len,
        0.5 * (a.y + b.y) - (lift * dx) / len,
      )
    }
  }
  c.restore()
}
