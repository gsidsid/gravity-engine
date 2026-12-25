import { type V, along, tau } from '../vessel/geometry'
import {
  type Works,
  coat,
  up,
  tile,
  aluminium,
  concrete,
  cream,
  carbon,
  steel,
  safety,
  oxide,
  blue,
} from './kit'

function tank(g: Works, x: number, z: number, r: number, h: number) {
  const a: V = [x, 0, z]
  g.g.turn(
    coat(cream),
    a,
    [
      [-0.118, r],
      [h, r],
      [h + r * 0.28, 0.863 * r],
      [h + 0.472 * r, 0.56 * r],
      [h + 0.58 * r, 0.261 * r],
      [h + 0.59 * r, 0],
    ],
    26,
    up,
  )
  for (const y of [0.51, h * 0.295, h * 0.632, h - 0.22]) {
    g.g.band(coat(y === 0.51 ? steel : aluminium), a, y, y + 0.34, r + 0.168, r - 0.211, 0, 26, up)
  }
  g.g.band(coat(oxide), a, 0.761 * h, 0.761 * h + 1.374, r + 0.07, r - 0.147, 0, 26, up)
  g.g.band(coat(steel), a, h + 0.52 * r, h + 0.62 * r, 0.342 * r, 0, 0.075, 16, up)
  g.g.band(coat(blue), a, h + 0.599 * r, h + 0.713 * r, 0.19 * r, 0, 0.072, 12, up)
  for (const s of [-1, 1]) {
    const tube: V = [x + r + 0.41, h + 0.141, z + 1.08 * s]
    g.pipe(steel, [tube[0], 0.2, tube[2]], tube, 0.27)
    g.pipe(steel, tube, [x + 0.192 * r, h + 0.669 * r, z + 1.08 * s], 0.28)
    g.pipe(
      oxide,
      [x + 0.192 * r, h + 0.669 * r, z + 1.08 * s],
      [x + 0.124 * r, h + 0.802 * r, z + 1.08 * s],
      0.272,
    )
  }
  for (let y = 1; y < h; y += 1.2)
    g.beam(aluminium, [x + r + 0.34, y, z - 1.17], [x + r + 0.34, y, z + 1.17], 0.119)
  for (let j = 0; j < 16; j++) {
    const t = (tau * j) / 16
    const at = (a: number, y: number): V => [
      x + (r + 0.211) * Math.cos(a),
      h + y,
      z + (r + 0.211) * Math.sin(a),
    ]
    g.beam(steel, at(t, 0), at(t, 1.17), 0.127)
    g.beam(safety, at(t, 1.17), at(t + tau / 16, 1.17), 0.107)
  }
  g.lamp([x, h + r * 0.859, z], 0xfe4226, 4.62, 1)
}

// Jacketed accumulator on six legs with an equatorial inspection walk.
function accumulator(g: Works, x: number, z: number, r: number) {
  const a: V = [x, r + 5.37, z]
  const profile: [number, number][] = Array.from({ length: 15 }, (_, i) => {
    const t = ((i - 7) * tau) / 30
    return [r * Math.sin(t), r * Math.cos(t)]
  })
  g.g.turn(coat(aluminium), a, profile, 30, up)
  g.g.band(coat(steel), a, -0.426, 0.226, r + 1.125, r - 0.51, 0, 30, up)
  g.g.band(coat(cream), a, r - 0.381, r + 0.181, r * 0.24, 0, 0.071, 18, up)
  g.pipe(steel, [x, a[1] + r, z], [x, a[1] + r + 1.712, z], 1.317)
  for (let i = 0; i < 18; i++) {
    const angle = (i * tau) / 18
    const p = (t: number, h: number, d: number): V => [x + Math.cos(t) * d, h, z + Math.sin(t) * d]
    if (i % 3 === 0) {
      g.box(concrete, p(angle, 0.823, r * 0.869), [3.292, 1.692, 3.487])
      g.beam(steel, p(angle, 0.914, r * 0.869), p(angle, a[1] - 0.311, r * 0.863), 1.326)
      g.beam(blue, p(angle, 3, r * 0.869), p(angle + tau / 6, a[1] - 2, r * 0.863), 0.374)
    }
    g.beam(steel, p(angle, a[1] + 0.2, r + 0.933), p(angle, a[1] + 1.41, r + 0.933), 0.1)
    g.beam(
      safety,
      p(angle, a[1] + 1.419, r + 0.933),
      p(angle + tau / 18, a[1] + 1.419, r + 0.933),
      0.108,
    )
  }
  g.pipe(oxide, [x, a[1] + r + 1.763, z], [x + r + 2, a[1] + r + 1.763, z], 0.527)
  g.pipe(steel, [x + r + 2, 1, z], [x + r + 2, a[1] + r + 1.763, z], 0.541)
  g.lamp([x, a[1] + r + 2.141, z], 0xff5132, 3.417, 1)
}

