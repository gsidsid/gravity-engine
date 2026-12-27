import type { Ink } from '../media/prints'

// Six spot illustrations. The circular crops live on the upright cases,
// the railway, baths and parcel post also carry the mark on their fascias.
type Brush = CanvasRenderingContext2D
type Paint = CanvasGradient | string
function shape(g: Brush, color: Paint, d: string, w = 0) {
  const p = new Path2D(d)
  if (w) {
    g.strokeStyle = color
    g.lineWidth = w
    g.stroke(p)
  } else {
    g.fillStyle = color
    g.fill(p)
  }
}
function disc(g: Brush, color: Paint, x: number, y: number, r: number) {
  g.fillStyle = color
  g.beginPath()
  g.arc(x, y, r, 0, Math.PI * 2)
  g.fill()
}
function split(g: Brush, high: string, low: string) {
  const t = g.createLinearGradient(0, -108, 0, 116)
  t.addColorStop(0, high)
  t.addColorStop(1, low)
  return t
}
function star(g: Brush, x: number, y: number, w: number, paint: string) {
  g.save()
  g.translate(x, y)
  g.scale(w, w)
  shape(g, paint, 'M0-1Q.03-.05 .76 0Q.03.05 0 1Q-.03.05-.76 0Q-.03-.05 0-1')
  g.restore()
}

function lift(g: Brush, { warm, cool, dark, white }: Ink) {
  disc(g, split(g, warm, dark), 40, -33, 61)
  shape(g, cool, 'M-118 61L-78-3L-51 21L-22-25L-12-14L13-41L50 25L61 16L122 43V116H-118Z')
  shape(g, white, 'M-25-22L-11-15L14-44L28-15L12-27L2-7L4-24L-12-5Z')
  shape(
    g,
    dark,
    'M-120 71L-78 4L-87 42L-52 25L-73 60L-24 16L-11 9L13-30L1 17L50 27L22 32L48 52L66 29L120 53V128H-120Z',
  )
  shape(g, warm, 'M-127 99L-46 59L-41 62L-4 43L-21 63L-12 68L-92 107ZM-12 101L65 61L96 69L53 71Z')
  shape(g, white, 'M-145-30L113-117M-5 84L120 15', 3.1)
  shape(g, cool, 'M-108-20L94-88', 1.5)
  shape(g, white, 'M-62-58L-30-69M-46-60L-39-39L-28-32M-56-24L1-43', 6)
  shape(g, warm, 'M-63-15L-12-33L11-22L19 19L5 28L-47 44L-64 31Z')
  shape(g, white, 'M-63-15L-12-33L11-22L-37-5L-62-11Z')
  shape(g, dark, 'M-58-7L-39 0L-33 22L-59 16ZM-34 0L-17-6L-11 16L-28 21ZM-12-8L7-15L12 8L-6 15Z')
  shape(g, cool, 'M-31 3L-22 0L-27 16ZM-9-5L5-10L-4 5Z')
}

function dive(g: Brush, { dark, cool, warm, white }: Ink) {
  disc(g, split(g, warm, dark), 33, -25, 73)
  for (let i = 0; i < 4; i++) {
    g.save()
    g.translate(-i * 14, i * 15)
    shape(g, i === 0 ? white : cool, 'M-119 59C-79 19-51 7-10 33S65 74 124 10', i === 0 ? 9 : 4)
    g.restore()
  }
  shape(
    g,
    white,
    'M-98-91Q-78-98-72-75L-47-50Q-39-44-12-40Q11-37 18-22L56 4Q76 17 92 35Q82 32 62 18L6-7Q-8-10-32-24L-56-39L-83-80Z',
  )
  shape(g, cool, 'M-48-52L-80-99L-62-91L-34-54L-7-36L-21-33Z')
  shape(g, dark, 'M-13-24L11-30L16-21L-2-12Z')
  disc(g, dark, 32, -21, 14)
  shape(g, cool, 'M19-24Q24-41 40-32Q47-28 46-20L27-27L21-20Z')
  shape(g, white, 'M-102-13L-88-20M-79-24L-54-34M55-2L83 18', 3.4)
  for (let j = 0; j < 5; j++) disc(g, white, 54 + j * 8, 39 - j * 4 - j * j * 1.4, 1.75 + j * 0.414)
}

