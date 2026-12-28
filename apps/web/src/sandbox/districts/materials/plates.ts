import type { PortTheme } from '../../berths/reserve.ts'
import { enamelLine } from '../../citykit/letterpress/enamel.ts'

// This data is shared by every building. Its two derivatives are evaluated
// *across* the wrap boundary so mip filtering never exposes the edge of a
// sheet. The shader overlays different scales in metres on each part.
export const swatchSize = 256

export function makeSwatch() {
  const n = swatchSize
  const field = new Float32Array(n * n)
  const runoff = new Float32Array(n * n)
  const taps = new Float32Array(n * n)
  let seed = 0xbad17
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) | 0
    return (seed >>> 0) / 4294967296 - 0.5
  }
  // Tileable value noise. Thin, gravity-aligned pores live in a separate
  // channel from the dimpled topcoat and are applied only to uprights.
  function add(image: Float32Array, w: number, h: number, strength: number) {
    for (let i = 0; i < w * h; i++) taps[i] = strength * random()
    for (let v = 0, d = 0; v < n; v++) {
      const y = (v * h) / n,
        row = (y | 0) * w,
        next = (((y | 0) + 1) % h) * w
      const f = y - (y | 0),
        t = f * f * (3 - 2 * f)
      for (let u = 0; u < n; u++, d++) {
        const x = (u * w) / n,
          a = x | 0,
          b = (a + 1) % w
        const p = x - a,
          s = p * p * (3 - 2 * p)
        const top = taps[row + a] * (1 - s) + taps[row + b] * s
        const bottom = taps[next + a] * (1 - s) + taps[next + b] * s
        image[d] += top * (1 - t) + bottom * t
      }
    }
  }
  add(field, 5, 5, 0.57)
  add(field, 13, 13, 0.39)
  add(field, 33, 33, 0.28)
  add(field, 78, 78, 0.2)
  add(field, 159, 159, 0.146)
  add(field, 256, 256, 0.122)
  add(runoff, 13, 3, 0.38)
  add(runoff, 31, 4, 0.45)
  add(runoff, 107, 7, 0.34)
  add(runoff, 196, 13, 0.29)
  // Small abrasions on the rolled surface. Vary the pressure along each cut
  // to avoid hard ends, and carry the mark through a boundary where needed.
  const index = (x: number, y: number) => (x & (n - 1)) + (y & (n - 1)) * n
  for (let k = 0; k < 208; k++) {
    const a = random() * Math.PI,
      dx = Math.cos(a),
      dy = Math.sin(a)
    const x = n * random(),
      y = n * random(),
      length = 3 + Math.pow(0.5 + random(), 3) * 47
    for (let j = 0; j < length; j++) {
      const q = index(Math.round(x + dx * j), Math.round(y + dy * j))
      field[q] -= 0.14 * Math.sin((Math.PI * j) / length) * (0.74 + random())
    }
  }
  const data = new Uint8ClampedArray(n * n * 4)
  for (let y = 0, i = 0; y < n; y++) {
    for (let x = 0; x < n; x++, i++) {
      data[i * 4] = 127.5 + 346 * (field[index(x - 1, y)] - field[index(x + 1, y)])
      data[i * 4 + 1] = 127.5 + 346 * (field[index(x, y - 1)] - field[index(x, y + 1)])
      data[i * 4 + 2] = 127.5 + 245 * runoff[i]
      data[i * 4 + 3] = 127.5 + 259 * field[i]
    }
  }
  return new Uint8Array(data.buffer)
}

export const decalColumns = 4,
  decalRows = 8,
  decalWidth = decalColumns * 512,
  decalHeight = decalRows * 256

