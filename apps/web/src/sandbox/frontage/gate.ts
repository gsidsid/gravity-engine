import { metal, milled, captive, gland, formedTube } from '../port/metalwork'
import { legend, label } from '../port/legends'
import { type Works, tile, coat } from '../port/kit'
import { facade } from '../port/fabrication'
import { type V, X, Z, Y, along } from '../vessel/geometry'
import { stock, sides, finish, clad, plate } from './stock'
import { letters } from './sign'

// The opening is an apron-level receiving dock. Its floor and all door
// hardware are on the protected side of the flight terrace's outer wall.
// Coordinates are referenced to the south lane at the shared grade.
const down: V = [0, -1, 0]
const face = -3.96

function lantern(g: Works, x: number, h: number, z: number, fine: boolean) {
  const strip = (width: number, y: number, d: number): V[] => [
    [x - width, h + y + 0.031, z + d - 0.014],
    [x + width, h + y + 0.031, z + d - 0.014],
    [x + width, h + y - 0.031, z + d + 0.014],
    [x - width, h + y - 0.031, z + d + 0.014],
  ]
  g.box(stock.ebonite, [x, h + 0.022, z], [1.63, 0.161, 0.285])
  g.sheet(tile.light, 0xffeed1, strip(0.686, -0.021, 0.162), [0, -0.341, 1])
  if (!fine) {
    g.lamp([x, h - 0.139, z + 0.278], 0xffe1b3, 2.37, -1.19)
    return
  }
  g.box(stock.satin, [x, h + 0.089, z + 0.041], [1.675, 0.045, 0.335], 0.014)
  for (const s of sides) {
    g.box(stock.alloy, [x + s * 0.771, h - 0.005, z + 0.127], [0.084, 0.164, 0.175], 0.021)
    g.pipe(
      stock.satin,
      [x + s * 0.77, h + 0.018, z + 0.192],
      [x + s * 0.77, h + 0.018, z + 0.227],
      0.017,
      10,
    )
  }
  for (let j = -2; j <= 2; j++) {
    const p = x + 0.23 * j
    g.beam(stock.satin, [p, h - 0.065, z + 0.185], [p, h + 0.052, z + 0.144], 0.009, 0.011)
  }
}

function bumper(g: Works, x: number, z: number, fine: boolean) {
  const center: V = [x, 0, z]
  const axis = along(center, [x, 1, z])
  const collar = (color: number, lo: number, hi: number, r: number) => {
    g.g.band(coat(color), center, lo, hi, r, 0, 0.008, fine ? 28 : 8, axis)
  }
  collar(stock.ebonite, 0.039, 0.119, 0.247)
  collar(stock.satin, 0.119, 0.169, 0.203)
  collar(stock.safety, 0.169, 0.807, 0.129)
  collar(stock.ebonite, 0.807, 0.951, 0.134)
  collar(stock.safety, 0.951, 1.036, 0.129)
  if (!fine) return
  collar(stock.casing, 0.848, 0.927, 0.138)
  collar(stock.satin, 1.032, 1.049, 0.08)
  for (let k = 0; k < 6; k++) {
    const a = (k * Math.PI) / 3
    const X = x + 0.175 * Math.sin(a),
      Z = z + 0.175 * Math.cos(a)
    g.pipe(stock.satin, [X, 0.16, Z], [X, 0.182, Z], 0.021, 6)
  }
}

