import type { PortTheme } from '../../berths/reserve'
import { transfer } from '../../citykit/letterpress/transfer'
import { ink } from '../media/press'
import type { Ink } from '../media/prints'
import { paintings } from './illustrations'

type Brush = CanvasRenderingContext2D
const names = ['LIFT', 'LIDO', 'NOVA', 'ARIA', 'MISO', 'POST']
const trade = [
  'CABLE RAILWAY',
  'THERMAL BATHS',
  'OBSERVATORY',
  'LYRIC THEATRE',
  'NOODLE BAR',
  'PARCEL OFFICE',
]
const roman = '600 96px Georgia, serif'
const poster = '900 96px Arial, sans-serif'
const light = '500 96px Arial, sans-serif'
const faces = ['italic ' + poster, light, poster, 'italic ' + roman, roman, poster]

function type(
  g: Brush,
  text: string,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
  font = poster,
  outline = false,
) {
  g.save()
  g.font = font
  const m = g.measureText(text)
  g.translate(x, y)
  g.scale(
    w / (m.actualBoundingBoxLeft + m.actualBoundingBoxRight || m.width),
    h / (m.actualBoundingBoxAscent || 72),
  )
  if (outline) {
    g.strokeStyle = color
    g.lineWidth = 2.2
    g.strokeText(text, m.actualBoundingBoxLeft, 0)
  } else {
    g.fillStyle = color
    g.fillText(text, m.actualBoundingBoxLeft, 0)
  }
  g.restore()
}

function mark(g: Brush, id: number, p: Ink, x: number, y: number, scale: number) {
  g.save()
  g.translate(x, y)
  g.scale(scale, scale)
  g.lineJoin = 'round'
  g.lineCap = 'round'
  paintings[id](g, p)
  g.restore()
}

function subtitle(g: Brush, theme:PortTheme, id:number, x:number, y:number, w:number, h:number, color:string, bold=true) {
  g.save()
  g.fillStyle = color
  transfer(g, trade[id], x+w*.5, y, w, h, 'centre', bold, theme)
  g.restore()
}

function posterCase(g: Brush, id: number, p: Ink, theme:PortTheme) {
  const { dark, white, cool, warm } = p
  const bottom = id === 1 || id === 4
  const field = bottom ? 570 : 138
  const paint = g.createRadialGradient(108, field, 0, 108, field, 390)
  paint.addColorStop(0, cool + 'a9')
  paint.addColorStop(0.61, cool + '2b')
  paint.addColorStop(1, dark + '00')
  g.fillStyle = paint
  g.fillRect(0, 0, 240, 720)
  mark(g, id, p, 120, field, id === 1 ? 1.09 : 0.988)
  const title = names[id],
    face = faces[id]
  if (id === 0 || id === 5) {
    const right = id === 5
    for (let k = 0; k < 2; k++) {
      const x = (k === 0) !== right ? 17 : 32,
        y = 413 + 162 * k
      type(g, title.slice(k * 2, 2 + k * 2), x, y, 188, 147, k === 0 ? white : cool, face)
      g.fillStyle = warm
      g.fillRect(x < 20 ? 218 : 12, y - 147, 5, 147)
    }
    subtitle(g, theme, id, 21, 630, 198, 21, warm)
    g.fillStyle = cool
    for (let k = 0; k < 4; k++) {
      g.save()
      g.translate(49 + k * 43, 679)
      g.transform(1, 0, -0.74, 1, 0, 0)
      g.fillRect(-9, -12, 19, 23)
      g.restore()
    }
  } else if (id === 2 || id === 3) {
    const live = id === 3
    g.save()
    g.translate(live ? 16 : 217, live ? 279 : 649)
    g.rotate(live ? Math.PI / 2 : -Math.PI / 2)
    const x = live ? 0 : -3
    type(g, title, x, live ? -28 : -37, live ? 388 : 368, 153, white, face)
    type(g, title, x, live ? -21 : -26, live ? 388 : 368, 153, live ? warm : cool, face, true)
    g.fillStyle = cool
    g.fillRect(8, -7, live ? 365 : 346, 3)
    g.restore()
    subtitle(g, theme, id, 21, 695, 198, 19, live ? cool : warm)
  } else {
    const bath = id === 1
    if (bath) {
      g.fillStyle = cool
      for (let k = 0; k < 4; k++) g.fillRect(20, 22 + 6 * k, 200, 2.5)
      type(g, 'LI', 26, 206, 170, 140, white, face)
      type(g, 'DO', 17, 365, 206, 141, white, face)
      subtitle(g, theme, id, 21, 410, 197, 20, cool)
    } else {
      for (let j = 0; j < 4; j++) {
        const x = j % 2 ? 128 : 14,
          y = j < 2 ? 212 : 346
        type(g, title[j], x, y, 96, 117, warm, face)
      }
      g.fillStyle = warm
      g.fillRect(19, 25, 202, 49)
      subtitle(g, theme, id, 30, 60, 180, 22, dark)
      g.fillStyle = white
      g.fillRect(32, 382, 176, 6)
    }
  }
}

