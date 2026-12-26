import type { Shell } from '../../vessel/geometry'
import { sides, up, type Region } from '../engineering'
import {
  across,
  amber,
  brass,
  caution,
  chrome,
  fleet,
  intake,
  lamp,
  rim,
  seal,
  serial,
  steel,
  voltage,
  web,
  wire,
} from './stock'
import { cordX, cordZ } from './stroke'

export function trolley(g: Shell, region: Region, detail: boolean) {
  const { paint, trim } = fleet[region]
  if (!detail) {
    g.box(steel, [0, 1.856, 0], [3.481, 0.408, 3.217])
    g.box(trim, [0, 2.198, 0], [2.082, 0.319, 2.651])
    return
  }
  for (const s of sides) {
    const x = s * 1.437
    g.loft(
      paint,
      [
        [-1.791, 0.122, 0.135, 0.063],
        [-1.531, 0.218, 0.195, 0.067],
        [1.531, 0.218, 0.195, 0.067],
        [1.791, 0.122, 0.135, 0.063],
      ],
      [x, 1.911, 0],
      across,
    )
    g.box(web, [0, 1.864, 1.567 * s], [3.091, 0.305, 0.279], 0.021)
    g.box(caution, [0, 1.86, 1.714 * s], [2.128, 0.193, 0.036])
    g.box(steel, [s * 1.321, 1.807, 0], [0.137, 0.242, 2.897])
    g.box(web, [s * 0.573, 1.874, 0], [0.11, 0.26, 3.04])
    for (const t of sides) {
      g.band(chrome, [x, 1.764, t * 1.296], -0.183, 0.183, 0.188, 0, 0.012, 16)
      g.band(web, [x, 1.793, t * 1.296], -0.225, 0.225, 0.132, 0, 0.017, 14)
      g.box(amber, [s * 1.504, 1.897, t * 1.765], [0.154, 0.091, 0.088], 0.014)
    }
    // The four ropes wrap down off two driven drums and return over
    // guide sheaves. One drum per side keeps the centre clear.
    const w = cordX * s
    g.band(brass, [w, 2.194, 0], -0.934, 0.934, 0.196, 0, 0.012, 16, across)
    for (const t of sides) {
      g.band(steel, [w, 2.194, t * 0.857], -0.084, 0.084, 0.239, 0, 0.019, 16, across)
      g.box(web, [w, 1.94, t * 1.271], [0.644, 0.223, 0.213], 0.026)
      for (const edge of sides) {
        const z = t * cordZ + edge * 0.069
        g.band(chrome, [w, 1.582, z], -0.028, 0.028, 0.181, 0, 0.009, 14, across)
        g.loft(
          steel,
          [
            [1.496, 0.065, 0.028, 0.014],
            [1.681, 0.088, 0.028, 0.023],
            [1.948, 0.162, 0.028, 0.019],
          ],
          [w, 0, z + edge * 0.049],
          up,
        )
      }
      g.band(seal, [w, 1.582, t * cordZ], -0.049, 0.049, 0.136, 0, 0.007, 14, across)
      g.band(web, [w, 1.582, t * cordZ], -0.182, 0.182, 0.041, 0, 0.008, 14, across)
      // The shaft goes through both drum bearings. Service covers
      // protect the bearing cartridge and leave an axial inspection port.
      g.band(chrome, [w, 2.194, t * 1.014], -0.142, 0.142, 0.093, 0, 0.014, 12, across)
      g.loft(
        steel,
        [
          [1.986, 0.211, 0.078, 0.028],
          [2.132, 0.188, 0.078, 0.032],
          [2.318, 0.098, 0.078, 0.019],
        ],
        [w, 0, t * 1.036],
        up,
      )
      g.band(web, [w, 2.194, t * 1.119], -0.033, 0.033, 0.142, 0, 0.009, 16, across)
      g.band(rim, [w, 2.194, t * 1.144], -0.029, 0.029, 0.091, 0, 0.011, 16, across)
      g.pipe(wire, [w + 0.131 * s, 2.348, t * 0.721], [w + 0.171 * s, 2.216, t * 1.084], 0.018, 8)
      g.pipe(wire, [w + 0.171 * s, 2.216, t * 1.084], [w + 0.155 * s, 1.582, t * cordZ], 0.018, 8)
      g.pipe(wire, [w - 0.155 * s, 1.582, t * cordZ], [w - 0.155 * s, 1.898, t * cordZ], 0.019, 8)
    }
    // A helically wound layer with a visible lead at each end.
    const loops = 14
    const steps = loops * 8
    let last: [number, number, number] = [w + 0.21, 2.194, -0.746]
    for (let i = 1; i <= steps; i++) {
      const a = i * Math.PI * 0.25
      const at: [number, number, number] = [
        w + 0.21 * Math.cos(a),
        2.194 + 0.21 * Math.sin(a),
        -0.746 + (1.492 * i) / steps,
      ]
      g.beam(wire, last, at, 0.037, 0.039)
      last = at
    }
    g.box(web, [x, 2.117, 0], [0.273, 0.062, 1.816], 0.019)
    g.box(intake, [x, 2.168, 0.087], [0.218, 0.073, 1.381], 0.012)
    g.pipe(steel, [x + 0.197 * s, 2.181, -1.478], [x + 0.197 * s, 2.181, 1.477], 0.024, 9)
    for (const t of [-1, 0, 1])
      g.box(web, [x + 0.128 * s, 2.153, 1.436 * t], [0.247, 0.129, 0.057], 0.011)
  }
  g.box(web, [0, 1.873, 0], [1.11, 0.373, 2.832], 0.038)
  g.box(trim, [0, 2.198, -0.027], [1.008, 0.493, 2.388], 0.092)
  g.box(intake, [0, 2.214, 1.168], [0.66, 0.289, 0.056])
  for (const t of sides) {
    g.band(web, [0, 0, t * 0.504], 2.411, 2.479, 0.331, 0, 0.012, 20, up)
    g.band(steel, [0, 0, t * 0.504], 2.466, 2.508, 0.291, 0.257, 0.007, 18, up)
    for (let j = -3; j <= 3; j++) {
      const h = Math.sqrt(0.273 ** 2 - (j * 0.071) ** 2)
      g.box(rim, [0, 2.513, t * 0.504 + j * 0.071], [h * 2, 0.029, 0.023])
    }
  }
  g.box(web, [0, 2.162, -1.234], [0.483, 0.271, 0.074], 0.01)
  g.mark(0, [0, 2.162, -1.274], [-0.431, 0, 0], [0, 0.214, 0], voltage)
}

