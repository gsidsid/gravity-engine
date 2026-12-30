import type { Works } from '../../port/kit'
import { letters, outlines } from '../../frontage/sign'
import { metal, milled, formedTube, captive } from '../../port/metalwork'
import type { PortTheme } from '../../berths/reserve'
import { X, Y, Z, type V } from '../../vessel/geometry'
import { limbs, loom, seam, zinc, brass, cool, warm, skin } from '../section'

// At 27 m the focus rings and yoke bearings subtend less than a pixel.
// Retain the tapered column, open fork, hood and the two objective lenses.
function viewer(g: Works, theme: PortTheme) {
  const t = g.g,
    { white, accent, dark } = skin[theme]
  const cap = theme === 'ice' ? accent : theme === 'badlands' ? brass : white
  t.turn(
    dark,
    [0, 0, 0],
    [
      [0, 0.266],
      [0.081, 0.216],
      [0.214, 0.116],
      [0.817, 0.112],
    ],
    6,
    [Y, Z, X],
  )
  t.turn(
    cap,
    [0, 0, 0],
    [
      [0.817, 0.112],
      [0.876, 0.146],
      [0.982, 0.144],
      [1.036, 0.093],
    ],
    6,
    [Y, Z, X],
  )
  t.loft(
    cap,
    [
      [-0.204, 0.155, 0.094, 0.038],
      [-0.126, 0.18, 0.119, 0.063],
      [0.2, 0.16, 0.102, 0.052],
    ],
    [0, 1.148, 0],
    [Z, X, Y],
  )
  for (const s of limbs) {
    t.beam(dark, [0.06 * s, 0.933, 0], [0.18 * s, 1.138, 0], 0.089, 0.115)
    const x = s * 0.079
    const ring = (z: number, r: number): V[] =>
      Array.from({ length: 6 }, (_, i) => {
        const a = (i * Math.PI) / 3
        return [x + r * Math.cos(a), 1.148 + r * Math.sin(a), z]
      })
    const a = ring(-0.204, 0.075),
      b = ring(-0.294, 0.073)
    for (let i = 0; i < 6; i++) {
      const j = (i + 1) % 6
      t.face([a[i], a[j], b[j], b[i]], dark, [b[i][0] - x, b[i][1] - 1.148, 0])
    }
    t.face(b, metal.glass(0x377089), [0, 0, -1])
  }
}

// A fixed low eye point makes these viewers usable from a seated
// position. Facing -Z, the two objectives converge under a common hood.
export function scope(g: Works, theme: PortTheme, close: boolean) {
  if (!close) return viewer(g, theme)
  const t = g.g,
    { white, accent, dark } = skin[theme]
  const ice = theme === 'ice',
    dry = theme === 'badlands'
  const c: V = [0, 1.148, 0]
  const vertical: [V, V, V] = [Y, Z, X]
  const burnished = metal.turned(0xb2afa2)
  const cap = ice ? accent : dry ? brass : white
  t.turn(
    dark,
    [0, 0, 0],
    [
      [0, 0.266],
      [0.047, 0.266],
      [0.064, 0.196],
      [0.134, 0.169],
      [0.214, 0.116],
      [0.772, 0.102],
      [0.817, 0.146],
      [0.866, 0.146],
      [0.87, 0.115],
    ],
    24,
    vertical,
  )
  t.turn(
    cap,
    [0, 0, 0],
    [
      [0.855, 0.113],
      [0.873, 0.144],
      [0.982, 0.144],
      [1.033, 0.093],
    ],
    22,
    vertical,
  )
  for (const s of limbs) {
    const a = 0.208 * s
    t.beam(dark, [0.06 * s, 0.933, 0], [a, 1.138, 0], 0.089, 0.115)
    t.pipe(zinc, [s * 0.14, 1.131, 0], [s * 0.247, 1.131, 0], 0.084, 16)
  }
  milled(t, cap, c, 0.36, 0.237, 0.353, 0.083, 0.021, 7)
  milled(t, loom, [0, c[1], 0.154], 0.318, 0.196, 0.092, 0.062, 0.015, 6)
  for (const s of limbs) {
    const x = s * 0.087
    t.turn(
      dark,
      [x, c[1], 0],
      [
        [-0.264, 0.066],
        [-0.291, 0.067],
        [-0.294, 0.077],
        [-0.266, 0.079],
        [-0.206, 0.074],
        [-0.161, 0.077],
      ],
      22,
      [Z, X, Y],
    )
    t.pipe(metal.glass(0x377089), [x, c[1], -0.278], [x, c[1], -0.259], 0.068, 22)
    const eye = s * 0.039
    t.turn(
      seam,
      [eye, c[1], 0],
      [
        [0.183, 0.038],
        [0.221, 0.034],
        [0.241, 0.039],
        [0.249, 0.034],
        [0.249, 0.025],
        [0.225, 0.022],
      ],
      16,
      [Z, X, Y],
    )
    t.pipe(metal.glass(), [eye, c[1], 0.224], [eye, c[1], 0.238], 0.023, 15)
    // Concentrically machined focus rings and rubber eyecups.
    for (let i = 0; i < 3; i++) {
      const z = -0.237 + i * 0.019
      t.pipe(burnished, [x, c[1], z], [x, c[1], z + 0.01], 0.076, 22)
    }
    t.pipe(burnished, [s * 0.239, 1.131, 0], [s * 0.267, 1.131, 0], 0.058, 17)
    t.pipe(seam, [s * 0.262, 1.131, 0], [s * 0.273, 1.131, 0], 0.036, 8)
    formedTube(
      t,
      zinc,
      [
        [s * 0.172, 1.158, 0.092],
        [s * 0.247, 1.152, 0.111],
        [s * 0.244, 1.042, 0.193],
        [s * 0.119, 1.042, 0.147],
      ],
      0.018,
      0.032,
      10,
    )
    formedTube(
      t,
      seam,
      [
        [s * 0.247, 1.126, 0.129],
        [s * 0.244, 1.042, 0.193],
        [s * 0.15, 1.042, 0.159],
      ],
      0.023,
      0.035,
      10,
    )
    for (const h of [1.081, 1.213]) captive(t, [s * 0.127, h, 0.197], 0.016)
  }
  t.turn(
    zinc,
    [0, 0.702, 0],
    [
      [0, 0.113],
      [0.012, 0.119],
      [0.041, 0.119],
      [0.063, 0.108],
    ],
    22,
    vertical,
  )
  for (let i = 0; i < 18; i++) {
    const a = (i * Math.PI) / 9
    const x = 0.109 * Math.sin(a),
      z = 0.109 * Math.cos(a)
    t.pipe(seam, [x, 0.756, z], [x, 0.798, z], 0.005, 5)
  }
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4
    const x = 0.214 * Math.sin(a),
      z = 0.214 * Math.cos(a)
    t.pipe(burnished, [x, 0.044, z], [x, 0.071, z], 0.022, 6)
  }
  milled(t, loom, [0, 0.711, 0.133], 0.283, 0.189, 0.079, 0.031, 0.009)
  // The instrument shares its station number with the overhead fascia.
  const serial = ice ? 'CL-02' : dry ? 'CL-03' : 'CL-01'
  const h = Math.min(.048, .211 / outlines(serial, theme).width)
  letters(g, serial, [0, .733, .177], X, [0, -1, 0], h, 0xdacfb4, false, theme)
  t.box(ice ? warm : cool, [0, 0.661, 0.177], [0.132, 0.012, 0.012])
}
