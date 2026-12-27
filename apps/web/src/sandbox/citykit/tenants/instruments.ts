import { tile } from '../../port/kit'
import { type Point, offset, plate, rail, rect, skin } from '../transfer/folds'
import { both, type Work, weather } from './millwork'

// Pelagos's public test gallery. The blank between the two occupied
// floors is a cutaway of the drive, with a daylight gap through each
// radial rib. The complete intake sits above the garden sill at 46 m.
export function pelagos(d: Work) {
  const { front, mid, near, base, dark, trim, signal, edge, zinc, shadow,
    channel, mark, run, fin, clad } = d
  const x = -18.317, y = 64.419
  const outline = rect(x - 10.219, x + 10.219, y - 10.219, y + 10.219, 5.953)
  const inner = offset(outline, 2.123, true)
  // Thick annular inlet, folded at the throat. Its eight flats are full
  // load-bearing surfaces with separate chamfers and shadow cheeks.
  skin(front, outline, -5.342, outline, 5.863, base, zinc)
  skin(front, outline, 5.863, offset(outline, 0.363, true), 6.226, trim)
  skin(front, offset(outline, 0.363, true), 6.226, inner, 6.226, edge)
  skin(front, inner, 6.226, inner, -5.274, shadow)
  const hub = rect(x - 2.986, x + 2.986, y - 2.986, y + 2.986, 1.744)
  plate(front, hub, -5.143, 6.454, base, zinc, mid ? 0.383 : 0, trim)
  const stations: Point[] = [[0,1],[1,1],[1,0],[1,-1],[0,-1],[-1,-1],[-1,0],[-1,1]]
  for (const [a, b] of stations) {
    const k = a && b ? Math.SQRT1_2 : 1
    const p = (r: number): Point => [x + a * k * r, y + b * k * r]
    const face = a && b ? 4.671 : 5.297
    channel([p(2.563), p(8.514)], 1.069, -3.347, face, a && b ? zinc : trim, base)
    if (mid) {
      channel([p(3.21), p(7.624)], 0.237, face - 0.047, face + 0.163, dark, zinc)
      if (near) for (const r of [3.547, 7.178]) {
        const [u, v] = p(r)
        d.g.g.pipe(zinc, [u, v, face + 0.107], [u, v, face + 0.367], 0.183, 10)
      }
    }
  }
  mark(x, y, 3.791, 3.791, 6.019, 6.872)
  for (const s of both) {
    const u = x + s * 13.191
    fin(u, 3.476, 49.313, 88.543, -5.33, 5.473, zinc, 0.668)
    if (mid) {
      for (let i = 0; i < 6; i++) {
        const v = 54.039 + i * 4.706
        channel([[u, v], [u, v + 3.496]], 1.127, 5.436, 5.76, base, trim)
        run(u, v + 2.79, 0.783, 5.854, 0.338, i === 0 ? signal : edge)
      }
    }
  }
  clad(-32.114, -4.983, 76.094, 88.719, -5.271, 4.643, 2.361, base, dark, 0.427)
  mark(x, 82.374, 22.147, 6.132, 4.439, 5.973)
  weather(d, -29.423, -7.593, 88.312, 4.797, 6.157)

  // The north sighting rail occupies the other office wing. Leave its
  // narrow, oblique glazing untouched beyond the first vertical rib.
  const line: Point[] = [[12.854, 34.215], [12.854, 78.932], [21.164, 87.242],
    [27.939, 87.242], [30.437, 89.74], [30.437, 112.373]]
  channel(line, 2.33, 15.749, 22.852, zinc, base)
  channel(line, 0.689, 22.698, 23.079, edge, dark, 1.281)
  if (mid) {
    for (let i = 0; i < 5; i++) {
      const q = 47.623 + 6.231 * i
      clad(14.146, 31.488, q, q + 1.342, 15.816, 21.219, 0.423, base, dark, 0.147)
      run(17.419, q + 0.679, 4.033, 21.313, 0.354, i === 4 ? signal : trim)
    }
    front.applique(tile.vent, 0x435b60, 29.668, 31.292, 99.032, 109.249, 23.147)
  }
}