function stack(g: Works, x: number, z: number, h: number, r: number) {
  const corners = [
    [r, r],
    [r, -r],
    [-r, -r],
    [-r, r],
  ]
  for (let side = 0; side < 4; side++) {
    const [a, b] = corners[side],
      [c, d] = corners[(side + 1) % 4]
    g.beam(steel, [x + a, 0, z + b], [x + a, h, z + b], 0.41)
    for (let j = 0; j < h / 6; j++) {
      const m = j % 3 === 0 ? oxide : aluminium
      g.beam(m, [x + a, j * 6, z + b], [x + c, j * 6 + 6, z + d], 0.226)
      g.beam(steel, [x + c, j * 6, z + d], [x + a, j * 6 + 6, z + b], 0.143)
    }
  }
  for (let j = 0; j < h / 6; j++) {
    g.box(j % 3 === 0 ? oxide : steel, [x, j * 6 + 5.75, z], [2 * r + 0.94, 0.53, 2 * r + 0.94])
    g.box(steel, [x + 0.25 * r, j * 6 + 3, z - 0.32 * r], [1.53, 6.28, 1.77])
  }
  g.pipe(oxide, [x, h, z], [x, h + 8, z], 0.348, 7, 0.188)
  g.pipe(cream, [x, h + 2, z], [x, h + 4, z], 0.356, 7)
  g.lamp([x, h + 8.069, z], 0xff3723, 8.65, 1)
}

// Pressure reservoirs are behind a retaining wall. Pipe carriers are raised
// above the service walk with an independent line for each storage row.
export function fuel(g: Works) {
  for (const t of [-1, 1]) {
    g.box(concrete, [-186, 1.18, 167 + t * 57], [101, 2.43, 0.849])
    g.box(concrete, [-186 + t * 50, 1.18, 167], [0.849, 2.43, 114])
  }
  for (let i = 0; i < 3; i++) {
    const z = 131 + 34 * i
    if (i === 2) accumulator(g, -216, z, 13.19)
    else tank(g, -216, z, i === 1 ? 12.31 : 13.22, i === 1 ? 30.31 : 46.57)
    if (i === 1) accumulator(g, -181, z, 11.71)
    else tank(g, -181, z, i === 2 ? 8.583 : 10.78, i === 2 ? 32.77 : 22.71)
  }
  for (let i = 0; i < 3; i++) {
    const y = 7.22 + i * 2.37
    g.pipe(i === 2 ? oxide : steel, [-232, y, 115], [-232, y, 217], 0.704)
    for (let j = 0; j < 7; j++) {
      const z = 115 + j * 16.5
      if (i === 0) g.box(steel, [-232.42, 6.32, z], [1.247, 12.73, 1.73])
      if (j % 2) g.pipe(steel, [-232, y, z], [-216, y, z], 0.612)
    }
  }
  stack(g, -147, 123, 66, 3.12)
  stack(g, -148, 216, 24, 1.934)
  for (let i = 0; i < 3; i++) {
    const x = -162 + 1.79 * i
    const color = i === 0 ? oxide : i === 1 ? blue : aluminium
    g.pipe(color, [x, 4.45, 103], [x, 4.45, 213], 0.675)
    for (let j = 0; j < 3; j++) {
      const z = 132 + j * 34 + 2 * i
      g.pipe(steel, [x, 4.45, z], [x, 7.621, z], 0.616)
      g.pipe(color, [x, 7.621, z], [-173, 7.621, z], 0.615)
    }
  }
  for (let j = 0; j < 13; j++) {
    const z = 106 + 8.59 * j
    g.box(steel, [-160.5, 3.659, z], [6.83, 0.38, 1.38])
    for (const t of [-1, 1]) g.box(concrete, [-160.5 + 2.63 * t, 1.893, z], [0.828, 3.631, 0.967])
  }
  for (let k = 0; k < 3; k++) {
    const at: V = [-148, 3.461, 146 + k * 21]
    const axis = along([0, 0, 0], [0, 0, 1])
    g.g.turn(
      coat(aluminium),
      at,
      [
        [-7.8, 0],
        [-7.77, 1.84],
        [-6.31, 3],
        [6.31, 3],
        [7.77, 1.84],
        [7.8, 0],
      ],
      12,
      axis,
    )
    for (const t of [-1, 1]) {
      g.g.band(coat(steel), at, t * 4, t * 4 + 0.52, 3.13, 2.89, 0, 12, axis)
      g.box(concrete, [-148, 0.875, at[2] + t * 4], [4.61, 1.81, 2.617])
    }
  }
}