// Each fall is two parts of line. The lower equaliser turns on a common
// shaft so a full-size spreader can settle level at its dock.
export function falls(g: Shell, detailed: boolean) {
  for (const x of sides)
    for (const z of sides) {
      const u = x * cordX,
        v = z * cordZ
      if (detailed) {
        for (const edge of sides)
          g.pipe(wire, [u + edge * 0.155, 0, v], [u + edge * 0.155, 1, v], 0.019, 8)
      } else g.box(wire, [u, 0.5, v], [0.073, 1, 0.073])
    }
}

export function spreader(g: Shell, region: Region, detail: boolean) {
  const { paint, trim } = fleet[region]
  if (!detail) {
    g.box(paint, [0, -0.306, 0], [3.391, 0.639, 2.468])
    return
  }
  g.loft(
    web,
    [
      [-1.69, 0.091, 0.421, 0.054],
      [-1.467, 0.259, 0.49, 0.058],
      [1.467, 0.259, 0.49, 0.058],
      [1.69, 0.091, 0.421, 0.054],
    ],
    [0, -0.328, 0],
  )
  for (const t of sides) {
    const z = cordZ * t
    g.loft(
      paint,
      [
        [-1.783, 0.099, 0.151, 0.039],
        [-1.569, 0.201, 0.196, 0.038],
        [1.569, 0.201, 0.196, 0.038],
        [1.783, 0.099, 0.151, 0.039],
      ],
      [0, -0.348, z],
    )
    g.box(caution, [0, -0.394, z + t * 0.194], [2.996, 0.206, 0.031])
    g.box(trim, [t * 1.447, -0.36, 0], [0.327, 0.348, 2.428], 0.034)
    g.box(steel, [0, -0.319, t * 0.744], [0.683, 0.34, 0.596], 0.027)
    for (const s of sides) {
      const x = cordX * s
      g.band(chrome, [x, 0, z], -0.091, 0.091, 0.134, 0, 0.016, 18, across)
      for (const edge of sides) {
        g.band(steel, [x, 0, z + edge * 0.091], -0.022, 0.022, 0.173, 0, 0.013, 18, across)
        g.box(web, [x, -0.091, z + edge * 0.138], [0.221, 0.417, 0.063], 0.029)
        g.band(rim, [x, 0, z + edge * 0.164], -0.03, 0.03, 0.062, 0, 0.011, 12, across)
      }
      g.box(web, [s * 1.476, -0.529, z], [0.456, 0.26, 0.391], 0.022)
      g.box(amber, [s * 1.714, -0.506, z], [0.036, 0.071, 0.157])
      g.box(lamp, [s * 1.628, -0.641, z], [0.093, 0.063, 0.279])
      g.pipe(wire, [s * 0.067, -0.121, t * 0.343], [s * 0.641, -0.212, t * 0.903], 0.029, 8)
      g.box(seal, [s * 1.474, -0.664, z], [0.312, 0.118, 0.284], 0.017)
    }
  }
  g.box(web, [-1.613, -0.352, 0], [0.162, 0.281, 0.634], 0.013)
  g.mark(0, [-1.698, -0.352, 0], [0, 0, 0.532], [0, 0.249, 0], serial)
}