// Four columns of eight isolated enamel prints. The texture is a mask only.
// Pigment, edge damage, dust and illumination belong to the actual surface.
export function enamel(theme: PortTheme = 'alpine') {
  if (typeof document === 'undefined') return
  const canvas = document.createElement('canvas')
  canvas.width = decalWidth
  canvas.height = decalHeight
  // It is read back once, which waits for the graphics card unless it lies in memory.
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) return
  ctx.fillStyle = ctx.strokeStyle = '#fff'
  const arrow = (x: number, y: number, side: number) => {
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(side, 1)
    ctx.beginPath()
    ctx.moveTo(-48, -9)
    ctx.lineTo(12, -9)
    ctx.lineTo(-13, -35)
    ctx.lineTo(11, -35)
    ctx.lineTo(48, 0)
    ctx.lineTo(11, 35)
    ctx.lineTo(-13, 35)
    ctx.lineTo(12, 9)
    ctx.lineTo(-48, 9)
    ctx.fill()
    ctx.restore()
  }
  for (let i = 0; i < decalColumns * decalRows; i++) {
    ctx.save()
    ctx.translate((i % decalColumns) * 512, Math.floor(i / decalColumns) * 256)
    // All work is masked inside the enamel blank. The transparent
    // perimeter protects the first three mip levels of the R8 atlas.
    ctx.beginPath()
    ctx.rect(7, 7, 498, 242)
    ctx.clip()
    ctx.lineWidth = 3
    const standard = i >= 20 && i <= 27 ? theme : 'flight'
    const text = (body: string, x: number, y: number, size: number, width: number, center = false) =>
      enamelLine(ctx, standard, body, x, y, size, width, center)
    if (i < 4) {
      text(['A', 'B', 'C', 'D'][i] + '0' + [6, 3, 8, 2][i], 27, 161, 174, 286)
      ctx.fillRect(31, 188, 449, 5)
      text(['AIR FREIGHT', 'SERVICE', 'LOGISTICS', 'TRANSIT'][i], 32, 224, 26, 223)
      text('CLEARANCE   4.0 M', 283, 224, 24, 195)
      // Three separate route chevrons in the reserved end bay. The
      // earlier 96 px arrows overlapped at a 46 px pitch.
      for (let j = 0; j < 3; j++) {
        const x = 337 + j * 51
        ctx.beginPath()
        ctx.moveTo(x, 74)
        ctx.lineTo(x + 18, 74)
        ctx.lineTo(x + 43, 110)
        ctx.lineTo(x + 18, 146)
        ctx.lineTo(x, 146)
        ctx.lineTo(x + 25, 110)
        ctx.closePath()
        ctx.fill()
      }
    } else if (i === 4) {
      ctx.scale(1, 3)
      ctx.lineWidth = 1.6
      ctx.strokeRect(10, 7, 492, 71)
      ctx.fillRect(22, 15, 58, 55)
      ctx.clearRect(29, 21, 44, 43)
      ctx.fillRect(43, 31, 16, 26)
      ctx.beginPath()
      ctx.arc(51, 30, 8, 0, Math.PI * 2)
      ctx.fill()
      text('CREW ACCESS', 94, 56, 39, 303, true)
      ctx.translate(448, 43)
      ctx.scale(0.652, 0.652)
      arrow(0, 0, -1)
    } else if (i === 5) {
      ctx.lineWidth = 8
      ctx.beginPath()
      ctx.moveTo(44, 179)
      ctx.lineTo(117, 43)
      ctx.lineTo(190, 179)
      ctx.closePath()
      ctx.stroke()
      text('!', 103, 158, 76, 39)
      text('CAUTION', 212, 119, 61, 242)
      text('HIGH VOLTAGE', 214, 158, 33, 245)
      text('ISOLATE   BEFORE   SERVICE', 49, 215, 26, 421)
    } else if (i === 6) {
      ctx.strokeRect(25, 23, 462, 208)
      text('HX / 720', 38, 112, 92, 407)
      text('FLOW   RETURN', 41, 154, 32, 269)
      text('TESTED    2.1 MPa', 41, 202, 34, 306)
      arrow(410, 169, -1)
    } else if (i < 12 && i >= 8) {
      ctx.lineWidth = 7
      ctx.strokeRect(23, 21, 466, 214)
      text('AIRFIELD    /    OPERATIONS', 72, 76, 29, 367)
      ctx.fillRect(44, 95, 425, 6)
      text(['28–571', '54–922', '67–158', '30–466'][i - 8], 51, 209, 127, 421)
    } else if (i === 12) {
      ctx.strokeRect(25, 23, 462, 208)
      text('HX / 420', 38, 112, 92, 407)
      text('FLOW   SUPPLY', 41, 154, 32, 269)
      text('TESTED    2.1 MPa', 41, 202, 34, 306)
      arrow(410, 169, 1)
    } else if (i === 13) {
      text('AUTH', 47, 108, 77, 243)
      text('SCAN    ID', 48, 176, 47, 217)
      ctx.lineWidth = 11
      ctx.strokeRect(352, 81, 88, 111)
      ctx.beginPath()
      ctx.arc(396, 81, 34, Math.PI, Math.PI * 2)
      ctx.stroke()
      ctx.fillRect(387, 129, 17, 27)
    } else if (i === 14) {
      text('04', 26, 184, 207, 192)
      text('DECK', 248, 111, 79, 188)
      text('ACCESS', 251, 176, 56, 194)
    } else if (i === 15) {
      text('POWER', 49, 83, 56, 309)
      for (let j = 0; j < 11; j++) ctx.fillRect(51 + 36 * j, 104, 31, 24)
      text('RESERVE   73%', 52, 205, 50, 396)
    } else if (i === 16 || i === 18) {
      // These strips are mounted on an inverter grille and an HV gate.
      // Account for their wider physical aspect before rasterization.
      ctx.scale(1, 3.2)
      ctx.lineWidth = 2.6
      ctx.strokeRect(9, 8, 494, 64)
      if (i === 16) {
        text('PV 12', 24, 57, 46, 126)
        ctx.fillRect(174, 15, 3, 47)
        text('STRING INVERTER', 191, 41, 30, 294)
        text('ISOLATE DC BEFORE REMOVAL', 191, 62, 17, 288)
      } else {
        ctx.beginPath()
        ctx.moveTo(24, 61)
        ctx.lineTo(52, 17)
        ctx.lineTo(80, 61)
        ctx.closePath()
        ctx.stroke()
        text('!', 47, 55, 32, 14)
        text('HV', 99, 59, 50, 93)
        ctx.fillRect(199, 15, 3, 47)
        text('TRANSFORMER', 219, 41, 32, 258)
        text('LOCK OUT BEFORE SERVICE', 219, 62, 18, 257)
      }
    } else if (i === 17 || i === 19) {
      text(i === 17 ? 'DC LINK' : 'AC BUS', 29, 105, 99, 428)
      ctx.fillRect(35, 121, 442, 5)
      // The lower half is reserved for live meter segments.
    } else if (i === 20 || i === 21) {
      // The entrance surround is 4.16 m wide by 560 mm high.
      ctx.scale(1, 3.714)
      ctx.fillRect(81, 10, 2, 49)
      if (i === 20) {
        // Recessed terraces in the residence symbol.
        ctx.fillRect(19, 29, 11, 25)
        ctx.fillRect(34, 15, 11, 39)
        ctx.fillRect(49, 23, 11, 31)
        text('RESIDENCES', 103, 52, 48, 383, true)
      } else {
        // Opposing platform arrows share their centre line.
        ctx.save()
        ctx.translate(39, 34)
        ctx.scale(0.471, 0.326)
        arrow(0, -31, 1)
        arrow(0, 31, -1)
        ctx.restore()
        text('TRANSFER', 103, 52, 48, 383, true)
      }
    } else if (i === 22 || i === 23) {
      text(i === 22 ? 'LIFTS' : 'PLATFORM', 28, 96, 86, 341)
      ctx.fillRect(31, 121, 452, 5)
      text(i === 22 ? 'MAIN LOBBY' : 'LOCAL', 31, 179, 48, 341)
      text(i === 22 ? 'RESIDENTS ONLY' : 'EXPRESS', 31, 228, 37, 326)
      arrow(432, 66, 1)
    } else if (i === 24) {
      text('TICKETS', 24, 92, 94, 399)
      ctx.fillRect(29, 116, 452, 6)
      text('LOCAL', 29, 172, 42, 239)
      text('EXPRESS', 29, 224, 42, 269)
      ctx.save()
      ctx.scale(0.501, 0.501)
      arrow(894, 314, 1)
      arrow(894, 416, 1)
      ctx.restore()
    } else if (i === 25) {
      text('SCAN', 25, 107, 89, 257)
      text('PASS', 25, 207, 89, 257)
      ctx.lineWidth = 13
      ctx.strokeRect(324, 44, 146, 102)
      ctx.fillRect(326, 68, 141, 17)
      for (const r of [3, 26, 49]) {
        ctx.beginPath()
        ctx.arc(398, 211, r, -2.37, -0.78)
        ctx.stroke()
      }
    } else if (i === 26) {
      // Passenger wayfinding on the back wall of the public hall.
      text('TRANSIT', 19, 44, 33, 167)
      text('LOCAL', 25, 103, 24, 97)
      text('EXPRESS', 25, 222, 24, 127)
      ctx.lineWidth = 9
      ctx.lineJoin = 'round'
      ctx.beginPath()
      ctx.moveTo(138, 95)
      ctx.lineTo(334, 95)
      ctx.lineTo(396, 157)
      ctx.lineTo(486, 157)
      ctx.moveTo(171, 214)
      ctx.lineTo(211, 214)
      ctx.lineTo(268, 157)
      ctx.lineTo(396, 157)
      ctx.stroke()
      for (const [x, y] of [
        [138, 95],
        [227, 95],
        [334, 95],
        [396, 157],
        [486, 157],
        [171, 214],
        [268, 157],
      ]) {
        ctx.beginPath()
        ctx.arc(x, y, 11, 0, Math.PI * 2)
        ctx.fill()
        ctx.clearRect(x - 4, y - 4, 8, 8)
      }
      text('PORT', 315, 66, 19, 86)
      text('CENTRAL', 352, 199, 20, 114)
    } else if (i === 27) {
      for (let y = 0; y < 3; y++)
        for (let x = 0; x < 6; x++) {
          const room = String(100 * (y + 1) + x + 1)
          ctx.save()
          ctx.translate((x * 512) / 6, y * 64)
          ctx.scale(1, 1.74)
          text(room, 9.5, 29, 32, 66.33, true)
          ctx.restore()
        }
      // Last quarter of the same plate carries the ticket keypad.
      for (let key = 0; key < 10; key++) text(String(key), key * 51.2 + 10.6, 241, 47, 30, true)
    } else if(i===28) {
      ctx.lineWidth=6
      ctx.strokeRect(14,16,484,224)
      text('GROUND  POWER',29,117,100,451,true)
      ctx.fillRect(28,159,453,6)
      text('E / 06   •   EXTERNAL  SUPPLY',29,211,41,450,true)
    } else if(i===29) {
      text('READY',31,107,85,342)
      ctx.fillRect(31,121,447,3)
      text('DC     0.0 kW',32,211,66,432)
      for(let i=0;i<4;i++)ctx.fillRect(388+i*23,46,13,58)
    } else {
      text('CLASS  4    /    LAMINATE', 32, 60, 31, 447)
      text('ISO   210    •    6 / 16 / 6', 32, 111, 33, 418)
      for (let x = 32; x < 469;) {
        const w = 1 + ((x * 37) % 7)
        ctx.fillRect(x, 127, w, 61)
        x += w + 2 + (x % 5)
      }
      text('VG    22   040   •   SERIAL   362481', 32, 220, 23, 443)
    }
    ctx.restore()
  }
  const rgba = ctx.getImageData(0, 0, decalWidth, decalHeight).data
  const mask = new Uint8Array(decalWidth * decalHeight)
  for (let i = 0; i < mask.length; i++) mask[i] = rgba[i * 4 + 3]
  return mask
}