function chest(g: Works, x: number, z: number, fine: boolean) {
  // Recessed roller brake and utility box inside its own weather shield.
  g.box(stock.ebonite, [x, 1.51, z], [0.632, 1.25, 0.187], 0.055)
  if (!fine) return
  milled(g.g, metal.satin(), [x, 1.52, z + 0.093], 0.541, 1.104, 0.125, 0.044, 0.012)
  milled(g.g, metal.enamel(stock.shell), [x, 1.56, z + 0.149], 0.448, 0.811, 0.066, 0.026, 0.009)
  g.box(stock.ebonite, [x, 1.634, z + 0.184], [0.405, 0.622, 0.057], 0.011)
  legend(g.g, label.release, [x, 1.437, z + 0.214], 0.382, 0.097, 0.11)
  legend(g.g, label.regulator, [x, 1.839, z + 0.214], 0.373, 0.093, 0.49)
  milled(g.g, metal.satin(), [x, 1.636, z + 0.233], 0.289, 0.159, 0.044, 0.027, 0.006)
  for (const sign of sides) {
    captive(g.g, [x + sign * 0.121, 1.635, z + 0.255], 0.024)
    g.g.pipe(
      metal.turned(),
      [x + sign * 0.063, 1.638, z + 0.251],
      [x + sign * 0.063, 1.638, z + 0.284],
      0.049,
      24,
    )
    g.g.pipe(
      metal.elastic(),
      [x + sign * 0.063, 1.638, z + 0.281],
      [x + sign * 0.063, 1.638, z + 0.292],
      0.04,
      24,
    )
    g.g.pipe(
      sign > 0 ? metal.optic(0x439a6c) : metal.amber(0xa34527),
      [x + sign * 0.063, 1.638, z + 0.291],
      [x + sign * 0.063, 1.638, z + 0.311],
      0.031,
      24,
    )
  }
  g.box(stock.safety, [x, 1.149, z + 0.171], [0.431, 0.082, 0.025])
  for (const a of sides) {
    for (const b of sides) captive(g.g, [x + a * 0.216, 1.533 + b * 0.387, z + 0.16], 0.026)
  }
  for (const s of sides) {
    g.g.pipe(
      metal.satin(),
      [x + s * 0.153, 0.99, z + 0.065],
      [x + s * 0.153, 0.766, z + 0.065],
      0.047,
      16,
    )
    gland(g.g, [x + s * 0.153, 0.786, z + 0.065], Y, 0.046, 16)
    g.pipe(
      stock.ebonite,
      [x + s * 0.153, 0.766, z + 0.065],
      [x + s * 0.153, 0.138, z + 0.065],
      0.033,
      12,
    )
    g.box(stock.ebonite, [x + s * 0.153, 0.143, z + 0.056], [0.09, 0.077, 0.112])
    captive(g.g, [x + s * 0.181, 1.042, z + 0.156], 0.031)
  }
  g.g.box(metal.enamel(), [x, 2.118, z + 0.107], [0.673, 0.036, 0.33], 0.011)
  legend(g.g, label.isolation, [x, 2.015, z + 0.158], 0.348, 0.087, 0.074)
}