function fascia(g: Brush, id: number, p: Ink, theme:PortTheme) {
  const { warm, cool, white, dark } = p
  const line = g.createLinearGradient(0, 0, 1080, 0)
  line.addColorStop(0, cool + '33')
  line.addColorStop(0.37, dark)
  line.addColorStop(1, warm + '55')
  g.fillStyle = line
  g.fillRect(0, 0, 1080, 96)
  mark(g, id, p, 136, 49, 0.388)
  const italic = id === 3 || id === 0
  type(g, names[id], 210, 76, 221, 58, white, faces[id])
  subtitle(g, theme, id, 515, 64, 383, 32, id === 1 || id === 2 ? cool : warm, !italic)
  g.fillStyle = cool
  g.fillRect(465, 18, 3, 60)
  // A two-colour tail returns into the ends of the housing. Keep the
  // lettering clear of the small flanges either side of the glass.
  for (let i = 0; i < 3; i++) {
    g.fillStyle = i === 1 ? white : cool
    g.fillRect(0, 36 + i * 10, 73 - i * 11, i === 0 ? 6 : 3)
    g.fillStyle = i === 1 ? white : warm
    g.fillRect(931 + i * 18, 36 + i * 10, 158, i === 0 ? 6 : 3)
  }
}

// One compact atlas for the neighbourhood. Rotating the upright display
// gives both pieces generous gutters, even in the smaller mip levels.
export function* broadside(theme: PortTheme) {
  const c = document.createElement('canvas')
  const width = (c.width = 1024),
    height = 2048,
    row = (c.height = 336)
  const g = c.getContext('2d', { alpha: false, willReadFrequently: true })!
  const data = new Uint8Array(width * height * 4)
  for (let j = 0; j < paintings.length; j++) {
    const original = ink(theme, [1, 0, 2, 4, 3, 5][j])
    const p = j === 4 ? { ...original, warm: theme === 'ice' ? '#ff9253' : '#ff6547' } : original
    g.fillStyle = p.dark
    g.fillRect(0, 0, width, row)
    g.save()
    g.translate(16, 224)
    g.rotate(-Math.PI * 0.5)
    g.scale(208 / 240, 208 / 240)
    g.beginPath()
    g.rect(0, 0, 240, 720)
    g.clip()
    posterCase(g, j, p, theme)
    g.restore()
    g.save()
    g.translate(16, 236)
    g.scale(972 / 1080, 86 / 96)
    g.beginPath()
    g.rect(0, 0, 1080, 96)
    g.clip()
    fascia(g, j, p, theme)
    g.restore()
    data.set(g.getImageData(0, 0, width, row).data, j * row * width * 4)
    yield
  }
  return { width, height, data }
}
