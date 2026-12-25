// Field kits bolt to standard hard points above each final drive. Hardware
// is specific to the terminal, even when a pair use the same paint batch.
import { add, type V } from '../vessel/geometry'
import { tile } from '../port/kit'
import {
  type Rig,
  signs,
  up,
  fore,
  steel,
  iron,
  graphite,
  brass,
  alloy,
  chrome,
  metal,
  carbon,
  signal,
  diode,
  scan,
} from './shop'
import { cameraHead } from './cab'

function polar(r: Rig, s: number) {
  const { half: w, nose, axles, wheel } = r.f
  const Z = nose - (r.role === 'carrier' ? 1.134 : 0.687)
  const x = s * (w - 0.083),
    normal: V = [s, 0, 0]
  const base = wheel * 2 + 0.044,
    top = base + (0.731 + 0.088 * (r.id % 4))
  const tall = r.role === 'plow' || r.role === 'service'
  const h = tall ? top + 0.417 : top
  // Heated corner flags are visible above drifting snow and low cargo.
  // Both grade-level contacts are captured inside the shoulder cheeks.
  r.cheek(
    r.accent,
    s,
    x + s * 0.136,
    [
      [Z - 0.316, base - 0.177],
      [Z - 0.134, base + 0.254],
      [Z + 0.069, base + 0.184],
      [Z + 0.264, base - 0.147],
      [Z - 0.137, base - 0.288],
    ],
    0.304,
    0.027,
    0,
    0.047,
  )
  r.pipe(iron, [x, base + 0.084, Z], [x, h - 0.092, Z - 0.094], 0.059, 11, 0.039)
  r.pipe(r.ivory, [x, h - 0.119, Z - 0.087], [x, h + 0.148, Z - 0.108], 0.068, 12)
  r.strip([x, h - 0.083, Z - 0.012], [x, h + 0.121, Z - 0.033], fore, 0.052, signal)
  // On a low sled the snow wand is the highest point. Its flexible tip
  // must stay with the shaft when the road and close models exchange.
  r.pipe(graphite, [x, h + 0.148, Z - 0.108], [x, h + 0.402, Z - 0.155], 0.019, 8, 0.009)
  const start = axles[0] - 0.196,
    end = axles[1] + 0.163
  const y = base + 0.084,
    a = s * (w - 0.077)
  r.cheek(
    r.ivory,
    s,
    a + s * 0.151,
    [
      [start, y],
      [start + 0.117, y + 0.363],
      [end - 0.416, y + 0.476],
      [end, y + 0.171],
      [end - 0.067, y - 0.018],
    ],
    0.268,
    0.037,
    0,
    0.067,
  )
  r.side(tile.checker, alloy, a + s * 0.161, y + 0.164, start + 0.323, 0.418, 0.129, s)
  if (!r.near) return
  r.socket(r.dark, [x + s * 0.146, base - 0.006, Z - 0.036], normal, 0.091)
  const heat: V[] = [
    [s * (w - 0.271), base - 0.037, Z + 0.208],
    [x + s * 0.094, base + 0.211, Z + 0.081],
    [x + s * 0.097, base + 0.332, Z - 0.264],
    [x + s * 0.039, base + 0.28, Z - 0.63],
    [x, base + 0.119, Z - 0.711],
  ]
  r.hose(r.ivory, heat, 0.039)
  r.hose(
    steel,
    heat.map((v) => add(v, [0, -0.079, 0])),
    0.044,
  )
  r.pipe(r.accent, [x, h - 0.072, Z - 0.089], [x, h + 0.022, Z - 0.098], 0.074)
  for (const k of signs) {
    r.screw([x + s * 0.144, base - 0.096, Z + k * 0.12], normal, 0.021)
    const z = k < 0 ? start + 0.195 : end - 0.342
    r.socket(r.trim, [a + s * 0.162, y + 0.277, z], normal, 0.071)
  }
  // Inboard pressure line and a hinged edge shield over the track inlet.
  for (let i = 0; i < 2; i++) {
    const v = y + 0.344 + i * 0.086
    r.hose(
      i ? r.accent : iron,
      [
        [a, v - 0.23, start + 0.053],
        [a, v - 0.027, start + 0.183],
        [a, v + 0.039, start + 0.419],
        [a, v + 0.143, end - 0.42],
        [a, v - 0.052, end - 0.149],
        [a, v - 0.247, end - 0.112],
      ],
      0.036,
    )
  }
  for (let i = 0; i < 7; i++) {
    const z = end - 0.34 - i * 0.101
    r.beam(
      steel,
      [a + s * 0.17, y + 0.052, z - 0.024],
      [a + s * 0.17, y + 0.216, z - 0.098],
      0.043,
      0.069,
    )
  }
}