// Long Arc. The high slit beside the sky link holds a platinum
// index on an indigo bed. Long vanes turn the corner of the instrument.
// The occupied showroom at 160 m and the open crown remain unobstructed.
export function longArc(d: Work) {
  const { dark, base, trim, zinc, signal, edge, mid, near, fin, clad, channel, mark, run } = d
  const x = -19.742
  fin(-28.284, 2.417, 15.138, 210.31, 14.781, 21.876, trim, 0.561)
  fin(-10.673, 1.878, 83.425, 155.41, 14.529, 20.608, zinc, 0.431)
  const slot: Point[] = [[-27.629, 26.539], [-27.629, 83.277], [-23.944, 86.962],
    [-23.944, 139.365], [-28.284, 143.705], [-28.284, 205.813]]
  channel(slot, 0.721, 15.284, 22.116, edge, base)
  clad(-27.574, -11.384, 86.627, 151.548, 14.842, 21.469, 3.121, base, dark, 0.574)
  mark(x, 119.273, 11.221, 55.618, 21.216, 22.507)
  const optical: Point[] = [[-26.731, 187.625], [-23.199, 184.093], [-15.251, 184.093],
    [-11.681, 187.663], [-11.681, 209.994]]
  channel(optical, 1.672, 14.931, 20.71, trim, dark)
  for (const y of [189.672, 198.916, 205.374]) {
    run(-19.489, y, 17.302, 17.634, 1.731, zinc)
    run(-19.492, y - 0.102, 12.454, 18.632, 0.636, edge)
  }
  weather(d, -26.898, -12.331, 205.918, 19.781, 3.783)
  if (!mid) return
  const count = near ? 41 : 19
  for (let i = 0; i < count; i++) {
    const y = 22.216 + i * 130.851 / (count - 1)
    const length = i % 5 === 0 ? 1.916 : i % 2 ? 0.612 : 1.114
    run(-28.94 + 0.5 * length, y, length, 22.033, 0.287, i % 5 === 0 ? signal : zinc)
  }
  for (let i = 0; i < 7; i++) {
    const u = -25.127 + 1.833 * i
    channel([[u, 189.453], [u, 205.811]], 0.188, 17.318, 18.907, trim, dark)
  }
}

// SOLSTICE. Weather shutters on Union's high transverse hall. Hinges
// belong to the two pressure locks supporting the instrument gallery.
// Keep all turns square to the building and the two mitres at 45 degrees.
export function solstice(d: Work) {
  const { mid, near, top, front, dark, base, trim, zinc, edge, signal, shadow, hot,
    clad, channel, mark, run } = d
  const x = -1.719, y = 88.046
  clad(x - 24.471, x + 24.073, 80.23, 95.142, 19.13, 25.879, 2.711, trim, base, 0.47)
  mark(x, y, 39.277, 8.149, 25.343, 27.703)
  for (const s of both) {
    const u = x + s * 22.319
    const railway: Point[] = [[u, 80.537], [u, 91.533], [u + 3.461 * s, 94.994], [u + 21.212 * s, 94.994]]
    channel(railway, 1.543, 19.214, 28.163, edge, base)
    const column = x + 34.603 * s
    const a = column - 8.884, b = column + 8.884
    clad(a, b, 82.38, 93.659, 19.07, 23.683, 1.739, dark, base, 0.217)
    const blades = d.cold ? (mid ? 5 : 3) : hot ? (mid ? 11 : 6) : (mid ? 8 : 4)
    if (d.cold) {
      // A sealed observation bay behind the exposed de-icing blades.
      clad(a + 0.721, b - 0.721, 83.121, 93.24, 23.412, 25.167,
        0.871, d.dark, zinc, 0.271)
      front.applique(tile.ribbon, 0x3e5d69, a + 1.183, b - 1.183, 84.116, 92.166, 25.252)
    }
    for (let i = 0; i < blades; i++) {
      const q = column - 6.44 + i * 12.88 / (blades - 1)
      const v = i % 3 === 1 ? 26.67 : 27.897
      plate(top, rect(q - 0.369, q + 0.369, -v, -23.128, 0.206),
        83.421, 92.689, trim, hot ? zinc : trim, 0, zinc, shadow)
      if (mid) {
        channel([[q, 83.727], [q, 92.338]], 0.219,
          v - 0.068, v + 0.184, i % 3 === 1 ? edge : zinc, dark)
      }
    }
    if (!hot && !d.cold) weather(d, a + 0.63, b - 0.528, 93.314, 27.646, 4.624)
    const end = column + 9.932 * s
    channel([[end, 80.863], [end, 93.067]], 1.416, 19.161, 27.918, trim, base)
    if (mid) {
      if (!d.cold) front.applique(tile.rib, 0x745b44, a + 0.741, b - 0.741, 82.599, 93.001, 23.766)
      for (const h of [83.918, 91.865]) {
        run(column, h, 16.773, 27.716, 0.568, zinc)
        run(column, h + 0.104, 8.889, 28.106, 0.267, edge)
      }
      for (let i = 0; i < 4; i++) {
        run(end, 82.371 + 2.593 * i, 1.219, 28.013, 0.427, i === 3 ? signal : zinc)
      }
    }
  }
  if (!near) return
  for (let j = -5; j <= 5; j++) {
    const u = x + j * 3.347
    rail(top, [[u, -21.34], [u, -24.918]], 0.359, 94.972, 95.617, zinc, base)
  }
}
