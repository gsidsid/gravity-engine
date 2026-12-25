import { type V, add, mul } from '../vessel/geometry'
import { type Rig, iron, alloy, steel, amber, fore, up, scan, signal, diode } from './shop'

// Flush optical turret in a gimbal socket. Different apertures share one
// shield, with ranging emitters above and a separate heated lens below.
export function cameraHead(r: Rig, p: V, d: number, n: V = fore, active = true) {
  const point = (a: number) => add(p, mul(n, d * a))
  r.disc(
    iron,
    p,
    n,
    [
      [-d * 0.37, 0],
      [-d * 0.37, d * 0.8],
      [0, d],
      [d * 0.11, d * 0.96],
      [d * 0.14, d * 0.67],
      [d * 0.06, 0],
    ],
    18,
  )
  if (!r.near) {
    r.disc(
      r.light,
      p,
      n,
      [
        [d * 0.165, d * 0.489],
        [d * 0.18, 0],
      ],
      8,
    )
    return
  }
  r.disc(
    alloy,
    p,
    n,
    [
      [d * 0.138, d * 0.873],
      [d * 0.172, d * 0.834],
      [d * 0.172, d * 0.724],
    ],
    24,
  )
  r.disc(
    0x34506a,
    p,
    n,
    [
      [d * 0.156, d * 0.667],
      [d * 0.192, d * 0.473],
      [d * 0.217, d * 0.397],
      [d * 0.223, 0],
    ],
    24,
  )
  r.disc(
    0x111617,
    p,
    n,
    [
      [d * 0.228, d * 0.327],
      [d * 0.241, 0],
    ],
    20,
  )
  if (Math.abs(n[2]) > 0.9) {
    const q = point(0.242)
    r.strip(
      add(q, [-d * 0.16, d * 0.148, 0]),
      add(q, [d * 0.037, d * 0.148, 0]),
      n,
      d * 0.077,
      active ? diode : signal,
    )
  }
}

// Three sensor geometries for exposed terrain scanners. A low puck is
// protected between skids; an elevated rotating shoe looks past a payload.
export function beacon(r: Rig, x: number, y: number, z: number, wide = false) {
  const h = wide ? 0.117 : 0.186,
    w = wide ? 0.288 : 0.17
  r.pipe(iron, [x, y - 0.044, z], [x, y + 0.055, z], w * 1.07, 16, w)
  r.pipe(amber, [x, y + 0.043, z], [x, y + h, z], w * 0.819, 18, w * 0.764)
  r.pipe(r.trim, [x, y + h, z], [x, y + h + 0.039, z], w * 0.897, 16, w * 0.75)
  r.g.lamp([x, y + h + 0.064, z], 0xdf7c32, wide ? 1.03 : 0.81, 1)
  if (!r.near) return
  r.socket(steel, [x, y + h + 0.04, z], up, w * 0.682)
  for (let j = 0; j < 12; j++) {
    const p = (a: number): V => [
      x + w * 0.816 * Math.cos(a),
      y + h * 0.61 + 0.023,
      z + w * 0.816 * Math.sin(a),
    ]
    const a = (j * Math.PI) / 6
    r.strip(p(a + 0.02), p(a + 0.465), [Math.cos(a + 0.25), 0, Math.sin(a + 0.25)], 0.03, scan)
  }
}