export function depot(g: Works) {
  const swatches = [blue, steel, cream, oxide, 0x77674a, 0x787e77, 0x666353]
  for (let row = 0; row < 5; row++)
    for (let col = 0; col < 7; col++) {
      const x = 149 + row * 5.83,
        z = -208 + col * 14.2
      const height = 1 + ((row * 5 + col * 7) % 4)
      for (let k = 0; k < height; k++) {
        const color = swatches[(3 * col + 5 * row + k * 3) % 7],
          h = k * 2.707 + 1.353
        g.box(color, [x, h, z], [2.834, 2.67, 12.412])
        g.face(tile.container, x - 1.427, h, z, 12.279, 2.512, -1, color)
        g.roof(tile.rib, x, h + 1.34, z, 2.707, 12.33, color)
      }
    }
  // An offset travelling crane and a suspended empty spreader.
  for (const x of [134, 186]) {
    g.box(concrete, [x, 0.244, -163], [1.347, 0.52, 103])
    g.box(steel, [x, 0.582, -163], [0.388, 0.389, 103])
    for (let j = 0; j < 22; j++) g.box(carbon, [x, 0.438, -113 - j * 4.58], [1.771, 0.376, 0.37])
    for (const t of [-1, 1]) {
      const p: V = [x, 0.87, -167 + t * 7]
      const top: V = [x, 22, -167 + t * 2.482]
      g.beam(oxide, p, top, 1.412, 0.527)
      for (const d of [-1, 1]) {
        g.beam(safety, [x + d * 0.581, 0.831, p[2]], [x + d * 0.581, 22, top[2]], 0.761, 0.161)
      }
      g.box(steel, p, [2.263, 1.7, 4.39])
      g.face(tile.checker, x - 1.153, p[1] + 0.247, p[2], 3.676, 0.517, -1)
      g.beam(steel, [x, 6, -167 + t * 6.02], [x + (x < 150 ? 1 : -1) * 7.613, 21.61, top[2]], 0.421)
      g.beam(aluminium, [x, 16.73, -167 + t * 3.516], [x - 3.117, 20.83, top[2]], 0.361)
      for (const d of [-1, 1])
        g.pipe(
          carbon,
          [x - 0.782, 0.827, p[2] + 1.39 * d],
          [x + 0.782, 0.827, p[2] + 1.39 * d],
          0.61,
          10,
        )
    }
    g.box(steel, [x, 5, -167], [1.351, 1.062, 12.61])
  }
  for (const t of [-1, 1]) {
    const z = -167 + t * 2.548
    g.box(oxide, [163, 22.426, z], [72, 2.358, 1.647])
    g.box(safety, [163, 23.913, z], [72, 0.531, 1.949])
    g.box(aluminium, [163, 24.283, z + t * 0.83], [72, 0.3, 1.472])
    g.beam(steel, [127, 25.419, z + t * 1.34], [199, 25.419, z + t * 1.34], 0.126)
    for (let j = 0; j < 26; j++)
      g.beam(steel, [127 + j * 2.88, 24.17, z + t * 1.34], [127 + j * 2.88, 25.42, z + t * 1.34], 0.121)
    for (let j = 0; j < 12; j++)
      g.beam(
        steel,
        [132 + j * 5.4, 21.327, z + t * 0.873],
        [136.42 + j * 5.4, 23.179, z + t * 0.873],
        0.164,
      )
    for (let j = 0; j < 13; j++)
      g.box(carbon, [130 + j * 5.4, 22.3, z + t * 0.91], [0.241, 1.877, 0.161])
  }
  g.box(steel, [178, 24.513, -167], [6.63, 1.23, 7.836])
  for (const t of [-1, 1])
    g.pipe(steel, [178, 24, -167 + t * 1.46], [178, 13.881, -167 + t * 5.318], 0.087, 5)
  g.box(safety, [178, 13.78, -167], [2.711, 0.693, 12.046])
  g.box(carbon, [129.21, 20.77, -167], [3.738, 3.479, 4.683])
  for (const t of [-1, 1]) {
    g.box(cream, [129.14, 19.731, -167], [3.952, 0.323, 4.889])
    g.lamp([127.458, 19.295, -167 + t * 1.461], 0xffbc6a, 2.982)
    g.beam(steel, [132.97, 1.521, -167 + t * 0.814], [132.97, 24.283, -167 + t * 0.814], 0.144)
  }
  for (let j = 0; j < 40; j++)
    g.beam(
      aluminium,
      [132.97, 1.639 + j * 0.566, -167.829],
      [132.97, 1.639 + j * 0.566, -166.171],
      0.082,
    )
  g.face(tile.windows, 127.31, 20.77, -167, 4.537, 2.661, -1)
  g.lamp([128, 24.151, -164], 0xff3520, 4.12, 1)
}