function nova(g: Brush, { dark, warm, cool, white }: Ink) {
  for (let j = 0; j < 13; j++) {
    const a = j * 2.3
    star(g, Math.cos(a) * 104, Math.sin(a) * 96, 4 + 3 * (j % 3), j % 2 ? white : cool)
  }
  g.rotate(-0.39)
  disc(g, split(g, warm, cool), 0, 0, 69)
  disc(g, dark, -17, 8, 55)
  const ring = 'M-121 0C-121-36 121-36 121 0S-121 36-121 0Z'
  shape(g, cool, ring, 4.2)
  shape(g, dark, 'M-63-6Q-41-71 39-43Q0-33-5 10Z')
  shape(g, white, 'M-114-3C-117 22 107 26 118-2C98 17-108 14-114-3')
  star(g, -30, -11, 32, white)
  disc(g, warm, 65, 22, 7)
}

function aria(g: Brush, { cool, dark, warm, white }: Ink) {
  disc(g, split(g, warm, dark), 0, -7, 92)
  shape(g, dark, 'M-74 59C-71-25-7-32 2-89C-5-33 47-60 93-13C49-41-36 18-74 59')
  // Gown, outstretched arms and ribbons sweeping past the proscenium.
  shape(
    g,
    cool,
    'M-31 108Q39 61-19 4C-94 6-100 52-146 23C-79 106-5 38-31 108M-18 6C22-27 96 11 128-34Q95 47 53 78Q41 17-18 6',
  )
  shape(
    g,
    white,
    'M-5-34L-54-42L-87-77L-80-61L-61-37L-14-21L-20 5Q22-6 35 9Q9-11 7-22L45-42L58-85L53-85L38-49Z',
  )
  shape(g, dark, 'M-20 4Q7 24 24 98L9 73L-4 39L-36 12Z')
  disc(g, white, -5, -49, 11)
  disc(g, white, -14, -55, 6)
  shape(g, warm, 'M-99 98Q57 17 104 67M-129 84Q65-16 92 58', 2.8)
  star(g, 71, -81, 22, white)
  star(g, -106, -22, 15, warm)
}

function miso(g: Brush, { warm, cool, white, dark }: Ink) {
  disc(g, warm, -9, -5, 93)
  shape(g, dark, 'M-97 11Q-18-5 98 9Q77 72 24 77V84H-22V76Q-81 63-97 11Z')
  shape(
    g,
    white,
    'M-102 9Q4 29 104 7L98 18Q86 26-42 22Q-91 21-102 9M-85 29Q-38 39 80 27L53 44Q-2 56-85 29',
  )
  shape(g, cool, 'M-89 26Q0 38 86 24L84 31Q2 42-89 26')
  shape(g, dark, 'M-14-25L118-86L121-77L-16-20ZM-17-20L128-58L129-50L-17-15Z')
  shape(
    g,
    white,
    'M-52 9Q-31-7-46-34T-23-97Q-41-65-29-41T-52 9M-25-2Q-11-27-20-46T0-80Q-9-63-4-39T-25-2',
  )
  shape(g, dark, 'M-11-24Q18-33 24-5T43 10M-9-19Q13-29 17 2L20 15', 3.4)
  star(g, 70, -84, 20, cool)
  star(g, 86, -15, 13, white)
}

function post(g: Brush, { warm, cool, dark, white }: Ink) {
  disc(g, split(g, dark, cool), -4, -8, 98)
  shape(g, warm, 'M-120 28L-30 10L-60 24ZM-108 48L-29 30L-56 46ZM-90 67L-24 54L-43 65Z')
  shape(
    g,
    white,
    'M-107-81L-17-49L22-16Q53-42 74-26L118-12L68-8L31 26Q-1 62-102 79L-41 43L-78 45L-17 14L-46 3L-72-25L-33-18L-77-45L-41-39Z',
  )
  shape(g, cool, 'M5-36L-7-76L33-33L22-24Z')
  shape(g, dark, 'M-9 28L34-2L-10 10L-28-6L12 1L-23-29L45-5L-4 44Z')
  disc(g, dark, 60, -20, 4.3)
  shape(g, warm, 'M65-12L121-13L75-23Z')
  shape(g, white, 'M90 10L51 46M56 54L38 69', 3.7)
}

export const paintings = [lift, dive, nova, aria, miso, post]