function closure(g: Works, top: number, half: number, fine: boolean) {
  const frame = half + 0.431
  const h = top - 0.407
  const c = 0.54
  const plane = face - 0.42
  // Cold-formed blades fit between the two tracks. Each interlocking
  // return faces down, leaving a shadow at the feed slot.
  g.box(stock.deep, [0, h / 2, plane - 0.14], [2 * half + 0.32, h, 0.284])
  if (fine) {
    const blades = Math.max(6, Math.round(h / 0.31))
    const pitch = (h - 0.16) / blades
    clad(g, finish.extrusion, () => {
      for (let j = 0; j < blades; j++) {
        const y = 0.146 + j * pitch
        const out = plane + 0.044
        g.g.face(
          [
            [-half, y, out],
            [half, y, out],
            [half, y + pitch - 0.014, out - 0.021],
            [-half, y + pitch - 0.014, out - 0.021],
          ],
          coat(stock.shell),
          Z,
        )
        g.g.face(
          [
            [-half, y + pitch - 0.014, out - 0.021],
            [half, y + pitch - 0.014, out - 0.021],
            [half, y + pitch - 0.01, plane + 0.005],
            [-half, y + pitch - 0.01, plane + 0.005],
          ],
          coat(stock.satin),
          Y,
        )
      }
    })
    g.box(stock.ebonite, [0, 0.104, plane - 0.004], [2 * half, 0.112, 0.194], 0.014)
    g.box(stock.satin, [0, 0.151, plane + 0.064], [2 * half, 0.057, 0.069])
    for (const s of sides) {
      const x = s * (half * 0.66)
      g.box(stock.ebonite, [x, 0.241, plane + 0.061], [0.834, 0.117, 0.048], 0.012)
      g.box(stock.safety, [x, 0.242, plane + 0.084], [0.731, 0.074, 0.024])
      for (const y of [0.413, 1.544, h - 0.176]) {
        g.box(stock.alloy, [s * (half - 0.09), y, plane + 0.075], [0.164, 0.127, 0.082])
        g.pipe(
          stock.satin,
          [s * (half - 0.093), y, plane + 0.093],
          [s * (half - 0.093), y, plane + 0.122],
          0.033,
          6,
        )
      }
    }
  }
  for (const s of sides) {
    // Two stems form a real recessed U channel with a replaceable EPDM edge.
    const x = s * frame
    g.box(stock.ebonite, [x - 0.291 * s, h / 2, plane + 0.216], [0.291, h, 0.613])
    g.box(stock.alloy, [x, h / 2, face - 0.213], [0.686, h, 0.694], 0.046)
    g.box(stock.casing, [x + 0.136 * s, h / 2, face + 0.091], [0.386, h, 0.258], 0.045)
    g.box(stock.safety, [x - 0.213 * s, h / 2, face + 0.135], [0.118, h - 0.116, 0.107])
    const a: V = [s * (half - 0.073), h - c, face - 0.01],
      b: V = [s * (half - 0.073 - c), h, face - 0.01]
    g.g.beam(coat(stock.alloy), a, b, 0.319, 0.612, 0.022)
    if (!fine) continue
    g.g.face(
      [
        [s * (half - 0.885), h, face - 0.185],
        [s * half, h, face - 0.185],
        [s * half, h - 0.885, face - 0.185],
      ],
      coat(stock.shell),
      Z,
    )
    for (const y of [0.231, h - 0.428]) {
      g.box(stock.alloy, [x + 0.089 * s, y, face + 0.205], [0.582, 0.307, 0.197], 0.041)
      for (const q of sides)
        g.pipe(
          stock.satin,
          [x + 0.089 * s + q * 0.184, y, face + 0.28],
          [x + 0.089 * s + q * 0.184, y, face + 0.317],
          0.027,
          6,
        )
    }
    chest(g, s * (frame + 0.804), face + 0.219, fine)
    legend(g.g, label.warning, [s * (half - 1.1), 1.53, plane + 0.055], 0.927, 0.231, 0.139)
  }
  g.box(stock.alloy, [0, h + 0.19, face - 0.272], [2 * frame + 1, 0.43, 1.096], 0.051)
  g.box(stock.ebonite, [0, h + 0.014, face + 0.134], [2 * frame - 0.14, 0.096, 0.353], 0.012)
  facade(g, tile.light, [0, h + 0.119, face + 0.284], 2.44, 0.046, 'z', 1)
}

function vestibule(g: Works, l: number, r: number, h: number, fine: boolean) {
  const w = r - l,
    x = (r + l) * 0.5
  const seam = face - 0.41
  // The uprights and mullions are cast. Recessed glazing and viewing
  // reflections are fitted to these measured openings by the shared pass.
  g.box(stock.shell, [x, h * 0.5, seam - 0.158], [w, h, 0.315])
  const y = 0.616,
    span = h - 0.971
  facade(g, tile.glazing, [x, y + 0.5 * span, seam + 0.017], w - 0.182, span, 'z', 1)
  g.box(stock.alloy, [x, 0.33, seam + 0.117], [w, 0.562, 0.461], 0.031)
  g.box(stock.satin, [x, 0.584, seam + 0.172], [w, 0.117, 0.467], 0.021)
  g.box(stock.casing, [x, h - 0.211, seam + 0.148], [w, 0.419, 0.417], 0.026)
  for (const q of [l, r]) {
    g.box(stock.ebonite, [q, h / 2, seam + 0.133], [0.403, h, 0.652])
    g.box(stock.casing, [q, h / 2, seam + 0.295], [0.36, h, 0.494], 0.039)
  }
  if (!fine) return
  milled(g.g, metal.carbon(), [x, h - 0.217, seam + 0.376], 1.693, 0.404, 0.056, 0.054, 0.012)
  legend(g.g, label.transit, [x, h - 0.217, seam + 0.406], 1.46, 0.361, 0.612)
  g.box(stock.ebonite, [x, 0.278, seam + 0.334], [w - 0.67, 0.166, 0.111])
  for (let j = 0; j < 14; j++) {
    const a = x + ((j - 6.5) * (w - 0.92)) / 14
    g.box(stock.alloy, [a, 0.285, seam + 0.392], [0.032, 0.166, 0.065])
  }
}