// Heat rejection and cyclone dust separation. Alternating adapter frames
// take either an exposed radiator louvre or a taller closed separator.
function foundry(r: Rig, s: number) {
  const { half: w, axles, wheel } = r.f
  const short = r.role === 'tug' || r.role === 'plow'
  const rear = (axles[0] + axles[1]) / 2
  const z = short ? rear - 0.141 : rear
  const x = s * (w + 0.079),
    n: V = [s, 0, 0],
    base = 2 * wheel + 0.139
  const tall = (r.id + s + 2) % 2 === 0 && !short
  const top = base + (tall ? 0.918 : 0.643)
  r.cheek(
    r.trim,
    s,
    x,
    [
      [z - 0.803, base + 0.131],
      [z - 0.498, top],
      [z + 0.457, top - 0.052],
      [z + 0.83, base + 0.214],
      [z + 0.566, base - 0.032],
      [z - 0.446, base - 0.046],
    ],
    0.276,
    0.034,
    carbon,
    0.068,
  )
  const u = x + s * 0.014
  if (tall) {
    r.side(tile.grating, chrome, u, base + 0.437, z, 0.951, 0.583, s)
    r.box(brass, x - s * 0.127, top + 0.013, z, 0.317, 0.087, 0.921, 0.033)
  } else {
    r.side(tile.vent, chrome, u, base + 0.26, z, 0.971, 0.32, s)
  }
  const front = axles.at(-1)! - 0.318
  r.cheek(
    r.accent,
    s,
    x,
    [
      [front - 0.633, base + 0.069],
      [front - 0.412, base + 0.453],
      [front + 0.107, base + 0.311],
      [front + 0.571, base + 0.12],
      [front + 0.353, base - 0.089],
      [front - 0.434, base - 0.103],
    ],
    0.251,
    0.021,
    0,
    0.042,
  )
  if (!r.near) return
  for (const t of signs) {
    const a = z + t * 0.638
    r.socket(steel, [x + s * 0.009, base + 0.159, a], n, 0.073)
    r.socket(iron, [x + s * 0.007, base + 0.207, front - 0.221 + t * 0.131], n, 0.068)
    if (tall) {
      const m = x - s * 0.111,
        b = z + t * 0.33
      r.pipe(brass, [m, top + 0.011, b], [m, top + 0.146, b], 0.137, 18, 0.104)
      r.disc(
        graphite,
        [m, top + 0.15, b],
        up,
        [
          [0, 0.098],
          [0.036, 0.084],
          [0.036, 0],
        ],
        20,
      )
      r.pipe(steel, [m, top + 0.173, b], [m, top + 0.184, b], 0.062)
    }
  }
  for (let i = 0; i < (tall ? 9 : 7); i++) {
    const a = z - 0.43 + (0.913 * i) / (tall ? 9 : 7)
    r.beam(
      i % 3 === 1 ? brass : steel,
      [x + s * 0.034, base + 0.123, a + 0.066],
      [x + s * 0.034, top - 0.128, a - 0.059],
      0.04,
      0.036,
    )
  }
  for (let j = 0; j < 2; j++) {
    const y = base + j * 0.119
    const v = x + s * 0.009
    r.hose(
      j ? r.accent : alloy,
      [
        [v - s * 0.15, y - 0.019, z - 0.81],
        [v, y + 0.042, z - 0.757],
        [v, y + 0.221, z - 0.579],
        [v, y + 0.247, z - 0.449],
        [v - s * 0.098, y + 0.29, z - 0.363],
      ],
      0.026,
    )
  }
  r.strip(
    [x + s * 0.009, base + 0.036, front - 0.439],
    [x + s * 0.011, base + 0.036, front + 0.266],
    n,
    0.031,
    signal,
  )
  r.side(tile.checker, alloy, x + s * 0.009, base + 0.161, front + 0.108, 0.311, 0.087, s)
}

function tracking(r: Rig, s: number) {
  const { half: w, axles, wheel } = r.f
  const z = axles.at(-1)! + 0.206
  const x = s * (w - 0.053),
    base = 2 * wheel + 0.121,
    n: V = [s, 0, 0]
  const tall = (r.id % 2 ? 1 : -1) === s
  const y = base + (tall ? 0.369 : 0.222)
  r.cheek(
    r.trim,
    s,
    x + s * 0.128,
    [
      [z - 0.361, base - 0.032],
      [z - 0.224, y + 0.118],
      [z + 0.1, y + 0.156],
      [z + 0.276, y - 0.041],
      [z + 0.197, base - 0.048],
    ],
    0.268,
    0.039,
    metal,
    0.056,
  )
  if (tall) {
    r.box(r.dark, x, y + 0.083, z, 0.246, 0.165, 0.374, 0.059)
    r.strip([x - 0.073, y + 0.083, z + 0.191], [x + 0.076, y + 0.083, z + 0.191], fore, 0.048, diode)
  }
  if (!r.near) return
  r.socket(alloy, [x + s * 0.135, y - 0.031, z - 0.036], n, 0.099)
  for (const k of signs) r.screw([x + s * 0.133, base + 0.022, z - 0.039 + 0.158 * k], n, 0.019)
  if (tall) {
    r.pipe(steel, [x, y + 0.122, z], [x, y + 0.21, z], 0.096, 16)
    r.box(r.paint, x, y + 0.287, z, 0.27, 0.193, 0.298, 0.052)
    cameraHead(r, [x, y + 0.278, z + 0.148], 0.081)
    r.strip(
      [x + s * 0.139, y + 0.274, z - 0.109],
      [x + s * 0.139, y + 0.274, z + 0.109],
      n,
      0.027,
      scan,
    )
    r.hose(
      iron,
      [
        [x, y + 0.263, z - 0.152],
        [x, y + 0.182, z - 0.286],
        [x, y + 0.014, z - 0.391],
        [x, y - 0.174, z - 0.378],
        [x - s * 0.288, base - 0.01, z - 0.417],
      ],
      0.027,
      9,
    )
  }
}

// Swappable maintenance kits bolt to the terminals' established hard points.
export function fieldKit(r: Rig) {
  for (const s of signs) {
    if (r.frost) polar(r, s)
    else if (r.copper) foundry(r, s)
    else tracking(r, s)
  }
}