export function dock(g: Works, id: number, rise: number, fine: boolean) {
  const hi = rise - 1.86
  if (fine) g.relief = { width: 32.2, height: hi, top: 0.05, bottom: -5.04 }
  const half = id === 2 ? 6.2 : 3.67
  // The leading centimetres of the lane meet the same finish datum as the
  // adjoining pavement. Edge beams make the overhang legible from grade.
  g.g.face(
    [
      [-16, 0.011, 0],
      [16, 0.011, 0],
      [16, 0.063, -1],
      [-16, 0.063, -1],
    ],
    coat(stock.cement),
    Y,
  )
  plate(g, stock.mineral, 0.063, 0, -3.653, 16, 2.653)
  closure(g, hi, half, fine)
  for (const s of sides) {
    const x = s * (half + 1.367)
    g.box(stock.shell, [x, hi / 2, face - 0.139], [1.94, hi, 0.742], 0.117)
    g.box(stock.ebonite, [s * 14.62, hi / 2, -4.71], [2.814, hi, 3.228], 0.163)
    g.box(stock.alloy, [s * 14.6, hi / 2, -2.831], [2.638, hi, 0.94], 0.161)
    g.box(stock.shell, [s * 14.571, hi / 2, -2.351], [2.271, hi - 0.392, 0.529], 0.106)
    if (s === 1) vestibule(g, half + 2.36, 13.27, hi, fine)
    else {
      const w = 13.44 - (half + 2.24),
        x = -(13.44 + half + 2.24) / 2
      g.box(stock.ceramic, [x, hi / 2, face - 0.272], [w, hi, 0.751], 0.075)
      g.box(
        stock.deep,
        [x, hi * 0.546, face + 0.067],
        [w - 0.354, Math.min(hi * 0.8, 2.67), 0.383],
        0.071,
      )
      letters(g, 'R' + id, [x, hi * 0.546, face + 0.27], X, down, 1.37, stock.quartz, true)
      if (fine) {
        milled(
          g.g,
          metal.satin(),
          [x, hi * 0.546 - 0.983, face + 0.272],
          2.351,
          0.513,
          0.048,
          0.043,
          0.011,
        )
        legend(g.g, label.identity, [x, hi * 0.546 - 0.983, face + 0.297], 2.217, 0.468, 0.196)
      }
      for (let j = 0; j < 3; j++) {
        const a = x + w * 0.413 - j * 0.165
        g.beam(
          stock.safety,
          [a, hi * 0.546 + 0.471, face + 0.267],
          [a - 0.284, hi * 0.546 - 0.354, face + 0.267],
          0.076,
          0.027,
        )
      }
    }
    lantern(g, s * (half * 0.619), hi - 0.236, face + 0.192, fine)
    lantern(g, s * 11.364, hi - 0.23, face + 0.444, fine)
    if (fine) {
      // Raised sill stops outside the wheel paths.
      for (const a of [half + 0.454, 13.1]) bumper(g, s * a, -1.51, fine)
      for (const a of [half + 0.307, half + 0.48])
        plate(g, stock.safety, 0.075, s * a, -2.508, 0.047, 1.497)
      const y = hi - 0.397
      const port = half + 1.647
      for (const a of [-0.054, 0.128]) {
        formedTube(
          g.g,
          metal.satin(),
          [
            [s * port, y + a, face - 0.222],
            [s * port, y + a, -1.42],
            [s * 13.571, y + a, -1.42],
            [s * 13.571, y + a, face - 0.222],
          ],
          0.064,
          0.209,
          16,
        )
        for (const u of [
          port + 0.511,
          port + (13.57 - port) * 0.38,
          port + (13.57 - port) * 0.686,
          13.102,
        ]) {
          gland(g.g, [s * u, y + a, -1.42], X, 0.064, 16)
          g.box(stock.alloy, [s * u, y + a + 0.217, -1.422], [0.056, 0.399, 0.101])
        }
        for (const u of [port, 13.571]) {
          gland(g.g, [s * u, y + a, -2.13], Z, 0.064, 16)
        }
      }
    }
  }
}
